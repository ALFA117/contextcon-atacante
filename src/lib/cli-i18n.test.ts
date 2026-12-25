import { parseArgs } from "node:util";
import { describe, expect, it } from "vitest";
import { IsolatedMemory, LocalSharedMemory, MekoMemory } from "./agents/memory";
import { compareTable, decisionsTable, measure } from "./agents/metrics";
import { runStream } from "./agents/pipeline";
import { argsError, CLI, cliLang } from "./cli-i18n";
import { EventsFileError, parseEvents } from "./data/events-file";
import { generateDataset } from "./data/generator";
import type { Meko } from "./meko";

const ok = { ts: "2027-01-11T08:00:00Z", userId: "c1", type: "login_ok", ip: "189.1.1.1", country: "MX", city: "CDMX", lat: 19.43, lon: -99.13, deviceId: "dev-a" };
const SPANISH = /[áéíóúñ¿¡«»]|\b(de|el|la|los|las|un|una|que|con|sin|en|del|debe|eventos?|semilla|alertas?)\b/i;
const numbers = (s: string) => s.match(/\d[\d,.]*/g);

describe("textos de la terminal (inglés; con --es, español)", () => {
  it("el inglés es el idioma por defecto y --es lo cambia, vaya donde vaya", () => {
    expect([cliLang([]), cliLang(["42"]), cliLang(["42", "--es"]), cliLang(["--es", "42"])]).toEqual(["en", "en", "es", "es"]);
  });

  it("cada memoria tiene su nombre en inglés", () => {
    for (const memory of [new IsolatedMemory(), new LocalSharedMemory(), new MekoMemory({} as Meko, "corrida")]) {
      expect(CLI.es.runLabel(memory.label)).toBe(memory.label);
      expect(CLI.en.runLabel(memory.label)).not.toBe(memory.label);
      expect(CLI.en.runLabel(memory.label)).not.toMatch(SPANISH);
    }
  });

  it("las tablas en inglés traen las mismas cifras que en español, sin español; sin idioma, salen en español como en results/", async () => {
    for (const seed of [42, 1337]) {
      const ds = generateDataset({ seed });
      const [a, b] = [await runStream(ds, new IsolatedMemory()), await runStream(ds, new LocalSharedMemory())];
      const metrics = [measure(ds, a), measure(ds, b)] as const;
      for (const table of [(l?: "es" | "en") => compareTable(...metrics, l), (l?: "es" | "en") => decisionsTable(ds.events, a, b, l)]) {
        expect(table()).toBe(table("es"));
        expect(numbers(table("en"))).toEqual(numbers(table("es")));
        expect(table("en")).not.toMatch(SPANISH);
      }
    }
  });

  it("los errores de opciones salen en el idioma de la terminal, no con el texto de Node", () => {
    const error = (args: string[], allowPositionals = true) => {
      try {
        parseArgs({ args, options: { events: { type: "string" }, limit: { type: "string" }, es: { type: "boolean" } }, allowPositionals });
      } catch (e) {
        return [argsError(e, "en"), argsError(e, "es")];
      }
    };
    const both = (f: (c: typeof CLI.es) => string) => [f(CLI.en), f(CLI.es)];
    expect(error(["--events", "--es"])).toEqual(both((c) => c.compare.eventsPath));
    expect(error(["--events"])).toEqual(both((c) => c.compare.eventsPath));
    expect(error(["--foo=3"])).toEqual(["Unknown option --foo.", "No existe la opción --foo."]);
    expect(error(["-x"])).toEqual(both((c) => c.args.unknown("-x")));
    expect(error(["--limit", "-1"])).toEqual(both((c) => c.args.needsValue("--limit")));
    expect(error(["--es=1"])).toEqual(both((c) => c.args.noValue("--es")));
    expect(error(["it's"], false)).toEqual(both((c) => c.args.unexpected("it's")));
    expect(argsError(new Error("otra cosa"), "es")).toBe("otra cosa");
  });

  it("los errores de --events salen completos en los dos idiomas", () => {
    const bad = [{ ...ok, ts: "2027-01-11 08:00:00" }, { ...ok, lat: undefined }, { ...ok, type: "payout" }, { ...ok, type: "login" }, { ...ok, ip: "185.220.999.1" }, "x", ...Array.from({ length: 6 }, () => ({ ...ok, lon: 200, id: {} }))];
    for (const file of [bad, [], { seed: 1 }]) {
      const error = (() => {
        try {
          parseEvents(file);
        } catch (e) {
          return e as EventsFileError;
        }
      })()!;
      expect(error).toBeInstanceOf(EventsFileError);
      expect(error.in("es")).toBe(error.message);
      expect(error.in("en")).not.toMatch(SPANISH);
      expect(error.in("en").split("\n")).toHaveLength(error.message.split("\n").length);
    }
    expect(() => parseEvents(bad)).toThrow(/evento 2 del archivo: lat falta/);
  });

  it("los avisos de --events también", () => {
    const { warnings, warningsIn } = parseEvents(
      [{ ...ok, ip: "2001:db8::1" }, { ...ok, id: "a" }, { ...ok, id: "a" }, { ...ok, id: "a", userId: "C1 " }, { ...ok, deviceId: "DEV-A" }],
      { homeCountry: "ES" },
    );
    expect(warnings).toHaveLength(7);
    expect(warningsIn("es")).toEqual(warnings);
    expect(warningsIn("en")).toHaveLength(7);
    expect(warningsIn("en").map(numbers)).toEqual(warnings.map(numbers));
    for (const w of warningsIn("en")) expect(w).not.toMatch(SPANISH);
  });
});
