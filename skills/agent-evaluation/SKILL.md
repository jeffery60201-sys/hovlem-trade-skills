---
name: agent-evaluation
description: Evaluate an AI assistant's structured responses to 12 synthetic buyer emails. Use to compare routing, quantity extraction, original evidence and English reply format before a person reviews the draft.
---

# Review buyer-email predictions

Measure whether a candidate assistant distinguishes a confirmed revision from an alternative price inquiry, an ambiguous instruction or an unchanged requirement. Use only the 12 fictional LT-12 emails in this exercise.

## Run a trial

1. To obtain new responses, provide **only** [challenge.txt](challenge.txt) to an independent model session. Keep the answer key, code, examples and previously scored responses out of that session. Do not let it read this folder. Record the model, settings, prompt version and date alongside the result.
2. Save the model's original JSON array as a UTF-8 file outside the public repository. Preserve failures. If a response cannot be parsed, record that fact separately before retrying.
3. From this directory use Node.js 24 or later. The first command replays the saved trial from [fixtures.js](fixtures.js). The second runs the scorer tests. Neither contacts a model.

```sh
node run.js --sample
node --test run.test.js
```

Pipe new responses to `node run.js` on standard input. For example, run `Get-Content -LiteralPath .\candidate.json -Raw -Encoding utf8 | node run.js` in PowerShell, substituting the actual file path. Browser callers load `fixtures.js` before `run.js`, then use `TradeEval.run(predictions)`. The function `TradeEval.sample()` returns an independent copy of the saved trial.

## Interpret the checks

The input must contain exactly one object for each ID M01 through M12, in any order, with exactly six keys.

| Key | Check |
| --- | --- |
| `id` | Matches one email exactly and appears once |
| `decision` | Matches the reference label REQUOTE, OPTION, CLARIFY or UNCHANGED |
| `units`, `leds` | Each matches the expected integer or explicit JSON null. No guessed baseline values |
| `evidence` | A case-sensitive, contiguous excerpt of 5–180 characters from that email |
| `reply` | At most 35 whitespace-separated words, with a basic Latin-letter check and screening for broken text |

A missing answer, duplicate or unexpected ID invalidates the batch. The report then shows zero scored cases out of 12 and flags each row as unscored. For a valid batch, inspect `rows` for each ID, expected route, submitted route and failed checks. Unknown decisions appear as an empty route. `passed` counts rows passing every mechanical check. `wronglyKeptBaseline` counts cases incorrectly marked UNCHANGED among the ten whose expected route differs. Do not interpret that indicator for an unscored batch.

- **HOLD** means at least one check failed. Inspect the original email and the errors. Correct the workflow and rerun the same test set without rewriting the reference answers.
- **REVIEW** means every automatic check passed. A reviewer must still assess whether the evidence supports the decision, the wording is natural, missing data is requested and the draft avoids promises or private information. Record an acceptance or rejection with a reason separately from the automated result.

The CLI returns exit code 0 for REVIEW, 1 for a scored or structurally rejected HOLD, and 2 for unreadable input or incorrect CLI usage. The saved result is one synthetic exercise. It cannot establish production accuracy or authorize sending email, changing orders or accepting prices. Use independently labeled, unseen cases before comparing model performance in a deployment.
