// Textos de la página «Cómo funciona» (/como-funciona y /en/how-it-works).
import type { Lang } from "./i18n";

export type HowStats = { events: string; writes: number; reads: number; model: string; explained: number };

const es = {
  path: "/como-funciona",
  nav: "Cómo funciona",
  title: "Cómo funciona",
  metaTitle: "Cómo funciona",
  metaDesc: "En cuatro pasos y con un caso de la corrida: tres vigilantes guardan señales en Meko y un Investigador las junta para detener ataques repartidos en horas.",
  h1: "Cómo funciona Mou Memory",
  lead: "Cuatro agentes y una memoria compartida en Meko. Aquí está el recorrido completo, con un caso de la corrida.",
  diagram: {
    label: "Recorrido de un evento por los agentes",
    events: "Eventos",
    eventsSub: "Inicios de sesión, cambios y retiros",
    watchers: "3 vigilantes",
    watcherNames: ["Inicios de sesión", "Dispositivos", "Comportamiento"],
    watchersSub: "Cada uno ve una ventana de 2 horas",
    memory: "Memoria en Meko",
    memorySub: "Señales de todos, sin límite de tiempo",
    investigator: "Investigador",
    investigatorSub: "Junta las señales y suma puntos",
    decision: "Decisión",
    actions: ["Permitir", "Alerta", "Bloqueo"],
    add: "guarda",
    search: "busca",
  },
  stepsTitle: "Cuatro pasos",
  steps: [
    { t: "Llegan los eventos", d: "Cada inicio de sesión, cambio de contraseña o retiro entra a los agentes en orden, como pasaría en un banco o una billetera.", fact: ({ events }: HowStats) => `En la corrida: ${events} eventos sintéticos de 50 cuentas en 3 días, con 5 ataques sembrados.` },
    { t: "Tres vigilantes miran, cada uno su parte", d: "Uno mira los inicios de sesión, otro los aparatos y otro el comportamiento. Cada uno solo conecta lo que pasó en sus últimas 2 horas, como un agente con contexto limitado; los de inicios de sesión y aparatos guardan además un perfil por cuenta (último acceso, aparatos conocidos y conexión de casa). Solo lo que parece riesgo se vuelve señal y va a Meko; los eventos normales no se guardan.", fact: ({ writes }: HowStats) => `En la corrida: ${writes} señales guardadas con memory_add.` },
    { t: "El Investigador junta la memoria", d: "Cuando un evento trae una señal, o mueve dinero o la seguridad de la cuenta, busca en Meko lo que los tres vieron antes, aunque haya pasado más de 2 horas. Así aparecen dos patrones que ningún vigilante ve solo: la campaña lenta (una subred que falla en 5 o más cuentas) y la granja (un aparato nuevo en 3 o más cuentas). Un índice local se salta las búsquedas que no pueden sumar ni un punto.", fact: ({ reads }: HowStats) => `En la corrida: ${reads} búsquedas con memory_search.` },
    { t: "Decide con reglas y explica después", d: "Cada señal suma puntos. Con 3 hay una alerta y con 4, un bloqueo: se congela la cuenta o, si el intento falló, se bloquea la IP o la subred. Las reglas deciden; un modelo de lenguaje solo redacta la explicación, que queda guardada en Meko junto con la traza.", fact: ({ model, explained: n }: HowStats) => `En la corrida: ${model} explicó ${n} decisiones.` },
  ],
  caseTitle: "Un caso de la corrida: la granja de dispositivos",
  caseLead: "El mismo aparato entra a tres cuentas en menos de tres horas. Así lo ve cada sistema.",
  alone: "Agentes solos",
  meko: "Con memoria en Meko",
  loginWhat: (i: number, u: string, city: string, dev: string) =>
    i === 0 ? `La cuenta ${u} entra desde ${city} con el aparato ${dev}, que nunca había usado.` : `El mismo ${dev} entra a la cuenta ${u} desde ${city}.`,
  logins: [
    { alone: "Aparato nuevo, 1 punto. Solo lo cruza con otras cuentas durante 2 horas.", meko: "Aparato nuevo, 1 punto. Queda guardado en Meko." },
    { alone: "Lo ve en 2 cuentas: todavía no es sospechoso.", meko: "Lo ve en 2 cuentas: todavía no es sospechoso." },
    { alone: "La primera entrada ya pasó de las 2 horas y ya no la cruza. 1 punto: permitido.", meko: "Meko recuerda las 3 cuentas: granja de dispositivos. 4 puntos: cuenta congelada." },
  ],
  payout: {
    what: (u: string, amount: string) => `El atacante intenta retirar ${amount} de la cuenta ${u}.`,
    alone: (amount: string) => `Se lleva ${amount}.`,
    meko: "No puede: la cuenta ya estaba congelada.",
  },
  caseFoot: (alone: string) => `En toda la corrida, esta granja se llevó ${alone} con agentes solos y $0 con Meko.`,
  pointsTitle: "Cuántos puntos suma cada cosa",
  points: [
    { p: "+1", t: "Señal leve", d: "Aparato nuevo, acceso desde el extranjero, cambio sensible." },
    { p: "+2", t: "Señal media", d: "Varios cambios seguidos, retiro poco después de un cambio, un aparato en 3 a 5 cuentas desde la IP de casa de todas (puede ser una familia)." },
    { p: "+3", t: "Señal fuerte o patrón de la memoria", d: "Fuerza bruta, viaje imposible, campaña lenta, granja (salvo que parezca una familia)." },
  ],
  // Las reglas de caducidad están en investigator.ts (applies) y en los dos patrones de score().
  thresholds: "Cada tipo de señal cuenta una sola vez por evento, así que repetir la misma señal no infla la suma. Las señales caducan a las 24 horas, salvo los intentos fallidos desde otro país, que solo cuentan contra su IP y su subred, y las pistas de la campaña lenta y la granja. La señal de retiro poco después de un cambio solo cuenta en ese mismo retiro.",
  ctaTitle: "Ahora corre tú los tres días",
  cta: "Ver la repetición",
  code: "Código en GitHub",
  honesty: "Los datos son sintéticos y los ataques están sembrados a propósito, para poder medir. Las cifras de esta página salen de una corrida real en Meko (semilla 42); el centro de control usa memoria local, en tu navegador.",
  time: (d: Date) => d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" }),
};

type HowDict = typeof es;

const en: HowDict = {
  path: "/en/how-it-works",
  nav: "How it works",
  title: "How it works",
  metaTitle: "How it works",
  metaDesc: "Four steps and one case from the run: three watchers save signals in Meko and an Investigator joins them to stop attacks spread over hours.",
  h1: "How Mou Memory works",
  lead: "Four agents and one shared memory in Meko. Here is the whole path, with a case from the run.",
  diagram: {
    label: "How an event moves through the agents",
    events: "Events",
    eventsSub: "Logins, changes and withdrawals",
    watchers: "3 watchers",
    watcherNames: ["Logins", "Devices", "Behavior"],
    watchersSub: "Each one sees a 2-hour window",
    memory: "Memory in Meko",
    memorySub: "Everyone's signals, with no time limit",
    investigator: "Investigator",
    investigatorSub: "Joins the signals and adds up points",
    decision: "Decision",
    actions: ["Allow", "Alert", "Block"],
    add: "saves",
    search: "searches",
  },
  stepsTitle: "Four steps",
  steps: [
    { t: "Events come in", d: "Every login, password change or withdrawal reaches the agents in order, as it would at a bank or a wallet.", fact: ({ events }) => `In the run: ${events} synthetic events from 50 accounts over 3 days, with 5 seeded attacks.` },
    { t: "Three watchers look, each at its own part", d: "One watches logins, one devices and one behavior. Each only connects events from its last 2 hours, like an agent with a limited context; the login and device watchers also keep a per-account profile (last login, known devices, home connection). Only what looks risky becomes a signal in Meko; normal events are never stored.", fact: ({ writes }) => `In the run: ${writes} signals saved with memory_add.` },
    { t: "The Investigator joins the memory", d: "When an event brings a signal, or moves money or account security, it searches Meko for what the three saw before, even more than 2 hours ago. That is how two patterns show up that no watcher sees alone: the slow campaign (one subnet failing on 5 or more accounts) and the farm (one new device on 3 or more accounts). A local index skips the searches that cannot add a point.", fact: ({ reads }) => `In the run: ${reads} searches with memory_search.` },
    { t: "It decides with rules and explains afterwards", d: "Each signal adds points: 3 raise an alert and 4 trigger a block, which freezes the account or, if the attempt failed, shuts out the IP or subnet. The rules decide; a language model only writes the explanation, which is saved in Meko with the trace.", fact: ({ model, explained: n }) => `In the run: ${model} explained ${n} decisions.` },
  ],
  caseTitle: "A case from the run: the device farm",
  caseLead: "The same device logs in to three accounts in under three hours. This is how each system sees it.",
  alone: "Agents alone",
  meko: "With memory in Meko",
  loginWhat: (i, u, city, dev) =>
    i === 0 ? `Account ${u} logs in from ${city} with device ${dev}, which it had never used.` : `The same ${dev} logs in to account ${u} from ${city}.`,
  logins: [
    { alone: "New device, 1 point. Cross-checked with other accounts for 2 hours only.", meko: "New device, 1 point. Saved in Meko." },
    { alone: "Seen on 2 accounts: not suspicious yet.", meko: "Seen on 2 accounts: not suspicious yet." },
    { alone: "The first login is more than 2 hours old and is no longer linked. 1 point: allowed.", meko: "Meko remembers all 3 accounts: device farm. 4 points: account frozen." },
  ],
  payout: {
    what: (u, amount) => `The attacker tries to withdraw ${amount} from account ${u}.`,
    alone: (amount) => `Takes ${amount}.`,
    meko: "Cannot: the account was already frozen.",
  },
  caseFoot: (alone) => `Over the whole run, this farm took ${alone} with agents alone and $0 with Meko.`,
  pointsTitle: "How many points each thing adds",
  points: [
    { p: "+1", t: "Weak signal", d: "New device, login from abroad, sensitive change." },
    { p: "+2", t: "Medium signal", d: "Several changes in a row, withdrawal shortly after a change, one device on 3 to 5 accounts from the home IP they all share (could be a family)." },
    { p: "+3", t: "Strong signal or memory pattern", d: "Brute force, impossible travel, slow campaign, device farm (unless it looks like a family)." },
  ],
  thresholds: "Each kind of signal counts once per event, so repeating the same signal does not inflate the total. Signals expire after 24 hours, except failed logins from abroad, which count only against their IP and subnet, and the clues behind the slow campaign and the farm. The withdrawal-shortly-after-a-change signal counts only on that withdrawal.",
  ctaTitle: "Now run the three days yourself",
  cta: "Watch the replay",
  code: "Code on GitHub",
  honesty: "The data is synthetic and the attacks are seeded on purpose, so they can be measured. The figures on this page come from a real run in Meko (seed 42); the control center uses local memory, in your browser.",
  time: (d) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/Mexico_City" }),
};

export const HOW: Record<Lang, HowDict> = { es, en };
