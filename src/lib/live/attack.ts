import type { AuthEvent } from "../data/types";
import { CUSTOMERS, type Attack, type MoveKind } from "../try-plans";

// El ataque de la persona que visita, repartido entre clientes reales de la corrida. Las IP son de rangos reservados.

export const VISITOR = "visitante";
export const VISITOR_DEVICE = "cel-visitante";
/** Accesos que necesita una cuenta para que un aparato nuevo llame la atención: los primeros 6 enseñan cuáles son los suyos. */
export const HISTORY_LOGINS = 7;

/** Horas sin accesos con las que llegar desde Ámsterdam hasta un cliente en México ya es posible: son unos 9,000 km y la regla salta a más de 900 km/h. */
export const QUIET_HOURS = 11;

const TYPE = { guess: "login_fail", login: "login_ok", email: "email_change", password: "password_change", payout: "payout" } as const satisfies Record<MoveKind, AuthEvent["type"]>;
const AMSTERDAM = { country: "NL", city: "Ámsterdam", lat: 52.37, lon: 4.9 };

/** Cuántas cuentas distintas toca el ataque. */
export const targetsOf = (a: Attack) => new Set(a.moves.map((m) => m.who)).size;

/** Cuándo cae cada jugada: la primera, un minuto después de lanzar. */
export const moveAt = (a: Attack, startMs: number, i: number) => startMs + (1 + i * a.waitMin) * 60_000;

/** `victims`: el último acceso de cada cuenta atacada, en el orden en que el ladrón las toca. Desde México entra por la ciudad del cliente. */
export function visitorEvents(a: Attack, id: string, startMs: number, victims: AuthEvent[]): Omit<AuthEvent, "seq" | "id">[] {
  const order = [...new Set(a.moves.map((m) => m.who))];
  return a.moves.map(({ kind, who }, i) => {
    const v = victims[order.indexOf(who)];
    const { country, city, lat, lon } = a.origin === "abroad" ? AMSTERDAM : v;
    return {
      ts: new Date(moveAt(a, startMs, i)).toISOString(),
      userId: v.userId,
      type: TYPE[kind],
      ip: a.origin === "abroad" ? "203.0.113.7" : `10.20.${who}.9`,
      country,
      city,
      lat,
      lon,
      deviceId: VISITOR_DEVICE,
      ...(kind === "payout" ? { amount: CUSTOMERS[who].payout } : {}),
      attackId: id,
    };
  });
}
