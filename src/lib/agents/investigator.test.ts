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

  describe("granja o tableta familiar", () => {
    const farmFrom = (ips: (string | undefined)[], homeIp: boolean | undefined = true) =>
      ["u7", "u8", "u9"].map((userId, i) => sig("new_device", 2, { userId, entities: [`user:${userId}`, "device:dev-a"], ip: ips[i], homeIp: ips[i] ? homeIp : undefined }));
    const today = (over: Partial<Signal> = {}) => sig("new_device", 60, { entities: ["user:u1", "device:dev-a"], ip: "189.5.5.5", homeIp: true, ...over });
    const shared = (severity: 2 | 3, device = "dev-a") => sig("device_shared", 60, { severity, agent: "vigilante-dispositivos", entities: [`device:${device}`, "user:u1"], ip: "189.5.5.5" });
    const login = event({ type: "login_ok", ip: "189.5.5.5" });
    const farmReason = (r: ReturnType<typeof score>) => r.reasons.find((x) => x.kind === "device_farm");

    it("desde varias IP es una granja: +3 y bloqueo", () => {
      const r = score([today()], farmFrom(["189.1.1.1", "189.2.2.2", "189.3.3.3"]), login);
      expect(farmReason(r)?.points).toBe(3);
      expect(r.score).toBeGreaterThanOrEqual(BLOCK_AT);
    });

    it("siempre desde la IP de casa de cada cuenta puede ser una familia: +2, alerta y no congelamiento", () => {
      const r = score([today()], farmFrom(["189.5.5.5", "189.5.5.5", "189.5.5.5"]), login);
      expect(farmReason(r)).toMatchObject({ points: 2, entity: "device:dev-a" });
      expect(r.score).toBe(ALERT_AT);
    });

    it("una sola IP que no era la casa de las cuentas (un proxy) sigue siendo granja: +3", () => {
      const r = score([today({ homeIp: false })], farmFrom(["189.5.5.5", "189.5.5.5", "189.5.5.5"], false), login);
      expect(farmReason(r)?.points).toBe(3);
      expect(r.score).toBeGreaterThanOrEqual(BLOCK_AT);
    });

    it("la memoria recuerda más de 5 cuentas con ese aparato: ya no es una familia, aunque todas entraran desde su casa", () => {
      const many = ["u5", "u6", "u7", "u8", "u9"].map((userId) => sig("new_device", 2, { userId, entities: [`user:${userId}`, "device:dev-a"], ip: "189.5.5.5", homeIp: true }));
      expect(farmReason(score([today()], many.slice(1), login))?.points).toBe(2); // 5 con la de hoy
      expect(farmReason(score([today()], many, login))?.points).toBe(3); // 6
    });

    it("la familia que el vigilante ya contó en su ventana no se cuenta dos veces", () => {
      const r = score([today(), shared(2)], farmFrom(["189.5.5.5", "189.5.5.5", "189.5.5.5"]), login);
      expect(farmReason(r)).toBeUndefined();
      expect(r.score).toBe(ALERT_AT);
    });

    it("si el vigilante vio ese aparato desde varias IP (3 puntos), la granja vale 3", () => {
      const r = score([today(), shared(3)], farmFrom(["189.5.5.5", "189.5.5.5", "189.5.5.5"]), login);
      expect(farmReason(r)?.points).toBe(3);
    });

    it("la tableta fuera de casa vuelve a sumar 3: con la granja recordada y con el aviso del vigilante", () => {
      const family = farmFrom(["189.5.5.5", "189.5.5.5", "189.5.5.5"]);
      const abroad = event({ type: "payout", ip: "185.220.1.9", country: "RU" });
      const farm = score([], family, abroad);
      expect(farmReason(farm)?.points).toBe(3);
      const own = sig("device_shared", 59, { severity: 2, agent: "vigilante-dispositivos", entities: ["device:dev-a", "user:u1"], ip: "189.5.5.5" });
      const watched = score([], [own], abroad).reasons.find((r) => r.kind === "device_shared");
      expect(watched?.points).toBe(3);
      expect(watched?.detail).toContain("desde otra IP (185.220.1.9)");
      // La misma cuenta en la calle con su propio teléfono no es la tableta: se queda en 2.
      expect(score([], [own], event({ ip: "187.1.2.3", deviceId: "dev-telefono" })).score).toBe(2);
    });

    it("dos tabletas de la misma casa el mismo día son una sola sospecha: alerta, no bloqueo", () => {
      const r = score([today(), shared(2, "dev-otro")], farmFrom(["189.5.5.5", "189.5.5.5", "189.5.5.5"]), login);
      expect(farmReason(r)).toBeUndefined();
      expect(r.score).toBe(ALERT_AT);
    });

    it("el aviso de otro aparato no le quita sus 3 puntos a una granja", () => {
      const r = score([today({ homeIp: false }), shared(2, "dev-otro")], farmFrom(["189.5.5.5", "189.5.5.5", "189.5.5.5"], false), login);
      expect(farmReason(r)?.points).toBe(3);
      expect(r.score).toBeGreaterThanOrEqual(BLOCK_AT);
    });

    it("el aviso más reciente de otra tableta en casa no tapa el de la que aparece desde otra IP", () => {
      const at189 = (device: string, h: number, seq: number) => sig("device_shared", h, { seq, severity: 2, agent: "vigilante-dispositivos", entities: [`device:${device}`, "user:u1"], ip: "189.5.5.5" });
      const r = score([], [at189("dev-a", 56, 40), at189("dev-otro", 58, 50)], event({ ip: "187.1.2.3" }));
      expect(r.reasons).toMatchObject([{ kind: "device_shared", points: 3, fromSeq: 40 }]);
    });

    it("las señales grabadas antes del campo ip (sin IP) siguen la regla de siempre", () => {
      const r = score([today({ ip: undefined })], farmFrom([undefined, undefined, undefined]), login);
      expect(farmReason(r)?.points).toBe(3);
      const mixed = score([today()], farmFrom(["189.5.5.5", undefined, "189.5.5.5"]), login);
      expect(farmReason(mixed)?.points).toBe(3);
    });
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
