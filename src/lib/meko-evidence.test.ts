import { describe, expect, it } from "vitest";
import { diffTools, findScores, readPages, redact, replayedPrompts, safeToReplaceTools, sameFigure, toUnit } from "./meko-evidence";

describe("evidencia de Meko (sin red)", () => {
  it("compara el catálogo y separa las herramientas del plan", () => {
    const d = diffTools(["memory_add", "datapack_create", "project_list"], ["memory_add", "amp_cluster_create", "project_list", "datapack_share"]);
    expect(d.count).toBe(4);
    expect(d.added).toEqual(["amp_cluster_create", "datapack_share"]);
    expect(d.removed).toEqual(["datapack_create"]);
    expect(d.watched).toEqual(["amp_cluster_create", "datapack_share", "project_list"]);
    expect(d.watchedNew).toEqual(["amp_cluster_create", "datapack_share"]);
    expect(d.amp).toBe(true);
    const same = diffTools(["a", "b"], ["b", "a"]);
    expect([same.added, same.removed, same.amp]).toEqual([[], [], false]);
  });

  it("solo reemplaza la copia del catálogo si llegó completo", () => {
    expect(safeToReplaceTools(diffTools(["a"], ["a", "b"]))).toBe(true);
    expect(safeToReplaceTools(diffTools(["a", "b"], ["a"]))).toBe(false);
    expect(safeToReplaceTools(diffTools(["a"], []))).toBe(false);
  });

  it("lee el puntaje en cualquier formato y acepta redondeo o truncado", () => {
    expect([toUnit(0.86), toUnit(86), toUnit("0.94"), toUnit("94%"), toUnit("alto")]).toEqual([0.86, 0.86, 0.94, 0.94, null]);
    expect([sameFigure(0.864, 0.86), sameFigure(0.869, 0.86), sameFigure(0.855, 0.86), sameFigure(0.95, 0.94), sameFigure(0.94, 0.94)]).toEqual([true, true, true, false, true]);
  });

  it("encuentra 0.86 y 0.94 en claves de puntaje y cita la búsqueda que los contiene", () => {
    const data = {
      status: { quality: 0.86 },
      shortfalls: { items: [{ log_id: "a", test_prompt_id: "t", latest_run: { band: "high", score: 0.8612 } }, { log_id: "b", count: 0.94 }] },
      log: [{ log_id: "c", best_score: "94%" }, { log_id: "d", best_score: 0.95 }, { log_id: "e", after: 86 }],
    };
    const hits = findScores(data, [0.86, 0.94]);
    expect(hits.map((h) => h.path)).toEqual(["shortfalls.items[0].latest_run.score", "log[0].best_score", "log[2].after"]);
    expect(hits[0].context).toMatchObject({ log_id: "a", test_prompt_id: "t" });
    expect(hits[1]).toMatchObject({ value: 0.94, raw: "94%" });
    // quality (proporción de búsquedas buenas) y count no son puntajes, pero el modo amplio los reporta aparte.
    expect(findScores(data, [0.86, 0.94], { anyKey: true }).map((h) => h.path)).toEqual(expect.arrayContaining(["status.quality", "shortfalls.items[1].count"]));
  });

  it("lista las pruebas guardadas que ya se repitieron, sin duplicados ni vacías", () => {
    const pages = [{ searches: [{ test_prompt_id: "t1", log_id: "l1", latest_run: { band: "high" } }, { test_prompt_id: "t2", latest_run: null }, { test_prompt_id: "", latest_run: {} }] }, { searches: [{ test_prompt_id: "t1", latest_run: {} }] }];
    expect(replayedPrompts(pages)).toEqual([{ test_prompt_id: "t1", log_id: "l1" }]);
  });

  it("recorre páginas: para con has_more falso, avisa si falta y conserva lo leído si una falla", async () => {
    const two = await readPages(async (p) => ({ rows: [p], has_more: p < 2 }), 30);
    expect([two.responses.length, two.truncated]).toEqual([2, false]);
    const unknown = await readPages(async () => ({ rows: [1] }), 30);
    expect([unknown.responses.length, unknown.noHasMore]).toEqual([1, true]);
    const capped = await readPages(async () => ({ has_more: true }), 3);
    expect([capped.responses.length, capped.truncated]).toEqual([3, true]);
    const broken = await readPages(async (p) => {
      if (p === 2) throw new Error("tiempo agotado");
      return { has_more: true };
    }, 30);
    expect([broken.responses.length, broken.truncated, broken.error]).toEqual([1, true, "tiempo agotado"]);
    await expect(readPages(async () => Promise.reject(new Error("sin rol")), 30)).rejects.toThrow("sin rol");
  });

  it("no guarda claves de identidad en results/", () => {
    const out = JSON.parse(JSON.stringify({ rows: [{ query: "patrón", user_email: "a@b.c", owner: "x", score: 0.9, input_tokens: 3 }] }, redact));
    expect(out.rows[0]).toEqual({ query: "patrón", user_email: "[omitido]", owner: "[omitido]", score: 0.9, input_tokens: 3 });
  });
});
