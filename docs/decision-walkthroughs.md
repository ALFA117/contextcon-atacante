# Five decisions, step by step

Every alert and block is stored in Meko as a trace (conversation `2ca77081be164179875876ac04bda7b1`, datapack `contextcon-atacante`). Each trace has the prompt, the explanation, the reasoning and the plan. The message ids below are in [`results/seed42-traces.json`](../results/seed42-traces.json), and `pnpm run:explain` checks that the text in Meko is identical to the text in the demo. Allow decisions get no explanation and no trace, so walkthrough 4 has no trace id.

**How to read a score:** each kind of signal counts once. 3 points raise an alert, 4 points block. A signal stops counting after 24 hours, except attacker evidence, which never expires: a failed login from abroad (it counts only against the IP and subnet it came from) and the history behind the slow-campaign and device-farm patterns. The `payout_after_change` signal (a withdrawal less than an hour after a sensitive change) counts only on that withdrawal, not on the account's later events.

**Recalled signals:** a trace stores how many earlier signals came back from Meko, not which ones. The lists below are rebuilt from the run's 75 signals ([`public/panel-data.json`](../public/panel-data.json)). Our code filters Meko's results with the same rule as an exact local memory (an earlier signal that shares the account, IP, subnet or device), so Meko can only return part of what the exact memory returns, and when the counts match the signals are the same. They match in 11 of the 12 stored alerts and blocks; at #1653 Meko returned 8 of 9 (`pnpm run:recall`).

**Incident reports:** each block also leaves a JSON report in Meko, identified by its SHA-256 hash. The 11 stored reports include the event's synthetic label (`attackId`), in the event and as a copy in the decision. It is there only to score the run: no rule reads it, the model's prompt never had it, and [`labels.test.ts`](../src/lib/agents/labels.test.ts) runs the whole stream with every label set to null and gets the same decisions. We left the reports as they are, so their hashes still match (`pnpm test` checks all 11).

## 1. The slow campaign · event #456 · BLOCK
[Open it in the demo](https://mou-memory.vercel.app/en#evento-456) · trace `02bd996fe6fde20f6d05ab6c80c79af5`

| Step | What happened | Where it came from |
|---|---|---|
| 1 | Five accounts (u023, u019, u011, u007, u016) get one wrong password each, from `185.220.103.x`, at events #47, #158, #217, #335 and #456. More than 8 hours pass between the first and the last | Event stream |
| 2 | Each time, the login watcher writes one small signal: `foreign_fail`, 1 point. Its own window is 2 hours, so it never sees two of them together | `memory_add` |
| 3 | At #456 the Investigator asks Meko about this IP, subnet, device and account. Four earlier signals come back, all `foreign_fail` from the login watcher on subnet `185.220.103`: #47, #158, #217 and #335, from 8.3 to 2.6 hours earlier | `memory_search` |
| 4 | Same subnet, 5 different accounts, hours apart: `slow_campaign`, +3 | Shared memory |
| 5 | 1 + 3 = **4 → BLOCK**. The subnet is blocked, not the victim's account | Decision |

**Without shared memory:** 1 point, no alert. This attacker later takes $27,000.

This block stops the probes from that subnet, not the withdrawal: almost two days later the attacker comes back from a Mexican IP outside the subnet. Walkthrough 3 shows what stops it.

## 2. The phishing takeover · event #1370 · BLOCK
[Open it in the demo](https://mou-memory.vercel.app/en#evento-1370) · trace `600574963fdd4060b7e83d87db6bd3b8`

| Step | What happened | Where it came from |
|---|---|---|
| 1 | u017 logs in with the right password from a new device (#1368). Device watcher: `new_device`, 1 point. Allowed | `memory_add` |
| 2 | MFA changes 3 minutes later (#1369). Behavior watcher: `account_change`, 1 point. Even with the device signal from memory it stays below 3: allowed | `memory_add` |
| 3 | The email changes 3 minutes after that (#1370). Behavior watcher: `account_change` (1) and `change_burst` (2) | `memory_add` |
| 4 | The behavior watcher knows nothing about the device. The Investigator recalls 3 earlier signals from Meko: `new_device` (#1368, device watcher), `account_change` (#1369, behavior watcher) and an older `account_change` (#219, a password change by the owner 38.6 hours earlier, which no longer counts) | `memory_search` |
| 5 | 1 + 1 + 2 = **4 → BLOCK**, two events before the $45,000 withdrawal (#1372) | Decision |

**Without shared memory:** 3 points, only an alert. The $45,000 leaves.

## 3. The attacker comes back · event #1653 · BLOCK
[Open it in the demo](https://mou-memory.vercel.app/en#evento-1653) · trace `637c4cc3701f646ca6fd81a782afb5a4`

| Step | What happened | Where it came from |
|---|---|---|
| 1 | u003, one of the 20 accounts the slow campaign probed, logs in from a Mexican home IP (`189.251.154.57`), in the victim's own city, with the right password. It looks normal, and the subnet blocked at #456 does not cover this IP | Event stream |
| 2 | Device watcher: `new_device`, 1 point. People change phones; this alone means nothing | `memory_add` |
| 3 | The Investigator recalls 8 earlier signals about device `dev-07d33f`, all `new_device` from the device watcher: #659 (u012), #661 (u049), #676 (u033), #703 (u014), #756 (u021), #853 (u048), #958 (u026) and #1050 (u044), from 33.6 to 23.2 hours earlier. An exact memory also returns #347, a password change by u003 47.7 hours earlier that no longer counts; Meko did not return it | `memory_search` |
| 4 | That device has been new on 9 accounts since event #659: `device_farm`, +3. It is the device farm's device, reused by the slow campaign: one fraud ring | Shared memory |
| 5 | 1 + 3 = **4 → BLOCK**. The account is frozen 4 events (10 minutes) before the $27,000 withdrawal (#1657) | Decision |

**Without shared memory:** 1 point, nothing happens, and $27,000 leaves.

## 4. The traveler who is not an attacker · event #1123 · ALLOW
No trace: allow decisions get no explanation and no trace. Its signal is still stored in Meko (step 3).

| Step | What happened | Where it came from |
|---|---|---|
| 1 | u008 logs in from Madrid (IP `88.20.46.84`) with `dev-515093`, a device it has used since event #107 | Event stream |
| 2 | Its previous login was #512, in Guadalajara, 22.3 hours earlier: 9,309 km at 417 km/h, below the 900 km/h that `impossible_travel` needs | Login watcher |
| 3 | Login watcher: `foreign_login`, 1 point. The device is known, so there is no `new_device` | `memory_add` |
| 4 | The Investigator asks Meko about this account, IP, subnet and device: no earlier signals | `memory_search` |
| 5 | 1 point → **ALLOW** | Decision |

This customer is the trap the generator seeds for impossible-travel rules ([`src/lib/data/generator.ts`](../src/lib/data/generator.ts)): a legitimate traveler with no activity during the flight. 20 more logins from Madrid follow; each kind of signal counts once, so they stay at 1 point and none is flagged.

**Without shared memory:** the same 1 point, also allowed.

## 5. The false alert · event #1416 · ALERT
[Open it in the demo](https://mou-memory.vercel.app/en#evento-1416) · trace `6a2507708bc844da53cf697295185882` · no incident report: only blocks get one

| Step | What happened | Where it came from |
|---|---|---|
| 1 | u031 changes its password (#1393) from its usual device (`dev-fa5857`) and IP. Behavior watcher: `account_change`, 1 point | `memory_add` |
| 2 | 48 minutes later (#1416) it withdraws $4,000 from the same device. Behavior watcher: `payout_after_change`, 2 points | `memory_add` |
| 3 | The Investigator recalls 1 earlier signal from Meko: the password change (#1393, behavior watcher) | `memory_search` |
| 4 | 1 + 2 = **3 → ALERT**. An analyst is notified and the payout goes through | Decision |

It is a false alert: both events are the customer's own. Memory raised the score from 2 to 3, so this is the price of sharing it, and it is the 1 false alert of the official run.

**Without shared memory:** 2 points, allowed.

## What the explanations get wrong
The rules make the decision; the language model (gpt-oss-20b) only explains it afterwards. We publish its text unedited, and it makes mistakes:

- At [#1416](https://mou-memory.vercel.app/en#evento-1416) it says a withdrawal was prevented when the decision was only an alert (and a false one: the payout was legitimate), and it calls `dev-fa5857` a new device, though it is the customer's usual one.
- At [#1653](https://mou-memory.vercel.app/en#evento-1653) it says the device was new on 9 accounts "and also on this account". The 9 already include this one, u003: 8 remembered plus this one.
- At [#756](https://mou-memory.vercel.app/en#evento-756), [#853](https://mou-memory.vercel.app/en#evento-853) and [#958](https://mou-memory.vercel.app/en#evento-958), three device-farm blocks, the guide section in the trace and the explanation both say "phishing account takeover", although the +3 that blocked them is `device_farm`. The decision is right; the explanation is not. Two causes:
  1. The three have the same signal kinds (`account_change`, `device_farm`, `new_device`), so they reuse one cached knowledge-base search, and its top result was the phishing section. The farm blocks without `account_change` (#676, #703, #1050 and #1653) got the farm section.
  2. With that section, the model told a phishing story the data contradicts. At #756 it says the password was changed shortly after the new device logged in, but that change (#708) came an hour before, from the owner's usual device (`dev-897a2f`). At #853 it says the password change (#799) came from the same device, but it came from `dev-efa6c2`, the owner's usual one.

That is why every card also lists the signals, points and source events behind the decision. These explanations are the ones stored in Meko, so we did not regenerate them.
