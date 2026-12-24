import type { AuthEvent } from "../data/types";

export type AgentName = "vigilante-login" | "vigilante-dispositivos" | "vigilante-comportamiento" | "investigador";

/** Claves de entidad: "user:u001", "ip:1.2.3.4", "subnet:1.2.3", "device:dev-abc". */
export type Entity = string;

export type SignalKind =
  | "ip_bruteforce" // muchas cuentas fallidas desde una IP en minutos
  | "ip_known_bad" // evento desde una IP que ya hizo fuerza bruta
  | "foreign_fail" // intento fallido desde fuera del país de casa (México, salvo otro en RunOptions.homeCountry)
  | "foreign_login" // inicio de sesión desde fuera del país de casa
  | "impossible_travel" // dos ciudades demasiado lejos para el tiempo transcurrido
  | "new_device" // aparato que nunca había usado ese usuario
  | "device_shared" // un aparato en 3+ cuentas dentro de la ventana del vigilante
  | "account_change" // cambio de MFA, correo o contraseña
  | "change_burst" // 2+ cambios sensibles en 30 minutos
  | "payout_after_change"; // retiro poco después de un cambio sensible

export interface Signal {
  id: string;
  kind: SignalKind;
  severity: 1 | 2 | 3;
  agent: AgentName;
  seq: number; // evento que la originó
  ts: string;
  userId: string;
  entities: Entity[];
  text: string; // explicación en lenguaje natural (es lo que se guarda en Meko)
  /**
   * IP del evento, solo en new_device: la granja distingue una familia (una sola IP) de una banda (varias IP).
   * Va aparte de `entities` para que la memoria no la use al buscar: compartir IP no suma puntos.
   * Las señales grabadas antes de este campo no la traen, y con ellas la regla queda como siempre.
   */
  ip?: string;
  /** Solo en new_device: la cuenta ya había entrado antes desde esa IP (su conexión de casa). Las IP de una banda no lo son. */
  homeIp?: boolean;
}

export type Action = "BLOCK" | "ALERT" | "ALLOW";

export interface Reason {
  kind: SignalKind | "slow_campaign" | "device_farm" | "known_pattern";
  points: number;
  agent: AgentName;
  fromSeq: number;
  detail: string;
  /** Subred o aparato al que apunta un patrón. El flujo decide qué bloquear con esto, nunca con el texto de `detail`. */
  entity?: Entity;
}

/**
 * Lo que decide el Investigador. No lleva la etiqueta del ataque (attackId): los agentes nunca la ven.
 * Las métricas la leen del evento (metrics.ts), y labels.test.ts comprueba que sin etiquetas se decide lo mismo.
 */
export interface Decision {
  seq: number;
  eventId: string;
  userId: string;
  eventType: AuthEvent["type"];
  action: Action;
  score: number;
  reasons: Reason[];
  memoryHits: number; // señales que se recuperaron de la memoria compartida
}

export const entitiesOf = (e: AuthEvent): Entity[] => [
  `user:${e.userId}`,
  `ip:${e.ip}`,
  `subnet:${e.ip.split(".").slice(0, 3).join(".")}`,
  `device:${e.deviceId}`,
];
