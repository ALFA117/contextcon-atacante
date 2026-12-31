// Textos que imprimen en la terminal los comandos del README (scripts/). Salen en inglés y, con --es, en español.
// Lo que esos comandos escriben en results/ sigue siempre en español.
import type { Lang } from "./i18n";

const es = {
  usage: "Uso:",
  oneSeed: (n: number, got: string) => `Solo se acepta una semilla y llegaron ${n}: ${got}.`,
  badSeed: (got: string) => `La semilla debe ser un número entero: ${got}.`,

  // Errores de parseArgs, que Node solo da en inglés (los traduce argsError, abajo).
  args: {
    unknown: (option: string) => `No existe la opción ${option}.`,
    needsValue: (option: string) => `${option} necesita un valor. Si empieza con guion, escríbelo así: ${option}=valor.`,
    noValue: (option: string) => `${option} no lleva valor.`,
    unexpected: (arg: string) => `Sobra «${arg}»: este comando solo acepta opciones.`,
  },

  // Nombre de cada corrida (SignalMemory.label), que en los archivos va en español.
  runLabel: (label: string) => label,

  // Tablas de src/lib/agents/metrics.ts
  table: {
    metric: "Métrica",
    detected: (n: number) => `Ataques detectados (de ${n})`,
    inTime: "Frenados antes del primer retiro",
    stolen: "Dinero robado",
    attempted: "Dinero que intentaron sacar",
    falseAlerts: "Alertas falsas",
    falseBlocks: "Bloqueos falsos",
    frozenLegit: "Usuarios legítimos congelados",
    reads: "Consultas a memoria",
    writes: "Señales guardadas",
    byAttack: "Por ataque",
    blockedAt: (seq: number) => `bloqueado en #${seq}`,
    before: (n: number) => ` (${n} eventos antes del daño)`,
    after: (n: number) => ` (${n} eventos después del primer retiro)`,
    butStole: (amount: string) => `, robó ${amount}`,
    alertOnly: (seq: number, amount: string) => `solo alerta en #${seq}, robó ${amount}`,
    missed: (amount: string) => `no lo vio, robó ${amount}`,
    blocks: "Bloqueos",
    alerts: "Alertas",
    prevented: "Eventos impedidos",
    payoutsStopped: "Retiros detenidos",
    frozen: "Cuentas congeladas",
  },

  // pnpm data:gen
  dataGen: {
    seed: (seed: number, events: number, attack: number) => `Semilla ${seed}: ${events} eventos (${attack} de ataque)`,
    attack: (id: string, first: number, damage: number | null, stolen: string) => `  ${id.padEnd(24)} desde #${first}  ${damage === null ? "sin daño" : `daño en #${damage}`}  robado ${stolen}`,
  },

  // pnpm run:compare
  compare: {
    usage: ["[semilla] [--meko] [--explain] [--panel --out archivo.json] [--limit N] [--es]", "--events archivo.json [--home MX] [--limit N] [--es]"],
    badLimit: (got: string) => `--limit debe ser un número entero mayor que 0: ${got}.`,
    eventsPath: "--events necesita la ruta de un archivo JSON.",
    seedOrEvents: "Usa una semilla o --events, no las dos.",
    eventsLocal: "--events corre solo en local: sin --meko ni --explain.",
    eventsNoPanel: "--events no escribe datos del panel: el panel solo muestra las corridas publicadas.",
    homeNeedsEvents: "--home solo sirve con --events: los clientes de las semillas son de México.",
    badHome: (got: string) => `--home debe ser un código de país de 2 o 3 letras, como MX o ES: ${got}.`,
    panelNeedsOut: (seed: number, official: string) => `Con --panel indica --out (por ejemplo --out public/runs/seed-${seed}.json). Sin --out solo se escribe ${official}, con la semilla 42 y --meko.`,
    outNeedsPanel: "--out solo sirve con --panel.",
    notJson: (file: string, why: string) => `No se pudo leer ${file} como JSON: ${why}`,
    flagged: (e: { seq: number; action: string; type: string; user: string; city: string; score: number; why: string }) => `#${e.seq} ${e.action} · ${e.type} de ${e.user} desde ${e.city} (${e.score} puntos): ${e.why}`,
    eventsTitle: (file: string) => `Eventos de ${file}`,
    eventsInfo: (n: number, home: string) => `${n} eventos · país de casa ${home}`,
    warning: (w: string) => `Aviso: ${w}`,
    unlabeled: "Sin etiquetas attackId: se muestran los bloqueos y las alertas, sin métricas por ataque.",
    flaggedTitle: (label: string) => `Alertas y bloqueos · ${label}`,
    none: "(ninguna)",
    results: (md: string, json: string) => `Resultados → ${md} y ${json}`,
    explained: (seq: number, input: number, output: number, ms: number) => `  explicado #${seq} (${input}+${output} tokens, ${ms} ms)`,
    seedTitle: (seed: number, n: number) => `Semilla ${seed} · ${n} eventos`,
    time: "Tiempo:",
    panelData: (file: string) => `Datos del panel → ${file}`,
  },

  // Lector de eventos propios (src/lib/data/events-file.ts)
  events: {
    notList: "El archivo debe ser un arreglo de eventos, o un objeto con `events` como el que escribe `pnpm data:gen`.",
    empty: "El archivo no trae eventos.",
    title: "El archivo de eventos tiene errores:",
    more: (n: number) => `… y ${n} errores más.`,
    where: (n: number) => `evento ${n} del archivo`,
    notObject: "debe ser un objeto.",
    missing: (field: string, what: string) => `${field} falta; debe ser ${what}.`,
    invalid: (field: string, got: string, what: string) => `${field} no vale (${got}); debe ser ${what}.`,
    text: "un texto no vacío y sin caracteres de control",
    ip: "una IP válida: cada número entre 0 y 255 y sin ceros a la izquierda",
    ts: "una fecha ISO 8601 con zona horaria, como 2027-01-04T14:10:00Z o 2027-01-04T08:10:00-06:00",
    type: (types: string) => `uno de estos: ${types}`,
    lat: "un número entre -90 y 90 (el viaje imposible lo necesita)",
    lon: "un número entre -180 y 180 (el viaje imposible lo necesita)",
    amount: "el monto del retiro, un número desde 0",
    attackId: "un texto sin caracteres de control o null",
    id: "un texto sin caracteres de control o un número",
    notV4: (n: number) => `${n} eventos con una IP que no es IPv4: la regla de subred (/24) no los agrupa.`,
    twins: (field: "userId" | "deviceId", n: number, example: string) => `${n} ${field === "userId" ? "usuarios" : "aparatos"} que solo difieren en mayúsculas (${example}): cuentan como distintos. Si son el mismo, escríbelos siempre igual.`,
    repeated: (n: number) => `${n} eventos repetidos (mismo id y mismo contenido): se cuentan una sola vez.`,
    reused: (n: number, example: string) => `${n} id se repiten en eventos distintos (${example}): se cuentan todos.`,
    trimmed: (n: number) => `${n} textos traían espacios al borde o letras compuestas de otra forma: se leyeron ya limpios.`,
    allForeign: (home: string) => `Ningún evento es de ${home}: todos cuentan como extranjeros. Cambia el país de tus clientes (en la terminal, --home) o revisa el campo country.`,
  },

  // pnpm run:robustness
  robustness: {
    usage: "[desde] [hasta] [--es]",
    badRange: "Indica dos semillas enteras, la primera no mayor que la segunda.",
    title: (from: number, to: number, n: number) => `Semillas ${from} a ${to} · ${n} corridas en local, sin Meko · promedio por corrida`,
    systems: { silos: "Solos, 2 h", silosLong: "Solos, los 3 días", shared: "Memoria compartida, 2 h" },
    metric: "Métrica",
    detected: "Ataques detectados (de 5)",
    inTime: "Ataques frenados a tiempo (de 5)",
    stolen: "Dinero robado",
    stolenMax: "Dinero robado en la peor corrida",
    zeroStolen: "Corridas sin nada robado",
    falseAlerts: "Alertas falsas",
    falseBlocks: "Bloqueos falsos",
    frozenRuns: "Corridas que congelaron a un cliente honesto",
    byAttack: "Corridas que frenaron a tiempo cada ataque",
    of: (k: number, n: number) => `${k} de ${n}`,
  },

  // pnpm run:week2
  week2: {
    usage: "[semilla] [--meko] [--es]",
    title: (seed: number) => `Semana 2 · semilla ${seed} · la banda de la semana 1 vuelve`,
    noPack: "Falta MEKO_PATTERNS_DATAPACK_ID en .env.local",
    learned: "Aprendido:",
    opened: "Playbook abierto:",
    noPatterns: "El datapack de patrones no devolvió memorias colectivas.",
    metric: "Métrica",
    forget: "Sin la semana 1",
    remember: "Recordando la semana 1",
    farmEntered: "Cuentas a las que entró la granja",
    slowAttempts: "Contraseñas que probó la campaña lenta",
    farmFirstBlock: "La granja se frenó en la cuenta número",
    never: "nunca",
    stolen: "Dinero robado",
    falseAlerts: "Alertas falsas",
    falseBlocks: "Bloqueos falsos",
    reads: "Consultas a la memoria de señales",
    playbook: (p: { patterns: number; searches: number; matches: number }) => `Patrones confirmados: ${p.patterns} · búsquedas de patrones: ${p.searches} · eventos que coincidieron con uno: ${p.matches}`,
  },

  // pnpm run:recall
  recall: {
    badFlow: "La repetición local no sigue el flujo de la corrida oficial; la comparación no vale.",
    signal: (s: { seq: number; kind: string; userId: string; hoursBefore: number }) => `#${s.seq} (${s.kind} de ${s.userId}, ${s.hoursBefore} h antes)`,
    title: (seed: number) => `Recuperación de la memoria compartida · semilla ${seed} · corrida oficial en Meko contra la repetición local`,
    sameFlow: (f: { blocks: number; prevented: number; signals: number }) => `Mismo flujo: ${f.blocks} bloqueos, ${f.prevented} eventos impedidos y ${f.signals} señales iguales.`,
    queries: (meko: number, local: number) => `Consultas a la memoria: ${meko} en Meko y ${local} en local.`,
    decisions: (meko: number, local: number, only: number, empty: number) => `Decisiones: ${meko} en Meko y ${local} en local. De ${only} consultas que dependían solo de la memoria, ${empty} volvieron sin una señal útil en Meko.`,
    hits: (equal: number, n: number, meko: number, local: number) => `memoryHits iguales en ${equal} de ${n} alertas y bloqueos guardados (${meko} señales recordadas en Meko, ${local} en local).`,
    missing: (m: { seq: number; action: string; official: number; local: number }, why: string) => `  #${m.seq} ${m.action}: Meko ${m.official}, local ${m.local}. ${why}`,
    missingOne: (set: string) => `Faltó ${set}, que no sumaba puntos.`,
    missingAny: (sets: string) => `Faltó uno de estos conjuntos, ninguno sumaba puntos: ${sets}.`,
    missingUnknown: "Ningún conjunto reproduce las razones grabadas.",
    localOnly: "Alertas o bloqueos que solo hubo en local:",
    localOnlyRow: (d: { seq: number; action: string; score: number; userId: string }, alertAt: number, most: number, of: number, set: string) => `  #${d.seq} ${d.action} (${d.score} puntos, ${d.userId}): sin cualquiera de estas señales no llega a ${alertAt} puntos, así que Meko devolvió como mucho ${most} de ${of}: ${set}.`,
    officialOnly: (list: string) => `Decisiones de Meko que la versión local no repite: ${list}.`,
    biggest: (n: number, seq: number, total: number) => `La consulta local más grande devolvió ${n} señales contando la del propio evento (#${seq}), de ${total} en la corrida.`,
    note: "La versión local recuerda todo lo que toca las entidades del evento. Meko busca por parecido: devuelve hasta 40 memorias y descarta las de relevancia menor a 0.2. Cualquiera de las dos cosas explica lo que faltó; con lo grabado no se puede saber cuál.",
  },

  // pnpm run:context (contextSummary en src/lib/context-budget.ts)
  context: {
    title: (seed: number) => `Presupuesto de contexto · semilla ${seed} · en local, sin Meko ni Groq (tokens ≈ caracteres / 4)`,
    flow: (events: string, hours: number, csv: string, json: string) => `Flujo completo (${events} eventos en ${hours} horas, sin la etiqueta attackId): ≈ ${csv} tokens en CSV y ≈ ${json} en JSON.`,
    window: (hours: number, events: number, tokens: string) => `Ventana propia de cada vigilante (${hours} h): como mucho ${events} eventos, ≈ ${tokens} tokens en CSV.`,
    signals: (n: number, tokens: string) => `Señales compartidas en la memoria: ${n}, ≈ ${tokens} tokens de texto.`,
    explained: (n: number, meko: { meanSignals: number; maxSignals: number }, local: { meanSignals: number; maxSignals: number; meanTokens: number; maxTokens: number }) =>
      `Recuperado por cada alerta o bloqueo explicado (${n}): ${meko.meanSignals} señales de promedio y ${meko.maxSignals} como máximo en Meko; en local, ${local.meanSignals} y ${local.maxSignals}, ≈ ${local.meanTokens} tokens de promedio y ≈ ${local.maxTokens} como máximo.`,
    perQuery: (q: { queries: number; meanSignals: number; maxSignals: number; maxSeq: number; meanTokens: number; maxTokens: number }) =>
      `Recuperado por consulta en local (${q.queries}): ${q.meanSignals} señales de promedio y ${q.maxSignals} como máximo (#${q.maxSeq}), ≈ ${q.meanTokens} tokens de promedio y ≈ ${q.maxTokens} como máximo.`,
    explanation: (mean: string, total: string, input: string, output: string) => `Explicación de cada decisión (tokens reales de Groq): ${mean} de promedio, ${total} en total (${input} de entrada y ${output} de salida).`,
    index: "Índice local de entidades con señales (solo las llaves; el contenido se lee de la memoria):",
    seed: (seed: number, withIndex: number, without: number) => `  semilla ${seed}: ${withIndex} búsquedas con el índice y ${without} sin él. `,
    same: (alerts: number, blocks: number, prevented: number, stolen: string) => `Mismas alertas (${alerts}), bloqueos (${blocks}), eventos impedidos (${prevented}) y dinero robado (${stolen})`,
    changed: "Cambian decisiones",
    extra: (n: number, nothing: number, decided: number, zero: boolean) => `; de las ${n} búsquedas de más, ${nothing} no encuentran nada y ${decided} dan una decisión${zero ? " ALLOW de 0 puntos" : " nueva"}.`,
  },
};

export type CliDict = typeof es;

const RUN_LABELS: Record<string, string> = {
  "Sin memoria compartida": "No shared memory",
  "Memoria compartida (local, desarrollo)": "Shared memory (local, development)",
  "Memoria compartida (Meko)": "Shared memory (Meko)",
};
const s = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

const en: CliDict = {
  usage: "Usage:",
  oneSeed: (n, got) => `Only one seed is accepted, got ${n}: ${got}.`,
  badSeed: (got) => `The seed must be a whole number: ${got}.`,
  args: {
    unknown: (option) => `Unknown option ${option}.`,
    needsValue: (option) => `${option} needs a value. If it starts with a dash, write it like this: ${option}=value.`,
    noValue: (option) => `${option} does not take a value.`,
    unexpected: (arg) => `Unexpected argument "${arg}": this command only takes options.`,
  },
  runLabel: (label) => RUN_LABELS[label] ?? label,
  table: {
    metric: "Metric",
    detected: (n) => `Attacks detected (of ${n})`,
    inTime: "Stopped before the first withdrawal",
    stolen: "Money stolen",
    attempted: "Money they tried to take",
    falseAlerts: "False alerts",
    falseBlocks: "False blocks",
    frozenLegit: "Honest customers frozen",
    reads: "Memory searches",
    writes: "Signals stored",
    byAttack: "Per attack",
    blockedAt: (seq) => `blocked at #${seq}`,
    before: (n) => ` (${s(n, "event")} before the damage)`,
    after: (n) => ` (${s(n, "event")} after the first withdrawal)`,
    butStole: (amount) => `, ${amount} stolen`,
    alertOnly: (seq, amount) => `alert only at #${seq}, ${amount} stolen`,
    missed: (amount) => `missed, ${amount} stolen`,
    blocks: "Blocks",
    alerts: "Alerts",
    prevented: "Events prevented",
    payoutsStopped: "Withdrawals stopped",
    frozen: "Accounts frozen",
  },
  dataGen: {
    seed: (seed, events, attack) => `Seed ${seed}: ${s(events, "event")} (${attack} from attacks)`,
    attack: (id, first, damage, stolen) => `  ${id.padEnd(24)} from #${first}  ${damage === null ? "no damage" : `damage at #${damage}`}  stolen ${stolen}`,
  },
  compare: {
    usage: ["[seed] [--meko] [--explain] [--panel --out file.json] [--limit N] [--es]", "--events file.json [--home MX] [--limit N] [--es]"],
    badLimit: (got) => `--limit must be a whole number greater than 0: ${got}.`,
    eventsPath: "--events needs the path to a JSON file.",
    seedOrEvents: "Use a seed or --events, not both.",
    eventsLocal: "--events only runs locally: no --meko or --explain.",
    eventsNoPanel: "--events does not write panel data: the panel only shows the published runs.",
    homeNeedsEvents: "--home only works with --events: the customers in the seeds are from Mexico.",
    badHome: (got) => `--home must be a 2- or 3-letter country code, like MX or ES: ${got}.`,
    panelNeedsOut: (seed, official) => `With --panel, add --out (for example --out public/runs/seed-${seed}.json). Without --out it only writes ${official}, with seed 42 and --meko.`,
    outNeedsPanel: "--out only works with --panel.",
    notJson: (file, why) => `Could not read ${file} as JSON: ${why}`,
    flagged: (e) => `#${e.seq} ${e.action} · ${e.type} by ${e.user} from ${e.city} (${s(e.score, "point")}): ${e.why}`,
    eventsTitle: (file) => `Events from ${file}`,
    eventsInfo: (n, home) => `${s(n, "event")} · home country ${home}`,
    warning: (w) => `Warning: ${w}`,
    unlabeled: "No attackId labels: showing blocks and alerts, without per-attack metrics.",
    flaggedTitle: (label) => `Alerts and blocks · ${label}`,
    none: "(none)",
    results: (md, json) => `Results (in Spanish) → ${md} and ${json}`,
    explained: (seq, input, output, ms) => `  explained #${seq} (${input}+${output} tokens, ${ms} ms)`,
    seedTitle: (seed, n) => `Seed ${seed} · ${s(n, "event")}`,
    time: "Time:",
    panelData: (file) => `Panel data → ${file}`,
  },
  events: {
    notList: "The file must be an array of events, or an object with `events` like the one `pnpm data:gen` writes.",
    empty: "The file has no events.",
    title: "The events file has errors:",
    more: (n) => `… and ${s(n, "more error", "more errors")}.`,
    where: (n) => `event ${n} in the file`,
    notObject: "must be an object.",
    missing: (field, what) => `${field} is missing; it must be ${what}.`,
    invalid: (field, got, what) => `${field} is not valid (${got}); it must be ${what}.`,
    text: "non-empty text without control characters",
    ip: "a valid IP: each number between 0 and 255, with no leading zeros",
    ts: "an ISO 8601 date with a time zone, like 2027-01-04T14:10:00Z or 2027-01-04T08:10:00-06:00",
    type: (types) => `one of: ${types}`,
    lat: "a number between -90 and 90 (impossible travel needs it)",
    lon: "a number between -180 and 180 (impossible travel needs it)",
    amount: "the withdrawal amount, a number from 0 up",
    attackId: "text without control characters, or null",
    id: "text without control characters, or a number",
    notV4: (n) => `${s(n, "event")} with an IP that is not IPv4: the subnet rule (/24) does not group ${n === 1 ? "it" : "them"}.`,
    twins: (field, n, example) => `${field === "userId" ? s(n, "user") : s(n, "device")} written with different upper and lower case (${example}): each spelling counts as a different one. If they are the same, always write them the same way.`,
    repeated: (n) => `${s(n, "repeated event")} (same id and same content): counted only once.`,
    reused: (n, example) => `${s(n, "id")} used by different events (${example}): all of them count.`,
    trimmed: (n) => `${s(n, "text value")} had leading or trailing spaces, or accented letters encoded differently: cleaned up before reading.`,
    allForeign: (home) => `No event is from ${home}: they all count as foreign. Change your customers' country (in the terminal, --home) or check the country field.`,
  },
  robustness: {
    usage: "[from] [to] [--es]",
    badRange: "Give two whole-number seeds, the first no greater than the second.",
    title: (from, to, n) => `Seeds ${from} to ${to} · ${s(n, "local run")}, no Meko · average per run`,
    systems: { silos: "Alone, 2 h", silosLong: "Alone, all 3 days", shared: "Shared memory, 2 h" },
    metric: "Metric",
    detected: "Attacks detected (of 5)",
    inTime: "Attacks stopped in time (of 5)",
    stolen: "Money stolen",
    stolenMax: "Money stolen in the worst run",
    zeroStolen: "Runs with nothing stolen",
    falseAlerts: "False alerts",
    falseBlocks: "False blocks",
    frozenRuns: "Runs that froze an honest customer",
    byAttack: "Runs that stopped each attack in time",
    of: (k, n) => `${k} of ${n}`,
  },
  week2: {
    usage: "[seed] [--meko] [--es]",
    title: (seed) => `Week 2 · seed ${seed} · the gang from week 1 comes back`,
    noPack: "MEKO_PATTERNS_DATAPACK_ID is missing in .env.local",
    learned: "Learned:",
    opened: "Playbook open:",
    noPatterns: "The patterns datapack returned no collective memories.",
    metric: "Metric",
    forget: "Without week 1",
    remember: "Remembering week 1",
    farmEntered: "Accounts the farm got into",
    slowAttempts: "Passwords the slow campaign tried",
    farmFirstBlock: "Farm stopped at account number",
    never: "never",
    stolen: "Money stolen",
    falseAlerts: "False alerts",
    falseBlocks: "False blocks",
    reads: "Signal searches",
    playbook: (p) => `Confirmed patterns: ${p.patterns} · pattern searches: ${p.searches} · events that matched one: ${p.matches}`,
  },
  recall: {
    badFlow: "The local replay does not follow the flow of the official run; the comparison is not valid.",
    signal: (x) => `#${x.seq} (${x.kind} by ${x.userId}, ${x.hoursBefore} h earlier)`,
    title: (seed) => `Shared-memory recall · seed ${seed} · official Meko run vs. the local replay`,
    sameFlow: (f) => `Same flow: the same ${s(f.blocks, "block")}, ${s(f.prevented, "prevented event")} and ${s(f.signals, "signal")}.`,
    queries: (meko, local) => `Memory searches: ${meko} on Meko and ${local} locally.`,
    decisions: (meko, local, only, empty) => `Decisions: ${meko} on Meko and ${local} locally. Of ${s(only, "search", "searches")} that depended only on memory, ${empty} came back without a useful signal on Meko.`,
    hits: (equal, n, meko, local) => `Same memoryHits in ${equal} of ${n} stored alerts and blocks (${meko} signals recalled on Meko, ${local} locally).`,
    missing: (m, why) => `  #${m.seq} ${m.action}: Meko ${m.official}, local ${m.local}. ${why}`,
    missingOne: (set) => `Missing: ${set}, which added no points.`,
    missingAny: (sets) => `Missing one of these sets, none of which added points: ${sets}.`,
    missingUnknown: "No set reproduces the recorded reasons.",
    localOnly: "Alerts or blocks that only happened locally:",
    localOnlyRow: (d, alertAt, most, of, set) => `  #${d.seq} ${d.action} (${s(d.score, "point")}, ${d.userId}): without any one of these signals it does not reach ${alertAt} points, so Meko returned at most ${most} of ${of}: ${set}.`,
    officialOnly: (list) => `Meko decisions the local version does not repeat: ${list}.`,
    biggest: (n, seq, total) => `The largest local search returned ${s(n, "signal")}, counting the event's own (#${seq}), out of ${total} in the run.`,
    note: "The local version recalls everything that touches the event's entities. Meko searches by similarity: it returns up to 40 memories and drops those with relevance below 0.2. Either one explains what was missing; the recorded run cannot tell which.",
  },
  context: {
    title: (seed) => `Context budget · seed ${seed} · local, no Meko or Groq (tokens ≈ characters / 4)`,
    flow: (events, hours, csv, json) => `Whole stream (${events} events in ${hours} hours, without the attackId label): ≈ ${csv} tokens as CSV and ≈ ${json} as JSON.`,
    window: (hours, events, tokens) => `Each watcher's own window (${hours} h): at most ${events} events, ≈ ${tokens} tokens as CSV.`,
    signals: (n, tokens) => `Signals shared in memory: ${n}, ≈ ${tokens} tokens of text.`,
    explained: (n, meko, local) =>
      `Recalled per explained alert or block (${n}): ${meko.meanSignals} signals on average and ${meko.maxSignals} at most on Meko; locally, ${local.meanSignals} and ${local.maxSignals}, ≈ ${local.meanTokens} tokens on average and ≈ ${local.maxTokens} at most.`,
    perQuery: (q) =>
      `Recalled per local search (${q.queries}): ${q.meanSignals} signals on average and ${q.maxSignals} at most (#${q.maxSeq}), ≈ ${q.meanTokens} tokens on average and ≈ ${q.maxTokens} at most.`,
    explanation: (mean, total, input, output) => `Explanation of each decision (Groq's own token counts): ${mean} on average, ${total} in total (${input} in and ${output} out).`,
    index: "Local index of entities with signals (keys only; the content is read from memory):",
    seed: (seed, withIndex, without) => `  seed ${seed}: ${withIndex} searches with the index and ${without} without it. `,
    same: (alerts, blocks, prevented, stolen) => `Same alerts (${alerts}), blocks (${blocks}), prevented events (${prevented}) and money stolen (${stolen})`,
    changed: "Some decisions change",
    extra: (n, nothing, decided, zero) => `; of the ${n} extra searches, ${nothing} find nothing and ${decided} give ${zero ? "an ALLOW decision with 0 points" : "a new decision"}.`,
  },
};

export const CLI: Record<Lang, CliDict> = { es, en };

/** Idioma de la terminal: se mira antes de validar los argumentos, para que los errores también salgan en él. */
export const cliLang = (args: string[]): Lang => (args.includes("--es") ? "es" : "en");

/** El error de parseArgs en el idioma de la terminal. La opción o el argumento sale del texto de Node; si no se reconoce, queda ese texto. */
export function argsError(e: unknown, lang: Lang): string {
  const { code, message } = e as Error & { code?: string };
  const T = CLI[lang];
  const option = message.match(/'(-[^\s'=]*)/)?.[1];
  const extra = message.match(/^Unexpected argument '([^]*?)'\. /)?.[1];
  if (code === "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL" && extra !== undefined) return T.args.unexpected(extra);
  if (code === "ERR_PARSE_ARGS_UNKNOWN_OPTION" && option) return T.args.unknown(option);
  if (code === "ERR_PARSE_ARGS_INVALID_OPTION_VALUE" && option) {
    if (message.includes("does not take an argument")) return T.args.noValue(option);
    return option === "--events" ? T.compare.eventsPath : T.args.needsValue(option);
  }
  return message;
}
