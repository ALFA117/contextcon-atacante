import type { TraceMeta } from "@/lib/agents/trace";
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
  trace?: TraceMeta | null;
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

// Los nombres de ataques, eventos, señales y agentes viven en src/lib/i18n.ts (español e inglés).

export const money = (n: number) => `$${n.toLocaleString("es-MX")}`;
