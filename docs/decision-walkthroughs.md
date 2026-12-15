# Three decisions, step by step

Every alert and block is stored in Meko as a trace (conversation `db6a7994af5043d686f68428f0867377`, datapack `contextcon-atacante`). Each trace has the prompt, the explanation, the reasoning and the plan. The message ids below are in [`results/seed42-traces.json`](../results/seed42-traces.json), and `pnpm run:explain` checks that the text in Meko is identical to the text in the demo.

**How to read a score:** each kind of signal counts once. 3 points raise an alert, 4 points block.

## 1. The slow campaign · event #456 · BLOCK
[Open it in the demo](https://mou-memory.vercel.app/en#evento-456) · trace `d97df21b86c54cf1a5e24c665700f387`

| Step | What happened | Where it came from |
|---|---|---|
| 1 | Five accounts (u023, u019, u011, u007, u016) get one wrong password each, from `185.220.103.x`, at events #47, #158, #217, #335 and #456. More than 8 hours pass between the first and the last | Event stream |
| 2 | Each time, the login watcher writes one small signal: `foreign_fail`, 1 point. Its own window is 2 hours, so it never sees two of them together | `memory_add` |
| 3 | At #456 the Investigator asks Meko about this IP, subnet, device and account. Four earlier signals come back | `memory_search` |
| 4 | Same subnet, 5 different accounts, hours apart: `slow_campaign`, +3 | Shared memory |
| 5 | 1 + 3 = **4 → BLOCK**. The subnet is blocked, not the victim's account | Decision |

**Without shared memory:** 1 point, no alert. This attacker later takes $27,000.

## 2. The phishing takeover · event #1370 · BLOCK
[Open it in the demo](https://mou-memory.vercel.app/en#evento-1370) · trace `5d98c2604716d507bf6224448ffe5554`

| Step | What happened | Where it came from |
|---|---|---|
| 1 | u017 logs in with the right password from a new device (#1368). Device watcher: `new_device`, 1 point | `memory_add` |
| 2 | MFA changes 3 minutes later (#1369) and the email 3 minutes after that (#1370). Behavior watcher: `account_change` (1) and `change_burst` (2) | `memory_add` |
| 3 | The behavior watcher knows nothing about the device. The Investigator recalls that signal from Meko | `memory_search` |
| 4 | 1 + 1 + 2 = **4 → BLOCK**, two events before the $45,000 withdrawal (#1372) | Decision |

**Without shared memory:** 3 points, only an alert. The $45,000 leaves.

## 3. The attacker comes back · event #1653 · BLOCK
[Open it in the demo](https://mou-memory.vercel.app/en#evento-1653) · trace `bae54bb955b727bcfca9de093bf1b11c`

| Step | What happened | Where it came from |
|---|---|---|
| 1 | u003 logs in from a Mexican home IP, in the victim's own city, with the right password. It looks normal | Event stream |
| 2 | Device watcher: `new_device`, 1 point. People change phones; this alone means nothing | `memory_add` |
| 3 | The Investigator recalls 8 earlier signals about device `dev-07d33f` | `memory_search` |
| 4 | That device has been new on 9 accounts since event #659: `device_farm`, +3 | Shared memory |
| 5 | 1 + 3 = **4 → BLOCK**, before the $27,000 withdrawal | Decision |

**Without shared memory:** 1 point, nothing happens, and $27,000 leaves.

## What the explanations get wrong
The rules make the decision; the language model (gpt-oss-20b) only explains it afterwards. We publish its text unedited, and it makes mistakes: at [#1498](https://mou-memory.vercel.app/en#evento-1498) it says an account was frozen when the decision was only an alert. That is why every card also lists the signals, points and source events behind the decision.
