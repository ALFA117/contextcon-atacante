// Forma de public/panel-data.json (lo genera `pnpm run:compare 42 --meko --explain --panel`).

export type Ev = [
  seq: number,
  ts: string,
  userId: string,
  type: "login_ok" | "login_fail" | "password_change" | "email_change" | "mfa_change" | "payout",
  city: string,
  country: string,
  ip: string,
  deviceId: string,
  amount: number,
  attackId: string | null,
];

export type Sig = [seq: number, kind: string, agent: string, severity: number, entities: string[]];

export interface Reason {
  kind: string;
  points: number;
  agent: string;
  fromSeq: number;
  detail: string;
}

export interface PanelDecision {
  seq: number;
  action: "BLOCK" | "ALERT";
  score: number;
  reasons: Reason[];
  memoryHits: number;
  explanation: string | null;
}

export interface PanelRun {
  label: string;
  metrics: {
    caught: number;
    blockedInTime: number;
    stolen: number;
    attempted: number;
    falseAlerts: number;
    falseBlocks: number;
    legitUsersFrozen: number;
    memoryReads: number;
    memoryWrites: number;
  };
  prevented: number[];
  signals: Sig[];
  decisions: PanelDecision[];
}

export interface Attack {
  id: string;
  kind: string;
  description: string;
  firstSeq: number;
  damageSeq: number | null;
  stolenAmount: number;
}

export interface PanelData {
  seed: number;
  source: { meko: boolean; conversationId?: string; datapackId?: string };
  explainModel: string | null;
  explainTotals: { calls: number; inputTokens: number; outputTokens: number; kbSearches: number; traces: number; artifacts: number } | null;
  events: Ev[];
  attacks: Attack[];
  isolated: PanelRun;
  shared: PanelRun;
}

export const ATTACK_NAMES: Record<string, string> = {
  credential_stuffing: "Relleno de credenciales",
  impossible_travel: "Viaje imposible",
  device_farm: "Granja de dispositivos",
  full_ato: "Robo de cuenta (phishing)",
  low_and_slow: "Ataque lento",
};

export const EVENT_NAMES: Record<Ev[3], string> = {
  login_ok: "Inicio de sesión",
  login_fail: "Intento fallido",
  password_change: "Cambio de contraseña",
  email_change: "Cambio de correo",
  mfa_change: "Cambio de MFA",
  payout: "Retiro",
};

export const SIGNAL_NAMES: Record<string, string> = {
  ip_bruteforce: "Fuerza bruta desde una IP",
  ip_known_bad: "IP que ya atacó",
  foreign_fail: "Intento desde el extranjero",
  foreign_login: "Acceso desde el extranjero",
  impossible_travel: "Viaje imposible",
  new_device: "Aparato nuevo",
  device_shared: "Aparato en varias cuentas",
  account_change: "Cambio sensible",
  change_burst: "Varios cambios seguidos",
  payout_after_change: "Retiro tras un cambio",
  slow_campaign: "Campaña lenta (memoria)",
  device_farm: "Granja de dispositivos (memoria)",
};

export const AGENT_NAMES: Record<string, string> = {
  "vigilante-login": "Vigilante de inicios de sesión",
  "vigilante-dispositivos": "Vigilante de dispositivos",
  "vigilante-comportamiento": "Vigilante de comportamiento",
  investigador: "Investigador",
};

export const money = (n: number) => `$${n.toLocaleString("es-MX")}`;
