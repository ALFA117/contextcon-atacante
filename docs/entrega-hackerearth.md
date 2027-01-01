# Entrega en HackerEarth · Mou Memory

Texto listo para copiar en el formulario de ContextCon. Cada campo va en **inglés**, porque los jueces son internacionales. Debajo de cada uno hay una nota en español con lo que dice o qué falta.

Antes de enviar, sustituye los dos marcadores `⟨…⟩`: el link del video y el PDF. Si la descripción no cabe completa, pega «Description, short version», que tiene menos de 1,500 caracteres: todo está completo en el README.

---

## Project name
```
Mou Memory
```

## Challenge / track
```
Challenge 3 · Remember the Attacker
```

## Tagline (one line)
```
Fraud-detection agents that share one memory in Meko, so a patient attacker can't hide between their context windows.
```
> *Agentes antifraude que comparten una sola memoria en Meko, para que un atacante paciente no se esconda entre sus ventanas de contexto.*

## Links
```
Live demo:      https://mou-memory.vercel.app/en   (Spanish version at /)
Control center: https://mou-memory.vercel.app/en/control-center   (run the agents and decide each case yourself)
How it works:   https://mou-memory.vercel.app/en/how-it-works   (4 steps and one real case, no video needed)
Source code:    https://github.com/ALFA117/contextcon-atacante
Video:          ⟨YouTube link, unlisted⟩   (2:10 min, Spanish voice, English subtitles on screen)
Slides (PDF):   ⟨attach docs/mou-memory-slides.pdf⟩
```

## Description
```
FOR JUDGES, IN 30 SECONDS
Problem: a patient thief tries one password every two hours, on twenty accounts. Each fraud agent only connects its own last 2 hours, so nobody sees the attack.
Why it matters: in 2025, the FBI's IC3 received about 4,700 account takeover complaints, with US$359.7 million in reported losses (FBI IC3, 2025 Annual Report, p. 12).
Why it is hard: every step looks normal on its own, the clues are hours, accounts and agents apart, and freezing an honest customer is also a failure.
What we built: four agents that share one memory in Meko. Same agents, same rules, same 2-hour window; only the memory changes.
Result on a real Meko run (1,998 synthetic events, 5 hidden attacks, amounts in Mexican pesos):
- Attacks stopped before any money left: 2 of 5 alone, 5 of 5 with Meko
- Money stolen: $84,500 alone, $0 with Meko
- Cost: 1 false alert, no honest customer frozen
- How early: attacker steps left before the first withdrawal when the block came: credential stuffing 12, impossible travel 2, device farm 1, phishing 2, slow campaign 1
Proof that sharing is what matters: over 200 more simulated runs with a local shared memory, agents alone that remember all 3 days still lose $45,127 on average. With shared memory, $470.

TRY IT
- https://mou-memory.vercel.app/en/control-center is the analyst's console: the four agents run over the same 1,998 events. Press Next case, decide whether it is fraud or a customer, let the three days finish and bring the gang back a week later. You can also search the memory, launch your own attack or load your own events (the file never leaves your browser). It uses a local memory; Meko is not called.
- https://mou-memory.vercel.app/en opens on the final result; every alert and block opens with its clues and trace.
- https://mou-memory.vercel.app/en#intenta lets you be the thief: build an attack, choose the wait between moves and see who stops you. Same rules, with a local memory in your browser (Meko is not called).
- https://mou-memory.vercel.app/en#evento-1653 is the return of the slow attack.
- No keys needed: pnpm install, then pnpm run:compare 42 gives the same 12 alerts and blocks as the Meko run.

WHY THIS IS A BEST USE OF SHARED MEMORY
1. We ran the control. Giving each agent a longer memory is not enough: even with all 3 days, agents alone never stop the phishing takeover, because each one holds a different piece.
2. Memory links attacks that look unrelated. The slow campaign returns almost two days after its first block, from a Mexican IP outside its blocked subnet, but with the phone of the device farm. Meko remembers that phone: it is one fraud ring, and the account is frozen 10 minutes before the withdrawal.
3. Memory survives the week. Confirmed patterns go to a second datapack as collective memory. When the gang returns against different customers, the farm gets into 0 accounts instead of 2 (real Meko run, seed 7).

HOW IT WORKS
Three watchers (login, device, behavior) write only suspicious signals to Meko: 75 signals from 1,998 events. Before deciding ALLOW, ALERT or BLOCK, the Investigator recalls what Meko knows about the account, IP, subnet and device. Each clue adds points: 3 is an alert, 4 is a block. Rules decide; a language model (gpt-oss-20b on Groq) only writes the explanation afterwards, so every decision can be audited.

The Investigator forgets victims, not attackers: a signal stops counting after 24 hours, except the evidence that points to the attacker. A remembered pattern never blocks anyone by itself; it always needs a signal from today.

WHO USES IT
The risk team at a fintech, a neobank or a wallet. The analyst opens an alert or a block, sees which clues counted, which agent saw them and which were remembered from Meko, and opens the trace. In the control center you are that analyst: the same agents run event by event, you confirm or release each case, and your decision changes what happens next. Confirm the device farm, bring the gang back a week later, and the farm gets into 0 accounts instead of 2. It runs in your browser with a local memory; Meko is not called and nothing is saved.

WHAT IT COSTS AND WHERE IT FAILS
Over the 200 local runs, shared memory stops 4.9 of 5 attacks on average, raises 1.4 false alerts per run, and in 12 of 200 runs an honest customer is frozen. On real Meko we ran 3 seeds: stolen money drops from $251,000 to $4,500 (-98%). In one seed the farm takes $4,500 before its third sighting as a new device. Across the three: 0 to 5 false alerts, and one honest customer frozen in seed 7. Seeds 7 and 1337 were recorded with earlier rules. A phisher who already has the password and waits 3 hours or more between moves on one account still beats shared memory. Once an account is frozen, its real owner is locked out too, until a person releases it: in seed 42, 173 of the 218 prevented events came from the owners of the 9 frozen accounts, including 10 withdrawals worth $31,600. All events are synthetic: logins, devices, withdrawals, and password, email and MFA changes. Password-reset requests are not simulated yet.
```
> *Lo primero son 30 segundos de lectura: problema, por qué es difícil, qué se construyó y el resultado. Después van cómo probarlo, por qué merece «Best use of shared memory», cómo funciona, quién lo usa y qué cuesta. El detalle completo está en el README.*

## Description, short version (under 1,500 characters)
```
A patient thief tries one password every two hours, on twenty accounts. Each fraud agent only connects its own last 2 hours, so nobody sees the attack. Mou Memory gives four agents one shared memory in Meko. Same agents, same rules; only the memory changes.

Real Meko run (1,998 synthetic events, 5 hidden attacks, Mexican pesos):
- Attacks stopped before any money left: 2 of 5 alone, 5 of 5 with Meko
- Money stolen: $84,500 alone, $0 with Meko
- Cost: 1 false alert, no honest customer frozen

Why shared memory:
1. A longer memory is not enough: with all 3 days, agents alone never stop the phishing takeover.
2. It links attacks that look unrelated: the slow campaign came back with the device farm's phone.
3. It survives the week: when the gang returned, the farm got into 0 accounts instead of 2 (Meko, seed 7).

Try it:
- Control center: https://mou-memory.vercel.app/en/control-center (you are the analyst: run the agents and decide each case; local memory in your browser, Meko is not called)
- Replay of the Meko run: https://mou-memory.vercel.app/en
- Code, limits and evidence: https://github.com/ALFA117/contextcon-atacante
```
> *Para usarla si el campo no acepta el texto completo: el resultado, tres razones y los enlaces.*

## How we use Meko
```
Every part has a job, and leaves evidence you can check:

- Memory (memory_add, memory_search): signals from the 3 watchers, read by the Investigator by account, IP, subnet and device. 75 signals, 105 searches.
- Knowledge base (knowledgebase_search): our fraud guide, cited by each explanation. 7 searches.
- Hybrid retrieval: our query names the exact account, IP, subnet and device, and we keep only results that share one of them.
- Conversations: one trace per alert and block, with input, explanation, reasoning and plan. 12 traces. An ALLOW has no trace; decision 4 of the walkthroughs explains one from its signals.
- Artifacts: one incident report per block, fetched back by its SHA-256 hash. 11 reports.
- Token tracking: the cost of each explanation. 10,930 tokens.
- Second datapack and collective memory (memory_promote, context_search): only patterns that ended in a block, recalled the next week. 3 patterns.
- Self-learning (selflearning_status, selflearning_verify): it showed two pattern searches below the quality floor. We added one short fact per pattern, and both went from low to high (0.86 and 0.94).

How well does it recall? We measured Meko against an exact local memory: in 11 of the 12 alerts and blocks it returned as many signals (50 against 51 in total), and the one it missed added no points.

How much context does it save? An agent would have to read about 47,925 tokens to see the 3 days. What the Investigator recalls for one alert or block is about 94 tokens on average (sizes measured with the local memory, tokens = characters / 4).

How to check it: without keys, "pnpm test" rebuilds the 11 reports and gets the same SHA-256 hashes Meko returned. With the owner's key, "pnpm verify:meko" reads the run back from Meko and fails if anything differs (last run Dec 14, 2026: everything matched).

Where Postgres fits: Meko stores the signals in a pgvector collection and the guide in a table searched by vectors and full text, on YugabyteDB. We did not need AMP, its Postgres database inside a datapack: the rules only need memory search.

Five decisions, step by step with their trace ids: https://github.com/ALFA117/contextcon-atacante/blob/main/docs/decision-walkthroughs.md
```
> *Una línea por parte de Meko, con su cifra; cuánto recuerda frente a una memoria exacta, cuánto contexto ahorra y cómo se comprueba. Los tokens no se leen de Meko: se suman contra nuestro registro.*

## Tech stack
```
TypeScript, Next.js 16 (App Router), React 19, Tailwind CSS 4, Motion, Vitest, Playwright + axe, GitHub Actions, Meko over MCP, Groq (gpt-oss-20b), Vercel.
```

## Challenges we ran into
```
- A fair comparison. Both runs use the same agents, rules and 2-hour windows, so the easy attacks fall in both and the difference comes only from memory.
- Blaming the victim. A stranger failing a password made the real owner look suspicious. Our own audit found it; that is where "forget victims, not attackers" comes from. On 200 development seeds, separate from the test ones, false alerts went from 5.2 to 1.8 per run and runs that froze an honest customer from 66 to 12, with the same detection.
- Trusting our own counters. Our first version reported 13 traces saved, but Meko had rejected all of them inside a normal response. Now the client fails on any error payload, and a script reads every trace back.
- Cheap memory. An index of which accounts, IPs, subnets and devices already have signals skips the searches that cannot add a point: 105 searches instead of 210, with the same alerts, blocks and money.
- Explaining, not just scoring. A person should be able to read any decision in about 20 seconds, with its evidence and the events behind it.
```

## What's next
```
- Stream real login logs instead of synthetic ones, with Meko memory scoped per tenant.
- Write the analyst's decision to Meko. In the control center, what a person confirms already decides which patterns are remembered the following week, with a local memory. In the recorded Meko runs, the Investigator's own block is what confirms a pattern. Next, the analyst's decision goes to the second datapack.
- Let the decay rule also delete old account signals from Meko, so they stop costing searches.
```

## Team
```
ALFA, Mongli DAO · solo developer
```

---

## Checklist antes de enviar
- [ ] El video está en YouTube como **No listado** y dura menos de 5:00.
- [ ] El link del video abre en una ventana de incógnito.
- [ ] Adjuntaste el PDF `docs/mou-memory-slides.pdf`.
- [ ] https://mou-memory.vercel.app/en abre en inglés, la repetición abre en su final y «Play from the start» la reproduce.
- [ ] https://mou-memory.vercel.app/en/how-it-works abre y el botón «Watch the replay» lleva a la repetición.
- [ ] El repositorio es **público** en GitHub.
- [ ] Enviado a más tardar el **16 de enero**. Cierre oficial: 17 de enero de 2027, 9:30 AM del Pacífico (**11:30 AM, hora de CDMX**).
