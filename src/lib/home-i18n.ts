// Textos de las secciones de la portada que cuentan la historia: por qué es difícil, el caso, Meko y cómo revisarlo.
// Las cifras de la corrida llegan como parámetros: salen de public/panel-data.json y de results/, no se escriben a mano aquí.
import type { Lang } from "./i18n";

const es = {
  tag: "ContextCon · Reto 3",
  menu: "Menú",
  nav: { hard: "Por qué es difícil", meko: "Meko", check: "Revísalo" },
  hard: {
    title: "Por qué es difícil",
    lead: "En los ataques difíciles, ningún paso basta, solo, para bloquear. Hay que unir pistas separadas por horas y por cuentas sin congelar a clientes honestos.",
    // Cifra revisada en la página 12 del informe: son denuncias en EE. UU., no el total del delito ni solo de bancos.
    real: { d: "En 2025, el IC3 del FBI recibió unas 4,700 denuncias por robo de cuentas, con US$359.7 millones en pérdidas reportadas.", source: "FBI IC3, informe anual 2025, p. 12", url: "https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf" },
    time: {
      t: "Se reparte en el tiempo",
      d: (h: string) => `Cada agente conecta solo sus últimas 2 horas, y la campaña lenta tarda ${h} h desde su primer intento hasta el retiro.`,
      aria: (n: number) => `${n} pasos de la campaña lenta repartidos en los 3 días, con la franja de 2 horas que ve un agente solo`,
    },
    accounts: {
      t: "Se reparte en cuentas",
      d: (n: number) => `Un aparato entra a ${n} cuentas. Cada vigilante ve una entrada normal; juntas forman una granja.`,
      aria: (n: number) => `${n} cuentas a las que entró el mismo aparato`,
    },
    normal: {
      t: "Cada paso parece normal",
      d: (m: string) => `En el phishing el ladrón ya tiene la contraseña y retira ${m}. Un cliente legítimo da cada uno de esos pasos.`,
    },
    honest: {
      t: "Bloquear de más también daña",
      d: (n: number) => `Un cliente legítimo entra ${n} veces desde Madrid. Congelarlo sería un error que habría que explicarle al cliente, al analista y al regulador.`,
      who: "Cliente de viaje",
      alerts: "0 alertas con Meko",
    },
    close: (tokens: string) => `Y darle todo a un modelo no escala: los 3 días son unos ${tokens} tokens por decisión.`,
  },
  farm: {
    title: "Un caso de la corrida: la granja de dispositivos",
    lead: (n: number, h: number) => `El mismo aparato entra a ${n} cuentas en menos de ${h} horas, y luego el ladrón intenta retirar.`,
    both: "Los dos sistemas",
    more: "Ver el caso completo",
  },
  meko: {
    title: "Así usamos Meko",
    lead: "Meko, de Yugabyte, es una plataforma de memoria y contexto para agentes de IA. Aquí hace siete trabajos, y cada uno deja evidencia.",
    flow: ["Vigilantes", "Memoria en Meko", "Investigador", "Decisión", "Explicador", "Traza en Meko"],
    flowLabel: "Recorrido de una decisión",
    tokensCaption: (n: number, meko: number, local: number) =>
      `tokens por decisión: los 3 días completos contra lo que el Investigador recupera de la memoria (promedio de las ${n} alertas y bloqueos). Se midió con la memoria local exacta: ahí hubo ${local} señales por decisión y Meko devolvió ${meko}.`,
    parts: {
      memory: { t: "Memoria", n: (w: number) => `${w} señales`, d: (e: string, r: number) => `Solo lo que parece riesgo, de ${e} eventos. ${r} búsquedas del Investigador.` },
      kb: { t: "Base de conocimiento", n: (k: number) => `${k} consultas`, d: "La guía de fraude que cita cada explicación." },
      traces: { t: "Trazas", n: (k: number) => `${k} trazas`, d: "Entrada, explicación e ids de cada alerta y bloqueo." },
      artifacts: { t: "Reportes", n: (k: number) => `${k} reportes`, d: "Uno por incidente, con su huella SHA-256." },
      packs: { t: "Datapacks", n: () => "2, separados", d: "Señales crudas en uno; patrones confirmados en otro." },
      collective: { t: "Memoria colectiva", n: (k: number) => `${k} patrones`, d: "La semana siguiente, Meko reconoce a la banda." },
      learning: { t: "Autoaprendizaje", n: (k: number) => `${k} búsquedas corregidas`, d: (scores: string[]) => `Meko avisó que salían flojas. Con un hecho corto por patrón pasaron de calidad baja a alta (${scores.join(" y ")}).`, link: "Ver la evidencia" },
    },
    novelTitle: "Qué tiene de nuevo",
    victim: { t: "Olvida a la víctima, no al atacante", d: (a: string, b: string, c: string) => `En las semillas 101 a 300, alertas falsas por corrida: de ${a} a ${b}. Con la regla de una hora corregida, ${c}.` },
    measured: { t: "Meko medido contra una memoria exacta", d: (m: number, x: number) => `${m} señales recuperadas contra ${x}.` },
    dev: "Para desarrolladores",
    devText: (conv: string, pack: string) =>
      `Herramientas: memory_add y memory_search (señales), knowledgebase_search (guía), artifact_put (reportes), memory_promote y context_search (patrones), y una traza por cada alerta y cada bloqueo. Conversación ${conv}, datapack ${pack}. No usa AMP: todo pasa por las herramientas MCP del datapack.`,
  },
  analyst: {
    who: "Para el equipo de riesgo de una fintech, un neobanco o una billetera: abre la alerta, revisa pistas, puntos y traza, y la confirma o la libera.",
    own: { before: "Con tus propios eventos: suelta el archivo en el", link: "centro de control", after: ", o corre" },
    confirm: "Confirmar fraude",
    release: "Liberar",
    confirmed: "Confirmada como fraude.",
    released: "Liberada: el cliente sigue operando.",
    releasedBlock: "Liberado: aquí se levantaría el bloqueo.",
    local: "Solo en este navegador; no se guarda en ningún lado.",
    effect: { before: "En el", link: "centro de control", after: ", tu decisión cambia lo que hacen los agentes después." },
    undo: "Deshacer",
  },
  check: {
    title: "Revísalo tú mismo",
    lead: (n: number) => `Sin llaves ni cuentas. «pnpm test» reconstruye los ${n} reportes con la misma huella que guardó Meko.`,
    copy: "Copiar comandos",
    copied: "Copiado",
    failed: "Seleccionado: cópialo a mano",
    readme: "Leer el README",
    walk: "Recorridos de decisiones",
  },
  footer: {
    by: "Hecho por ALFA, Mongli DAO, para ContextCon, reto 3: Remember the Attacker.",
    materials: "Materiales",
  },
};

type HomeDict = typeof es;

const en: HomeDict = {
  tag: "ContextCon · Challenge 3",
  menu: "Menu",
  nav: { hard: "Why it's hard", meko: "Meko", check: "Check it" },
  hard: {
    title: "Why it's hard",
    lead: "In the hard attacks, no single step is enough to block. The clues are hours and accounts apart, and honest customers must not get frozen.",
    real: { d: "In 2025, the FBI's IC3 received about 4,700 account takeover complaints, with US$359.7 million in reported losses.", source: "FBI IC3, 2025 Annual Report, p. 12", url: "https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf" },
    time: {
      t: "Spread over time",
      d: (h) => `Each agent only connects its last 2 hours, and the slow campaign takes ${h} h from its first attempt to the withdrawal.`,
      aria: (n) => `${n} steps of the slow campaign spread over the 3 days, with the 2-hour strip an agent alone sees`,
    },
    accounts: {
      t: "Spread over accounts",
      d: (n) => `One device logs in to ${n} accounts. Each watcher sees a normal login; together they make a farm.`,
      aria: (n) => `${n} accounts the same device logged in to`,
    },
    normal: {
      t: "Every step looks normal",
      d: (m) => `In the phishing attack the thief already has the password and withdraws ${m}. Legitimate customers take each of those steps.`,
    },
    honest: {
      t: "Blocking too much also hurts",
      d: (n) => `A legitimate customer logs in ${n} times from Madrid. Freezing them would be a mistake to explain to the customer, the analyst and the regulator.`,
      who: "Traveling customer",
      alerts: "0 alerts with Meko",
    },
    close: (tokens) => `And handing everything to a model does not scale: the 3 days are about ${tokens} tokens per decision.`,
  },
  farm: {
    title: "A case from the run: the device farm",
    lead: (n, h) => `The same device logs in to ${n} accounts in under ${h} hours, and then the thief tries to withdraw.`,
    both: "Both systems",
    more: "See the full case",
  },
  meko: {
    title: "How we use Meko",
    lead: "Meko, by Yugabyte, is a memory and context platform for AI agents. Here it does seven jobs, and each one leaves evidence.",
    flow: ["Watchers", "Memory in Meko", "Investigator", "Decision", "Explainer", "Trace in Meko"],
    flowLabel: "Path of one decision",
    tokensCaption: (n, meko, local) =>
      `tokens per decision: the full 3 days against what the Investigator recalls from memory (average over the ${n} alerts and blocks). Measured with the exact local memory: it had ${local} signals per decision and Meko returned ${meko}.`,
    parts: {
      memory: { t: "Memory", n: (w) => `${w} signals`, d: (e, r) => `Only what looks risky, out of ${e} events. ${r} Investigator searches.` },
      kb: { t: "Knowledge base", n: (k) => `${k} lookups`, d: "The fraud guide every explanation cites." },
      traces: { t: "Traces", n: (k) => `${k} traces`, d: "Input, explanation and ids of every alert and block." },
      artifacts: { t: "Reports", n: (k) => `${k} reports`, d: "One per incident, with its SHA-256 fingerprint." },
      packs: { t: "Datapacks", n: () => "2, kept apart", d: "Raw signals in one; confirmed patterns in the other." },
      collective: { t: "Collective memory", n: (k) => `${k} patterns`, d: "The next week, Meko recognizes the gang." },
      learning: { t: "Self-learning", n: (k) => `${k} searches fixed`, d: (scores) => `Meko flagged them as weak. With one short fact per pattern, they went from low to high quality (${scores.join(" and ")}).`, link: "See the evidence" },
    },
    novelTitle: "What is new",
    victim: { t: "Forget the victim, not the attacker", d: (a, b, c) => `On seeds 101 to 300, false alerts per run: from ${a} to ${b}. With the one-hour rule fixed, ${c}.` },
    measured: { t: "Meko measured against an exact memory", d: (m, x) => `${m} signals recalled against ${x}.` },
    dev: "For developers",
    devText: (conv, pack) =>
      `Tools: memory_add and memory_search (signals), knowledgebase_search (guide), artifact_put (reports), memory_promote and context_search (patterns), and one trace per alert and block. Conversation ${conv}, datapack ${pack}. No AMP: everything goes through the datapack's MCP tools.`,
  },
  analyst: {
    who: "For the risk team at a fintech, a neobank or a wallet: open the alert, check clues, points and trace, and confirm or release it.",
    own: { before: "With your own events: drop the file in the", link: "control center", after: ", or run" },
    confirm: "Confirm fraud",
    release: "Release",
    confirmed: "Confirmed as fraud.",
    released: "Released: the customer keeps going.",
    releasedBlock: "Released: the block would be lifted here.",
    local: "Only in this browser; nothing is saved anywhere.",
    effect: { before: "In the", link: "control center", after: ", your decision changes what the agents do next." },
    undo: "Undo",
  },
  check: {
    title: "Check it yourself",
    lead: (n) => `No keys, no accounts. “pnpm test” rebuilds the ${n} reports with the same fingerprint Meko stored.`,
    copy: "Copy commands",
    copied: "Copied",
    failed: "Selected: copy it by hand",
    readme: "Read the README",
    walk: "Decision walkthroughs",
  },
  footer: {
    by: "Made by ALFA, Mongli DAO, for ContextCon, challenge 3: Remember the Attacker.",
    materials: "Materials",
  },
};

export const HOME: Record<Lang, HomeDict> = { es, en };
