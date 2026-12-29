import { describe, expect, it } from "vitest";
import { generateDataset } from "../data/generator";
import { Meko } from "../meko";
import { LocalSharedMemory, MekoMemory } from "./memory";
import { runStream } from "./pipeline";
import { confirmPatterns, MekoPlaybook } from "./playbook";

type Args = Record<string, unknown>;

/** Meko de mentira con las mismas formas de respuesta que el real (comprobadas el 14-dic-2026), incluido { error } como respuesta normal. */
class FakeMeko extends Meko {
  calls: [string, Args][] = [];
  memories: { id: string; memory: string; pack: string; conv: string; metadata: Args; promoted: boolean }[] = [];
  agents = new Map<string, string>();
  broken = "";
  recallWorks = true;

  constructor() {
    super("http://fake", "key", "pack-signals");
    this.retryMs = 0;
  }

  protected override async request(name: string, args: Args) {
    this.calls.push([name, args]);
    if (name === this.broken) return { content: [{ type: "text" as const, text: "<html>502</html>" }] } as never;
    return { content: [{ type: "text" as const, text: JSON.stringify(this.answer(name, args)) }] } as never;
  }

  private answer(name: string, a: Args): unknown {
    if (name === "conversation_create") {
      const id = `conv${this.agents.size}`;
      this.agents.set(id, String(a.agent_id));
      return { id };
    }
    if (this.agents.get(String(a.conversation_id)) !== a.agent_id) return { error: "agent_id_mismatch", detail: "otro agente" };
    const mine = this.memories.filter((m) => m.pack === a.datapack_id);
    if (name === "memory_add") {
      const id = `m${this.memories.length}`;
      this.memories.push({ id, memory: String(a.text), pack: String(a.datapack_id), conv: String(a.conversation_id), metadata: JSON.parse(String(a.metadata)), promoted: false });
      return { results: [{ id }] };
    }
    if (name === "memory_search") return { results: mine.filter((m) => m.conv === a.run_id && String(a.query).split(/[ ,]+/).some((w) => /\d/.test(w) && m.memory.includes(w))).map((m) => ({ id: m.id, memory: m.memory, metadata: m.metadata })) };
    if (name === "memory_promote") {
      for (const m of mine) if ((a.memory_ids as string[]).includes(m.id)) m.promoted = true;
      return { promoted: (a.memory_ids as string[]).length };
    }
    if (name === "memory_get_all") return a.promoted ? { promoted_memories: mine.filter((m) => m.promoted).map((m) => ({ id: m.id, data: m.memory })) } : { memories: mine.filter((m) => !m.promoted).map((m) => ({ id: m.id, data: m.memory })) };
    if (name === "context_search") return { query: a.query, results: { memory: this.recallWorks ? mine.filter((m) => m.memory.startsWith(String(a.query))) : [], knowledge_base: [] } };
    throw new Error(`herramienta no simulada: ${name}`);
  }
}

const week1 = generateDataset({ seed: 42 });

describe("agentes sobre Meko (contrato simulado)", () => {
  it("la memoria de Meko lleva a las mismas decisiones que la local", async () => {
    const meko = new FakeMeko();
    const viaMeko = await runStream(week1, await MekoMemory.open(meko, "prueba"), { limit: 800 });
    const local = await runStream(week1, new LocalSharedMemory(), { limit: 800 });
    const key = (r: typeof local) => r.decisions.filter((d) => d.action !== "ALLOW").map((d) => [d.seq, d.action, d.score]);
    expect(key(viaMeko)).toEqual(key(local));
    expect(meko.calls.filter(([n]) => n === "memory_search").length).toBe(viaMeko.memory.reads);
  });

  it("la IP y si era de casa viajan con la señal de aparato nuevo a Meko y vuelven al recordarla", async () => {
    const memory = await MekoMemory.open(new FakeMeko(), "prueba");
    const s = { id: "s1-5-new_device", kind: "new_device" as const, severity: 1 as const, agent: "vigilante-dispositivos" as const, seq: 5, ts: "2027-01-04T12:00:00.000Z", userId: "u1", entities: ["user:u1", "device:dev-123"], text: "La cuenta u1 entró con un aparato nuevo (dev-123) desde CDMX, IP 189.4.4.4.", ip: "189.4.4.4", homeIp: true };
    await memory.write(s);
    const [back] = await memory.recall(["user:u1", "ip:9.9.9.9", "subnet:9.9.9", "device:dev-123"], 6);
    expect(back).toMatchObject({ ip: "189.4.4.4", homeIp: true });
  });

  it("guarda los patrones en su propio datapack, sin duplicarlos, y los recuerda", async () => {
    const meko = new FakeMeko();
    const patterns = confirmPatterns(week1, await runStream(week1, new LocalSharedMemory()), "semana 1");
    expect(await MekoPlaybook.learn(meko, "pack-patterns", patterns, "x")).toMatchObject({ promoted: 3, facts: 3 });
    expect(await MekoPlaybook.learn(meko, "pack-patterns", patterns, "x")).toMatchObject({ promoted: 0, facts: 0 });
    expect(meko.memories.every((m) => m.pack === "pack-patterns")).toBe(true);

    const farm = week1.events.find((e) => e.deviceId === week1.attacks.find((a) => a.kind === "device_farm")!.devices[0])!;
    const book = await MekoPlaybook.open(meko, "pack-patterns", "semana 2");
    expect((await book.match(farm))?.kind).toBe("device_farm");
    await book.match(farm);
    expect(book.stats()).toEqual({ patterns: 3, searches: 1, matches: 2 }); // la segunda vez no gasta búsqueda
    expect(await book.match(week1.events.find((e) => !e.attackId)!)).toBeNull();
  });

  it("si Meko no devuelve el patrón, no se da por recordado", async () => {
    const meko = new FakeMeko();
    await MekoPlaybook.learn(meko, "p", confirmPatterns(week1, await runStream(week1, new LocalSharedMemory()), "semana 1"), "x");
    meko.recallWorks = false;
    const book = await MekoPlaybook.open(meko, "p", "semana 2");
    const farm = week1.events.find((e) => e.deviceId === week1.attacks.find((a) => a.kind === "device_farm")!.devices[0])!;
    expect(await book.match(farm)).toBeNull();
  });

  it("una respuesta con otra forma detiene la semana 2, en vez de contarse como «no recordó nada»", async () => {
    const patterns = confirmPatterns(week1, await runStream(week1, new LocalSharedMemory()), "semana 1");
    const farm = week1.events.find((e) => e.deviceId === week1.attacks.find((a) => a.kind === "device_farm")!.devices[0])!;
    const meko = new FakeMeko();
    meko.broken = "memory_add";
    await expect(MekoPlaybook.learn(meko, "p", patterns, "x")).rejects.toThrow(/no se guardó/);
    meko.broken = "";
    await MekoPlaybook.learn(meko, "p", patterns, "x");
    const book = await MekoPlaybook.open(meko, "p", "semana 2");
    meko.broken = "context_search";
    await expect(book.match(farm)).rejects.toThrow(/context_search/);
    meko.broken = "memory_get_all";
    await expect(MekoPlaybook.open(meko, "p", "semana 2")).rejects.toThrow(/memory_get_all/);
  });

  it("escribir con otro agente lanza error en vez de perderse en silencio", async () => {
    const meko = new FakeMeko();
    const { id } = await meko.call<{ id: string }>("conversation_create", { agent_id: "a" });
    await expect(meko.call("memory_add", { conversation_id: id, agent_id: "b", text: "x", metadata: "{}" })).rejects.toThrow(/agent_id_mismatch/);
  });
});
