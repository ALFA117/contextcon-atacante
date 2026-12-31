import type { Action } from "../agents/types";
import type { Case } from "./session";

/**
 * Las 12 decisiones de la corrida publicada en Meko (semilla 42), por id del evento. Van escritas aquí para no traer al navegador
 * el JSON completo de la corrida; published.test.ts comprueba que sean las mismas que las guardadas en results/ y en el panel.
 */
export const PUBLISHED: Readonly<Record<string, Action>> = {
  e00313: "BLOCK",
  e00456: "BLOCK",
  e00676: "BLOCK",
  e00703: "BLOCK",
  e00719: "BLOCK",
  e00756: "BLOCK",
  e00853: "BLOCK",
  e00958: "BLOCK",
  e01050: "BLOCK",
  e01370: "BLOCK",
  e01416: "ALERT",
  e01653: "BLOCK",
};

/**
 * El evento de la portada donde está la traza de Meko de esta misma decisión; null si no la hay. Sale del id y no de `seq`, que
 * cambia cuando el visitante mete su ataque. Solo sirve para la semana 1 de ejemplo: un archivo propio podría repetir los id.
 */
export const publishedEvent = ({ event, decision }: Pick<Case, "event" | "decision">): number | null =>
  PUBLISHED[event.id] === decision.action ? Number(event.id.slice(1)) : null;
