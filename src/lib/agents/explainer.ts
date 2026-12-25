import type { AuthEvent } from "../data/types";
import { MEKO_AGENT_ID, type Meko } from "../meko";
import type { Decision } from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
export const EXPLAIN_MODEL = "openai/gpt-oss-20b";

export interface Explanation {
  seq: number;
  text: string;
  knowledge: string; // fragmento de la guía que se usó
  inputTokens: number;
  outputTokens: number;
  ms: number;
  reportHash: string | null; // huella del reporte en Meko (solo bloqueos)
}

/** Reporte del incidente tal como se guarda en Meko: mismos datos, mismos bytes, misma huella. */
export function incidentReport(d: Decision, e: AuthEvent, explanation: string, tokens: { inputTokens: number; outputTokens: number }) {
  return Buffer.from(JSON.stringify({ decision: d, event: e, explanation, model: EXPLAIN_MODEL, tokens }, null, 2));
}


/**
 * Después de que el Investigador decide con reglas, el paso explicador redacta cada alerta o bloqueo en lenguaje claro:
 * 1. busca en la base de conocimiento de Meko el patrón que corresponde,
 * 2. le pide al modelo una explicación corta con las señales y el patrón,
 * 3. deja la traza en Meko: conversación (entrada, salida y razonamiento), tokens y, si bloqueó, un reporte.
 */
export class Explainer {
  private kbCache = new Map<string, string>();
  readonly totals = { calls: 0, inputTokens: 0, outputTokens: 0, kbSearches: 0, traces: 0, artifacts: 0 };

  constructor(
    private readonly groqKey = process.env.GROQ_API_KEY ?? "",
    private readonly meko?: Meko,
    private readonly conversationId?: string,
  ) {
    if (!this.groqKey) throw new Error("Falta GROQ_API_KEY en .env.local");
  }

  private async knowledgeFor(d: Decision): Promise<string> {
    if (!this.meko || !this.conversationId) return "";
    const kinds = [...new Set(d.reasons.map((r) => r.kind))].sort().join(",");
    const cached = this.kbCache.get(kinds);
    if (cached !== undefined) return cached;
    this.totals.kbSearches++;
    const res = await this.meko.call<{ results?: Array<Record<string, unknown>> } | Array<Record<string, unknown>>>("knowledgebase_search", {
      conversation_id: this.conversationId,
      agent_id: MEKO_AGENT_ID,
      query: `Patrón de robo de cuenta con señales: ${kinds}`,
      limit: 2,
    });
    const list = Array.isArray(res) ? res : (res.results ?? []);
    const text = list
      .map((r) => String(r.chunk_text ?? ""))
      .filter(Boolean)
      .join("\n---\n")
      .slice(0, 1800);
    if (!text) throw new Error(`La base de conocimiento no devolvió la guía para: ${kinds}`);
    this.kbCache.set(kinds, text);
    return text;
  }

  async explain(e: AuthEvent, d: Decision): Promise<Explanation> {
    const started = Date.now();
    const knowledge = await this.knowledgeFor(d);
    const signals = d.reasons
      .map((r) => `- [${r.agent}, evento #${r.fromSeq}, +${r.points}] ${r.detail}`)
      .join("\n");
    const prompt = `Evento #${e.seq}: ${e.type} de la cuenta ${e.userId} desde ${e.city} (${e.country}), IP ${e.ip}, aparato ${e.deviceId}${e.amount ? `, monto $${e.amount}` : ""}.
Decisión: ${d.action} con ${d.score} puntos (BLOCK desde 4, ALERT con 3).
Qué hace esta decisión: ${d.action === "BLOCK" ? (e.type === "login_fail" ? "el atacante no entró; se bloquea la IP de origen (y la subred si es campaña lenta), NO la cuenta de la víctima" : "se congela la cuenta antes de que salga dinero") : "se avisa a un analista sin bloquear"}.
Señales que se juntaron (agente que la vio y evento de origen):
${signals}

Guía de patrones (base de conocimiento):
${knowledge || "(sin guía)"}

Explica en español, en 2 o 3 frases y sin listas, por qué se tomó esta decisión. Nombra el patrón, menciona qué agentes aportaron las señales y desde qué evento, y di qué se evitó.`;

    const request = () => fetch(GROQ_URL, {
      method: "POST",
      signal: AbortSignal.timeout(30_000),
      headers: { Authorization: `Bearer ${this.groqKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: EXPLAIN_MODEL,
        temperature: 0.2,
        max_tokens: 700,
        reasoning_effort: "low",
        messages: [
          { role: "system", content: "Eres el agente Investigador de un sistema antifraude. Explicas decisiones a un juez que no sabe de seguridad: claro, breve y con datos concretos." },
          { role: "user", content: prompt },
        ],
      }),
    });
    let inputTokens = 0;
    let outputTokens = 0;
    const ask = async () => {
      let res = await request();
      for (let i = 0; i < 5 && res.status === 429; i++) {
        // Límite por minuto del plan gratis. Con tope: el del día pide esperar horas y dejaría el comando colgado.
        await new Promise((r) => setTimeout(r, 1000 * Math.min(Number(res.headers.get("retry-after")) || 8, 60)));
        res = await request();
      }
      if (!res.ok) throw new Error(`Groq ${res.status}: ${await res.text()}`);
      const json = (await res.json()) as {
        choices?: Array<{ message?: { content?: string | null }; finish_reason?: string }>;
        usage?: { prompt_tokens?: number; completion_tokens?: number };
      };
      // Un intento descartado también gastó tokens: se suman los dos.
      inputTokens += json.usage?.prompt_tokens ?? 0;
      outputTokens += json.usage?.completion_tokens ?? 0;
      return { text: json.choices?.[0]?.message?.content?.trim() ?? "", cut: json.choices?.[0]?.finish_reason === "length" };
    };
    // Una explicación vacía o cortada no se guarda en Meko como buena: se pide otra vez y, si se repite, se avisa.
    let answer = await ask();
    if (!answer.text || answer.cut) answer = await ask();
    if (!answer.text || answer.cut) throw new Error(`El modelo devolvió una explicación ${answer.cut ? "cortada" : "vacía"} para el evento #${e.seq}; no se guardó nada de esa decisión en Meko.`);
    const { text } = answer;
    this.totals.calls++;
    this.totals.inputTokens += inputTokens;
    this.totals.outputTokens += outputTokens;

    let reportHash: string | null = null;
    if (this.meko && this.conversationId) {
      const conversation_id = this.conversationId;
      await this.meko.call("track_token_usage", {
        conversation_id,
        name: "investigador.explicar",
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        total_tokens: inputTokens + outputTokens,
        model: EXPLAIN_MODEL,
      });
      const plan =
        d.action === "BLOCK"
          ? e.type === "login_fail"
            ? ["Bloquear la IP de origen.", "Bloquear la subred si es una campaña lenta.", "Vigilar las cuentas atacadas."]
            : ["Congelar la cuenta antes de que salga dinero.", "Marcar la IP y el aparato en la memoria compartida.", "Pedir verificación al titular."]
          : ["Avisar a un analista.", "Dejar pasar el evento sin bloquear."];
      await this.meko.call("conversation_add_message", {
        conversation_id,
        agent_id: MEKO_AGENT_ID, // debe ser el agente que creó la conversación; si no, Meko la rechaza
        input: prompt,
        output: `${d.action} · ${text}`,
        reasoning: `${d.action} con ${d.score} puntos: ${d.reasons.map((r) => `${r.kind} (+${r.points}, ${r.agent}, #${r.fromSeq})`).join(", ")}.`,
        metadata: JSON.stringify({ seq: e.seq, userId: e.userId, action: d.action, score: d.score, reasons: d.reasons }),
        seed: `decision-${conversation_id}-${e.seq}`,
        plan,
      });
      this.totals.traces++;
      if (d.action === "BLOCK") {
        const saved = await this.meko.call<{ content_hash: string }>("artifact_put", {
          conversation_id,
          agent_id: "contextcon:investigador",
          filename: `incidente-${String(e.seq).padStart(5, "0")}-${e.userId}.json`,
          content_type: "application/json",
          content_base64: incidentReport(d, e, text, { inputTokens, outputTokens }).toString("base64"),
        });
        reportHash = saved.content_hash;
        this.totals.artifacts++;
      }
    }
    return { seq: e.seq, text, knowledge, inputTokens, outputTokens, ms: Date.now() - started, reportHash };
  }
}
