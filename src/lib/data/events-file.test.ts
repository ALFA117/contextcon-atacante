import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { IsolatedMemory, LocalSharedMemory } from "../agents/memory";
import { compareTable, measure } from "../agents/metrics";
import { runStream } from "../agents/pipeline";
import { EventsFileError, parseEvents, toDataset } from "./events-file";
import { generateDataset } from "./generator";

const example = () => JSON.parse(readFileSync("examples/eventos-ejemplo.json", "utf8")) as Record<string, unknown>[];
const ok = { ts: "2027-01-11T08:00:00Z", userId: "c1", type: "login_ok", ip: "189.1.1.1", country: "MX", city: "CDMX", lat: 19.43, lon: -99.13, deviceId: "dev-a" };

describe("lector de eventos propios (pnpm run:compare --events)", () => {
  it("de punta a punta: un retiro 30 min después de un cambio da alerta; otro 3 h después ya no suma esa señal", async () => {
    const rows = [
      { ...ok, ts: "2027-01-11T08:00:00Z", type: "password_change" },
      { ...ok, ts: "2027-01-11T08:30:00Z", type: "payout", amount: 1000 },
      { ...ok, ts: "2027-01-11T11:00:00Z", type: "payout", amount: 1000 },
    ];
    const { decisions } = await runStream(toDataset(parseEvents(rows).events), new LocalSharedMemory());
    expect(decisions.map((d) => [d.seq, d.action, d.score, d.reasons.map((r) => r.kind).sort()])).toEqual([
      [0, "ALLOW", 1, ["account_change"]],
      [1, "ALERT", 3, ["account_change", "payout_after_change"]],
      [2, "ALLOW", 1, ["account_change"]],
    ]);
  });

  // Escenas de la revisión: lo que no debe abrir la excepción de la tableta familiar.
  const history = (users: string[], ipOf: (i: number) => string) =>
    users.flatMap((userId, i) => Array.from({ length: 6 }, (_, d) => ({ ...ok, ts: `2027-01-0${d + 1}T09:0${i}:00-06:00`, userId, ip: ipOf(i), deviceId: `dev-${userId}` })));
  const decide = async (rows: Record<string, unknown>[]) => (await runStream(toDataset(parseEvents(rows).events), new LocalSharedMemory())).decisions;

  it("una banda que entra a 8 cuentas por un solo proxy, cada 1.5 h, sigue bloqueada (la IP no es la casa de nadie)", async () => {
    const victims = Array.from({ length: 8 }, (_, i) => `v${i}`);
    const farm = victims.flatMap((userId, i) => {
      const at = new Date(Date.parse("2027-01-08T08:00:00-06:00") + i * 90 * 60_000).toISOString();
      const login = { ...ok, ts: at, userId, ip: "187.190.44.21", deviceId: "dev-granja" };
      return i % 3 === 2 ? [login, { ...login, ts: new Date(Date.parse(at) + 7 * 60_000).toISOString(), type: "payout", amount: 7000 }] : [login];
    });
    const decisions = await decide([...history(victims, (i) => `189.60.${i}.10`), ...farm]);
    const payouts = decisions.filter((d) => d.eventType === "payout");
    expect(decisions.find((d) => d.userId === "v2" && d.eventType === "login_ok")?.action).toBe("BLOCK");
    expect(payouts.length === 0 || payouts.every((d) => d.action === "BLOCK")).toBe(true);
  });

  it("cuentas nuevas en un mismo aparato y una sola IP en 40 minutos: alerta, no se dejan pasar sin aviso", async () => {
    const mules = ["m0", "m1", "m2", "m3"].map((userId, i) => ({ ...ok, ts: `2027-01-08T08:${String(i * 13).padStart(2, "0")}:00-06:00`, userId, ip: "187.190.44.21", deviceId: "dev-mula" }));
    const decisions = await decide(mules);
    expect(decisions.filter((d) => d.userId === "m2" || d.userId === "m3").map((d) => d.action)).toEqual(["ALERT", "ALERT"]);
  });

  it("examples/familia-tableta.json: dos familias con una tableta compartida reciben alertas, nunca un bloqueo", async () => {
    const ds = toDataset(parseEvents(JSON.parse(readFileSync("examples/familia-tableta.json", "utf8"))).events);
    for (const memory of [new IsolatedMemory(), new LocalSharedMemory()]) {
      const { decisions } = await runStream(ds, memory);
      expect(decisions.filter((d) => d.action === "BLOCK")).toEqual([]);
    }
    const shared = (await runStream(ds, new LocalSharedMemory())).decisions.filter((d) => d.action === "ALERT");
    // El tercer acceso de cada familia y su retiro: en menos de 2 horas lo ve el vigilante; espaciado, la memoria.
    expect(shared.map((d) => `${d.userId} ${d.eventType} ${d.reasons.map((r) => `${r.kind}+${r.points}`).sort().join(" ")}`)).toEqual([
      "f03 login_ok device_shared+2 new_device+1",
      "f03 payout device_shared+2 new_device+1",
      "g03 login_ok device_farm+2 new_device+1",
      "g03 payout device_farm+2 new_device+1",
    ]);
  });

  it("el archivo de `pnpm data:gen` se lee tal cual y da la misma tabla que la semilla", async () => {
    const ds = generateDataset({ seed: 42 });
    const file = parseEvents(JSON.parse(JSON.stringify(ds, null, 2)));
    expect(JSON.stringify(file.events)).toBe(JSON.stringify(ds.events));
    expect(file.labeled).toBe(true);
    expect(file.attacks).toEqual(ds.attacks.map(({ id, kind, firstSeq, damageSeq }) => ({ id, kind, firstSeq, damageSeq })));
    expect(file.warnings).toEqual([]);

    const mine = toDataset(file.events);
    const truth = { events: file.events, attacks: file.attacks };
    const fromFile = compareTable(measure(truth, await runStream(mine, new IsolatedMemory())), measure(truth, await runStream(mine, new LocalSharedMemory())));
    const fromSeed = compareTable(measure(ds, await runStream(ds, new IsolatedMemory())), measure(ds, await runStream(ds, new LocalSharedMemory())));
    expect(fromFile).toBe(fromSeed);
  });

  it("un arreglo propio, desordenado y sin seq, id ni attackId: se ordena por hora, se numera y la hora pasa a UTC", () => {
    const rows = example();
    const shuffled = [rows[5], rows[19], rows[0], { ...rows[1], id: "evt-77" }, ...rows.slice(2, 5), ...rows.slice(6, 19)];
    const { events, labeled, attacks } = parseEvents(shuffled);
    expect(events.map((e) => e.seq)).toEqual([...rows.keys()]);
    expect(events.map((e) => e.ts)).toEqual(rows.map((r) => new Date(r.ts as string).toISOString()));
    expect(events[0]).toMatchObject({ seq: 0, id: "e00000", ts: "2027-01-11T14:02:00.000Z", userId: "c01", attackId: null });
    expect(events[1].id).toBe("evt-77"); // el id propio se conserva
    expect([labeled, attacks]).toEqual([false, []]);
  });

  it("a la misma hora respeta el orden del archivo, y el monto solo se guarda en los retiros", () => {
    const { events } = parseEvents([
      { ...ok, userId: "b", amount: 99 },
      { ...ok, userId: "a", type: "payout", amount: 500 },
    ]);
    expect(events.map((e) => [e.userId, e.amount])).toEqual([["b", undefined], ["a", 500]]);
  });

  it("explica cada error con el evento y el campo, sin correr nada", () => {
    const bad = [{ ...ok, ts: "2027-01-11 08:00:00" }, { ...ok, ts: "2027-02-30T08:00:00Z" }, { ...ok, lat: undefined }, { ...ok, type: "payout" }, { ...ok, type: "login" }, "hola"];
    expect(() => parseEvents(bad)).toThrow(EventsFileError);
    const message = (() => {
      try {
        parseEvents(bad);
      } catch (e) {
        return (e as Error).message;
      }
    })();
    expect(message).toContain("evento 1 del archivo: ts no vale"); // sin zona horaria
    expect(message).toContain("evento 2 del archivo: ts no vale"); // un día que no existe
    expect(message).toContain("evento 3 del archivo: lat falta");
    expect(message).toContain("evento 4 del archivo: amount falta");
    expect(message).toContain("evento 5 del archivo: type no vale");
    expect(message).toContain("evento 6 del archivo: debe ser un objeto");
    expect(() => parseEvents({ seed: 1 })).toThrow(/arreglo de eventos/);
    expect(() => parseEvents([])).toThrow(/no trae eventos/);
    expect(() => parseEvents(Array.from({ length: 12 }, () => ({ ...ok, lon: 200 })))).toThrow(/y 2 errores más/);
  });

  it("rechaza textos con caracteres de control, para que un archivo ajeno no meta secuencias de escape en la terminal", () => {
    expect(() => parseEvents([{ ...ok, city: "\u001b[31mRojo\u001b[0m" }])).toThrow(/city no vale .*sin caracteres de control/);
    expect(() => parseEvents([{ ...ok, userId: "u001\u0007" }])).toThrow(/userId no vale/);
  });

  it("avisa lo que las reglas no pueden usar bien: IP que no es IPv4 y ningún evento del país de casa", () => {
    expect(parseEvents([{ ...ok, ip: "2001:db8::1" }]).warnings).toEqual(["1 eventos con una IP que no es IPv4: la regla de subred (/24) no los agrupa."]);
    expect(parseEvents([ok], { homeCountry: "ES" }).warnings).toEqual(["Ningún evento es de ES: todos cuentan como extranjeros. Revisa --home o el campo country."]);
  });

  it("el ejemplo del repo: con memoria compartida frena la campaña lenta y el retiro de $45,000; sin ella, no", async () => {
    const { events } = parseEvents(example());
    const ds = toDataset(events);
    const flagged = (r: Awaited<ReturnType<typeof runStream>>) => r.decisions.filter((d) => d.action !== "ALLOW").map((d) => [d.seq, d.action]);
    const shared = await runStream(ds, new LocalSharedMemory());
    const alone = await runStream(ds, new IsolatedMemory());
    expect(flagged(shared)).toEqual([[10, "BLOCK"], [14, "ALERT"], [15, "BLOCK"], [17, "BLOCK"]]);
    expect(flagged(alone)).toEqual([[14, "ALERT"], [17, "BLOCK"]]);
    expect(shared.decisions.find((d) => d.seq === 10)!.reasons.map((r) => r.kind)).toContain("slow_campaign");
    expect(shared.preventedBy.get(11)).toBe(10); // el siguiente intento desde la subred ya no ocurre
    expect([events[15].amount, shared.prevented.has(15), alone.prevented.has(15)]).toEqual([45_000, true, false]);
  });
});
