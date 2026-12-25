// Typed client for Meko's MCP server. It reconnects and retries network failures (up to 3 attempts, 30 s each) and throws on
// the errors Meko returns inside a normal response ({ error }), so a write that was rejected never goes unnoticed.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

const ATTEMPTS = 3;
const TIMEOUT_MS = 30_000;

/**
 * Agente con el que el proyecto crea sus conversaciones en Meko. Meko rechaza escribir en una conversación
 * con otro agent_id (dentro de una respuesta normal), así que todo el código usa esta única constante.
 */
export const MEKO_AGENT_ID = "contextcon:atacante";

/** Meko devuelve algunos fallos como respuesta normal ({ error, detail }): sin esto se pierden en silencio. */
export function assertOk(name: string, out: unknown) {
  if (typeof out !== "object" || out === null) return;
  const { error, status, detail } = out as { error?: unknown; status?: unknown; detail?: unknown };
  const failed = error !== undefined && error !== null && error !== false && error !== "";
  if (!failed && status !== "error") return;
  const say = (v: unknown) => (typeof v === "string" ? v : v === undefined ? "" : JSON.stringify(v));
  throw new Error(`Meko ${name}: ${failed ? say(error) : "status error"} ${say(detail)}`);
}

/**
 * Cliente mínimo de Meko por MCP.
 * Lee MEKO_MCP_URL, MEKO_API_KEY y MEKO_DATAPACK_ID del entorno.
 * Cada llamada lleva el datapack del proyecto para no mezclar datos.
 */
export class Meko {
  private client: Client | null = null;
  readonly datapackId: string;
  protected retryMs = 1500;

  constructor(
    private readonly url = process.env.MEKO_MCP_URL ?? "https://mcp.mekodata.ai/mcp",
    private readonly apiKey = process.env.MEKO_API_KEY ?? "",
    datapackId = process.env.MEKO_DATAPACK_ID ?? "",
  ) {
    if (!this.apiKey) throw new Error("Falta MEKO_API_KEY en .env.local");
    if (!datapackId) throw new Error("Falta MEKO_DATAPACK_ID en .env.local");
    this.datapackId = datapackId;
  }

  /** Protegido para poder probar los reintentos con un cliente falso, sin red. */
  protected async connect(): Promise<Client> {
    if (this.client) return this.client;
    const transport = new StreamableHTTPClientTransport(new URL(this.url), {
      requestInit: { headers: { Authorization: `Bearer ${this.apiKey}` } },
    });
    const client = new Client({ name: "contextcon-atacante", version: "0.1.0" });
    await client.connect(transport);
    this.client = client;
    return client;
  }

  /**
   * Un corte de red no debe tirar una corrida de 2,000 eventos: se reconecta y se reintenta con espera.
   * Si una escritura se repite no pasa nada: las señales llevan id propio y se deduplican al leer.
   */
  protected async request(name: string, args: Record<string, unknown>) {
    for (let attempt = 1; ; attempt++) {
      try {
        const client = await this.connect();
        return await client.callTool({ name, arguments: args }, undefined, { timeout: TIMEOUT_MS });
      } catch (e) {
        if (attempt >= ATTEMPTS) throw new Error(`Meko ${name} no respondió tras ${ATTEMPTS} intentos: ${String(e)}`);
        await this.close().catch(() => {});
        await new Promise((r) => setTimeout(r, this.retryMs * attempt));
      }
    }
  }

  /** Llama una herramienta de Meko y devuelve el JSON (o texto) de la respuesta. */
  async call<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
    const res = await this.request(name, { datapack_id: this.datapackId, ...args });
    const content = (res.content ?? []) as Array<{ type: string; text?: string }>;
    const text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
    if (res.isError) throw new Error(`Meko ${name}: ${text}`);
    const structured = (res as { structuredContent?: unknown }).structuredContent;
    let out: unknown = structured;
    if (out === undefined) {
      try {
        out = JSON.parse(text);
      } catch {
        out = text;
      }
    }
    assertOk(name, out);
    return out as T;
  }

  async close() {
    await this.client?.close();
    this.client = null;
  }
}
