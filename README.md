<p align="center"><img src="docs/marca/elefante.svg" width="88" alt="Mou Memory logo: an elephant, because it never forgets"></p>
<h1 align="center">Mou Memory</h1>

**Fraud-detection agents that share one memory in Meko, so a patient attacker can't hide between their context windows.**
ContextCon · Challenge 3, *Remember the Attacker* · [Leer en español](README.es.md)

### ▶ [Live demo](https://mou-memory.vercel.app/en): press "Jump to the end", then open any decision

[![Mou Memory home page: $84,500 stolen with agents alone versus $0 with shared memory in Meko](docs/capturas/portada-en.png)](https://mou-memory.vercel.app/en)

| Real Meko run, seed 42 (1,998 events, 5 hidden attacks) | Agents alone | Sharing memory in Meko |
|---|---|---|
| Attacks stopped before any money left | 2 of 5 | **5 of 5** |
| Money stolen | $84,500 | **$0** |
| False alerts / honest customers frozen | 0 / 0 | 1 / 0 |

Same agents, same rules, same 2-hour window. Only the memory changes.

## How it works
On the site, with a real case from the run step by step: [mou-memory.vercel.app/en/how-it-works](https://mou-memory.vercel.app/en/how-it-works).

```mermaid
flowchart LR
  E[Login events] --> L[Login watcher]
  E --> D[Device watcher]
  E --> B[Behavior watcher]
  L & D & B -- memory_add --> M[(Meko: signals datapack)]
  M -- memory_search --> I[Investigator]
  K[(Meko: fraud guide)] -- knowledgebase_search --> I
  I --> X{ALLOW · ALERT · BLOCK}
  X -- traces and reports --> M
  X -- confirmed patterns --> P[(Meko: patterns datapack, collective memory)]
  P -- context_search, next week --> I
```

- Each watcher only remembers **2 hours** by itself, like an agent with a limited context.
- Each signal has points and counts once per kind. 3 points raise an alert and 4 block.
- Two patterns only exist by joining hours of history from several agents: the **slow campaign** (one subnet failing on 5+ accounts) and the **device farm** (one new device on 3+ accounts).
- The rules decide. A language model (gpt-oss-20b on Groq) only explains the decision afterwards.

Three decisions step by step, with their Meko trace ids: [docs/decision-walkthroughs.md](docs/decision-walkthroughs.md).

## Results
### Three runs on real Meko
| Seed | Stopped in time (silos → Meko) | Stolen in silos | Stolen with Meko | False positives with Meko |
|---|---|---|---|---|
| 42 | 2 → **5** | $84,500 | **$0** | 1 alert, 0 blocks |
| 7 | 2 → **5** | $84,200 | **$0** | 0 alerts, 1 IP block |
| 1337 | 2 → **4** | $82,300 | **$4,500** | 5 alerts, 0 blocks |

In seed 1337 the farm takes $4,500 before its third login, which is the first moment memory can recognize it.

Seed 42 uses the current rules. Seeds 7 and 1337 were recorded on Meko with the earlier rules; replayed locally with the current ones they stop the same attacks and lose the same money, with 1 and 8 false alerts and no false blocks. We did not repeat them on Meko because of the free plan's search limit.

The live demo lets you switch between seeds 42, 7 and 1337. Seed 42 is the real Meko run, with explanations and traces; 7 and 1337 are local replays with the current rules, labeled as such on the page.

### 200 more seeds, with a control
`pnpm run:robustness` repeats the experiment on seeds 301 to 500, which were never used to tune the rules. It uses **local** shared memory with the same rules, not Meko.

| Average per run | Alone, 2 h | Alone, all 3 days | Shared memory, 2 h |
|---|---|---|---|
| Attacks stopped in time (of 5) | 2.0 | 4.0 | **4.9** |
| Money stolen | $85,097 | $45,127 | **$470** |
| False alerts | 0.1 | 0.1 | 2.2 |
| Runs that froze an honest customer | 0 | 0 | 6 of 200 |

The middle column is the control: **remembering longer is not enough.** Even with all 3 days, agents alone never stop the phishing takeover, because each one holds a different piece. Sharing costs more alerts to review.

### Week 2: the gang comes back
Different customers and traffic, same device and subnet. Real Meko run, seed 7:

| | Without week 1 | Remembering week 1 |
|---|---|---|
| Accounts the farm got into | 2 | **0** |
| Passwords the slow campaign tried | 4 | **0** |
| Farm stopped at account number | 3 | **1** |

Only patterns that ended in a block reach the second datapack. A memory alone never blocks: it adds 3 points and needs a signal from today to reach 4. If the gang does not return, no decision changes. If it changes both device and subnet, these patterns do not recognize it. Seed 7 was recorded with the earlier rules; with the current ones the decisions that used a remembered pattern are identical.

## What we use from Meko
| Meko feature | What for |
|---|---|
| Memory (`memory_add`, `memory_search`) | Signals from the 3 watchers, shared across agents |
| Knowledge base (`knowledgebase_search`) | The [fraud guide](knowledge/guia-fraude.md) the Investigator cites |
| Conversations (`conversation_add_message`) | One trace per decision: input, explanation, reasoning, plan |
| Artifacts (`artifact_put`) | One JSON report per block |
| Tokens (`track_token_usage`) | The cost of each explanation |
| Second datapack and collective memory (`memory_promote`, `context_search`) | Confirmed patterns that survive from one week to the next |
| Self-learning (`selflearning_verify`) | Found two weak searches; after adding one short fact per pattern they went from low to high (0.86 and 0.94) |

**Check our numbers.** `pnpm verify:meko` reads everything back from Meko and fails if a published figure does not match: 75 signals, 12 traces with the same text as the demo, 11 reports by SHA-256, 3 collective patterns and 10 week-2 traces. It also adds up the 10,930 tokens against our own log. It writes nothing and spends no searches.

## Run it
You need Node 22+ and pnpm. **No keys are needed** for the demo, the tests or the local experiments:
```bash
git clone https://github.com/ALFA117/contextcon-atacante && cd contextcon-atacante
pnpm install
pnpm dev               # demo at http://localhost:3000/en
pnpm test              # rules, agents and a simulated Meko
pnpm build && pnpm test:e2e   # the demo end to end: desktop and phone, both languages, plus an axe accessibility check
pnpm run:compare 42    # silos vs. shared memory, locally
pnpm run:robustness    # 200 seeds
pnpm run:week2 7       # the gang returns, locally
```

**Lighthouse 12** (Dec 18, 2026, live site): 100 in performance, accessibility, best practices and SEO, on `/` and `/en`, for both phone (simulated slow 4G) and desktop. Largest paint 1.4 to 1.6 s on phone, 0.4 to 0.5 s on desktop; layout shift 0.
To repeat it on your own Meko account, create two datapacks (signals and patterns), then:
```bash
cp .env.example .env.local     # Meko key, both datapack ids and a Groq key
pnpm meko:smoke                # tests the connection (1 search)
pnpm kb:upload                 # uploads the fraud guide
pnpm run:compare 42 --meko --panel   # about 105 searches
pnpm run:explain               # explanations, traces and reports
pnpm run:week2 7 --meko        # about 210 searches
```

## The code
| Path | What it has |
|---|---|
| `src/lib/agents/` | Watchers, Investigator, memories, playbook (week 2), metrics |
| `src/lib/data/` | Synthetic events with 5 seeded attacks; the agents never see the labels |
| `src/lib/meko.ts` | Typed MCP client: retries, and fails on errors Meko returns inside a normal response |
| `scripts/` | Every experiment and the verifier |
| `results/` | The recorded runs |

## Limits
- All events are synthetic. We have not tested it on real logins.
- The patterns in the rules match the kinds of attack we seed; a different kind of attack may go unseen.
- The model's explanations are published unedited and sometimes wrong, so every card also lists the signals and points.

Design notes (in Spanish): [docs/notas-de-diseno.md](docs/notas-de-diseno.md). Built by Edgar López ([ALFA117](https://github.com/ALFA117)).
