import { describe, expect, it } from "vitest";
import type { AuthEvent, Dataset, EventType } from "../data/types";
import { generateDataset } from "../data/generator";
import { attacksOf, parseEvents } from "../data/events-file";
import { Meko } from "../meko";
import { Investigator, score } from "./investigator";
import { IsolatedMemory, LocalSharedMemory, MekoMemory } from "./memory";
import { decisionsTable, measure } from "./metrics";
import { runStream } from "./pipeline";
import { confirmPatterns, LocalPlaybook } from "./playbook";
import type { Decision, Signal, SignalKind } from "./types";
import { DeviceWatcher, LoginWatcher, type Watcher } from "./watchers";

// Umbrales y reglas que las semillas publicadas no ejercitan. Salieron de una prueba de mutación (25-dic-2026): se rompió el
// código a propósito de 149 formas y estas pruebas atrapan casi todas las que nadie notaba.

const T0 = Date.UTC(2027, 0, 4, 12), H = 60, D = 24 * H;
const CITY = { CDMX: { country: "MX", lat: 19.43, lon: -99.13 }, Monterrey: { country: "MX", lat: 25.69, lon: -100.32 }, Madrid: { country: "ES", lat: 40.42, lon: -3.7 }, Ámsterdam: { country: "NL", lat: 52.37, lon: 4.9 } } as const;
type Over = Partial<AuthEvent> & { city?: keyof typeof CITY };
let seq = 0;
const ev = (min: number, over: Over = {}): AuthEvent => { const city = over.city ?? "CDMX"; return { seq: seq++, id: `e${seq}`, ts: new Date(T0 + min * 60_000).toISOString(), userId: "u1", type: "login_ok" as EventType, ip: "189.1.1.1", deviceId: "dev-a", attackId: null, ...CITY[city], ...over, city }; };
const kinds = (w: Watcher, e: AuthEvent): SignalKind[] => w.observe(e).map((s) => s.kind);
const flow = (events: AuthEvent[]): Dataset => ({ seed: 0, generatedAt: "", users: 0, attacks: [], events: [...events].sort((a, b) => a.ts.localeCompare(b.ts)).map((e, i) => ({ ...e, seq: i })) });
const sig = (kind: SignalKind, over: Partial<Signal> = {}): Signal => ({ id: `x${seq++}`, kind, severity: 1, agent: "vigilante-login", seq: 1, ts: new Date(T0).toISOString(), userId: "u1", entities: ["user:u1"], text: "", ...over });
/** Accesos de una cuenta en `days` días distintos antes de T0, con su aparato propio y desde su IP. */
const live = (w: Watcher, userId: string, ip: string, days: number, perDay = 1) => { for (let d = days; d > 0; d--) for (let k = 0; k < perDay; k++) w.observe(ev(-d * D + k, { userId, ip, deviceId: `dev-${userId}` })); };

describe("umbrales del vigilante de inicios de sesión", () => {
  it("fuerza bruta: a los 10 min exactos todavía cuenta, y es por IP", () => {
    const w = new LoginWatcher();
    [0, 1, 2, 3].forEach((m, i) => w.observe(ev(m, { type: "login_fail", userId: `u${i}`, ip: "189.9.9.9" })));
    expect(kinds(w, ev(10, { type: "login_fail", userId: "u9", ip: "189.9.9.9" }))).toEqual(["ip_bruteforce"]);
    const other = new LoginWatcher();
    for (let i = 0; i < 8; i++) expect(kinds(other, ev(i, { type: "login_fail", userId: `u${i}`, ip: `189.9.9.${i}` }))).toEqual([]);
  });
  it("la fuerza bruta avisa una sola vez y seguir intentando no alarga la marca de 2 horas", () => {
    const w = new LoginWatcher();
    for (let i = 0; i < 5; i++) w.observe(ev(i, { type: "login_fail", userId: `u${i}`, ip: "189.9.9.9" }));
    expect(kinds(w, ev(5, { type: "login_fail", userId: "u6", ip: "189.9.9.9" }))).toEqual(["ip_known_bad"]);
  });
  it("viaje imposible: los límites son 500 km y 900 km/h", () => {
    const trip = (min: number, city: keyof typeof CITY) => { const w = new LoginWatcher(); w.observe(ev(0)); return kinds(w, ev(min, { city })).includes("impossible_travel"); };
    expect(trip(30, "Monterrey")).toBe(true); // unos 706 km
    expect(trip(9.5 * H, "Madrid")).toBe(true); // unos 954 km/h
    expect(trip(10.5 * H, "Madrid")).toBe(false); // unos 863 km/h
    const near = (lat: number) => { const w = new LoginWatcher(); w.observe(ev(0)); return kinds(w, { ...ev(0), lat, lon: -99.13 }).includes("impossible_travel"); };
    expect(near(19.43 + 4.4)).toBe(false); // unos 489 km, a la misma hora
    expect(near(19.43 + 5)).toBe(true); // unos 556 km
  });
});

describe("casa y familia: lo que baja una granja de bloqueo a alerta", () => {
  const points = (w: DeviceWatcher, min: number, over: Over) => w.observe(ev(min, over)).find((s) => s.kind === "device_shared")?.severity;
  const share = (days: number[], ips = ["189.4.4.4", "189.4.4.4", "189.4.4.4"], perDay = 3) => {
    const w = new DeviceWatcher();
    ["u1", "u2", "u3"].forEach((u, i) => live(w, u, ips[i], days[i], perDay));
    w.observe(ev(0, { userId: "u1", deviceId: "dev-x", ip: ips[0] })); w.observe(ev(10, { userId: "u2", deviceId: "dev-x", ip: ips[1] }));
    return points(w, 20, { userId: "u3", deviceId: "dev-x", ip: ips[2] });
  };
  it("hacen falta 3 días distintos: con 3 es casa, con 2 no", () => {
    expect(share([3, 3, 3])).toBe(2);
    expect(share([2, 2, 2])).toBe(3);
  });
  it("basta una cuenta que no esté en su casa para que valga 3", () => expect(share([3, 3, 2])).toBe(3));
  it("el mismo aparato desde tres casas distintas no es la tableta de una familia", () => expect(share([3, 3, 3], ["189.4.4.4", "189.5.5.5", "189.6.6.6"])).toBe(3));
  it("una cuenta en aprendizaje (6 accesos o menos) no tiene casa todavía", () => expect(share([3, 3, 3], undefined, 1)).toBe(3));
  it("entrar muchos días con un aparato que no es habitual no vuelve casa a esa IP", () => {
    const w = new DeviceWatcher();
    live(w, "u1", "189.4.4.4", 12);
    for (let d = 5; d > 0; d--) w.observe(ev(-d * D + H, { deviceId: "dev-intruso", ip: "187.190.44.21" }));
    expect(w.observe(ev(0, { deviceId: "dev-x", ip: "187.190.44.21" }))[0]).toMatchObject({ kind: "new_device", homeIp: false });
  });
  it("el aparato que entra no cuenta como prueba de su propia casa", () => {
    const w = new DeviceWatcher();
    for (let d = 9; d > 0; d--) for (const u of ["u1", "u2", "u3"]) w.observe(ev(-d * D + Number(u[1]) * 3 * H, { userId: u, deviceId: "dev-x", ip: "187.190.44.21" }));
    w.observe(ev(0, { userId: "u1", deviceId: "dev-x", ip: "187.190.44.21" })); w.observe(ev(5, { userId: "u2", deviceId: "dev-x", ip: "187.190.44.21" }));
    expect(points(w, 10, { userId: "u3", deviceId: "dev-x", ip: "187.190.44.21" })).toBe(3);
  });
  it("compartir un aparato entre solo 2 cuentas ya le quita valor como prueba de casa", () => {
    const w = new DeviceWatcher();
    for (let d = 9; d > 0; d--) [["u1", "dev-m"], ["u2", "dev-m"], ["u3", "dev-n"], ["u4", "dev-n"]].forEach(([userId, deviceId], i) => w.observe(ev(-d * D + i * 10, { userId, deviceId, ip: "187.190.44.21" })));
    w.observe(ev(0, { userId: "u1", deviceId: "dev-x", ip: "187.190.44.21" })); w.observe(ev(5, { userId: "u2", deviceId: "dev-x", ip: "187.190.44.21" }));
    expect(points(w, 10, { userId: "u3", deviceId: "dev-x", ip: "187.190.44.21" })).toBe(3);
  });
  it("aparato compartido: a las 2 h exactas todavía cuenta", () => {
    const w = new DeviceWatcher();
    w.observe(ev(0, { userId: "u1", deviceId: "dev-x" })); w.observe(ev(30, { userId: "u2", deviceId: "dev-x" }));
    expect(points(w, 2 * H, { userId: "u3", deviceId: "dev-x" })).toBe(3);
  });
  it("Investigador: una sola cuenta fuera de casa vuelve granja a la «familia» recordada", () => {
    const e = ev(H, { userId: "u1", ip: "189.5.5.5" });
    const farm = ["u1", "u7", "u8"].map((userId, i) => sig("new_device", { userId, entities: [`user:${userId}`, "device:dev-a"], ip: "189.5.5.5", homeIp: i > 0 }));
    expect(score([], farm, e).reasons.find((r) => r.kind === "device_farm")?.points).toBe(3);
  });
});

describe("Investigador", () => {
  it("la evidencia de una cuenta vale hasta las 24 h exactas", () => {
    expect(score([], [sig("account_change")], ev(24 * H)).score).toBe(1);
    expect(score([], [sig("account_change")], ev(24 * H + 1)).score).toBe(0);
  });
  it("un cambio de correo o de MFA consulta la memoria aunque no traiga señal propia", async () => {
    const m = new LocalSharedMemory(); await m.write(sig("impossible_travel", { severity: 3 }));
    for (const type of ["mfa_change", "email_change", "password_change", "payout"] as const) expect(await new Investigator(m).investigate(ev(H, { type }), [])).toMatchObject({ action: "ALERT", memoryHits: 1 });
  });
  it("las pistas de memoria son solo las anteriores a este evento", async () => {
    const ds = flow([...Array.from({ length: 6 }, (_, i) => ev(i * D)), ev(6 * D, { deviceId: "dev-z" })]);
    expect((await runStream(ds, new LocalSharedMemory())).decisions).toMatchObject([{ seq: 6, score: 1, memoryHits: 0 }]);
  });
});

describe("flujo", () => {
  const brute = (ip = "45.83.1.1", city: keyof typeof CITY = "Ámsterdam") => [0, 1, 2, 3, 4].map((i) => ev(i, { type: "login_fail", userId: `v${i}`, ip, city }));
  it("la fuerza bruta de una IP bloquea esa IP y no a sus vecinas de la /24", async () => {
    const r = await runStream(flow([...brute(), ev(9, { userId: "vecino", ip: "45.83.1.77" })]), new LocalSharedMemory());
    expect([...r.prevented]).toEqual([4]);
  });
  it("un patrón recordado por el aparato no bloquea la subred, solo la IP", async () => {
    const book = new LocalPlaybook([{ kind: "device_farm", entity: "device:dev-malo", week: "semana 1", seq: 1, text: "" }]);
    const r = await runStream(flow([ev(0, { type: "login_fail", deviceId: "dev-malo", ip: "45.83.1.1", city: "Ámsterdam" }), ev(1, { userId: "vecino", ip: "45.83.1.77", city: "Ámsterdam" })]), new LocalSharedMemory(), { playbook: book });
    expect([...r.prevented]).toEqual([0]);
  });
  it("homeCountry llega a los vigilantes (--home ES)", async () => {
    const ds = flow([ev(0, { city: "Madrid", ip: "88.1.1.1" }), ev(1, { userId: "u2" })]);
    expect((await runStream(ds, new IsolatedMemory(), { homeCountry: "ES" })).signals.map((s) => [s.userId, s.kind])).toEqual([["u2", "foreign_login"]]);
  });
  it("windowMs llega a los tres vigilantes: el control de «los 3 días» depende de eso", async () => {
    const day = 24 * 3600_000;
    const login = [...brute("189.9.9.9", "CDMX"), ev(5 * H, { userId: "z", ip: "189.9.9.9" })];
    const device = ["u1", "u2", "u3"].map((userId, i) => ev(i * 90, { userId, deviceId: "dev-x" }));
    const has = async (evs: AuthEvent[], kind: SignalKind, windowMs?: number) => (await runStream(flow(evs), new IsolatedMemory(), { windowMs })).signals.some((s) => s.kind === kind);
    expect([await has(login, "ip_known_bad"), await has(login, "ip_known_bad", day)]).toEqual([false, true]);
    expect([await has(device, "device_shared"), await has(device, "device_shared", day)]).toEqual([false, true]);
    const pay = [ev(0, { type: "password_change" }), ev(40, { type: "payout", amount: 1 })];
    expect([await has(pay, "payout_after_change", 30 * 60_000), await has(pay, "payout_after_change")]).toEqual([false, true]);
  });
  it("limit y onDecision", async () => {
    const seen: Decision[] = [];
    const r = await runStream(flow(brute()), new LocalSharedMemory(), { limit: 2, onDecision: (d) => seen.push(d) });
    expect(r.signals).toHaveLength(2); expect(seen).toEqual(r.decisions); expect(seen).toHaveLength(2);
  });
});

describe("aprendizaje: solo un BLOCK confirma un patrón", () => {
  const ds = flow([ev(0), ev(1)]);
  const d = (s: number, action: Decision["action"], kind: Decision["reasons"][number]["kind"]): Decision => ({ seq: s, eventId: "", userId: "u1", eventType: "login_ok", action, score: 4, memoryHits: 0, reasons: [{ kind, points: 3, agent: "investigador", fromSeq: s, detail: "" }] });
  it("una alerta no enseña nada", () => expect(confirmPatterns(ds, { decisions: [d(0, "ALERT", "device_farm")] }, "s1")).toEqual([]));
  it("se queda con la primera confirmación y la fuerza bruta se aprende por IP, no por subred", () => {
    expect(confirmPatterns(ds, { decisions: [d(0, "BLOCK", "ip_bruteforce"), d(1, "BLOCK", "ip_bruteforce")] }, "s1")).toMatchObject([{ entity: "ip:189.1.1.1", seq: 0 }]);
  });
});

describe("memorias", () => {
  class Fake extends Meko { args: Record<string, unknown>[] = []; constructor(private hits: unknown[]) { super("http://falso", "k", "p"); } protected override async request(name: string, a: Record<string, unknown>) { this.args.push(a); return { content: [{ type: "text" as const, text: JSON.stringify(name === "conversation_create" ? { id: "c" } : { results: this.hits }) }] } as never; } }
  const hit = (s: unknown) => ({ id: "m", memory: "", metadata: { signal: typeof s === "number" ? s : JSON.stringify(s) } });
  it("no devuelve señales del futuro ni de otras entidades, aunque Meko las mande por parecido", async () => {
    const mine = sig("new_device", { seq: 5 });
    const meko = new Fake([hit(mine), hit(sig("new_device", { seq: 9 })), hit(sig("new_device", { seq: 5, userId: "otra", entities: ["user:otra"] })), hit(7)]);
    const m = await MekoMemory.open(meko, "x");
    expect(await m.recall(["user:u1"], 5)).toEqual([mine]);
    expect(m.stats()).toMatchObject({ reads: 1, hits: 1 });
    expect(meko.args.at(-1)).toMatchObject({ limit: 40 });
    const l = new LocalSharedMemory(); await l.write(mine); await l.write(sig("new_device", { seq: 9 }));
    expect(await l.recall(["user:u1"], 5)).toEqual([mine]); expect(l.stats().hits).toBe(1);
  });
});

describe("métricas y archivo de eventos", () => {
  it("measure se niega a medir si los eventos no están numerados desde 0", async () => {
    const ds = generateDataset({ seed: 42 }); const run = await runStream(ds, new LocalSharedMemory());
    expect(() => measure({ ...ds, events: ds.events.slice(1) }, run)).toThrow(/no está en su lugar/);
  });
  it("tabla sin etiquetas: alertas y retiros detenidos", async () => {
    const ds = flow([ev(0), ev(1, { type: "payout", amount: 700 }), ev(2, { type: "payout", amount: 300 })]);
    const r = { ...(await runStream(ds, new IsolatedMemory())), prevented: new Set([1]), decisions: [{ action: "ALERT" }, { action: "ALLOW" }, { action: "ALLOW" }] as Decision[] };
    const t = decisionsTable(ds.events, r, r);
    expect(t).toMatch(/\| Alertas \| 1 \| 1 \|/); expect(t).toMatch(/\| Retiros detenidos \| 1 \(/);
  });
  it("límites del lector de eventos", () => {
    const base = { ts: "2027-01-04T12:00:00Z", userId: "u", type: "payout", ip: "1.1.1.1", country: "mx", city: "c", lat: 90, lon: -180, deviceId: "d", amount: 0, attackId: null };
    expect(parseEvents([base]).events[0]).toMatchObject({ country: "MX", attackId: null, amount: 0 });
    expect(parseEvents([{ ...base, attackId: "" }])).toMatchObject({ labeled: false, attacks: [] });
    expect(() => parseEvents([{ ...base, attackId: 7 }])).toThrow(/attackId/);
    expect(() => parseEvents([{ ...base, userId: "  " }])).toThrow(/userId/);
    expect(() => parseEvents([{ ...base, ts: "2027-02-30T12:00:00Z" }])).toThrow(/ts/);
    expect(attacksOf([{ ...ev(0), attackId: "A1-raro" }])[0].kind).toBe("A1-raro");
  });
});
