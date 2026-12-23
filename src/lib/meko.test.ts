import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { describe, expect, it } from "vitest";
import { assertOk, Meko } from "./meko";

describe("errores de Meko que llegan como respuesta normal", () => {
  it("lanza con { error, detail }", () => {
    expect(() => assertOk("conversation_add_message", { error: "agent_id_mismatch", detail: "x" })).toThrow(/agent_id_mismatch/);
  });
  it("deja pasar respuestas buenas, vacías o de texto", () => {
    for (const ok of [{ status: "accepted" }, { error: null }, [], null, "texto"]) expect(() => assertOk("x", ok)).not.toThrow();
  });
});

/** Cliente de Meko sin red: sus primeras `failures` llamadas fallan como un corte de conexión. */
class FlakyMeko extends Meko {
  connects = 0;
  closes = 0;
  calls = 0;

  constructor(private readonly failures: number) {
    super("http://fake", "key", "pack");
    this.retryMs = 0;
  }

  protected override async connect() {
    this.connects++;
    const callTool = async () => {
      if (++this.calls <= this.failures) throw new Error("socket hang up");
      return { content: [{ type: "text", text: JSON.stringify({ id: "conv1" }) }] };
    };
    return { callTool } as unknown as Client;
  }

  override async close() {
    this.closes++;
    await super.close();
  }
}

describe("reintentos del cliente de Meko", () => {
  it("un corte de red no tira la corrida: reconecta y reintenta", async () => {
    const meko = new FlakyMeko(1);
    expect(await meko.call<{ id: string }>("conversation_create", { agent_id: "a" })).toEqual({ id: "conv1" });
    expect([meko.calls, meko.connects, meko.closes]).toEqual([2, 2, 1]);
  });

  it("se rinde al tercer intento con un error que dice qué herramienta falló", async () => {
    const meko = new FlakyMeko(3);
    await expect(meko.call("memory_search", {})).rejects.toThrow(/memory_search no respondió tras 3 intentos/);
    expect(meko.calls).toBe(3);
  });
});
