// The whole run, one event at a time: the three watchers look at the event and store their signals in memory, then the
// Investigator decides ALLOW, ALERT or BLOCK. A block freezes the account, or the source IP or subnet when it was a failed
// login, so later events from there never happen. The same code runs with and without shared memory: only `memory` changes.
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
  preventedBy: Map<number, number>; // evento impedido -> seq del bloqueo que lo impidió (el propio seq si se bloqueó directo)
  memory: ReturnType<SignalMemory["stats"]>;
  ms: number;
}

export interface RunOptions {
  limit?: number; // procesar solo los primeros N eventos
  onDecision?: (d: Decision) => void;
  windowMs?: number; // memoria propia de cada vigilante (2 h si no se indica)
  playbook?: Playbook; // patrones confirmados en semanas anteriores
  homeCountry?: string; // país de casa de los clientes (MX si no se indica); lo de otro país suma como extranjero
}

export async function runStream(ds: Dataset, memory: SignalMemory, opts: RunOptions = {}): Promise<RunResult> {
  const started = Date.now();
  const watchers: Watcher[] = [new LoginWatcher(opts.windowMs, opts.homeCountry), new DeviceWatcher(opts.windowMs), new BehaviorWatcher(opts.windowMs)];
  const investigator = new Investigator(memory, opts.playbook);
  const decisions: Decision[] = [];
  const signals: Signal[] = [];
  const frozenAt = new Map<string, number>();
  const blockedSources = new Map<string, number>(); // IP o subred bloqueada por intentos fallidos -> seq del bloqueo
  const prevented = new Set<number>();
  const preventedBy = new Map<number, number>();
  const events = opts.limit ? ds.events.slice(0, opts.limit) : ds.events;

  for (const e of events) {
    const net = e.ip.split(".").slice(0, 3).join(".");
    const by = frozenAt.get(e.userId) ?? blockedSources.get(e.ip) ?? blockedSources.get(net);
    if (by !== undefined) {
      prevented.add(e.seq); // cuenta congelada u origen bloqueado: el evento no ocurre
      preventedBy.set(e.seq, by);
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
    preventedBy.set(e.seq, e.seq);
    if (e.type === "login_fail") {
      // El atacante no entró: se bloquea el origen, no la cuenta de la víctima.
      blockedSources.set(e.ip, e.seq);
      // La subred se bloquea por la entidad del patrón, no por su texto: traducir la explicación no cambia qué se bloquea.
      const knownNet = d.reasons.some((r) => r.kind === "known_pattern" && r.entity === `subnet:${net}`);
      if (knownNet || d.reasons.some((r) => r.kind === "slow_campaign")) blockedSources.set(net, e.seq);
    } else {
      frozenAt.set(e.userId, e.seq);
    }
  }

  return { mode: memory.mode, label: memory.label, seed: ds.seed, decisions, signals, frozenAt, prevented, preventedBy, memory: memory.stats(), ms: Date.now() - started };
}
