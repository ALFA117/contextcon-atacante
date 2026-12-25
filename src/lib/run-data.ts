import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cacheLife } from "next/cache";
import type { PanelData } from "@/components/panel-data";

// Todo sale de la corrida publicada (semilla 42 en Meko), leída al compilar.
export async function loadRun() {
  "use cache";
  // Los datos son fijos hasta el siguiente despliegue: no hace falta regenerar la página cada 15 minutos.
  cacheLife("max");
  return JSON.parse(await readFile(join(process.cwd(), "public/panel-data.json"), "utf8")) as PanelData;
}

/* El caso de la granja: las entradas del aparato hasta el bloqueo y el retiro que se evitó. */
export function farmCase(d: PanelData) {
  const block = d.shared.decisions.find((x) => x.action === "BLOCK" && x.reasons.some((r) => r.kind === "device_farm"))!;
  const blocked = d.events[block.seq];
  const device = blocked[7];
  const logins = d.events.filter((e) => e[7] === device && e[3] === "login_ok" && e[0] <= block.seq);
  const payout = d.events.find((e) => e[0] > block.seq && e[2] === blocked[2] && e[3] === "payout")!;
  const attack = blocked[9];
  const prevented = new Set(d.isolated.prevented);
  const aloneStolen = d.events.filter((e) => e[9] === attack && e[3] === "payout" && !prevented.has(e[0])).reduce((a, e) => a + e[8], 0);
  // Todas las cuentas a las que intentó entrar el aparato de la granja en la corrida.
  const accounts = new Set(d.events.filter((e) => e[9] === attack && e[7] === device).map((e) => e[2])).size;
  return { device, logins, payout, aloneStolen, accounts };
}
