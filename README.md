<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="docs/marca/orangutan-claro.svg"><img src="docs/marca/orangutan.svg" width="88" alt="Mou Memory logo: the face of a monkey keeping watch"></picture></p>
<h1 align="center">Mou Memory</h1>

**Fraud-detection agents that share one memory in Meko, so a patient attacker can't hide between their context windows.**
ContextCon · Challenge 3, *Remember the Attacker* · [Leer en español](README.es.md)

### ▶ [Live demo](https://mou-memory.vercel.app/en): the replay opens on the final result; open any decision
### ▶ [Control center](https://mou-memory.vercel.app/en/control-center): run the four agents event by event and decide each case yourself

[![Mou Memory home page: $84,500 MXN stolen with agents alone versus $0 with shared memory in Meko](docs/capturas/portada-en.jpg)](https://mou-memory.vercel.app/en)

| Real Meko run, seed 42 (1,998 events, 5 hidden attacks) | Agents alone | Sharing memory in Meko |
|---|---|---|
| Attacks stopped before any money left | 2 of 5 | **5 of 5** |
| Money stolen | $84,500 | **$0** |
| False alerts / honest customers frozen | 0 / 0 | 1 / 0 |

Same agents, same rules, same 2-hour window. Only the memory changes. Amounts are synthetic, in Mexican pesos (MXN).

[![Mou Memory control center: the events of the run, the accounts, devices and networks that memory connects, and the cases waiting for the analyst's decision](docs/capturas/centro-en.jpg)](https://mou-memory.vercel.app/en/control-center)

In the control center you are the analyst: the same agents and rules run in your browser over the same 1,998 events, with a local memory. It does not call Meko; the figures above come from the recorded Meko run.

**Why it matters:** in 2025, the FBI's IC3 received about 4,700 account takeover complaints, with US$359.7 million in reported losses ([FBI IC3, 2025 Annual Report, p. 12](https://www.ic3.gov/AnnualReport/Reports/2025_IC3Report.pdf)).

## How it works
On the site, with a case from the run step by step: [mou-memory.vercel.app/en/how-it-works](https://mou-memory.vercel.app/en/how-it-works).

```mermaid
flowchart LR
  E[Login events] --> L[Login watcher]
  E --> D[Device watcher]
  E --> B[Behavior watcher]
  L & D & B -- memory_add --> M[(Meko: signals datapack)]
  M -- memory_search --> I[Investigator]
  I --> X{ALLOW · ALERT · BLOCK}
  X -- alerts and blocks --> XP[Explainer: gpt-oss-20b on Groq]
  K[(Meko: fraud guide)] -- knowledgebase_search --> XP
  XP -- explanation, trace and report --> M
  X -- patterns confirmed by a block --> P[(Meko: patterns datapack, collective memory)]
  P -- context_search, next week --> I
```

- Brute force (one IP failing on 5+ accounts in 10 minutes) counts against that IP, not against its neighbors or the accounts it tried.
- Each watcher only connects events from its last **2 hours** by itself, like an agent with a limited context. The same watchers run with and without shared memory.
- Only what looks risky becomes a signal in Meko: 75 signals from 71 of the 1,998 events. Normal events are never stored, and only patterns confirmed by a block reach the second datapack.
- The watchers write and the Investigator reads for all of them. That is a design choice: memory comes together in one place, and the whole run costs 105 searches.
- Each signal has points and counts once per kind. 3 points raise an alert and 4 block.
- Two patterns only show up by joining hours of history across many accounts, more than fits in a watcher's 2-hour window: the **slow campaign** (one subnet failing on 5+ accounts, over at least an hour) and the **device farm** (one new device on 3+ accounts).
- The Investigator forgets victims, not attackers: a signal stops counting after 24 hours, except attacker evidence, which never expires.
- A withdrawal made less than an hour after a sensitive change adds points only on that withdrawal, not on the account's later events.
- A frozen customer counts as honest unless the attacker was already inside the account.
- The 4 agents (3 watchers and the Investigator) decide with rules. Afterwards, an explainer step, a language model (gpt-oss-20b on Groq), writes the text for each alert and block; it never changes a decision.

The finer points are in [Rules in detail](#rules-in-detail), and what each fix changed, seed by seed, in [What we fixed along the way](#what-we-fixed-along-the-way). Five decisions step by step (three blocks, one alert and one allow), with their Meko trace ids where they have one: [docs/decision-walkthroughs.md](docs/decision-walkthroughs.md).

## Who uses it
- **Fraud analysts** work the decision list. Each alert and block comes with its signals, their points, the agent and event behind each one, and a plain-language explanation, so the analyst can confirm the case or dismiss it and unfreeze the customer. In the [control center](https://mou-memory.vercel.app/en/control-center) that decision counts: confirming a case teaches the agents its pattern, if it leaves one; releasing it lifts the block, unless another case still holds it, and sets its signals aside. A week later the gang comes back: if you confirmed the farm's device, the farm gets into 0 accounts instead of 2. It uses a local memory in your browser; Meko is not called and nothing is saved. On the home page the same buttons only mark the case.
- **Regulators and auditors** can check any block after the fact: each one leaves an incident report in Meko, identified by its SHA-256 hash, and a trace with the input, the explanation and the Meko ids. In the demo, every alert and block of seed 42 opens its stored trace.

## Synthetic stream
Seed 42: 1,998 events from 50 customers over 3 days, with 5 seeded attacks. Event types: `login_ok` 1,697 · `payout` 156 · `login_fail` 121 · `password_change` 21 · `email_change` 2 · `mfa_change` 1.

| Attack | What it does | Why it is hard to catch |
|---|---|---|
| Credential stuffing | 1 IP tries 15 accounts in 4 minutes and gets into one | Easy if you count by IP |
| Impossible travel | Mexico, then Moscow 5 minutes later | A legitimate traveler to Madrid is seeded as a trap |
| Device farm | 1 device logs into 8 accounts from different IPs | Each login looks normal |
| Phishing takeover | Right password at the first try, then MFA, email and password changes, then a withdrawal | Each event is legitimate on its own |
| Slow campaign | 1 attempt every ~2 hours on 20 accounts from a foreign subnet; more than two days after the first one it gets in through a Mexican proxy with the farm's device | It only connects by remembering signals from hours earlier |

Each event carries a hidden label, `attackId` (which attack, if any), that is used only to score, never to decide: a test runs the whole stream with every label set to null and gets the same decisions. The 11 incident reports stored in Meko do include it: each one holds the event as generated and a copy of the label that the decision carried for scoring. No rule reads it and the model's prompt never had it; we left those reports as they are so their hashes still match.

## Results
### Three runs on real Meko
| Seed | Detected (silos → Meko) | Stopped in time | Stolen in silos | Stolen with Meko | False positives with Meko |
|---|---|---|---|---|---|
| 42 | 3 → **5** | 2 → **5** | $84,500 | **$0** | 1 alert, 0 blocks |
| 7 | 3 → **5** | 2 → **5** | $84,200 | **$0** | 0 alerts, 1 false block: froze honest account u020 on a payout (earlier rules) |
| 1337 | 3 → **5** | 2 → **4** | $82,300 | **$4,500** | 5 alerts, 0 blocks |
| **Total** | | | **$251,000** | **$4,500** (−98%) | 1 honest customer frozen (u020, seed 7, earlier rules) |

In seed 1337 the farm takes $4,500 (#720) right after its third login. Its first account (u012) was still in its 6-login learning period, so the device only counts as new on 3 accounts at its fourth login (#763), the first moment memory can recognize it. What each result file is, with the run ids and how to check them without keys: [results/README.md](results/README.md). The reports themselves are in Spanish: [`seed42-meko.md`](results/seed42-meko.md), [`seed7-meko.md`](results/seed7-meko.md) and [`seed1337-meko.md`](results/seed1337-meko.md).

Seed 42 was recorded on Dec 14 with the rules that forget victims, not attackers (commit `7e4b87e`); the later one-hour fix gives it the same 12 alerts and blocks. Seeds 7 and 1337 were recorded on Meko the day before, with the rules from before that commit; replayed locally with the current ones they stop the same attacks and lose the same money, with 1 and 3 false alerts and no false blocks. We did not repeat them on Meko because of the free plan's search limit. The seed-7 Meko result file was scored with the earlier definition of victim: it counts 0 honest customers frozen because the slow campaign once tried u020's password (#54). With the current one, u020 is an honest customer frozen, as the table above says.

The live demo lets you switch between scenarios 1, 2 and 3, which are seeds 42, 7 and 1337. Seed 42 is the real Meko run, with explanations and traces; 7 and 1337 are local replays with the current rules, labeled as such on the page.

In [**Try to rob the bank**](https://mou-memory.vercel.app/en#intenta) you are the thief: build an attack, choose how long to wait between moves and see what agents alone and agents sharing memory do, with the same rules and a local memory running in your browser (Meko is not called).

The site is in English at [mou-memory.vercel.app/en](https://mou-memory.vercel.app/en) and in Spanish at the root; the texts live in `src/lib/i18n.ts` and the `home-`, `how-`, `try-` and `centro-i18n.ts` files next to it. The model wrote its explanations in Spanish, so `/en` shows them translated, with a note on each card.

**Direct links to a moment.** In seed 42, `https://mou-memory.vercel.app/en#evento-1653` opens the replay at that event, with its decision selected and explained. Tapping a chip under Decisions updates the address, so you can copy and share it. Useful ones: `#evento-676` (device farm), `#evento-1370` (phishing), `#evento-456` (slow campaign), `#evento-1653` (the return through the proxy).

### How far ahead each attack was stopped
Seed 42, Meko run. *Attacker steps* counts only the attacker's own events, from the block (included) to the first withdrawal; *stream events* counts every customer's events in between.

| Attack | First step | Block | First withdrawal | Attacker steps | Stream events | Time | Agents alone |
|---|---|---|---|---|---|---|---|
| Credential stuffing | #308 | #313 | #343 | 12 | 30 | 19 min | Same block |
| Impossible travel | #719 | #719 | #726 | 2 | 7 | 10 min | Same block |
| Device farm | #659 | #676 | #679 | 1 | 3 | 7 min | Missed: $12,500 stolen |
| Phishing takeover | #1368 | #1370 | #1372 | 2 | 2 | 6 min | Alert only: $45,000 stolen |
| Slow campaign | #47 | #456, then #1653 | #1657 | 1 (17 from #456) | 4 (1,201 from #456) | 10 min (45.6 h from #456) | Missed: $27,000 stolen |

The slow campaign is identified at #456, 1,201 events before it tries to withdraw, and its subnet is blocked there. Almost two days later it comes back from a Mexican IP outside that subnet, but with the farm's device: it is one fraud network. That device is what stops it: the device-farm memory blocks the login at #1653, 1 attacker step and 4 events before the withdrawal.

### Context budget
How much an agent would have to read on seed 42, measured locally with `pnpm run:context` ([results/context-budget.json](results/context-budget.json)). Tokens ≈ characters ÷ 4, except the explanation, which uses Groq's own counts.

| What | Size | ≈ Tokens |
|---|---|---|
| The whole stream, 3 days (CSV, every field but the label) | 1,998 events | 47,925 (98,751 as JSON) |
| A watcher's own 2-hour window | up to 136 events | 3,241 |
| Every signal the agents shared | 75 signals | 1,409 |
| What the Investigator recalls for one alert or block | 4.25 signals on average, 9 at most | 94 on average, 199 at most |
| The explanation of one alert or block (gpt-oss-20b) | 12 explanations | 911 on average, 10,930 in total |

The Investigator never reads past events: it decides with the few signals that share the event's account, IP, subnet or device. The recall row uses the exact local memory; for the same 12 alerts and blocks, Meko returned 4.17 signals on average and 8 at most. Across all 105 searches, a search returns 3.1 signals on average (≈ 54 tokens); the largest, 20 signals (≈ 299 tokens), is the Madrid traveler at #1856, still allowed.

Without the index from [Rules in detail](#rules-in-detail), seed 42 takes 210 searches instead of 105: 84 of the extra searches find nothing, and 21 only bring back a failed login from abroad on that account, which never counts against its owner (ALLOW, 0 points). Replayed locally, seeds 7 and 1337 go from 112 to 211 searches and from 103 to 238. In all three, alerts, blocks, prevented events and money stay the same.

### Meko vs. an exact local memory
`pnpm run:compare 42` replays seed 42 without keys, with a local memory that returns every stored signal. It gives the same 12 alerts and blocks as the Meko run, with the same event, action, points and evidence (a test checks it), and follows the same flow: the same 75 signals, 11 blocks, 1 false alert and 218 prevented events ([whose they were](#limits)).

`pnpm run:recall` measures how much Meko recalled, from the recorded run, without keys ([results/recall-seed42.json](results/recall-seed42.json)):
- In 11 of the 12 alerts and blocks of the Meko run, Meko returned as many signals as the exact memory (50 against 51). At #1653 it missed #347, an account change by u003 from 47.7 h earlier that added no points.
- Both sides made 105 searches, but Meko made 103 decisions against 105: of the 34 searches that depended only on memory, 2 came back without a useful signal.
- Our search asks for up to 40 memories, and Meko drops matches below 0.2 raw cosine similarity. Either limit can explain what Meko missed; the recorded run cannot tell which.

The 200 seeds below use the exact local memory, so they assume perfect recall.

### 200 more seeds, with a control
`pnpm run:robustness` repeats the experiment on seeds 301 to 500, which were never used to tune the rules (the one-hour fix came from reading the code, not from these results, and was also checked on seeds 101–300 and 501–700). It uses **local** shared memory with the same rules, not Meko.

| Average per run | Alone, 2 h | Alone, all 3 days | Shared memory, 2 h |
|---|---|---|---|
| Attacks stopped in time (of 5) | 2.0 | 4.0 | **4.9** |
| Money stolen | $85,097 | $45,127 | **$470** |
| False alerts | 0.1 | 0.1 | 1.4 |
| False blocks | 0 | 0 | 0.085 (17 in 200 runs) |
| Runs that froze an honest customer | 0 | 0 | 12 of 200 |

The middle column is the control: **remembering longer is not enough.** Even with all 3 days, agents alone never stop the phishing takeover, because each one holds a different piece. Sharing costs more alerts to review. A frozen customer counts as honest unless the attacker was already inside their account; a stranger failing their password does not make them a victim.

### Week 2: the gang comes back
Different customers and traffic, same device and subnet. Real Meko run, seed 7:

| | Without week 1 | Remembering week 1 |
|---|---|---|
| Accounts the farm got into | 2 | **0** |
| Passwords the slow campaign tried | 4 | **0** |
| Farm stopped at account number | 3 | **1** |
| Signal searches | 112 | 99 (+2 for patterns) |
| False blocks | 1 | 1 |

- **Two datapacks.** Raw signals live in one. Only **confirmed** patterns reach the other: those that ended in a block. They come from the Investigator's decisions, never from the answer key.
- **Collective memory.** The evidence behind each pattern is promoted with `memory_promote`.
- **A pattern from last week never blocks by itself.** It adds 3 points and needs a signal from today to reach 4. If the gang does not return, remembering changes no decision (a test checks it).
- **Other seeds, locally** (`pnpm run:week2 <seed>`): in [1337](results/week2-seed1337-local.json) the farm gets into 1 account instead of 3, because its first victim was still in its learning period and had no signal of its own, so it got an alert, not a block. In [2024](results/week2-seed2024-local.json) and [99](results/week2-seed99-local.json), into 0 instead of 2.
- **Limit.** If the gang changes both device and subnet, these patterns do not recognize it, and it is caught as in week 1.
- **Rules.** Seed 7 was recorded with the earlier rules; with the current ones, the decisions that used a remembered pattern are identical.

### Learning loop
The first version stored each pattern as a long paragraph, and `context_search` did not return it. Meko's Self-learning tab showed why: there were matches, but all below the quality floor. We added one short fact per pattern, and `selflearning_verify` replayed the same searches: they went from **low to high (0.86 and 0.94)**. What Meko returned is saved in [results/meko-evidence-2026-12-29.json](results/meko-evidence-2026-12-29.json): the 5 searches before the fix are low, and the 2 after it are high.

**Reading that file.** Self-learning only counts `context_search`. The signals datapack is queried with `memory_search`, so it shows 0 searches there, even though the official run made 105. The patterns datapack shows 29% because 2 of its 7 searches in that 30-day window are high; the other 5 are the ones from before the fix.

## Rules in detail
- **Brute force.** A neighbor in the same /24 only inherits an IP's brute-force mark when it logs in with a device that is new to the account. Mistyping a password on your usual device and network does not count.
- **Watcher profiles.** The login and device watchers also keep a small per-account profile (last login; known devices and home connection).
- **Fewer searches.** An in-process index of which accounts, IPs, subnets and devices already have signals (keys only; the signals themselves are read from Meko) skips the searches that cannot add a point. Without it, a local replay of the same run takes 210, with the same alerts, blocks and money ([context budget](#context-budget)).
- **ALERT** is the middle tier, where a step-up check belongs: today it flags the event for an analyst and lets it through; it does not challenge the user yet.
- **What expires.** A signal stops counting after 24 hours, except attacker evidence, which never expires: a failed login from abroad (it counts only against the IP and subnet it came from) and the history behind the slow-campaign and device-farm patterns. Meko keeps every signal; the rule applies only when scoring.
- **Family tablet or device farm.** When the device of a possible farm always comes from one IP that is every account's home connection, it looks like a family tablet: it adds 2 points instead of 3, and so does the device watcher's warning (one device on 3 accounts within 2 hours). Together with the new device that is an alert for an analyst, not a frozen account. An IP counts as home only if the account has more than 6 logins and used that IP on 3 or more different days (counted in UTC) with one of its usual devices, one it does not share with other accounts. A device on more than 5 accounts is never a family's. So a gang behind one proxy still gets 3, even if it paid a visit through that proxy before, and so does the tablet itself when it later shows up from another IP.

## What we use from Meko
| Meko feature | What for |
|---|---|
| Memory (`memory_add`, `memory_search`) | Signals from the 3 watchers, shared across agents and across the whole run |
| Knowledge base (`knowledgebase_upload_document`, `knowledgebase_search`) | The [fraud guide](knowledge/guia-fraude.md) that each explanation cites. The official run used its [Dec 13 version](https://github.com/ALFA117/contextcon-atacante/blob/d0eba03/knowledge/guia-fraude.md); the family-tablet case was added later |
| Hybrid retrieval | `memory_search` mixes vectors, keywords and an entity boost: our query names the exact account, IP, subnet and device, and we keep only results that share one of them. `knowledgebase_search` is hybrid too: our query joins the signal names, most of which appear verbatim in the guide (like `new_device`), with a plain-language phrase |
| Conversations (`conversation_create`, `conversation_add_message`) | One trace per alert and block: input, explanation, reasoning, plan |
| Artifacts (`artifact_put`) | One JSON report per block |
| Tokens (`track_token_usage`) | The cost of each explanation |
| Second datapack and collective memory (`memory_promote`, `context_search`; both datapacks were created in the Meko console) | Confirmed patterns that survive from one week to the next. They are recognized by the same device, subnet or IP, not by similar behavior |
| Self-learning (`selflearning_status`, `selflearning_verify`) | Found two weak searches; after adding one short fact per pattern they went from low to high (0.86 and 0.94) |

In the official run: 12 decisions explained with 10,930 tokens, 7 knowledge-base searches, 12 traces and 11 reports stored in Meko.

**Check our numbers.** Without keys, `pnpm test` rebuilds the 11 incident reports from the published files and checks that they give the same SHA-256 hashes Meko returned when it stored them. With keys, `pnpm verify:meko` reads the recorded run back from Meko, without writing or spending searches, and fails if anything differs: 75 signals, 12 traces with the same text as the demo, 11 reports fetched by their hash, 3 collective patterns and 10 week-2 traces (saved after that run from its recorded decisions, with `pnpm run:week2:traces`). The 10,930 tokens are only added up against our own log, because Meko records token usage but has no tool to read it back. The run lives in the owner's datapacks, so `verify:meko` needs the owner's key (last run Dec 14, 2026: everything matched); with your own key it works after [the full procedure](#on-your-own-meko-account).

### Under the hood
Where each piece lives, according to Meko's own tool descriptions ([docs/meko-tools.json](docs/meko-tools.json)):
- **Signals:** mem0 memories in a pgvector collection, linked to the entities they name. `memory_search` drops results below 0.2 raw cosine similarity ([what that cost us](#meko-vs-an-exact-local-memory)).
- **Fraud guide:** chunks in the `datapacks.knowledge_bases` table, searched by vector similarity and full-text keywords.
- **Patterns:** promoted out of mem0 into the patterns datapack's knowledge base, the collective memory.
- **Reports:** stored in the database (files under 1 MB are kept inline) and fetched back by their SHA-256 hash.
- **Traces:** each explanation is a span inside its conversation's trace. As recorded, the span is named `investigador.explicar`, the messages carry `agent_id: contextcon:atacante` (the agent that created the conversation) and the reports `contextcon:investigador`, but the text is written by the explainer step after the Investigator's rules decide.
- **Token usage:** one generation row per explanation under the same trace (Langfuse); no MCP tool returns it.
- **Two datapacks:** one for raw signals and one for confirmed patterns, logically isolated from each other.

In Meko Cloud, datapacks live in a shared YugabyteDB universe (a distributed, Postgres-compatible database), logically isolated from each other. Meko also offers AMP, a Postgres database inside a datapack for apps that need to connect with SQL; per Meko's docs, memories, files and knowledge stay in the datapack tools, not in AMP. This run does not use AMP: the rules only need memory search (and, in week 2, `context_search` for confirmed patterns) and the explainer only needs the guide, so everything goes through the datapack's MCP tools.

## Run it
You need Node 22.13 or newer on an LTS line (22, 24 or 26; CI uses 24, see `.nvmrc`) and pnpm 10 or newer: the repo pins pnpm 12.23.0 in `packageManager` and pnpm switches to it by itself. No pnpm? Run `corepack enable` (Node 22/24) or `npm i -g pnpm`. **No keys are needed** for the demo, the tests or the local experiments:
```bash
git clone https://github.com/ALFA117/contextcon-atacante && cd contextcon-atacante
pnpm install
pnpm dev               # demo at http://localhost:3000/en
pnpm test              # rules, agents, the 11 report hashes and a simulated Meko
pnpm exec playwright install chromium   # once: the browser for the e2e tests (Linux: pnpm exec playwright install --with-deps chromium)
pnpm build && pnpm test:e2e   # the demo end to end: desktop and phone, both languages, light and dark mode, plus an axe accessibility check
pnpm run:compare 42    # silos vs. shared memory, locally
pnpm run:recall        # how much Meko's search recalled in the official run
pnpm run:context       # how much context each agent reads, in tokens
pnpm run:robustness    # 200 seeds (301 to 500); "pnpm run:robustness 101 300" for seeds 101 to 300
pnpm run:week2 7       # the gang returns, locally
pnpm data:gen          # optional, to look at the events: writes data/events-seed{42,7,1337}.json, the --events format
```
The `run:` and `data:gen` commands above print in English; add `--es` for Spanish. The files the `run:` commands write to `results/` stay in Spanish. Expected from `pnpm run:compare 42`: stopped in time 2 → 5, stolen $84,500 → $0, false alerts 0 → 1, the same as the Meko run ([details](#meko-vs-an-exact-local-memory)).

**Lighthouse 12** (live site on Dec 29, 2026, before the control center; 3 runs each of `/` and `/en`): 100 in accessibility, best practices and SEO on every run; performance 96–100 on phone (simulated slow 4G) and 100 on desktop.

### With your own events
In the browser: open the File tab of the [control center](https://mou-memory.vercel.app/en/control-center) and drop your file there (up to 8 MB and 20,000 events). It is read in your browser and never uploaded.

In the terminal: `pnpm run:compare --events file.json` runs the same rules on your own login events, locally and without keys: once with agents alone and once with local shared memory. Try it with [examples/eventos-ejemplo.json](examples/eventos-ejemplo.json), 20 unlabeled events with a slow campaign, an account takeover and an impossible trip. With shared memory it blocks the campaign (#10), the $45,000 withdrawal (#15) and the trip (#17); alone it only blocks the trip, and the $45,000 leaves. [examples/familia-tableta.json](examples/familia-tableta.json) is the opposite case: two families, each sharing a tablet at home (one within 2 hours, one spread over the evening), and neither gets frozen: with shared memory each third login and its withdrawal get an alert instead; alone, only the first family's third login does.

The file is a JSON array of events, or the `{ "events": [...] }` object that `pnpm data:gen` writes. Each event has:
- `ts`: ISO 8601 with a time zone, like `2027-01-11T08:02:00-06:00`. Events are sorted by time and numbered from #0.
- `userId`, `ip`, `city` and `deviceId`: text. The subnet rule groups IPv4 addresses by /24; other addresses get a warning, and a malformed IPv4 is an error.
- `type`: `login_ok`, `login_fail`, `password_change`, `email_change`, `mfa_change` or `payout`, which also needs `amount`.
- `country`: a code like `MX`. Anything outside the home country counts as foreign; the home country is `MX` by default, and `--home ES` changes it.
- `lat` and `lon`: numbers, for impossible travel.
- Optional: `id` (an exact repeat with the same id counts once), and `attackId`, the right answer (text or null). The agents never read it. With labels you get the per-attack table, as with a seed; without them, a summary table and the blocks and alerts of each mode.

If the file has errors, the command lists up to 10 of them by event and field, says how many more there are, and runs nothing. `--limit N` reads only the first N events and scores only those. Results go to `results/events-<name>-local.md` and `.json`, which git ignores; nothing is written to `public/`.

### On your own Meko account
Create two datapacks in the Meko console (signals and patterns), then:
```bash
cp .env.example .env.local     # Meko key, both datapack ids and a Groq key
pnpm meko:smoke                # tests the connection (1 search)
pnpm kb:upload                 # uploads the fraud guide
pnpm run:compare 42 --meko --panel   # about 105 searches; writes public/panel-data.json
pnpm run:explain               # explanations, traces and reports
pnpm run:week2 7 --meko        # about 210 searches
pnpm run:week2:traces 7        # one trace per week-2 decision that used a remembered pattern; verify:meko needs them
pnpm verify:meko               # reads it all back from Meko
```
`--panel` needs `--out <file>` except in `42 --meko`. For example, `pnpm run:compare 7 --panel --out public/runs/seed-7.json` rebuilds one of the demo's local replays, with no keys.

## The code
| Path | What it has |
|---|---|
| `src/lib/agents/` | Watchers, Investigator, memories, playbook (week 2), metrics |
| `src/lib/data/` | Synthetic events with 5 seeded attacks; the agents never see the labels |
| `src/lib/live/` | The control center's engine: the same agents, one event at a time, with the analyst's decisions, the visitor's attacks and the memory search |
| `src/components/centro/` | The control center's screen |
| `src/lib/meko.ts` | Typed MCP client: retries, and fails on errors Meko returns inside a normal response |
| `scripts/` | Every experiment and the verifier |
| `results/` | The recorded runs ([what each file is](results/README.md)) |

## Limits
- All events are synthetic. We have not tested it on real logins; a fraud team can run the same rules on its own events with [`--events`](#with-your-own-events).
- The stream has no password-reset requests or small test transactions yet; `password_change` is an authenticated change, not a reset.
- The patterns in the rules match the kinds of attack we seed; a different kind of attack may go unseen.
- The slow-campaign pattern only counts failed logins from outside the home country; a campaign through domestic proxies would need another signal, and so would one that lasts under an hour and is spread over many IPs. The device behind those failed logins is not compared either: the device watcher only looks at successful ones, so one phone failing on several accounts from inside the country, spaced out, raises no signal.
- Device, country and travel are only checked at login: a withdrawal from a stolen session, with no new login, raises no signal of its own (unless its IP was already flagged). No rule looks at the amount, and many attempts on a single account do not count as brute force (we assume the login already limits them).
- The thresholds are fixed and public; an attacker who knows them can stay just below. In [Try to rob the bank](https://mou-memory.vercel.app/en#intenta), a phisher who already has the password and waits 3 hours or more between moves takes the money with shared memory too. Once a farm device is confirmed, its history alone gives an alert, not a block, to a withdrawal made more than 24 hours after the account's own signals.
- Some honest customers look like an attacker: a new phone, a password change and a withdrawal in the same hour, a VPN that exits in another country, or a public computer used by 3 or more accounts. A blocked IP or subnet does not expire and shuts out everyone behind it; today only a person can lift it.
- Once an account is frozen, its real owner is locked out too, until a person releases it. In seed 42, of the 218 prevented events, 45 were the attacker's and 173 came from the owners of the 9 frozen accounts, the ones the attacker logged in to with the right password. Those 173 include 10 withdrawals worth $31,600. The control center shows what a frozen account tried to do as "On hold".
- The rules trust the `deviceId` they receive: in production it must come from a fingerprint or key signed by the server, not from text the client sends.
- The slow campaign always comes back with the farm's device, and that link is what stops its withdrawal; the subnet block does not cover the Mexican IP it returns from.
- The family-tablet exception only applies when each person has their own device and the whole family logs in from the same home IP: over mobile data, with a dynamic IP that changed between days, or with a sensitive change the same day, the account is still frozen. The other way around, up to 5 accounts that really share one home connection look the same whether they are a family or a small gang, and so does an attacker who has been inside an account since its first logins: those get an alert, not a block.
- The model's explanations are published unedited and sometimes wrong, so every card also lists the signals and points.

## What's next
- Write the analyst's decision to Meko. In the control center a person already confirms or releases each case, and only confirmed cases are remembered the next week, with a local memory. In the recorded Meko runs, the Investigator's own block is what confirms a pattern in the second datapack.
- Turn ALERT into a real step-up check, such as an MFA challenge, instead of only flagging the event.
- Real login logs instead of synthetic ones.

## What we fixed along the way
- **The rules blamed the victim.** When a stranger failed an account's password, its owner became a suspect. Now that attempt only counts against where it came from, and other signals stop counting after 24 hours, except the history behind the slow-campaign and device-farm patterns. On seeds 101 to 300 it cut false alerts from 5.2 to 2.6 per run and runs that froze an honest customer from 66 to 23, with the same attacks stopped; with the one-hour rule fix below they are at 1.8 and 12 ([results/robustness-101-300.json](results/robustness-101-300.json); the 5.2 and 66 use `investigator.ts` from commit `7e4b87e~1`, and the 2.6 and 23 the one from just before the one-hour fix; all frozen-run figures use the definition of honest customer below).
- **The one-hour rule lasted a day.** The behavior watcher flags a withdrawal made less than an hour after a sensitive change, but the Investigator used to add that signal for 24 hours to the account's later events, such as other withdrawals. Now it counts only on its own withdrawal; a later one inside that hour gets its own signal. This is what the rule already said, not a threshold tweak, and it came from reading the code. The official seed-42 run was recorded before this fix and does not change, since none of its decisions used another withdrawal's signal: `pnpm run:compare 42` now gives its same 12 alerts and blocks (it used to add one false alert, #1771). On seeds 301 to 500, false alerts drop from 2.2 to 1.4 per run, false blocks from 0.13 to 0.085 and runs that froze an honest customer from 21 to 12, with the same money stolen ($470) and one more phishing takeover stopped in time (4.92 → 4.925): in seed 429 its victim is no longer frozen by mistake before the attacker arrives. On seeds never used before (501 to 700, `pnpm run:robustness 501 700`), false alerts drop from 3.09 to 1.99, false blocks from 0.15 to 0.09 and runs that froze an honest customer from 24 to 13; attacks stopped in time (4.915) and money stolen ($548) stay the same. The Meko runs for seeds 7 and 1337 were recorded before this fix.
- **Our scoring hid the customers we protect most.** Any account the attacker ever touched counted as a victim, so freezing its owner did not count as freezing an honest customer. Now it does, unless the attacker was already inside. An account becomes a victim from the first moment the attacker does more than fail its password (logs in, changes its settings or withdraws). Freezing it before that, or freezing someone whose password a stranger only failed, counts as freezing an honest customer. The old count hid exactly the owners the first fix above protects. All frozen-run figures above use the new definition; with the old one, seeds 101–300 read 11 → 4 → 3, seeds 301–500 6 → 4 and seeds 501–700 7 → 5. Every other metric (attacks stopped, money stolen, false alerts and blocks) is the same under both.
- **A network drop killed the run.** The Meko client now reconnects and tries up to 3 times, with a 30-second limit.
- **The Meko side had no tests.** There is now a simulated Meko with the same response shapes as the real one, and tests for memory, the patterns datapack and errors.
- **Traces were not being saved.** We called `conversation_add_message` without `agent_id`, and Meko rejected it inside a normal response (`{ error }`): our counter said 13 and there were 0. Now the client throws on any `{ error }`, and `pnpm run:explain` reads the traces back and requires them to match the panel.
- **The fraud guide never reached the model.** The search returned the text in `chunk_text` and we read another field. We fixed it and regenerated the 13 explanations of that run; decisions and money did not change. Later, with the new rules, the official run was repeated on Meko and has 12 explained decisions.
- **It was hard to read.** We removed thick borders, background colors and bold everywhere; now there is one logo, one typeface with clear sizes and three levels of button.
- **Too many steps.** The replay now opens at its end with a decision selected, so everything shows without pressing anything; "Play from the start" tells it step by step.
- **Phones.** The graph becomes a list, because the drawing did not fit legibly; every touch target is 44 px or more and no text is under 12 px.
- **Dark mode.** It follows the system setting (lime on black), with contrast tests in CI.

Design notes (in Spanish): [docs/notas-de-diseno.md](docs/notas-de-diseno.md). Built by ALFA, Mongli DAO ([ALFA117](https://github.com/ALFA117)).
