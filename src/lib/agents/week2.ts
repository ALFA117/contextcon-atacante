import { generateDataset } from "../data/generator";
import type { Dataset } from "../data/types";
import type { RunResult } from "./pipeline";

/** Semana 2: otros clientes y otro tráfico (otra semilla), pero la banda de la semana 1 reutiliza su aparato y su subred. */
export function weekTwo(week1: Dataset, seed: number): Dataset {
  const farm = week1.attacks.find((a) => a.kind === "device_farm")!;
  const slow = week1.attacks.find((a) => a.kind === "low_and_slow")!;
  return generateDataset({ seed, returning: { farmDevice: farm.devices[0], subnet: slow.ips[0].split(".").slice(0, 3).join(".") } });
}

export interface ReturnOutcome {
  farmFirstBlock: number | null; // en qué cuenta de la granja se bloqueó (1 = la primera)
  farmAccountsEntered: number; // cuentas a las que la granja sí entró
  slowAttempts: number; // contraseñas que la campaña lenta alcanzó a probar
}

/** Qué tanto avanzó la banda antes de que la frenaran. */
export function returnOutcome(ds: Dataset, run: Pick<RunResult, "prevented">): ReturnOutcome {
  const farm = ds.attacks.find((a) => a.kind === "device_farm")!;
  const slow = ds.attacks.find((a) => a.kind === "low_and_slow")!;
  const logins = ds.events.filter((e) => e.attackId === farm.id && e.type === "login_ok");
  const i = logins.findIndex((e) => run.prevented.has(e.seq));
  return {
    farmFirstBlock: i < 0 ? null : i + 1,
    farmAccountsEntered: logins.filter((e) => !run.prevented.has(e.seq)).length,
    slowAttempts: ds.events.filter((e) => e.attackId === slow.id && e.type === "login_fail" && !run.prevented.has(e.seq)).length,
  };
}

