# Recorded results

What each file in this folder is and how to check it. Most of the text inside them is in Spanish, as the scripts wrote it; the commands print the same tables in English.

## Three runs on real Meko
| Seed | Meko conversation (run id) | Recorded (2026) | Detected (silos → Meko) | Stopped in time | Stolen in silos | Stolen with Meko | False positives with Meko |
|---|---|---|---|---|---|---|---|
| 42 | `2ca77081be164179875876ac04bda7b1` | Dec 14 | 3 → **5** | 2 → **5** | $84,500 | **$0** | 1 alert, 0 blocks |
| 7 | `3901c03321604053809aebcfc9fb35c5` | Dec 13 | 3 → **5** | 2 → **5** | $84,200 | **$0** | 0 alerts, 1 block |
| 1337 | `deb8fb4a253542c7846cdb1fb0ba31a1` | Dec 13 | 3 → **5** | 2 → **4** | $82,300 | **$4,500** | 5 alerts, 0 blocks |
| **Total** | | | | | **$251,000** | **$4,500** (−98%) | |

- The figures come from `seed*-meko.json`. The ids are in the first lines of `seed*-meko.md`. The files carry no date: the ones above are those in the [main README](../README.md#three-runs-on-real-meko).
- Seeds 7 and 1337 were recorded with earlier rules, so a local replay today gives 1 and 3 false alerts and no false blocks, with the same attacks stopped and the same money stolen.
- The false block in seed 7 froze an honest customer (u020). Its file still says 0 honest customers frozen, because it was scored with an earlier definition of victim. [Why](../README.md#three-runs-on-real-meko).

## Files
| File | What it is | Needs Meko? |
|---|---|---|
| `seed{42,7,1337}-meko.md` | One table per run: agents alone vs. shared memory, and what happened to each attack. Seed 42 also has the text the model wrote for each alert and block | Yes |
| `seed{42,7,1337}-meko.json` | The same metrics (`isolated` = agents alone, `shared` = with Meko) and every alert and block, with its signals and points | Yes |
| `seed42-traces.json` | For each of the 12 alerts and blocks: its message id in the run's Meko conversation, the section of the fraud guide it used and its tokens; for the 11 blocks, also the SHA-256 hash of the incident report | Yes |
| `week2-seed7-meko.json` | The gang comes back a week later: without week 1 (`forget`) and remembering it (`remember`). Traces in conversation `7b90c417cc6e495e80dbcc96d02b096d` | Yes |
| `week2-seed{7,1337,2024,99}-local.json` | The same week-2 experiment, with local memory | No |
| `robustness-301-500.json` | 200 seeds never used to tune the rules: alone 2 h, alone all 3 days, and shared memory | No |
| `robustness-101-300.json` | The same for the 200 seeds behind the fixes described in the main README | No |
| `recall-seed42.json` | How much Meko's search recalled in the official run, against an exact local memory | No |
| `meko-evidence-2026-12-29.json` | What Meko's Self-learning tools returned on Dec 29, 2026, for both datapacks (saved with `pnpm meko:evidence`) | Yes |
| `context-budget.json` | How much each agent reads, in approximate tokens | No |

Two figures that need context:
- **`meko-evidence-2026-12-29.json`: 0 searches and 29%.** Self-learning only counts `context_search`. The signals datapack is queried with `memory_search`, so it shows 0 searches there, even though the official run made 105. The patterns datapack shows 29% because 2 of its 7 searches in that 30-day window are high; the other 5 are the ones from before [the fix](../README.md#learning-loop).
- **`week2-seed7-meko.json`: `promoted: 0`.** It counts only what that command promoted. The code does not promote a pattern again if its device, subnet or IP is already in collective memory. `playbook.patterns: 3` is how many patterns it then read from there, and `facts: 2` is how many short facts it added.

## Check them without keys
```bash
pnpm install
pnpm test                      # rebuilds the 11 incident reports and compares their SHA-256 hashes with the ones Meko returned
pnpm run:compare 42            # the table of seed42-meko.md, in English and with local memory: same figures
pnpm run:recall                # rewrites recall-seed42.json
pnpm run:context               # rewrites context-budget.json
pnpm run:robustness            # rewrites robustness-301-500.json
pnpm run:robustness 101 300    # rewrites robustness-101-300.json
pnpm run:week2 7               # rewrites week2-seed7-local.json (also 1337, 2024 and 99)
git status --short results     # prints nothing: every rewritten file came out identical
```
CI reruns the tests and these local experiments on every push to `main` and every pull request, and fails if one of those files changes. The files recorded on Meko are not rewritten by these commands; [`pnpm verify:meko`](../README.md#what-we-use-from-meko) checks the seed-42 run and week 2 against Meko, with the owner's key.
