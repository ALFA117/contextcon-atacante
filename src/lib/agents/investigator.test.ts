import { describe, expect, it } from "vitest";
import type { AuthEvent } from "../data/types";
import { ALERT_AT, BLOCK_AT } from "./constants";
import { score } from "./investigator";
import type { Signal, SignalKind } from "./types";

const at = (h: number) => new Date(Date.UTC(2027, 0, 4, h)).toISOString();
const event = (over: Partial<AuthEvent> = {}): AuthEvent => ({ seq: 100, id: "e", ts: at(60), userId: "u1", type: "payout", ip: "189.1.1.1", country: "MX", city: "CDMX", lat: 19, lon: -99, deviceId: "dev-a", amount: 500, attackId: null, ...over });
let n = 0;
const sig = (kind: SignalKind, h: number, over: Partial<Signal> = {}): Signal => ({ id: `s${n++}`, kind, severity: 1, agent: "vigilante-login", seq: n, ts: at(h), userId: "u1", entities: ["user:u1"], text: "", ...over });

describe("reglas del Investigador", () => {
  it("no culpa a la víctima por un intento fallido desde el extranjero", () => {
    const stranger = sig("foreign_fail", 59, { entities: ["ip:185.220.1.9", "subnet:185.220.1", "user:u1"] });
    expect(score([], [stranger], event()).score).toBe(0);
    expect(score([], [stranger], event({ ip: "185.220.1.77" })).score).toBe(1); // desde esa subred sí cuenta
  });

  it("lo que hizo una cuenta deja de pesar a las 24 h", () => {
    expect(score([], [sig("account_change", 37)], event()).score).toBe(1);
    expect(score([], [sig("account_change", 35)], event()).score).toBe(0);
  });

  it("la infraestructura del atacante no caduca: una granja de hace 2 días sigue contando", () => {
    const farm = ["u7", "u8", "u9"].map((userId) => sig("new_device", 2, { userId, entities: [`user:${userId}`, "device:dev-a"] }));
    const r = score([sig("new_device", 60, { entities: ["user:u1", "device:dev-a"] })], farm, event({ type: "login_ok" }));
    expect(r.reasons.map((x) => x.kind)).toContain("device_farm");
    expect(r.score).toBeGreaterThanOrEqual(BLOCK_AT);
  });

  it("el retiro tras un cambio solo pesa en su propio retiro, no en otro horas después", () => {
    const change = sig("account_change", 50, { seq: 10 });
    const quick = sig("payout_after_change", 51, { seq: 20, severity: 2 });
    expect(score([quick], [change], event({ seq: 20, ts: at(51) })).score).toBe(3);
    const later = score([], [change, quick], event({ seq: 30, ts: at(59) }));
    expect(later.score).toBe(1);
    expect(later.reasons.map((r) => r.kind)).toEqual(["account_change"]);
  });

  it("repetir la misma señal no infla el puntaje", () => {
    expect(score([], [sig("account_change", 58), sig("account_change", 59)], event()).score).toBe(1);
  });

  it("un patrón de otra semana avisa, pero solo bloquea con una señal de hoy", () => {
    const known = { kind: "device_farm" as const, entity: "device:dev-a", week: "semana 1", seq: 1, text: "" };
    expect(score([], [], event(), known).score).toBe(ALERT_AT);
    expect(score([sig("new_device", 60)], [], event(), known).score).toBe(BLOCK_AT);
  });
});
