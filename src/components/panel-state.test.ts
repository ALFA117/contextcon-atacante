import { describe, expect, it } from "vitest";
import data from "../../public/panel-data.json";
import type { PanelData } from "./panel-data";
import { isPanelData, stateAt, view } from "./panel-state";

const panel = data as unknown as PanelData;
const last = panel.events.length - 1;

describe("estado del panel con la corrida publicada (semilla 42)", () => {
  it("al final muestra $84,500 contra $0", () => {
    expect(stateAt(panel.events, view(panel, panel.isolated), last).stolen).toBe(84_500);
    expect(stateAt(panel.events, view(panel, panel.shared), last)).toMatchObject({ stolen: 0 });
  });

  it("antes de empezar todo está en cero", () => {
    expect(stateAt(panel.events, view(panel, panel.shared), -1)).toEqual({ stolen: 0, blocks: 0, alerts: 0 });
  });

  it("un archivo con otra forma no cuenta como corrida", () => {
    expect(isPanelData(panel)).toBe(true);
    for (const bad of [null, {}, [], { ...panel, events: [] }, { ...panel, shared: {} }]) expect(isPanelData(bad)).toBe(false);
  });
});
