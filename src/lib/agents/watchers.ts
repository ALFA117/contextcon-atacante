// The three watchers: logins, devices and account behavior. Each one keeps its own 2-hour window and turns what looks risky
// into signals; the login and device watchers also keep a small profile of each account (last login; known devices and home
// connection). They never decide and never see each other's window: all they share is the signals stored through memory.ts.
import type { AuthEvent } from "../data/types";
import { FAMILY_MAX, HOME_COUNTRY, HOME_DAYS, WINDOW_MS } from "./constants";
import type { AgentName, Signal, SignalKind } from "./types";

const t = (e: AuthEvent) => Date.parse(e.ts);
const dayOf = (ms: number) => Math.floor(ms / (24 * 3600_000));
const subnet = (ip: string) => ip.split(".").slice(0, 3).join(".");
const isSensitive = (e: AuthEvent) => e.type === "mfa_change" || e.type === "email_change" || e.type === "password_change";

let counter = 0;
function signal(
  agent: AgentName,
  e: AuthEvent,
  kind: SignalKind,
  severity: 1 | 2 | 3,
  entities: string[],
  text: string,
): Signal {
  return { id: `s${++counter}-${e.seq}-${kind}`, kind, severity, agent, seq: e.seq, ts: e.ts, userId: e.userId, entities, text };
}

export interface Watcher {
  readonly name: AgentName;
  observe(e: AuthEvent): Signal[];
}

function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

/** Fuerza bruta por IP, intentos y accesos desde fuera del país de casa, viaje imposible. */
export class LoginWatcher implements Watcher {
  readonly name = "vigilante-login" as const;
  private fails: { ip: string; user: string; ms: number }[] = [];
  private badIps = new Map<string, number>(); // ip -> ms en que se marcó
  private lastLogin = new Map<string, AuthEvent>(); // perfil del usuario (último acceso)
  private usual = new Map<string, Set<string>>(); // usuario -> «aparato|subred» con los que ya entró

  constructor(
    private readonly windowMs = WINDOW_MS,
    private readonly home = HOME_COUNTRY,
  ) {}

  observe(e: AuthEvent): Signal[] {
    const out: Signal[] = [];
    const ms = t(e);
    this.fails = this.fails.filter((f) => ms - f.ms <= this.windowMs);
    for (const [ip, at] of this.badIps) if (ms - at > this.windowMs) this.badIps.delete(ip);
    const ipE = `ip:${e.ip}`;
    const netE = `subnet:${subnet(e.ip)}`;
    const userE = `user:${e.userId}`;

    if (this.badIps.has(e.ip)) {
      out.push(signal(this.name, e, "ip_known_bad", 3, [ipE, netE, userE], `La IP ${e.ip} ya hizo fuerza bruta hace poco y ahora aparece en la cuenta ${e.userId} (${e.type}).`));
    }

    // Una cuenta que ya entró antes, ahora con un aparato que nunca usó y desde la IP de al lado: así entra quien falla desde
    // una IP y salta a la vecina. Se avisa aquí porque el aviso de aparato nuevo calla en los primeros accesos de una cuenta.
    const mine = this.usual.get(e.userId);
    if (e.type === "login_ok" && mine && !this.badIps.has(e.ip) && ![...mine].some((k) => k.startsWith(`${e.deviceId}|`)) && [...this.badIps.keys()].some((ip) => subnet(ip) === subnet(e.ip))) {
      out.push(signal(this.name, e, "ip_known_bad", 3, [ipE, netE, userE], `La cuenta ${e.userId} entró con un aparato que no había usado, desde ${e.ip}, vecina de una IP que hizo fuerza bruta hace poco.`));
    }

    if (e.type === "login_fail") {
      // Equivocarse de contraseña con el aparato y la red de siempre no es relleno de credenciales: si contara, 6 empleados
      // distraídos dejarían fuera a toda su oficina. Se piden las dos cosas porque el nombre del aparato se puede copiar.
      if (!this.usual.get(e.userId)?.has(`${e.deviceId}|${subnet(e.ip)}`)) this.fails.push({ ip: e.ip, user: e.userId, ms });
      const recent = this.fails.filter((f) => f.ip === e.ip && ms - f.ms <= 10 * 60_000);
      const users = new Set(recent.map((f) => f.user));
      if (users.size >= 5 && !this.badIps.has(e.ip)) {
        this.badIps.set(e.ip, ms);
        out.push(signal(this.name, e, "ip_bruteforce", 3, [ipE, netE], `La IP ${e.ip} falló el inicio de sesión en ${users.size} cuentas distintas en menos de 10 minutos (relleno de credenciales).`));
      }
      if (e.country !== this.home) {
        out.push(signal(this.name, e, "foreign_fail", 1, [ipE, netE, userE], `Intento fallido en la cuenta ${e.userId} desde ${e.city} (${e.country}), IP ${e.ip}, subred ${subnet(e.ip)}.`));
      }
    }

    if (e.type === "login_ok") {
      const prev = this.lastLogin.get(e.userId);
      if (prev) {
        const km = haversineKm(prev, e);
        const hours = Math.max((ms - t(prev)) / 3600_000, 1 / 60);
        if (km > 500 && km / hours > 900) {
          out.push(signal(this.name, e, "impossible_travel", 3, [userE, ipE, `device:${e.deviceId}`], `Viaje imposible en ${e.userId}: de ${prev.city} a ${e.city} (${Math.round(km)} km) en ${Math.round(hours * 60)} minutos.`));
        }
      }
      if (e.country !== this.home) {
        out.push(signal(this.name, e, "foreign_login", 1, [userE, ipE, netE], `Inicio de sesión de ${e.userId} desde ${e.city} (${e.country}), IP ${e.ip}.`));
      }
      this.usual.set(e.userId, (this.usual.get(e.userId) ?? new Set<string>()).add(`${e.deviceId}|${subnet(e.ip)}`));
      this.lastLogin.set(e.userId, e);
    }
    return out;
  }
}

/** Aparatos nuevos por usuario y aparatos usados en varias cuentas. */
export class DeviceWatcher implements Watcher {
  readonly name = "vigilante-dispositivos" as const;
  private known = new Map<string, Set<string>>(); // usuario -> aparatos conocidos (perfil)
  private logins = new Map<string, number>(); // usuario -> accesos vistos (en los primeros 6 se aprenden sus aparatos)
  private habitual = new Map<string, Set<string>>(); // usuario -> aparatos de sus primeros 6 accesos
  private ips = new Map<string, Map<string, Map<string, Set<number>>>>(); // usuario -> IP -> aparato habitual -> días en que entró
  private seen: { device: string; user: string; ip: string; homeIp: boolean; ms: number }[] = [];

  constructor(private readonly windowMs = WINDOW_MS) {}

  /**
   * ¿La IP es la conexión de casa de la cuenta? Solo si entró desde ahí en HOME_DAYS días distintos con un aparato habitual
   * que no comparte. Una visita por un proxy con un aparato desechable no la vuelve su casa, ni siquiera en los primeros
   * accesos de la cuenta, y un grupo de cuentas mula que solo comparte aparatos tampoco tiene una.
   * Es perfil de la propia cuenta: lo único que se cruza con otras (si el aparato es compartido) sale de la ventana de 2 horas.
   */
  private isHome(user: string, ip: string, device: string): boolean {
    const own = this.ips.get(user)?.get(ip);
    return !!own && [...own].some(([d, days]) => d !== device && days.size >= HOME_DAYS);
  }

  observe(e: AuthEvent): Signal[] {
    const out: Signal[] = [];
    if (e.type !== "login_ok") return out;
    const ms = t(e);
    const devE = `device:${e.deviceId}`;
    const userE = `user:${e.userId}`;
    const mine = this.known.get(e.userId) ?? new Set<string>();
    this.known.set(e.userId, mine);
    const n = (this.logins.get(e.userId) ?? 0) + 1;
    this.logins.set(e.userId, n);
    const learning = n <= 6;
    const homeIp = !learning && this.isHome(e.userId, e.ip, e.deviceId); // antes de sumar este acceso
    const habitual = this.habitual.get(e.userId) ?? new Set<string>();
    this.habitual.set(e.userId, habitual);
    if (learning) habitual.add(e.deviceId);
    if (habitual.has(e.deviceId)) {
      const myIps = this.ips.get(e.userId) ?? new Map<string, Map<string, Set<number>>>();
      this.ips.set(e.userId, myIps);
      const byDevice = myIps.get(e.ip) ?? new Map<string, Set<number>>();
      myIps.set(e.ip, byDevice);
      byDevice.set(e.deviceId, (byDevice.get(e.deviceId) ?? new Set<number>()).add(dayOf(ms)));
    }
    if (learning) {
      mine.add(e.deviceId); // periodo de aprendizaje: sus aparatos habituales
    } else if (!mine.has(e.deviceId)) {
      mine.add(e.deviceId);
      out.push({ ...signal(this.name, e, "new_device", 1, [userE, devE], `La cuenta ${e.userId} entró con un aparato nuevo (${e.deviceId}) desde ${e.city}, IP ${e.ip}.`), ip: e.ip, homeIp });
    }
    this.seen = this.seen.filter((s) => ms - s.ms <= this.windowMs);
    this.seen.push({ device: e.deviceId, user: e.userId, ip: e.ip, homeIp, ms });
    const same = this.seen.filter((s) => s.device === e.deviceId);
    const recent = new Set(same.map((s) => s.user));
    // Compartido en la ventana: ese día no cuenta como prueba de casa para ninguna de sus cuentas.
    if (recent.size > 1) for (const s of same) this.ips.get(s.user)?.get(s.ip)?.get(s.device)?.delete(dayOf(s.ms));
    if (recent.size >= 3) {
      // Todas desde una misma IP que es la casa de cada cuenta (isHome) parece una tableta familiar: 2 puntos y no 3,
      // así que con el aparato nuevo (+1) llega a alerta (3) y no a bloqueo (4). La IP viaja en la señal: el Investigador
      // solo respeta los 2 puntos si el evento que evalúa también llega desde ahí.
      const home = recent.size <= FAMILY_MAX && new Set(same.map((s) => s.ip)).size === 1 && same.every((s) => s.homeIp);
      out.push(
        home
          ? { ...signal(this.name, e, "device_shared", 2, [devE, userE], `El aparato ${e.deviceId} entró a ${recent.size} cuentas distintas en menos de 2 horas, todas desde la IP ${e.ip}, que cada una ya usaba: puede ser un aparato de la familia.`), ip: e.ip }
          : signal(this.name, e, "device_shared", 3, [devE, userE], `El aparato ${e.deviceId} entró a ${recent.size} cuentas distintas en menos de 2 horas.`),
      );
    }
    return out;
  }
}

/** Cambios sensibles en la cuenta y retiros después de esos cambios. */
export class BehaviorWatcher implements Watcher {
  readonly name = "vigilante-comportamiento" as const;
  private changes = new Map<string, number[]>(); // usuario -> ms de cambios

  constructor(private readonly windowMs = WINDOW_MS) {}

  observe(e: AuthEvent): Signal[] {
    const out: Signal[] = [];
    const ms = t(e);
    const userE = `user:${e.userId}`;
    const list = (this.changes.get(e.userId) ?? []).filter((c) => ms - c <= this.windowMs);
    if (isSensitive(e)) {
      list.push(ms);
      out.push(signal(this.name, e, "account_change", 1, [userE, `device:${e.deviceId}`], `La cuenta ${e.userId} hizo ${e.type} desde ${e.city}, aparato ${e.deviceId}.`));
      const burst = list.filter((c) => ms - c <= 30 * 60_000).length;
      if (burst >= 2) {
        out.push(signal(this.name, e, "change_burst", 2, [userE], `La cuenta ${e.userId} hizo ${burst} cambios sensibles en menos de 30 minutos.`));
      }
    }
    if (e.type === "payout" && list.some((c) => ms - c <= 60 * 60_000)) {
      out.push(signal(this.name, e, "payout_after_change", 2, [userE], `La cuenta ${e.userId} retiró $${e.amount} menos de una hora después de un cambio sensible.`));
    }
    this.changes.set(e.userId, list);
    return out;
  }
}
