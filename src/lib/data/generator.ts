import type { AttackKind, AttackTruth, AuthEvent, Dataset, EventType } from "./types";

// PRNG con semilla (mulberry32) para que cada corrida sea idéntica.
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Revuelve con el azar de la semilla. No usa sort(() => r() - 0.5): cada navegador ordena con su propio algoritmo, y Firefox sacaba
 * otras víctimas y otras cifras. Este es el de Node (una racha inicial y luego inserción binaria), con el que se hicieron las
 * corridas publicadas, así que con 8 a 63 elementos da lo mismo que antes.
 */
function shuffle<T>(items: readonly T[], r: () => number): T[] {
  const out = [...items];
  if (out.length < 2) return out;
  const before = () => r() < 0.5;
  const down = before();
  let run = 2;
  while (run < out.length && before() === down) run++;
  if (down) out.unshift(...out.splice(0, run).reverse());
  for (let i = run; i < out.length; i++) {
    let lo = 0;
    let hi = i;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (before()) hi = mid;
      else lo = mid + 1;
    }
    out.splice(lo, 0, ...out.splice(i, 1));
  }
  return out;
}

const CITIES = {
  CDMX: { country: "MX", lat: 19.43, lon: -99.13 },
  Guadalajara: { country: "MX", lat: 20.67, lon: -103.35 },
  Monterrey: { country: "MX", lat: 25.69, lon: -100.32 },
  Puebla: { country: "MX", lat: 19.04, lon: -98.21 },
  Querétaro: { country: "MX", lat: 20.59, lon: -100.39 },
  Madrid: { country: "ES", lat: 40.42, lon: -3.7 },
  Moscú: { country: "RU", lat: 55.76, lon: 37.62 },
  Lagos: { country: "NG", lat: 6.52, lon: 3.38 },
  Ámsterdam: { country: "NL", lat: 52.37, lon: 4.9 },
} as const;
type City = keyof typeof CITIES;
const HOME_CITIES: City[] = ["CDMX", "Guadalajara", "Monterrey", "Puebla", "Querétaro"];

interface Profile {
  id: string;
  home: City;
  ip: string;
  mobileIp: string;
  devices: string[];
  activeFrom: number; // hora del día
  activeTo: number;
  /** Cambio legítimo de celular: desde esa hora usa un aparato nuevo (ruido realista). */
  newPhone?: { atHour: number; deviceId: string };
}

const START = Date.UTC(2027, 0, 4, 6, 0, 0); // lunes 4-ene-2027 00:00 CDMX

export interface GenOptions {
  seed?: number;
  users?: number;
  normalEvents?: number;
  /** La banda de una semana anterior vuelve con su aparato y su subred; lo demás (clientes, tráfico, víctimas) no cambia. */
  returning?: { farmDevice: string; subnet: string };
}

export function generateDataset({ seed = 42, users = 50, normalEvents = 1940, returning }: GenOptions = {}): Dataset {
  const r = rng(seed);
  const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
  const int = (lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
  const ipMx = () => `189.${int(128, 254)}.${int(0, 255)}.${int(1, 254)}`;
  const hex = (n: number) => Array.from({ length: n }, () => int(0, 15).toString(16)).join("");

  const profiles: Profile[] = Array.from({ length: users }, (_, i) => {
    const from = int(6, 10);
    return {
      id: `u${String(i + 1).padStart(3, "0")}`,
      home: pick(HOME_CITIES),
      ip: ipMx(),
      mobileIp: `201.${int(100, 175)}.${int(0, 255)}.${int(1, 254)}`,
      devices: Array.from({ length: int(1, 2) }, () => `dev-${hex(6)}`),
      activeFrom: from,
      activeTo: from + int(10, 14),
      newPhone: r() < 0.12 ? { atHour: int(12, 60), deviceId: `dev-${hex(6)}` } : undefined,
    };
  });

  type Draft = Omit<AuthEvent, "seq" | "id">;
  const drafts: Draft[] = [];
  const ev = (
    p: { userId: string; type: EventType; ip: string; city: City; deviceId: string; amount?: number },
    tMs: number,
    attackId: string | null,
  ) => {
    const c = CITIES[p.city];
    drafts.push({
      ts: new Date(tMs).toISOString(),
      userId: p.userId,
      type: p.type,
      ip: p.ip,
      country: c.country,
      city: p.city,
      lat: c.lat,
      lon: c.lon,
      deviceId: p.deviceId,
      amount: p.amount,
      attackId,
    });
  };
  const at = (hour: number, min = 0) => START + hour * 3600_000 + min * 60_000;

  // ---------- Tráfico normal (con ruido realista) ----------
  // Un viajero legítimo que vuela a Madrid: sin actividad durante el vuelo (horas 26 a 38) y luego entra desde España.
  // Debe NO ser falsa alarma, porque el tiempo entre ciudades es posible.
  const traveler = profiles[7];
  let normal = 0;
  while (normal < normalEvents) {
    const p = pick(profiles);
    const day = int(0, 2);
    const hour = day * 24 + int(p.activeFrom, Math.min(p.activeTo, 23));
    const t = at(hour, int(0, 59));
    if (p === traveler && hour >= 26 && hour < 38) continue; // va en el avión
    const abroad = p === traveler && hour >= 38;
    const city: City = abroad ? "Madrid" : p.home;
    const ip = abroad ? `88.${int(0, 31)}.${int(0, 255)}.${int(1, 254)}` : r() < 0.7 ? p.ip : p.mobileIp;
    const deviceId = p.newPhone && hour >= p.newPhone.atHour ? p.newPhone.deviceId : pick(p.devices);
    const roll = r();
    if (roll < 0.05) {
      // se equivoca de contraseña y luego entra
      ev({ userId: p.id, type: "login_fail", ip, city, deviceId }, t, null);
      ev({ userId: p.id, type: "login_ok", ip, city, deviceId }, t + int(10, 60) * 1000, null);
      normal += 2;
    } else if (roll < 0.06) {
      ev({ userId: p.id, type: "password_change", ip, city, deviceId }, t, null);
      normal++;
    } else if (roll < 0.14) {
      ev({ userId: p.id, type: "payout", ip, city, deviceId, amount: int(2, 60) * 100 }, t, null);
      normal++;
    } else {
      ev({ userId: p.id, type: "login_ok", ip, city, deviceId }, t, null);
      normal++;
    }
  }

  // ---------- Ataques sembrados ----------
  const attacks: Omit<AttackTruth, "firstSeq" | "damageSeq" | "stolenAmount">[] = [];
  const addAttack = (kind: AttackKind, description: string, victims: string[], ips: string[], devices: string[]) => {
    const id = `A${attacks.length + 1}-${kind}`;
    attacks.push({ id, kind, description, victims, ips, devices });
    return id;
  };
  const victimsPool = shuffle(profiles.filter((p) => p !== traveler), r);
  const takeVictims = (n: number) => victimsPool.splice(0, n);
  const freshFarm = `dev-${hex(6)}`;
  const farmDevice = returning?.farmDevice ?? freshFarm;

  // A1 relleno de credenciales: 1 IP prueba 15 cuentas en 4 minutos y entra a 1.
  {
    const v = takeVictims(15);
    const ip = `45.83.${int(0, 255)}.${int(1, 254)}`;
    const dev = `dev-${hex(6)}`;
    const id = addAttack("credential_stuffing", "Una IP prueba contraseñas filtradas en 15 cuentas y entra a una.", [v[14].id], [ip], [dev]);
    const t0 = at(14, 10);
    v.forEach((u, i) => ev({ userId: u.id, type: "login_fail", ip, city: "Ámsterdam", deviceId: dev }, t0 + i * 16_000, id));
    ev({ userId: v[14].id, type: "login_ok", ip, city: "Ámsterdam", deviceId: dev }, t0 + 15 * 16_000, id);
    ev({ userId: v[14].id, type: "payout", ip, city: "Ámsterdam", deviceId: dev, amount: 18_500 }, t0 + 20 * 60_000, id);
  }

  // A2 viaje imposible: la víctima entra en su ciudad y 5 minutos después alguien entra desde Moscú.
  {
    const [v] = takeVictims(1);
    const ip = `95.${int(24, 31)}.${int(0, 255)}.${int(1, 254)}`;
    const dev = `dev-${hex(6)}`;
    const id = addAttack("impossible_travel", "La víctima entra en México y 5 minutos después alguien entra desde Moscú y cambia el correo.", [v.id], [ip], [dev]);
    const t0 = at(33, 5);
    ev({ userId: v.id, type: "login_ok", ip: v.ip, city: v.home, deviceId: v.devices[0] }, t0, null);
    ev({ userId: v.id, type: "login_ok", ip, city: "Moscú", deviceId: dev }, t0 + 5 * 60_000, id);
    ev({ userId: v.id, type: "email_change", ip, city: "Moscú", deviceId: dev }, t0 + 9 * 60_000, id);
    ev({ userId: v.id, type: "payout", ip, city: "Moscú", deviceId: dev, amount: 32_000 }, t0 + 15 * 60_000, id);
  }

  // A3 granja de dispositivos: el mismo aparato entra a 8 cuentas desde IPs mexicanas distintas (proxies residenciales).
  {
    const v = takeVictims(8);
    const ips = v.map(() => ipMx());
    const id = addAttack("device_farm", "Un mismo dispositivo entra a 8 cuentas desde IPs residenciales distintas durante el día.", v.map((u) => u.id), ips, [farmDevice]);
    v.forEach((u, i) => {
      const t = at(28 + i * 1.5, int(0, 50));
      ev({ userId: u.id, type: "login_ok", ip: ips[i], city: u.home, deviceId: farmDevice }, t, id);
      if (i % 3 === 2) ev({ userId: u.id, type: "payout", ip: ips[i], city: u.home, deviceId: farmDevice, amount: int(40, 90) * 100 }, t + 7 * 60_000, id);
    });
  }

  // A4 robo de cuenta completo (phishing): contraseña correcta a la primera, desde México, pero dispositivo nuevo,
  // luego cambia MFA, correo y contraseña, y retira. Cada evento solo parece normal.
  {
    const [v] = takeVictims(1);
    const ip = `187.${int(128, 191)}.${int(0, 255)}.${int(1, 254)}`;
    const dev = `dev-${hex(6)}`;
    const id = addAttack("full_ato", "Phishing: entra a la primera desde México con dispositivo nuevo, cambia MFA, correo y contraseña y retira.", [v.id], [ip], [dev]);
    const t0 = at(50, 40);
    const city: City = v.home === "CDMX" ? "Puebla" : "CDMX";
    ev({ userId: v.id, type: "login_ok", ip, city, deviceId: dev }, t0, id);
    ev({ userId: v.id, type: "mfa_change", ip, city, deviceId: dev }, t0 + 3 * 60_000, id);
    ev({ userId: v.id, type: "email_change", ip, city, deviceId: dev }, t0 + 6 * 60_000, id);
    ev({ userId: v.id, type: "password_change", ip, city, deviceId: dev }, t0 + 8 * 60_000, id);
    ev({ userId: v.id, type: "payout", ip, city, deviceId: dev, amount: 45_000 }, t0 + 12 * 60_000, id);
  }

  // A5 ataque lento: una subred extranjera rota IPs y hace 1 intento cada ~2 h en 20 cuentas durante 2 días.
  // Al final entra a una de esas cuentas por un proxy residencial MEXICANO, desde la ciudad de la víctima,
  // usando el MISMO aparato de la granja (A3). Ese acceso, solo, se ve normal: únicamente se conecta con memoria.
  {
    const v = takeVictims(20);
    const freshNet = `185.220.${int(100, 103)}`;
    const subnet = returning?.subnet ?? freshNet;
    const ips: string[] = [];
    const id = addAttack("low_and_slow", "Una subred extranjera hace 1 intento cada ~2 h en 20 cuentas; días después entra por un proxy mexicano con el aparato de la granja.", [v[19].id], ips, [farmDevice]);
    v.forEach((u, i) => {
      const ip = `${subnet}.${int(1, 254)}`;
      ips.push(ip);
      ev({ userId: u.id, type: "login_fail", ip, city: "Ámsterdam", deviceId: `dev-${hex(6)}` }, at(8 + i * 2, int(0, 59)), id);
    });
    const finalIp = ipMx();
    ips.push(finalIp);
    const tf = at(62, 20);
    ev({ userId: v[19].id, type: "login_ok", ip: finalIp, city: v[19].home, deviceId: farmDevice }, tf, id);
    ev({ userId: v[19].id, type: "payout", ip: finalIp, city: v[19].home, deviceId: farmDevice, amount: 27_000 }, tf + 10 * 60_000, id);
  }

  // ---------- Ordenar y numerar ----------
  drafts.sort((a, b) => a.ts.localeCompare(b.ts));
  const events: AuthEvent[] = drafts.map((d, seq) => ({ seq, id: `e${String(seq).padStart(5, "0")}`, ...d }));

  const truth: AttackTruth[] = attacks.map((a) => {
    const mine = events.filter((e) => e.attackId === a.id);
    const payouts = mine.filter((e) => e.type === "payout");
    return {
      ...a,
      firstSeq: mine[0]?.seq ?? -1,
      damageSeq: payouts[0]?.seq ?? null,
      stolenAmount: payouts.reduce((s, e) => s + (e.amount ?? 0), 0),
    };
  });

  return { seed, generatedAt: new Date(START).toISOString(), users, events, attacks: truth };
}
