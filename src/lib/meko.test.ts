import { describe, expect, it } from "vitest";
import { assertOk } from "./meko";

describe("errores de Meko que llegan como respuesta normal", () => {
  it("lanza con { error, detail }", () => {
    expect(() => assertOk("conversation_add_message", { error: "agent_id_mismatch", detail: "x" })).toThrow(/agent_id_mismatch/);
  });
  it("deja pasar respuestas buenas, vacías o de texto", () => {
    for (const ok of [{ status: "accepted" }, { error: null }, [], null, "texto"]) expect(() => assertOk("x", ok)).not.toThrow();
  });
});
