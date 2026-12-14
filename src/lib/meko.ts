import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

/**
 * Cliente mínimo de Meko por MCP.
 * Lee MEKO_MCP_URL, MEKO_API_KEY y MEKO_DATAPACK_ID del entorno.
 * Cada llamada lleva el datapack del proyecto para no mezclar datos.
 */
export class Meko {
  private client: Client | null = null;
  readonly datapackId: string;

  constructor(
    private readonly url = process.env.MEKO_MCP_URL ?? "https://mcp.mekodata.ai/mcp",
    private readonly apiKey = process.env.MEKO_API_KEY ?? "",
    datapackId = process.env.MEKO_DATAPACK_ID ?? "",
  ) {
    if (!this.apiKey) throw new Error("Falta MEKO_API_KEY en .env.local");
    if (!datapackId) throw new Error("Falta MEKO_DATAPACK_ID en .env.local");
    this.datapackId = datapackId;
  }

  private async connect(): Promise<Client> {
    if (this.client) return this.client;
    const transport = new StreamableHTTPClientTransport(new URL(this.url), {
      requestInit: { headers: { Authorization: `Bearer ${this.apiKey}` } },
    });
    const client = new Client({ name: "contextcon-atacante", version: "0.1.0" });
    await client.connect(transport);
    this.client = client;
    return client;
  }

  /** Llama una herramienta de Meko y devuelve el JSON (o texto) de la respuesta. */
  async call<T = unknown>(name: string, args: Record<string, unknown>): Promise<T> {
    const client = await this.connect();
    const res = await client.callTool({
      name,
      arguments: { datapack_id: this.datapackId, ...args },
    });
    const content = (res.content ?? []) as Array<{ type: string; text?: string }>;
    const text = content.filter((c) => c.type === "text").map((c) => c.text).join("\n");
    if (res.isError) throw new Error(`Meko ${name}: ${text}`);
    const structured = (res as { structuredContent?: unknown }).structuredContent;
    if (structured !== undefined) return structured as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      return text as T;
    }
  }

  async close() {
    await this.client?.close();
    this.client = null;
  }
}
