import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
import type { PanelData } from "../panel-format";
import { incidentReport } from "./explainer";
import type { TraceMeta } from "./trace";
import type { Decision } from "./types";

const json = <T,>(path: string) => JSON.parse(readFileSync(path, "utf8")) as T;

// Las huellas publicadas se pueden rehacer sin red: el reporte se arma con datos que están en el repo.
// Si cambia incidentReport, el modelo o el orden de un campo, la huella ya no coincide con la que guardó Meko.
describe("reportes de incidente de la corrida oficial (semilla 42)", () => {
  it("cada huella publicada sale de la decisión, el evento, la explicación y los tokens que están en el repo", () => {
    const official = json<{ decisions: Decision[] }>("results/seed42-meko.json");
    const panel = json<PanelData>("public/panel-data.json");
    const { traces } = json<{ traces: Record<string, TraceMeta> }>("results/seed42-traces.json");
    const events = generateDataset({ seed: 42 }).events;
    const explanation = new Map(panel.shared.decisions.map((d) => [d.seq, d.explanation]));

    const blocks = official.decisions.filter((d) => d.action === "BLOCK");
    expect(blocks).toHaveLength(11);
    for (const d of blocks) {
      const t = traces[d.seq];
      const text = explanation.get(d.seq);
      expect(t?.reportHash, `#${d.seq} sin huella`).toMatch(/^[0-9a-f]{64}$/);
      expect(text, `#${d.seq} sin explicación`).toBeTruthy();
      const bytes = incidentReport(d, events[d.seq], text!, { inputTokens: t.inputTokens, outputTokens: t.outputTokens });
      expect(createHash("sha256").update(bytes).digest("hex"), `#${d.seq}`).toBe(t.reportHash);
    }
    // La alerta (#1416) no deja reporte: solo los bloqueos.
    expect(official.decisions.filter((d) => d.action !== "BLOCK").map((d) => traces[d.seq]?.reportHash ?? null)).toEqual([null]);
  });
});
