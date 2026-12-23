// Forma de public/panel-data.json y public/runs/*.json. Los tipos viven en src/lib/panel-format.ts, junto a la función
// con la que scripts/run.ts escribe esos archivos: así el que escribe y el que lee no pueden separarse.
export type { Allowed, Attack, Ev, PanelData, PanelDecision, PanelReason, PanelRun, Sig } from "@/lib/panel-format";

// Los nombres de ataques, eventos, señales y agentes viven en src/lib/i18n.ts (español e inglés).

export { money } from "@/lib/format";
