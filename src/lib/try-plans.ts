// «Intenta robar»: los planes del ladrón y cómo se arma el ataque. Sin las reglas: la página lo carga desde el inicio,
// y try-attack.ts (que sí trae a los agentes) llega después.

export type MoveKind = "guess" | "login" | "email" | "password" | "payout";
/** «abroad»: todo desde una conexión en Ámsterdam. «mexico»: una conexión mexicana distinta en cada cuenta. */
export type Origin = "abroad" | "mexico";
export type PlanId = "patient" | "phone" | "phishing";

export interface Attack {
  moves: MoveKind[];
  waitMin: number; // minutos entre una jugada y la siguiente
  origin: Origin;
}

export const MOVE_KINDS: readonly MoveKind[] = ["guess", "login", "email", "password", "payout"];
/** Esperas que se pueden elegir, en minutos: 2 min, 1 h, 3 h y 12 h. */
export const WAITS = [2, 60, 180, 720] as const;
export const MAX_MOVES = 12;

/** Clientes inventados, uno por jugada como máximo, en el orden en que el ladrón los ataca. El retiro es el de cada cuenta. */
export const CUSTOMERS = [
  { name: "Ana", payout: 9_000 },
  { name: "Luis", payout: 6_500 },
  { name: "Elena", payout: 12_000 },
  { name: "Omar", payout: 7_500 },
  { name: "Julia", payout: 10_500 },
  { name: "Pablo", payout: 5_000 },
  { name: "Carla", payout: 14_000 },
  { name: "Hugo", payout: 8_000 },
  { name: "Rosa", payout: 11_000 },
  { name: "Marco", payout: 6_000 },
  { name: "Clara", payout: 9_500 },
  { name: "Bruno", payout: 7_000 },
] as const;

export const PLANS: Record<PlanId, Attack> = {
  // Prueba una contraseña por cuenta y, cuando cree que nadie lo relaciona, entra a otra y retira.
  patient: { moves: ["guess", "guess", "guess", "guess", "guess", "guess", "login", "payout"], waitMin: 180, origin: "abroad" },
  phone: { moves: ["login", "login", "login", "payout", "login", "payout"], waitMin: 180, origin: "mexico" },
  // Ya tiene la contraseña: entra a la primera, se queda con la cuenta y retira. En la corrida publicada también va en minutos.
  phishing: { moves: ["login", "email", "password", "payout"], waitMin: 2, origin: "mexico" },
};
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];

const needsAccount = (m: MoveKind) => m !== "guess" && m !== "login";

/** Cambiar datos o retirar solo se puede desde una cuenta a la que ya entró. */
export const canAdd = (moves: MoveKind[], kind: MoveKind) => moves.length < MAX_MOVES && (!needsAccount(kind) || moves.includes("login"));

/** Quita una jugada y, con ella, las que se quedan sin cuenta. */
export function removeMove(moves: MoveKind[], index: number): MoveKind[] {
  const rest = moves.filter((_, i) => i !== index);
  const first = rest.indexOf("login");
  return rest.filter((m, i) => !needsAccount(m) || (first !== -1 && i > first));
}

/** Sobre qué cliente cae cada jugada: probar o entrar estrena cuenta; lo demás pasa en la última a la que entró. */
export function targets(moves: MoveKind[]): number[] {
  let next = 0;
  let inside = -1;
  return moves.map((m) => {
    if (m === "guess") return next++;
    if (m === "login") inside = next++;
    if (inside < 0) throw new Error(`La jugada «${m}» necesita haber entrado antes a una cuenta.`);
    return inside;
  });
}
