# Entrega en HackerEarth · Mou Memory

Texto listo para copiar en el formulario de ContextCon. Cada campo va en **inglés**, porque los jueces son internacionales. Debajo de cada uno hay una nota en español con lo que dice o qué falta.

Antes de enviar, sustituye los dos marcadores `⟨…⟩`: el link del video y el PDF. Si algún campo tiene límite de caracteres, recorta primero la lista «How far ahead each attack was stopped» y los párrafos «Context budget» y «Under the hood»: los tres están completos en el README.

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
Live demo:    https://mou-memory.vercel.app/en   (Spanish version at /)
How it works: https://mou-memory.vercel.app/en/how-it-works   (4 steps and one real case, no video needed)
Source code:  https://github.com/ALFA117/contextcon-atacante
Video:        ⟨YouTube link, unlisted⟩
Slides (PDF): ⟨attach docs/mou-memory-slides.pdf⟩
```

## Description
```
Fraud teams already run several detection agents: one watches logins, one watches devices, one watches account behavior. Each one lives in its own silo with a short context window, and patient attackers exploit exactly that: one failed attempt every two hours, from rotating IPs, across twenty accounts. Inside any single window there is only one harmless-looking event.

Mou Memory gives those agents one shared memory, built on Meko. Three watchers (login, device, behavior) write every suspicious signal to Meko; normal events are never stored (75 signals from 71 of the 1,998 events). Before deciding ALLOW, ALERT or BLOCK, an Investigator agent recalls everything Meko remembers about the IP, subnet, device and account. Each watcher still only connects events from its own last 2 hours; beyond that, the login and device watchers keep just a small per-account profile (last login, known devices), so cross-account history older than 2 hours survives only because it is shared. ALERT is our middle tier, where a step-up check belongs: today it notifies an analyst and lets the event through; it does not challenge the user yet.

The Investigator forgets victims, not attackers. A signal stops counting after 24 hours, except attacker evidence, which never expires: a failed login from abroad (it counts only against the IP and subnet it came from) and the history behind the slow-campaign and device-farm patterns. A withdrawal-after-a-change signal counts only on that withdrawal.

We test it on 1,998 synthetic login events with 50 users and 5 seeded attacks (credential stuffing, impossible travel, a device farm, a phishing takeover and a slow two-day campaign). The ground truth is hidden from the agents and used only to score: a test runs the whole stream with every label set to null and gets the same decisions. Then we run the exact same agents twice: once in silos and once with Meko. Only memory changes.

Result on a real Meko run (seed 42, amounts in MXN):
- Attacks stopped before any money left: 2 of 5 in silos, 5 of 5 with Meko.
- Money stolen: $84,500 in silos, $0 with Meko.
- Cost: 1 false alert, 0 legitimate users frozen, 105 memory searches for the whole run. Replayed locally without keys (pnpm run:compare 42), with a memory that returns every stored signal, it gives the same 12 alerts and blocks.

How far ahead each attack was stopped (seed 42: first step → block → first withdrawal, then the attacker's own steps, all customers' events and the time from the block to the withdrawal):
- Credential stuffing: #308 → #313 → #343. 12 steps, 30 events, 19 min. Alone: same block.
- Impossible travel: #719 → #719 → #726. 2 steps, 7 events, 10 min. Alone: same block.
- Device farm: #659 → #676 → #679. 1 step, 3 events, 7 min. Alone: missed, $12,500 stolen.
- Phishing takeover: #1368 → #1370 → #1372. 2 steps, 2 events, 6 min. Alone: alert only, $45,000 stolen.
- Slow campaign: #47 → #456 → #1657. Identified 17 steps, 1,201 events and 45.6 h ahead, when its subnet is blocked. Almost two days later it returns from a Mexican IP outside that subnet, reusing the device farm's device (one fraud ring): the farm memory freezes the account at #1653, 1 step, 4 events and 10 min before the withdrawal. Alone: missed, $27,000 stolen.

Across 3 seeds on real Meko, all 5 attacks are detected every time, and the money stolen drops from $251,000 to $4,500 (-98%). In one seed the device farm gets $4,500 out before its third sighting as a new device, which is the first moment memory can recognize it. We report that instead of hiding it.

Three runs could be luck, so we repeated the experiment on 200 new seeds that were never used to tune the rules (local shared memory with exact recall, same rules, not Meko; the one-hour fix came from reading the code and was also checked on seeds 101–300 and 501–700). Average per run: 2.0 of 5 attacks stopped and $85,097 stolen in silos; 4.9 of 5 and $470 with shared memory. We also ran a control: silos that remember all 3 days instead of 2 hours. They still lose $45,127 and never stop the phishing takeover, because each agent holds a different piece. Sharing is what matters, not just a longer memory. The price is 1.4 false alerts per run, and in 12 of 200 runs an honest customer is frozen (frozen before the attacker got into their account, or never touched by it beyond a failed password).

Then the gang comes back. In week 2, with different customers and traffic, the same attackers reuse their device and subnet. Confirmed patterns from week 1 live in a second datapack as collective memory. On a real Meko run, the farm gets into 0 accounts instead of 2, and the slow campaign tries 0 passwords instead of 4. A pattern from last week never blocks anyone by itself: it adds 3 points and it takes 4. If the gang does not return, remembering changes nothing.

Rule-based agents decide; an LLM only explains. Every alert and block comes with a plain-language explanation written afterwards by gpt-oss-20b on Groq. It cites which agent saw what, at which event, and which pattern from our fraud guide in Meko's knowledge base applies. Signals that only exist because of shared memory are labeled "remembered from Meko". We publish the model's text unedited and it is sometimes wrong (three farm blocks cite the phishing pattern), so every card also lists the signals, points and source events behind the decision.

Who uses it: a fraud analyst reviews each alert and block with its signals, source events and explanation, and decides whether to release the customer or confirm the case. In the demo each alert and block has Confirm fraud and Release buttons; they only act in that browser and save nothing. A regulator or auditor gets the incident report, checked by its SHA-256 hash, and the trace with its Meko ids.

The live demo replays the 3 days side by side: agents alone on one side, agents with Meko on the other. The replay opens on the final result, so the whole outcome is visible without a click; "Play from the start" shows it step by step. Open any decision to read its explanation and see the memory graph that connects subnet, IP and device. Every moment has its own link, for example https://mou-memory.vercel.app/en#evento-1653 opens the slow attack's return with its explanation. The demo is available in English (/en) and Spanish (/). A scenario selector (1, 2, 3 = seeds 42, 7, 1337) also replays seeds 7 and 1337; those replays run locally with the same rules and are labeled as such. For a two-minute read without the video, the "How it works" page follows the device farm event by event: the same device hits three accounts in under three hours, agents alone forget the first one and lose $6,400, and Meko freezes the account seven minutes before the withdrawal.

The demo is tested like a product: 114 end-to-end tests (Playwright, on desktop and phone, both languages, light and dark mode, with axe accessibility checks) run in CI on every push to main and on every pull request, and Lighthouse scores 100 in accessibility, best practices and SEO, and 96 to 100 in performance, on phone and desktop.
```
> *Resumen: el problema de los silos; la solución (incluido que el Investigador olvida a la víctima y no al atacante, y que la ALERT es el nivel intermedio sin reto al usuario); cómo se midió; los números reales con cuántos pasos antes se frenó cada ataque (incluidos el regreso de la campaña lenta con el aparato de la granja, el caso en que la granja sí se lleva $4,500 y que la repetición local da las mismas 12 alertas y bloqueos); que las reglas deciden y el modelo solo explica; quién lo usa, y cómo usar la demo.*

## How we use Meko
```
We use Meko end to end, and each part has a job:

1. Memory (memory_add, memory_search): every signal from the 3 watchers, shared across agents and across the whole run, scoped to the run's conversation (written with conversation_id, filtered by run_id on search). The watchers write and the Investigator reads for all of them, by IP, subnet, device and account. 75 signals written, 105 searches.
2. Knowledge base (knowledgebase_upload_document, knowledgebase_search): our fraud-pattern guide. After each alert or block, the explanation step searches it and cites the pattern it finds; the guide does not decide anything. 7 searches.
3. Hybrid retrieval: memory_search mixes vectors, keywords and an entity boost. Our query names the exact account, IP, subnet and device, and we keep only results that share one of them. knowledgebase_search is hybrid too: our query joins the signal names, most of which appear verbatim in the guide (like new_device), with a plain-language phrase.
4. Conversations (conversation_create, conversation_add_message): one trace per alert and block with input, explanation, reasoning and plan. 12 traces.
5. Artifacts (artifact_put): one JSON incident report per block. 11 reports.
6. Token tracking (track_token_usage): the cost of every LLM explanation. 10,930 tokens for 12 decisions.
7. Separate datapacks and collective memory (memory_promote, context_search; both datapacks were created in the Meko console): raw signals live in one datapack; only patterns that ended in a block go to the second one, where they are promoted to collective memory and recalled the following week. They are recognized by the same device, subnet or IP, not by similar behavior.
8. Self-learning (selflearning_status, selflearning_verify): it showed that our pattern searches had matches below the quality floor. We added one short fact per pattern and replayed the two searches: both went from low to high (0.86 and 0.94).

How much the search recalls, measured without keys (pnpm run:recall compares the recorded run with an exact local memory): Meko returned as many signals as the exact memory in 11 of the 12 alerts and blocks it stored (50 in total against 51), and the one it missed added no points. Both sides made 105 searches, but Meko made 103 decisions against 105: of the 34 searches that depended only on memory, 2 came back without a useful signal. Our search asks for up to 40 memories and Meko drops matches below 0.2 cosine similarity; the recorded run cannot tell which limit caused the gap. The 200 local seeds assume perfect recall.

Context budget, measured locally on seed 42 with pnpm run:context (tokens ≈ characters / 4, except the explanation, which uses Groq's own counts): the whole 3-day stream is ≈ 47,925 tokens as CSV (98,751 as JSON); a watcher's own 2-hour window, up to 136 events, ≈ 3,241; all 75 shared signals, ≈ 1,409; what the Investigator recalls for one alert or block, 4.25 signals and ≈ 94 tokens on average, 9 signals and ≈ 199 tokens at most (Meko returned 4.17 signals on average and 8 at most); each explanation, 911 tokens on average. The Investigator never reads past events: it decides with the few signals that share the event's account, IP, subnet or device.

Under the hood, per Meko's own tool descriptions (docs/meko-tools.json): signals are mem0 memories in a pgvector collection, linked to the entities they name; the guide is stored in chunks in the datapacks.knowledge_bases table and searched by vectors and full-text keywords; patterns are promoted from mem0 into the patterns datapack's knowledge base; reports are stored in the database (under 1 MB, inline) and fetched back by their SHA-256 hash; each explanation is a span in its conversation's trace; the two datapacks are isolated database environments. In Meko Cloud, datapacks live in a shared YugabyteDB universe (a distributed, Postgres-compatible database), logically isolated from each other. Meko also offers AMP, a Postgres database inside a datapack for apps that connect with SQL; per Meko's docs, memories and knowledge stay in the datapack tools, so this run does not use AMP: the rules only need memory search (plus context_search for week-2 patterns) and the explainer only needs the guide.

In the demo, every alert and block of the official run opens its stored trace, with its Meko ids. Without keys, "pnpm test" rebuilds the 11 incident reports from the published files and checks that they give the same SHA-256 hashes Meko returned when it stored them. With keys, "pnpm verify:meko" reads the recorded run back from Meko, without writing or spending searches, and fails if any of these does not match: 75 signals, 12 traces, 11 reports (by SHA-256), 3 collective patterns and 10 week-2 traces. It also adds up the 10,930 tokens against our own log, because Meko's tools record token usage but cannot read it back. The run lives in the owner's datapacks, so verify:meko needs the owner's key (last run Dec 14, 2026: everything matched); with your own key it works after the full procedure in the README.

Five decisions (three blocks, one alert and one allow) are walked through step by step, with their trace ids where they exist: https://github.com/ALFA117/contextcon-atacante/blob/main/docs/decision-walkthroughs.md

Meko is reached over MCP from a typed client (src/lib/meko.ts). The two hardest patterns, the slow campaign (one subnet failing on 5+ accounts over hours) and the device farm (one new device on 3+ accounts), only show up by recalling signals written hours earlier, outside any watcher's 2-hour window.
```
> *Qué hace cada parte de Meko, cuánto recupera su búsqueda frente a una memoria exacta, cuánto contexto lee cada decisión, dónde vive cada cosa según las descripciones de las herramientas de Meko y cómo se comprueban las cifras, sin llaves y con ellas. Los tokens no se leen de Meko: solo se suman contra nuestro registro.*

## Tech stack
```
TypeScript, Next.js 16 (App Router), React 19, Tailwind CSS 4, Motion, Vitest, Playwright + axe, GitHub Actions, Meko over MCP, Groq (gpt-oss-20b), Vercel.
```

## Challenges we ran into
```
- Making the comparison fair: both runs use the same agents, rules and 2-hour windows, so the easy attacks fall in both and the difference comes only from memory.
- Keeping memory cheap: the watchers write and the Investigator reads for all of them, so memory comes together in one place. An in-process index of which accounts, IPs, subnets and devices already have signals (keys only; the signals are read from Meko) skips the searches that cannot add a point: the official run takes 105 searches, and 210 without the index (measured locally), with the same alerts, blocks and money.
- Trusting our own counters: our first version reported 13 traces saved, but Meko had rejected all of them inside a normal response. Now the client fails on any error payload, and a script reads every trace back and compares it with the demo.
- Avoiding false positives: a legitimate traveler to Madrid is seeded as a trap for impossible-travel rules. Our own audit found the rules were unfair to victims: a stranger failing a password made the real owner look suspicious. That is where "forget victims, not attackers" comes from. On 200 development seeds (101–300, separate from the 200 test seeds), false alerts fell from 5.2 to 2.6 per run and runs that froze an honest customer from 66 to 23, with the same detection (the 5.2 and 66 come from the rules before commit 7e4b87e; a frozen customer counts as honest unless the attacker was already inside their account). A second fix made a one-hour rule last one hour: a "withdrawal right after a change" signal now counts only on that withdrawal, not for 24 hours on later ones. With it, the development seeds are at 1.8 false alerts and 12 frozen runs (pnpm run:robustness 101 300, saved in results/robustness-101-300.json), the test seeds (301–500) at 1.4 and 12 of 200, and seed 42 replayed locally gives exactly the official run's 12 alerts and blocks. The official run was recorded before this fix and gives the same 12 alerts and blocks under the new rules (a test checks it); the Meko runs for seeds 7 and 1337 were recorded with the earlier ones, and replaying them locally gives the same money and the same attacks stopped.
- Explaining instead of scoring: every decision had to be readable by a human in about 20 seconds, with its evidence and the event numbers behind it.
```

## What's next
```
- Stream real login logs instead of synthetic ones, with Meko memory scoped per tenant.
- Put the analyst in the loop: today a pattern counts as confirmed when the Investigator blocks it. Next, an analyst confirms or releases each case, and only confirmed cases become patterns in the second datapack for the following week.
- Let the decay rule also delete old account signals from Meko, so they stop costing searches.
```

## Team
```
Edgar López (ALFA117) · solo developer
```

---

## Checklist antes de enviar
- [ ] El video está en YouTube como **No listado** y dura menos de 5:00 (`video/mou-memory-final-en.mp4` dura 4:10).
- [ ] El link del video abre en una ventana de incógnito.
- [ ] Adjuntaste el PDF `docs/mou-memory-slides.pdf`.
- [ ] https://mou-memory.vercel.app/en abre en inglés, la repetición abre en su final y «Play from the start» la reproduce.
- [ ] https://mou-memory.vercel.app/en/how-it-works abre y el botón «Watch the replay» lleva a la repetición.
- [ ] El repositorio es **público** en GitHub.
- [ ] Enviado antes del **16 de enero** (hay dos cierres publicados: la página del reto dice 17 de enero a las **11:30 AM, hora de CDMX**, y la página de aterrizaje, 11:59 PM del Pacífico; se toma el primero).
