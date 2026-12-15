import type { Dataset } from "../data/types";
import { Investigator } from "./investigator";
import type { SignalMemory } from "./memory";
import type { Playbook } from "./playbook";
import type { Decision, Signal } from "./types";
import { BehaviorWatcher, DeviceWatcher, LoginWatcher, type Watcher } from "./watchers";

export interface RunResult {
  mode: SignalMemory["mode"];
  label: string;
  seed: number;
  decisions: Decision[];
  signals: Signal[];
  frozenAt: Map<string, number>; // usuario -> seq en que se congeló la cuenta
  prevented: Set<number>; // eventos que no llegaron a ocurrir (cuenta congelada, origen bloqueado o bloqueo directo)
  memory: ReturnType<SignalMemory["stats"]>;
  ms: number;
}

export interface RunOptions {
  limit?: number; // procesar solo los primeros N eventos
  onDecision?: (d: Decision) => void;
  windowMs?: number; // memoria propia de cada vigilante (2 h si no se indica)
  playbook?: Playbook; // patrones confirmados en semanas anteriores
}

export async function runStream(ds: Dataset, memory: SignalMemory, opts: RunOptions = {}): Promise<RunResult> {
  const started = Date.now();
  const watchers: Watcher[] = [new LoginWatcher(opts.windowMs), new DeviceWatcher(opts.windowMs), new BehaviorWatcher(opts.windowMs)];
  const investigator = new Investigator(memory, opts.playbook);
  const decisions: Decision[] = [];
  const signals: Signal[] = [];
  const frozenAt = new Map<string, number>();
  const blockedSources = new Set<string>(); // IPs y subredes bloqueadas por intentos fallidos
  const prevented = new Set<number>();
  const events = opts.limit ? ds.events.slice(0, opts.limit) : ds.events;

  for (const e of events) {
    const net = e.ip.split(".").slice(0, 3).join(".");
    if (frozenAt.has(e.userId) || blockedSources.has(e.ip) || blockedSources.has(net)) {
      prevented.add(e.seq); // cuenta congelada u origen bloqueado: el evento no ocurre
      continue;
    }
    const current = watchers.flatMap((w) => w.observe(e));
    for (const s of current) {
      signals.push(s);
      await memory.write(s);
    }
    const d = await investigator.investigate(e, current);
    if (!d) continue;
    decisions.push(d);
    opts.onDecision?.(d);
    if (d.action !== "BLOCK") continue;
    prevented.add(e.seq);
    if (e.type === "login_fail") {
      // El atacante no entró: se bloquea el origen, no la cuenta de la víctima.
      blockedSources.add(e.ip);
      const knownNet = d.reasons.some((r) => r.kind === "known_pattern" && r.detail.startsWith(`subnet ${net} `));
      if (knownNet || d.reasons.some((r) => r.kind === "slow_campaign")) blockedSources.add(net);
    } else {
      frozenAt.set(e.userId, e.seq);
    }
  }

  return { mode: memory.mode, label: memory.label, seed: ds.seed, decisions, signals, frozenAt, prevented, memory: memory.stats(), ms: Date.now() - started };
}
