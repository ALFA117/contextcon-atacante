import { DICT, type Lang } from "@/lib/i18n";
import type { Case } from "@/lib/live/session";
import { netOf } from "@/lib/live/web";

// Las horas van en la Ciudad de México, como en el resto del sitio: ahí viven los clientes de la corrida.
const TZ = "America/Mexico_City";
const make = (lang: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(lang === "es" ? "es-MX" : "en-US", { timeZone: TZ, hourCycle: "h23", ...o });
const F = {
  es: { hour: make("es", { hour: "2-digit", minute: "2-digit" }), day: make("es", { weekday: "short" }), date: make("es", { weekday: "short", day: "numeric" }) },
  en: { hour: make("en", { hour: "2-digit", minute: "2-digit" }), day: make("en", { weekday: "short" }), date: make("en", { weekday: "short", day: "numeric" }) },
};

/** «mar 07:41» */
export const clock = (lang: Lang, ts: string | number) => {
  const d = new Date(ts);
  return `${F[lang].day.format(d).replace(".", "")} ${F[lang].hour.format(d)}`;
};
/** «mar 5» */
export const dayName = (lang: Lang, ts: number) => {
  const p = F[lang].date.formatToParts(new Date(ts));
  const get = (type: string) => p.find((x) => x.type === type)?.value.replace(".", "") ?? "";
  return `${get("weekday")} ${get("day")}`;
};

/** «35 min», «3 h», «2 días». Redondea hacia abajo: nunca dice más tiempo del que pasó. */
export const span = (lang: Lang, ms: number) => {
  const min = Math.floor(ms / 60_000);
  if (min < 60) return `${Math.max(min, 1)} min`;
  const h = Math.floor(min / 60);
  if (h < 48) return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
  return `${Math.floor(h / 24)} ${lang === "es" ? "días" : "days"}`;
};

/** La ciudad en el idioma de la página: los datos la traen en español. */
export const cityName = (lang: Lang, city: string) => DICT[lang].names.city[city] ?? city;

/** El dato sin su prefijo, con la red terminada en «.*». */
export const plain = (entity: string) => {
  const id = entity.slice(entity.indexOf(":") + 1);
  return entity.startsWith("subnet:") ? `${id}.*` : id;
};

/** El aparato o la red que juntó a varias cuentas en un caso; null si el caso solo habla de la cuenta. */
export const hubOf = ({ event: e, decision: d }: Case): string | null => {
  const has = (...k: string[]) => d.reasons.some((r) => k.includes(r.kind));
  if (has("device_farm", "device_shared")) return `device:${e.deviceId}`;
  if (has("slow_campaign", "ip_bruteforce", "ip_known_bad")) return `subnet:${netOf(e.ip)}`;
  const known = d.reasons.find((r) => r.kind === "known_pattern")?.entity;
  return known?.replace(/^ip:(.*)\.\d+$/, "subnet:$1") ?? null;
};
