// «Intenta robar»: los planes del ladrón y cómo se arma el ataque. Sin las reglas: la página lo carga desde el inicio,
// y try-attack.ts (que sí trae a los agentes) llega después.

export type MoveKind = "guess" | "login" | "email" | "password" | "payout";
/** «abroad»: todo desde una conexión en Ámsterdam. «mexico»: una conexión mexicana distinta en cada cuenta. */
export type Origin = "abroad" | "mexico";
export type PlanId = "patient" | "phone" | "phishing";

/** Una jugada y el cliente (índice en CUSTOMERS) sobre el que cae. Se decide al agregarla: quitar otra jugada no cambia de quién era. */
export interface Move {
  kind: MoveKind;
  who: number;
}

export interface Attack {
  moves: Move[];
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

const needsAccount = (kind: MoveKind) => kind !== "guess" && kind !== "login";

/** Cambiar datos o retirar solo se puede desde una cuenta a la que ya entró. */
export const canAdd = (moves: Move[], kind: MoveKind) => moves.length < MAX_MOVES && (!needsAccount(kind) || moves.some((m) => m.kind === "login"));

/** Agrega una jugada al final: probar o entrar estrena cuenta; lo demás pasa en la última a la que entró. */
export function addMove(moves: Move[], kind: MoveKind): Move[] {
  if (!canAdd(moves, kind)) throw new Error(`No se puede agregar la jugada «${kind}».`);
  if (needsAccount(kind)) return [...moves, { kind, who: moves.findLast((m) => m.kind === "login")!.who }];
  // La siguiente cuenta sin usar, a partir de la última: una que se acaba de quitar no reaparece mientras haya otras.
  const used = new Set(moves.map((m) => m.who));
  let who = moves.length ? Math.max(...used) + 1 : 0;
  while (used.has(who % CUSTOMERS.length)) who++;
  return [...moves, { kind, who: who % CUSTOMERS.length }];
}

export const sequence = (...kinds: MoveKind[]) => kinds.reduce<Move[]>(addMove, []);

/** Quita una jugada; si era la entrada a una cuenta, también lo que se hizo dentro de esa cuenta. */
export function removeMove(moves: Move[], index: number): Move[] {
  const gone = moves[index];
  return moves.filter((m, i) => i !== index && !(gone.kind === "login" && m.who === gone.who));
}

export const PLANS: Record<PlanId, Attack> = {
  // Prueba una contraseña por cuenta y, cuando cree que nadie lo relaciona, entra a otra y retira.
  patient: { moves: sequence("guess", "guess", "guess", "guess", "guess", "guess", "login", "payout"), waitMin: 180, origin: "abroad" },
  phone: { moves: sequence("login", "login", "login", "payout", "login", "payout"), waitMin: 180, origin: "mexico" },
  // Ya tiene la contraseña: entra a la primera, se queda con la cuenta y retira. En la corrida publicada también va en minutos.
  phishing: { moves: sequence("login", "email", "password", "payout"), waitMin: 2, origin: "mexico" },
};
export const PLAN_IDS = Object.keys(PLANS) as PlanId[];
