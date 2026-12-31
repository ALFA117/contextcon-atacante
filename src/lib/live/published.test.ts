import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
import { PLANS } from "../try-plans";
import { PUBLISHED, publishedEvent } from "./published";
import { LiveSession } from "./session";

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
interface Saved { seq: number; eventId: string; action: string; trace?: unknown }

describe("el enlace a la traza de Meko", () => {
  it("la lista es la misma que la corrida guardada y la del panel, y cada una tiene su traza", () => {
    const panel = read("public/panel-data.json");
    const saved = (read("results/seed42-meko.json").decisions as Saved[]).filter((d) => d.action !== "ALLOW");
    expect(PUBLISHED).toEqual(Object.fromEntries(saved.map((d) => [d.eventId, d.action])));
    const shown = panel.shared.decisions as Saved[];
    expect(Object.entries(PUBLISHED).map(([id, action]) => [Number(id.slice(1)), action])).toEqual(shown.map((d) => [d.seq, d.action]));
    expect(shown.every((d) => d.trace)).toBe(true);
    // El número del enlace es el del evento en la portada.
    expect(saved.every((d) => d.seq === Number(d.eventId.slice(1)))).toBe(true);
  });

  it("después de lanzar un ataque los eventos cambian de número, y el enlace sigue llevando al suyo", async () => {
    const ds = generateDataset({ seed: 42 });
    const s = new LiveSession({ events: ds.events, attacks: ds.attacks, labeled: true });
    while (s.pos < 340) await s.next();
    s.attack(PLANS.phone);
    while (!s.done) await s.next();
    const farm = s.cases.find((c) => c.event.id === "e01653")!;
    expect(farm.seq).toBeGreaterThan(1653);
    expect(publishedEvent(farm)).toBe(1653);
    const mine = s.cases.filter((c) => c.event.deviceId === "cel-visitante");
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.map(publishedEvent)).toEqual(mine.map(() => null));
    for (const c of s.cases) if (publishedEvent(c) !== null) expect(ds.events[publishedEvent(c)!].id).toBe(c.event.id);
    // Con otra acción ya no es la misma decisión.
    expect(publishedEvent({ ...farm, decision: { ...farm.decision, action: "ALERT" } })).toBeNull();
  });
});
