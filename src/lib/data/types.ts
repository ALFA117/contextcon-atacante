export type EventType =
  | "login_ok"
  | "login_fail"
  | "password_change"
  | "email_change"
  | "mfa_change"
  | "payout";

export interface AuthEvent {
  seq: number; // orden en el flujo (0..n-1)
  id: string;
  ts: string; // ISO
  userId: string;
  type: EventType;
  ip: string;
  country: string;
  city: string;
  lat: number;
  lon: number;
  deviceId: string;
  amount?: number; // solo en payout (MXN)
  /** Respuesta correcta: id del ataque al que pertenece, o null si es normal. Los agentes NO lo leen (lo comprueba agents/labels.test.ts); solo sirve para medir. */
  attackId: string | null;
}

export type AttackKind =
  | "credential_stuffing"
  | "impossible_travel"
  | "device_farm"
  | "full_ato"
  | "low_and_slow";

export interface AttackTruth {
  id: string;
  kind: AttackKind;
  description: string;
  victims: string[];
  ips: string[];
  devices: string[];
  firstSeq: number; // primer evento del ataque
  damageSeq: number | null; // primer retiro del atacante (el daño)
  stolenAmount: number;
}

export interface Dataset {
  seed: number;
  generatedAt: string;
  users: number;
  events: AuthEvent[];
  attacks: AttackTruth[];
}
