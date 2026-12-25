import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEvents, printable, toDataset } from "../data/events-file";
import { generateDataset } from "../data/generator";
import type { AuthEvent } from "../data/types";
import { assertOk, Meko } from "../meko";
import { Explainer } from "./explainer";
import { IsolatedMemory, LocalSharedMemory, MekoMemory } from "./memory";
import { confirmPatterns, MekoPlaybook, parsePatterns } from "./playbook";
import { runStream } from "./pipeline";
import type { Decision, Signal } from "./types";

// Ataques al propio sistema: cada caso nació de una revisión en la que alguien intentó engañarlo, usarlo como arma o
// hacerlo fallar en silencio. Todo corre en local, con un Meko y un modelo de mentira.

const CDMX = { country: "MX", city: "CDMX", lat: 19.43, lon: -99.13 };
const at = (min: number) => new Date(Date.parse("2027-01-11T08:00:00-06:00") + min * 60_000).toISOString();
const row = (min: number, userId: string, type: string, ip: string, extra: Record<string, unknown> = {}) => ({ ts: at(min), userId, type, ip, ...CDMX, deviceId: `dev-${userId}`, ...(type === "payout" ? { amount: 1000 } : {}), ...extra });
const decide = async (rows: Record<string, unknown>[]) => runStream(toDataset(parseEvents(rows).events), new LocalSharedMemory());

describe("usar el antifraude como arma contra clientes honestos", () => {
  const spray = (ip: string, n = 6) => Array.from({ length: n }, (_, i) => row(i, `x${i}`, "login_fail", ip));

  it("fallar 6 contraseñas desde una subred no congela a los vecinos que retiran ese día", async () => {
    const neighbors = Array.from({ length: 20 }, (_, i) => row(60 + i, `v${i}`, "payout", `189.60.7.${100 + i}`));
    const run = await decide([...spray("189.60.7.9"), ...neighbors]);
    expect(run.decisions.some((d) => d.action === "BLOCK" && d.eventType === "login_fail")).toBe(true); // la IP que ataca sí queda fuera
    expect([...run.frozenAt.keys()]).toEqual([]);
  });

  it("fallar la contraseña de una víctima desde una IP marcada no la congela cuando cambia su contraseña", async () => {
    // Con 5 cuentas la IP queda marcada sin llegar a bloqueo; el sexto intento es contra la víctima.
    const run = await decide([...spray("189.60.7.9", 5), row(6, "victima", "login_fail", "189.60.7.9"), row(120, "victima", "password_change", "189.99.1.1")]);
    expect([...run.frozenAt.keys()]).toEqual([]);
    expect(run.decisions.find((d) => d.userId === "victima" && d.eventType === "password_change")?.action ?? "ALLOW").toBe("ALLOW");
  });

  it("si desde esa IP sí entran a la cuenta y cambian su correo, se congela", async () => {
    const run = await decide([...spray("189.60.7.9", 5), row(6, "victima", "login_ok", "189.60.7.9", { deviceId: "dev-ladron" }), row(8, "victima", "email_change", "189.60.7.9", { deviceId: "dev-ladron" })]);
    expect([...run.frozenAt.keys()]).toEqual(["victima"]);
  });
});

describe("lo que esos arreglos no deben abrir", () => {
  const history = (user: string, ip: string) => Array.from({ length: 8 }, (_, d) => row(-(9 - d) * 1440, user, "login_ok", ip));

  it("fallar desde una IP y entrar desde la de al lado con un aparato nuevo se sigue bloqueando", async () => {
    const run = await decide([...history("h1", "189.99.1.1"), ...Array.from({ length: 7 }, (_, i) => row(i, `x${i}`, "login_fail", "45.10.10.250")), row(120, "h1", "login_ok", "45.10.10.251", { deviceId: "dev-ladron" }), row(125, "h1", "payout", "45.10.10.251", { deviceId: "dev-ladron" })]);
    expect([...run.frozenAt.keys()]).toEqual(["h1"]);
    expect(run.prevented.has(run.decisions.at(-1)!.seq)).toBe(true);
  });

  it("tampoco se salva una cuenta con pocos accesos, en la que un aparato nuevo todavía no avisa", async () => {
    const thief = { deviceId: "dev-ladron" };
    const run = await decide([...history("h1", "189.99.1.1").slice(-3), ...Array.from({ length: 5 }, (_, i) => row(i, `x${i}`, "login_fail", "189.60.7.9")), row(6, "h1", "login_ok", "189.60.7.10", thief), row(20, "h1", "email_change", "189.60.7.10", thief), row(30, "h1", "payout", "189.60.7.10", thief)]);
    expect([...run.frozenAt.keys()]).toEqual(["h1"]);
  });

  it("un vecino con su aparato de siempre no carga con esa fuerza bruta", async () => {
    const run = await decide([...history("h1", "189.60.7.10").slice(-3), ...Array.from({ length: 5 }, (_, i) => row(i, `x${i}`, "login_fail", "189.60.7.9")), row(6, "h1", "login_ok", "189.60.7.10"), row(20, "h1", "email_change", "189.60.7.10")]);
    expect(run.decisions.filter((d) => d.userId === "h1" && d.action !== "ALLOW")).toEqual([]);
  });

  it("seis empleados que se equivocan de contraseña no dejan fuera a su oficina", async () => {
    const team = Array.from({ length: 12 }, (_, i) => `e${i}`);
    const run = await decide([...team.flatMap((u) => history(u, "189.60.7.9")), ...team.slice(0, 6).map((u, i) => row(i, u, "login_fail", "189.60.7.9")), ...team.map((u, i) => row(30 + i, u, "login_ok", "189.60.7.9"))]);
    expect(run.prevented.size).toBe(0);
  });

  it("el relleno que copia el nombre del aparato de sus víctimas se bloquea igual, porque no llega desde su red", async () => {
    const victims = Array.from({ length: 7 }, (_, i) => `r${i}`);
    const run = await decide([...victims.flatMap((u, i) => history(u, `189.140.${i}.9`)), ...victims.map((u, i) => row(i, u, "login_fail", "45.10.10.250"))]);
    expect(run.decisions.some((d) => d.action === "BLOCK" && d.eventType === "login_fail")).toBe(true);
  });
});

describe("archivo de eventos ajeno (--events)", () => {
  const ok = row(0, "c1", "login_ok", "189.1.1.1");

  it("el id tampoco puede llevar secuencias de escape", () => {
    expect(() => parseEvents([{ ...ok, id: "\u001b[2Jx" }])).toThrow(/id no vale/);
  });

  it("una repetición cuenta una vez aunque vaya tras otro evento con su id o en otra zona horaria", () => {
    const [a, b] = [{ ...ok, id: "s" }, { ...ok, id: "s", ts: at(1) }];
    expect(parseEvents([a, b, b]).events).toHaveLength(2);
    expect(parseEvents([{ ...a, ts: "2027-01-11T14:00:00Z" }, { ...a, ts: "2027-01-11T08:00:00-06:00" }]).events).toHaveLength(1);
  });

  it("la etiqueta no puede llevar secuencias de escape, y los errores se imprimen sin ellas", () => {
    expect(() => parseEvents([{ ...ok, attackId: "A1\u001b[31m" }])).toThrow(/attackId/);
    expect(printable("a\u001b[2J\u009b\nb")).toBe("a\\u001b[2J\\u009b\nb");
  });

  it("una IPv4 mal escrita se rechaza, y la misma IP dentro de IPv6 no se sale de su subred", () => {
    expect(() => parseEvents([{ ...ok, ip: "185.220.064.99" }])).toThrow(/ceros a la izquierda/);
    expect(() => parseEvents([{ ...ok, ip: "185.220.999.1" }])).toThrow(/ip no vale/);
    expect(parseEvents([{ ...ok, ip: "::ffff:185.220.64.99" }]).events[0].ip).toBe("185.220.64.99");
    expect(parseEvents([{ ...ok, ip: "2001:db8::1" }]).warnings.join()).toMatch(/no es IPv4/);
  });

  it("un evento repetido cuenta una vez; dos distintos con el mismo id se conservan, y las dos cosas se avisan", () => {
    const again = parseEvents([{ ...ok, id: "a" }, { ...ok, id: "a" }]);
    expect([again.events.length, again.warnings.join()]).toEqual([1, expect.stringMatching(/1 eventos repetidos/)]);
    const reused = parseEvents([{ ...ok, id: "sesion" }, { ...ok, id: "sesion", ts: at(5) }]);
    expect([reused.events.length, reused.warnings.join()]).toEqual([2, expect.stringMatching(/se repiten en eventos distintos/)]);
    // Sin id no se quita nada: dos contraseñas falladas en el mismo segundo son dos eventos.
    expect(parseEvents([ok, ok]).events).toHaveLength(2);
  });

  it("limpia espacios al borde y avisa; los nombres que solo difieren en mayúsculas se avisan sin juntarlos", () => {
    const r = parseEvents([ok, { ...ok, userId: "c1 " }, { ...ok, userId: "C1" }]);
    expect(r.events.map((e) => e.userId)).toEqual(["c1", "c1", "C1"]);
    expect(r.warnings.join()).toMatch(/1 textos traían espacios/);
    expect(r.warnings.join()).toMatch(/1 usuarios que solo difieren en mayúsculas \(c1, C1\)/);
  });
});

/** Meko de mentira que guarda y busca como el real: respeta el tope de resultados y devuelve primero lo más nuevo. */
class FakeMeko extends Meko {
  saved: { id: string; metadata: Record<string, unknown>; memory: string }[] = [];
  searches = 0;
  answer: ((name: string, a: Record<string, unknown>) => unknown) | null = null;
  constructor() {
    super("http://fake", "key", "pack");
    this.retryMs = 0;
  }
  protected override async request(name: string, a: Record<string, unknown>) {
    return { content: [{ type: "text" as const, text: JSON.stringify(this.answer?.(name, a) ?? this.reply(name, a)) }] } as never;
  }
  private reply(name: string, a: Record<string, unknown>): unknown {
    if (name === "conversation_create") return { id: "conv" };
    if (name === "memory_add") {
      const id = `m${this.saved.length}`;
      this.saved.push({ id, memory: String(a.text), metadata: JSON.parse(String(a.metadata)) });
      return { results: [{ id }] };
    }
    this.searches++;
    const words = String(a.query).split(/[ ,]+/).filter((w) => /\d/.test(w));
    return { results: this.saved.filter((m) => words.some((w) => String(m.metadata.signal).includes(w))).reverse().slice(0, Number(a.limit)) };
  }
}

describe("memoria en Meko bajo ataque", () => {
  const ds = generateDataset({ seed: 42 });
  const attack = ds.attacks.find((a) => a.kind === "low_and_slow")!;
  const back = ds.events.find((e) => e.attackId === attack.id && e.type === "login_ok")!;

  it("inundar la memoria con 60 intentos fallidos baratos no saca a la granja: el retiro se sigue impidiendo", async () => {
    const flood = Array.from({ length: 60 }, (_, i): AuthEvent => ({ ...back, id: `f${i}`, type: "login_fail", ts: new Date(Date.parse(back.ts) - (60 - i) * 20_000).toISOString(), ip: `45.83.${i + 1}.9`, country: "NL", city: "Ámsterdam", lat: 52.37, lon: 4.9, deviceId: "dev-inundar" }));
    const events = [...ds.events, ...flood].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts)).map((e, seq) => ({ ...e, seq }));
    const run = await runStream({ ...ds, events }, await MekoMemory.open(new FakeMeko(), "prueba"));
    const payout = events.find((e) => e.attackId === attack.id && e.type === "payout")!;
    expect(run.prevented.has(payout.seq)).toBe(true);
  });

  // El cambio de contraseña y de correo solo lleva la cuenta: cabe en la búsqueda por entidad solo si esa pide más de 40.
  const takeover = (n: number) => {
    const flood = Array.from({ length: n }, (_, i) => row(12 + i / 20, "v1", "login_fail", `45.83.${i + 1}.9`, { country: "NL", city: "Ámsterdam", lat: 52.37, lon: 4.9, deviceId: "z" }));
    const usual = Array.from({ length: 8 }, (_, d) => row(-(9 - d) * 1440, "v1", "login_ok", "189.99.1.1"));
    return toDataset(parseEvents([...usual, row(5, "v1", "password_change", "201.10.10.10"), row(10, "v1", "email_change", "201.10.10.10"), ...flood, row(30, "v1", "payout", "201.10.10.10")]).events);
  };

  it.each([25, 60, 190])("%i intentos fallidos entre el cambio de contraseña y el retiro no lo dejan salir", async (n) => {
    const stolen = takeover(n);
    const run = await runStream(stolen, await MekoMemory.open(new FakeMeko(), "prueba"));
    expect(run.prevented.has(stolen.events.at(-1)!.seq)).toBe(true);
  });

  it("si Meko no aceptara el tope alto, repite con el de siempre en vez de cortar la corrida", async () => {
    const strict = new FakeMeko();
    const call = strict.call.bind(strict);
    const limits: unknown[] = [];
    strict.call = (async (name: string, a: Record<string, unknown>) => {
      limits.push(a.limit);
      if (Number(a.limit) > 40) throw new Error("limit fuera de rango");
      return call(name, a);
    }) as typeof strict.call;
    await runStream(takeover(60), await MekoMemory.open(strict, "prueba"));
    expect(limits).toContain(200);
  });

  it("sin ataque no gasta búsquedas de más", async () => {
    const meko = new FakeMeko();
    const run = await runStream(ds, await MekoMemory.open(meko, "prueba"));
    expect([meko.searches, run.memory.reads]).toEqual([105, 105]);
  });

  const s: Signal = { id: "s1", kind: "new_device", severity: 1, agent: "vigilante-dispositivos", seq: 5, ts: at(0), userId: "u1", entities: ["user:u1"], text: "x" };

  it("una respuesta que no es una lista detiene la corrida, en vez de contar como «sin recuerdos»", async () => {
    for (const bad of [{}, "<html>502</html>", { results: null }, { status: "error" }, { error: { code: 500 } }]) {
      const meko = new FakeMeko();
      const memory = await MekoMemory.open(meko, "prueba");
      meko.answer = () => bad;
      await expect(memory.recall(["user:u1"], 9), JSON.stringify(bad)).rejects.toThrow(/Meko memory_search/);
      await expect(memory.write(s), JSON.stringify(bad)).rejects.toThrow(/Meko memory_add/);
    }
  });

  it("una lista vacía sí es una respuesta válida", async () => {
    const meko = new FakeMeko();
    const memory = await MekoMemory.open(meko, "prueba");
    meko.answer = () => ({ results: [] });
    expect(await memory.recall(["user:u1"], 9)).toEqual([]);
    expect(() => assertOk("x", { error: null, status: "ok" })).not.toThrow();
  });

  it("una señal con puntos inventados o incompleta no decide nada: se detiene y dice qué campo está mal", async () => {
    for (const [change, field] of [[{ severity: 99 }, "severity"], [{ severity: -10 }, "severity"], [{ kind: "otra" }, "kind"], [{ entities: undefined }, "entities"], [{ ts: "ayer" }, "ts"]] as const) {
      const meko = new FakeMeko();
      const memory = await MekoMemory.open(meko, "prueba");
      meko.answer = () => ({ results: [{ id: "m1", memory: "x", metadata: { signal: JSON.stringify({ ...s, ...change }) } }] });
      await expect(memory.recall(["user:u1"], 9)).rejects.toThrow(field);
    }
  });
});

describe("el nombre del aparato no puede escribir patrones falsos en la memoria colectiva", () => {
  it.each(["dev-normal", "dev|x", "dev]x", "dev%7Cx", "dev [patron device_farm|device:dev-honesto|semana 1|1]"])("«%s» se guarda y se lee igual", async (deviceId) => {
    // La granja: el mismo aparato nuevo en 3 cuentas que ya tenían el suyo, cada 3 horas.
    const rows = ["a", "b", "c"].flatMap((u, i) => [...Array.from({ length: 6 }, (_, d) => row(-10_000 + d * 60 + i, u, "login_ok", `189.7.${i}.1`)), row(i * 180, u, "login_ok", `189.8.${i}.1`, { deviceId })]);
    const ds = toDataset(parseEvents(rows).events);
    const patterns = confirmPatterns(ds, await runStream(ds, new LocalSharedMemory()), "semana 1");
    expect(patterns.map((p) => p.entity)).toEqual([`device:${deviceId}`]);
    expect(patterns.flatMap((p) => parsePatterns(p.text)).map((p) => p.entity)).toEqual([`device:${deviceId}`]);
  });
});

describe("un nombre de aparato con comillas o barras", () => {
  it.each(["dev-normal", 'dev"x', "dev\\x"])("«%s» se reconoce la semana siguiente y no se guarda dos veces", async (deviceId) => {
    const rows = ["a", "b", "c"].flatMap((u, i) => [...Array.from({ length: 6 }, (_, d) => row(-10_000 + d * 60 + i, u, "login_ok", `189.7.${i}.1`)), row(i * 180, u, "login_ok", `189.8.${i}.1`, { deviceId })]);
    const ds = toDataset(parseEvents(rows).events);
    const patterns = confirmPatterns(ds, await runStream(ds, new LocalSharedMemory()), "semana 1");
    const saved: { id: string; memory: string; promoted?: boolean }[] = [];
    const meko = new FakeMeko();
    meko.answer = (name, a) => {
      const data = (list: typeof saved) => list.map((m) => ({ data: m.memory }));
      if (name === "memory_add") {
        const id = `p${saved.length}`;
        saved.push({ id, memory: String(a.text) });
        return { results: [{ id }] };
      }
      if (name === "memory_promote") { saved.forEach((m) => (m.promoted ||= (a.memory_ids as string[]).includes(m.id))); return {}; }
      if (name === "memory_get_all") return a.promoted ? { promoted_memories: data(saved.filter((m) => m.promoted)) } : { memories: data(saved) };
      if (name === "context_search") return { results: { memory: saved.filter((m) => m.memory.startsWith(String(a.query))), knowledge_base: [] } };
    };
    await MekoPlaybook.learn(meko, "p", patterns, "x");
    const before = saved.length;
    await MekoPlaybook.learn(meko, "p", patterns, "x");
    expect(saved).toHaveLength(before);
    const book = await MekoPlaybook.open(meko, "p", "semana 2");
    expect((await book.match(ds.events.find((x) => x.deviceId === deviceId)!))?.entity).toBe(`device:${deviceId}`);
  });
});

describe("el explicador no guarda respuestas malas", () => {
  afterEach(() => vi.unstubAllGlobals());
  const e = generateDataset({ seed: 42 }).events[0];
  const d: Decision = { seq: 0, eventId: e.id, userId: e.userId, eventType: e.type, action: "ALERT", score: 3, reasons: [], memoryHits: 0 };
  const reply = (content: string | null, finish_reason = "stop") => new Response(JSON.stringify({ choices: [{ message: { content }, finish_reason }], usage: { prompt_tokens: 500, completion_tokens: 100 } }));

  it("una explicación vacía se pide otra vez; si se repite, avisa", async () => {
    const answers = [reply(null), reply("Se avisó a un analista.")];
    vi.stubGlobal("fetch", async () => answers.shift());
    const explainer = new Explainer("llave-de-prueba");
    expect((await explainer.explain(e, d)).text).toBe("Se avisó a un analista.");
    expect(explainer.totals).toMatchObject({ calls: 1, inputTokens: 1000, outputTokens: 200 }); // el intento vacío también gastó
    const cut = [reply("Se avisó a", "length"), reply("Se avisó a", "length")];
    vi.stubGlobal("fetch", async () => cut.shift());
    await expect(new Explainer("llave-de-prueba").explain(e, d)).rejects.toThrow(/cortada/);
  });
});

it("los agentes solos no cambian: siguen sin recordar nada", async () => {
  expect(await new IsolatedMemory().recall()).toEqual([]);
});
