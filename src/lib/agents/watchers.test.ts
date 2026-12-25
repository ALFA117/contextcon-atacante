import { describe, expect, it } from "vitest";
import type { AuthEvent } from "../data/types";
import type { SignalKind } from "./types";
import { BehaviorWatcher, DeviceWatcher, LoginWatcher, type Watcher } from "./watchers";

// Eventos armados a mano, con minutos desde una hora fija. Fijan los umbrales que sostienen las cifras publicadas.
const T0 = Date.UTC(2027, 0, 4, 12);
const CITY = {
  CDMX: { country: "MX", lat: 19.43, lon: -99.13 },
  Guadalajara: { country: "MX", lat: 20.67, lon: -103.35 },
  Puebla: { country: "MX", lat: 19.04, lon: -98.21 },
  Madrid: { country: "ES", lat: 40.42, lon: -3.7 },
  Moscú: { country: "RU", lat: 55.76, lon: 37.62 },
} as const;

let seq = 0;
function ev(min: number, over: Partial<AuthEvent> & { city?: keyof typeof CITY } = {}): AuthEvent {
  const city = over.city ?? "CDMX";
  return { seq: seq++, id: `e${seq}`, ts: new Date(T0 + min * 60_000).toISOString(), userId: "u1", type: "login_ok", ip: "189.1.1.1", deviceId: "dev-a", attackId: null, ...CITY[city], ...over, city };
}
const kinds = (w: Watcher, e: AuthEvent): SignalKind[] => w.observe(e).map((s) => s.kind);
const H = 60; // minutos

describe("vigilante de inicios de sesión", () => {
  it("fuerza bruta: 5 cuentas distintas desde una IP en 10 minutos; 4 no bastan", () => {
    const w = new LoginWatcher();
    for (let i = 1; i <= 4; i++) expect(kinds(w, ev(i - 1, { type: "login_fail", userId: `u${i}`, ip: "189.9.9.9" }))).not.toContain("ip_bruteforce");
    const [s] = w.observe(ev(4, { type: "login_fail", userId: "u5", ip: "189.9.9.9" }));
    expect(s).toMatchObject({ kind: "ip_bruteforce", severity: 3, entities: ["ip:189.9.9.9", "subnet:189.9.9"] }); // sin la cuenta: la víctima no es sospechosa
  });

  it("fuerza bruta: 5 cuentas repartidas en más de 10 minutos no cuentan", () => {
    const w = new LoginWatcher();
    for (const [i, min] of [0, 1, 2, 3, 10.5].entries()) expect(kinds(w, ev(min, { type: "login_fail", userId: `u${i + 1}`, ip: "189.9.9.9" }))).not.toContain("ip_bruteforce");
  });

  it("viaje imposible: más de 500 km a más de 900 km/h", () => {
    const w = new LoginWatcher();
    w.observe(ev(0, { userId: "u1" }));
    expect(kinds(w, ev(8 * H, { userId: "u1", city: "Madrid", ip: "88.1.1.1" }))).toContain("impossible_travel"); // unos 9,060 km en 8 h
    w.observe(ev(0, { userId: "u2" }));
    expect(kinds(w, ev(60, { userId: "u2", city: "Moscú", ip: "95.1.1.1" }))).toContain("impossible_travel");
  });

  it("el viajero a Madrid no es viaje imposible: 22 h de vuelo; tampoco un salto corto", () => {
    const w = new LoginWatcher();
    w.observe(ev(0, { userId: "u8", city: "Guadalajara" }));
    expect(kinds(w, ev(22.3 * H, { userId: "u8", city: "Madrid", ip: "88.1.1.1" }))).toEqual(["foreign_login"]); // unos 417 km/h
    w.observe(ev(0, { userId: "u3" }));
    expect(kinds(w, ev(11 * H, { userId: "u3", city: "Madrid", ip: "88.1.1.2" }))).toEqual(["foreign_login"]); // unos 824 km/h
    w.observe(ev(0, { userId: "u4" }));
    expect(kinds(w, ev(5, { userId: "u4", city: "Puebla" }))).toEqual([]); // rápido, pero a menos de 500 km
  });

  it("ip_known_bad: una IP que hizo fuerza bruta queda marcada 2 horas", () => {
    const w = new LoginWatcher();
    for (let i = 1; i <= 5; i++) w.observe(ev(i - 1, { type: "login_fail", userId: `u${i}`, ip: "189.9.9.9" }));
    const [s] = w.observe(ev(5, { userId: "u6", ip: "189.9.9.9" }));
    expect(s).toMatchObject({ kind: "ip_known_bad", severity: 3, entities: ["ip:189.9.9.9", "subnet:189.9.9", "user:u6"] });
    expect(kinds(w, ev(4 + 2 * H, { userId: "u7", ip: "189.9.9.9" }))).toContain("ip_known_bad"); // justo a las 2 h
    expect(kinds(w, ev(4 + 2 * H + 1, { userId: "u8", ip: "189.9.9.9" }))).not.toContain("ip_known_bad");
  });

  it("intentos y accesos desde fuera de México suman 1 punto; desde México, nada", () => {
    const w = new LoginWatcher();
    expect(w.observe(ev(0, { type: "login_fail", city: "Madrid", ip: "88.1.1.1" }))).toMatchObject([{ kind: "foreign_fail", severity: 1, entities: ["ip:88.1.1.1", "subnet:88.1.1", "user:u1"] }]);
    expect(w.observe(ev(1, { city: "Madrid", ip: "88.1.1.1" }))).toMatchObject([{ kind: "foreign_login", severity: 1 }]);
    expect(kinds(w, ev(2, { type: "login_fail", userId: "u2" }))).toEqual([]);
  });

  it("con otro país de casa (eventos propios, --home ES), lo extranjero es lo que no viene de ese país", () => {
    const w = new LoginWatcher(undefined, "ES");
    expect(kinds(w, ev(0, { type: "login_fail", city: "Madrid", ip: "88.1.1.1" }))).toEqual([]);
    expect(kinds(w, ev(1, { type: "login_fail", userId: "u2" }))).toEqual(["foreign_fail"]); // desde CDMX
    expect(kinds(w, ev(2, { userId: "u3" }))).toEqual(["foreign_login"]);
  });
});

describe("vigilante de dispositivos", () => {
  /** Una semana de accesos normales de una cuenta: su propio aparato, siempre desde su IP. */
  const live = (w: DeviceWatcher, userId: string, ip: string) => {
    for (let d = 8; d > 1; d--) w.observe(ev(-d * 24 * H, { userId, deviceId: `dev-${userId}`, ip }));
  };
  /** Puntos del aviso de aparato compartido cuando u3 entra con él. */
  const sharedBy = (w: DeviceWatcher, min: number, deviceId: string, ip: string) => w.observe(ev(min, { userId: "u3", deviceId, ip })).find((s) => s.kind === "device_shared")?.severity;

  it("aprende los aparatos de los primeros 6 accesos; desde el 7.º, uno desconocido es nuevo", () => {
    const w = new DeviceWatcher();
    for (let i = 0; i < 6; i++) expect(kinds(w, ev(i * H, { deviceId: `dev-${i}` }))).toEqual([]);
    expect(kinds(w, ev(7 * H, { deviceId: "dev-0" }))).toEqual([]);
    expect(w.observe(ev(8 * H, { deviceId: "dev-z" }))).toMatchObject([{ kind: "new_device", severity: 1, entities: ["user:u1", "device:dev-z"] }]);
    expect(kinds(w, ev(9 * H, { deviceId: "dev-z" }))).toEqual([]); // ya es conocido
  });

  it("aparato compartido: 3 cuentas dentro de 2 horas; con 2 no", () => {
    const w = new DeviceWatcher();
    expect(kinds(w, ev(0, { userId: "u1", deviceId: "dev-x", ip: "189.1.1.1" }))).toEqual([]);
    expect(kinds(w, ev(30, { userId: "u2", deviceId: "dev-x", ip: "189.2.2.2" }))).toEqual([]);
    expect(w.observe(ev(2 * H - 1, { userId: "u3", deviceId: "dev-x", ip: "189.3.3.3" }))).toMatchObject([{ kind: "device_shared", severity: 3 }]);
  });

  it("aparato compartido desde la IP de casa de las tres cuentas (una tableta familiar): 2 puntos, no 3", () => {
    const w = new DeviceWatcher();
    for (const u of ["u1", "u2", "u3"]) live(w, u, "189.4.4.4"); // su casa
    w.observe(ev(0, { userId: "u1", deviceId: "dev-x", ip: "189.4.4.4" }));
    w.observe(ev(20, { userId: "u2", deviceId: "dev-x", ip: "189.4.4.4" }));
    const signals = w.observe(ev(40, { userId: "u3", deviceId: "dev-x", ip: "189.4.4.4" }));
    const s = signals.find((x) => x.kind === "device_shared")!;
    expect(s).toMatchObject({ severity: 2, ip: "189.4.4.4" });
    expect(s.text).toContain("familia");
  });

  it("desde una sola IP que ninguna cuenta había usado (un proxy de la banda): 3 puntos", () => {
    const w = new DeviceWatcher();
    ["u1", "u2", "u3"].forEach((u, i) => live(w, u, `189.4.4.${i}`));
    w.observe(ev(0, { userId: "u1", deviceId: "dev-x", ip: "187.190.44.21" }));
    w.observe(ev(20, { userId: "u2", deviceId: "dev-x", ip: "187.190.44.21" }));
    expect(sharedBy(w, 40, "dev-x", "187.190.44.21")).toBe(3);
  });

  it("entrar antes por el proxy con aparatos desechables no lo vuelve la casa de las víctimas, ni entrando dos veces", () => {
    const w = new DeviceWatcher();
    ["u1", "u2", "u3"].forEach((u, i) => live(w, u, `189.4.4.${i}`));
    for (const min of [-900, -840]) for (const u of ["u1", "u2", "u3"]) w.observe(ev(min, { userId: u, deviceId: `dev-desechable-${u}`, ip: "187.190.44.21" }));
    const [s] = w.observe(ev(0, { userId: "u1", deviceId: "dev-x", ip: "187.190.44.21" }));
    expect(s).toMatchObject({ kind: "new_device", homeIp: false });
    w.observe(ev(20, { userId: "u2", deviceId: "dev-x", ip: "187.190.44.21" }));
    expect(sharedBy(w, 40, "dev-x", "187.190.44.21")).toBe(3);
  });

  it("tampoco si la visita con el aparato desechable cae en los primeros 6 accesos de la víctima", () => {
    const w = new DeviceWatcher();
    ["u1", "u2", "u3"].forEach((u, i) => {
      for (let d = 12; d > 7; d--) w.observe(ev(-d * 24 * H, { userId: u, deviceId: `dev-${u}`, ip: `189.4.4.${i}` }));
      w.observe(ev(-7 * 24 * H, { userId: u, deviceId: `dev-desechable-${u}`, ip: "187.190.44.21" })); // su sexto acceso
    });
    w.observe(ev(0, { userId: "u1", deviceId: "dev-x", ip: "187.190.44.21" }));
    w.observe(ev(20, { userId: "u2", deviceId: "dev-x", ip: "187.190.44.21" }));
    expect(sharedBy(w, 40, "dev-x", "187.190.44.21")).toBe(3);
  });

  it("hasta 5 cuentas puede ser una familia; con la sexta el mismo aparato ya es una granja, aunque todas estén en su casa", () => {
    const w = new DeviceWatcher();
    const users = ["u1", "u2", "u4", "u5", "u3", "u6"];
    for (const u of users) live(w, u, "189.4.4.4");
    const points = users.map((userId, i) => w.observe(ev(i * 10, { userId, deviceId: "dev-x", ip: "189.4.4.4" })).find((s) => s.kind === "device_shared")?.severity);
    expect(points).toEqual([undefined, undefined, 2, 2, 2, 3]);
  });

  it("cuentas mula que solo comparten aparatos no tienen casa, aunque lleven muchos días entrando desde la misma IP", () => {
    const w = new DeviceWatcher();
    for (let day = 0; day < 10; day++)
      for (const device of ["dev-x", "dev-y"]) {
        (day % 2 ? ["u1", "u2"] : ["u2", "u1"]).forEach((u, i) => w.observe(ev(day * 24 * H + i * 10, { userId: u, deviceId: device, ip: "187.190.44.21" })));
        expect(sharedBy(w, day * 24 * H + 30, device, "187.190.44.21")).toBe(3);
      }
  });

  it("cuentas nuevas (mulas) en un mismo aparato y una sola IP: siguen en 3, no bajan a 2", () => {
    const w = new DeviceWatcher();
    w.observe(ev(0, { userId: "m1", deviceId: "dev-x", ip: "187.190.44.21" }));
    w.observe(ev(10, { userId: "m2", deviceId: "dev-x", ip: "187.190.44.21" }));
    expect(w.observe(ev(20, { userId: "m3", deviceId: "dev-x", ip: "187.190.44.21" }))).toMatchObject([{ kind: "device_shared", severity: 3 }]);
  });

  it("el aparato nuevo guarda la IP aparte: no es una entidad con la que se busque en la memoria", () => {
    const w = new DeviceWatcher();
    for (let i = 6; i > 0; i--) w.observe(ev(-i * 24 * H, { userId: "u1", deviceId: "dev-a" }));
    const [s] = w.observe(ev(7 * 60, { userId: "u1", deviceId: "dev-nuevo", ip: "189.7.7.7" }));
    expect(s).toMatchObject({ kind: "new_device", ip: "189.7.7.7", homeIp: false, entities: ["user:u1", "device:dev-nuevo"] });
    const [home] = w.observe(ev(8 * 60, { userId: "u1", deviceId: "dev-otro" })); // desde la IP de siempre
    expect(home).toMatchObject({ kind: "new_device", ip: "189.1.1.1", homeIp: true });
  });

  it("la memoria propia del vigilante dura 2 horas: lo de antes ya no cuenta, salvo con una ventana más larga", () => {
    const short = new DeviceWatcher();
    const long = new DeviceWatcher(72 * 3600_000);
    for (const w of [short, long]) {
      w.observe(ev(0, { userId: "u1", deviceId: "dev-x" }));
      w.observe(ev(30, { userId: "u2", deviceId: "dev-x" }));
    }
    const third = ev(2 * H + 1, { userId: "u3", deviceId: "dev-x" });
    expect(kinds(short, third)).toEqual([]);
    expect(kinds(long, third)).toEqual(["device_shared"]);
  });
});

describe("vigilante de comportamiento", () => {
  it("cada cambio sensible es una señal; dos en 30 minutos son una ráfaga, a los 31 no", () => {
    const w = new BehaviorWatcher();
    expect(w.observe(ev(0, { type: "mfa_change" }))).toMatchObject([{ kind: "account_change", severity: 1 }]);
    expect(w.observe(ev(30, { type: "email_change" }))).toMatchObject([{ kind: "account_change" }, { kind: "change_burst", severity: 2 }]);
    const other = new BehaviorWatcher();
    other.observe(ev(0, { type: "password_change", userId: "u2" }));
    expect(kinds(other, ev(31, { type: "email_change", userId: "u2" }))).toEqual(["account_change"]);
  });

  it("retiro tras un cambio: a los 59 minutos sí, a los 61 no", () => {
    const w = new BehaviorWatcher();
    w.observe(ev(0, { type: "password_change" }));
    expect(w.observe(ev(59, { type: "payout", amount: 9000 }))).toMatchObject([{ kind: "payout_after_change", severity: 2 }]);
    const later = new BehaviorWatcher();
    later.observe(ev(0, { type: "password_change", userId: "u2" }));
    expect(kinds(later, ev(61, { type: "payout", userId: "u2", amount: 9000 }))).toEqual([]);
  });

  it("cada retiro dentro de la hora recibe su propia señal (el Investigador ya no reusa la de otro retiro)", () => {
    const w = new BehaviorWatcher();
    w.observe(ev(0, { type: "password_change" }));
    expect(kinds(w, ev(20, { type: "payout", amount: 1000 }))).toEqual(["payout_after_change"]);
    expect(kinds(w, ev(50, { type: "payout", amount: 1000 }))).toEqual(["payout_after_change"]);
    expect(kinds(w, ev(70, { type: "payout", amount: 1000 }))).toEqual([]);
  });
});
