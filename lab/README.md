# If a store test passes · LT-12 batch B

**[Read the first email and make a decision](https://jeffery60201-sys.github.io/hovlem-trade-skills/lab/)** · [Challenge only](challenge.txt) · [Saved responses](trial.js) · [Reference key](key.js)

A buyer wrote “Please change to two LEDs for 1,200 units **if the store test passes**.” The result is due Friday. Would you request new pricing now?

| B01 | Decision | What the team would see |
| --- | --- | --- |
| Prior local rules | REQUOTE | The words “Please change” and complete counts advanced the request to manual RFQ review. No order was changed. |
| Saved AI response | OPTION | The draft kept the order separate, but the buyer did not actually request alternative pricing. |
| Reference decision | CLARIFY | Ask whether the test passed and whether to proceed. Keep the existing request on file. |
| Revised local rules | CLARIFY | Stop the handoff. Keep unambiguous counts visible to the reviewer. |

The AI reply is plausible and cautious. It still fails this routing policy. A reference label is a business decision that a reviewer can dispute. Click B01, pick an action and read the highlighted clause alongside the actual draft.

### 同一批題目，保留不同判斷

B01 的購買條件還沒有成立。舊規則看到明確的動詞和件數就準備轉交，AI 則理解成先做選配試價。兩者都有風險，業務應先釐清。可以這樣回信。

> Could you let us know how Friday’s store test goes and whether you’d like us to get a revised quote for the two-LED version?

這是建議修正稿，原始 AI 回覆保留在上方連結。新規則遇到特定條件句會先暫停。B04、B08 和 B11 仍會多問一次，分別涉及一對燈、撤回包裝提案和包材試價。缺少明確指示時維持人工確認。

## One recorded run · 2027-01-02

| Method | Route matches / 12 | Unwarranted REQUOTE | Extra CLARIFY | Wrong UNCHANGED |
| --- | ---: | ---: | ---: | ---: |
| Original local rules | 8 | 1 | 3 | 0 |
| Revised local rules | 9 | 0 | 3 | 0 |
| One saved AI batch | 11 | 0 | 0 | 0 |

Each error count is the number of times a method selected that label when the reference required another. The AI's B01 error is an extra OPTION. For the saved batch all 12 counts for units and LEDs matched, all excerpts occurred verbatim, and all drafts passed basic length and format checks. Only **B06 and B07** met the separate rule and completeness gate for a person to consider an RFQ. A correct decision can still require missing data. B03 changes the warehouse deadline without restating the LED count.

**Protocol.** The authoring session specified 12 new fictional emails and a reference key before asking a separate AI session, with no prior conversation, to read only [challenge.txt](challenge.txt). It received the same instructions as batch A. Three examples per label. No rerun to improve B01. The original case set and its saved answers are unchanged. The model build, sampling configuration and per-email inference times were unavailable. The prompt, saved outputs and reference decisions are available for review. These labels were not independently adjudicated by a trade team.

**Limits.** The revised rule was written after observing B01. Treat this as a regression set, not a generalization result. A word like “if” may concern a different sentence, and a paraphrase may evade a keyword rule. No customers, measured labor savings, human comparison group or live AI calls are involved. Practice selects a route only and records first attempts in this tab. Downloaded JSON separates that practice from the fixed replay. Timing includes idle time and resets on reload. All answers ship with the offline page, so this is an exercise, not a secure exam.

## Reproduce from the repository root

```sh
node --test lab/score.test.js
node lab/score.js
node lab/score.js --stdin < answers.json
```

The default command prints the recorded comparison. To evaluate a fresh response, give only the challenge text to an approved model, save its raw JSON array in a separate local file and use the last command. Exit code 1 means one or more automatic checks failed, 2 means invalid input or usage. The stricter handoff check is reported separately. Check reply meaning and commitments manually even when all format checks pass.

[baseline.js](baseline.js) stores the original ID, decision, quantities and status from [the earlier reader](https://github.com/jeffery60201-sys/hovlem-trade-skills/blob/44b9c09a422ad37c715e79cca720593c09106f03/skills/buyer-email-review/run.js). For a direct check, save that revision of run.js outside this repository and pass each [question](questions.js) to its exported run function with sku set to LT-12. The current column runs the checked-in reader on every replay.
