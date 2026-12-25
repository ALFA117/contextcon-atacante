// Constantes de las reglas, sin lógica: la interfaz puede importarlas sin cargar a los agentes.

/**
 * Los vigilantes solo correlacionan por su cuenta una ventana corta (2 horas), como un agente con contexto limitado; aparte,
 * el de inicios de sesión y el de aparatos guardan un perfil mínimo por cuenta (último acceso, aparatos conocidos y conexión de casa).
 * La historia entre cuentas anterior a la ventana solo se conserva si se comparte en la memoria. La portada y «Ataques» dibujan esta misma franja.
 */
export const WINDOW_MS = 2 * 3600_000;

/** Puntos desde los que el Investigador bloquea, y desde los que solo avisa a un analista. */
export const BLOCK_AT = 4;
export const ALERT_AT = 3;

/** País de casa de los clientes: un acceso o intento desde otro país suma como extranjero. Con eventos propios se cambia con --home. */
export const HOME_COUNTRY = "MX";

/** Posible tableta familiar: hasta cuántas cuentas puede tener el aparato. Con más, es una granja aunque todas entren desde su casa. */
export const FAMILY_MAX = 5;
/** Días distintos que una cuenta debe haber entrado desde una IP, con un aparato habitual que no comparte, para que esa IP sea su casa. */
export const HOME_DAYS = 3;
