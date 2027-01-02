[![HOVLEM Trade Skills · five decisions for an export team](art/trade.svg)](https://jeffery60201-sys.github.io/hovlem-trade-skills/)

# HOVLEM Trade Skills

[![Public health](https://github.com/jeffery60201-sys/hovlem-trade-skills/actions/workflows/public-health.yml/badge.svg?branch=main)](https://github.com/jeffery60201-sys/hovlem-trade-skills/actions/workflows/public-health.yml)

**[Try the five-step demo](https://jeffery60201-sys.github.io/hovlem-trade-skills/)** · [繁體中文操作指南](README.zh-TW.md) · [Test results and limits](VERIFICATION.md) · [Trade Studio](https://github.com/jeffery60201-sys/hovlem-agent-os)

A U.S. buyer asks about two LEDs on 1,200 lanterns. Is it a price check or an approved revision? That distinction changes the supplier request, which quotes still qualify, and which documents should match before shipment.

I drew on my work coordinating seasonal products for the U.S. market to design these decisions and acceptance checks. This is an independent, AI-assisted portfolio project. The order, suppliers, prices and messages are fictional.

**[Try the 12-email review challenge](https://jeffery60201-sys.github.io/hovlem-trade-skills/lab/)** · The buyer says “if the store test passes.” The original rules and one AI response gave different answers. Both missed the condition. Choose your route and inspect [the recorded failure and fix](lab/README.md).

## Try it in a minute

1. Choose **只問選配** and prepare a draft. The alternative stays separate. Switch back to **確認雙燈** to review a confirmed change. Confirm the source before generating an RFQ.
2. Compare 50 and 45 days to warehouse receipt. At 50 days, Moss costs US$500 less than Cedar but has no delivery buffer. At 45 days only Cedar qualifies. At 33 days the buyer needs another plan.
3. Choose a factory. Compare 99 cartons of 12 against an order for 1,200. Correct the packing list or try a one-cent invoice discrepancy.
4. Open **AI 評測** to inspect the saved 12-email trial. Introduce one wrong decision. Record a reviewer verdict and download the report. Reviewing a response does not change the automatic score.

## Five portable modules

| Skill | What it produces | What stops the handoff |
| --- | --- | --- |
| [Buyer email review](skills/buyer-email-review/SKILL.md) | Routing decision, quoted evidence, quantities and English draft | Missing facts, conflicting counts or unsupported model output |
| [RFQ generator](skills/rfq-generator/SKILL.md) | A supplier email for a confirmed change or a separate option | Unverified terms, an unresolved question or no change |
| [Supplier comparison](skills/supplier-comparison/SKILL.md) | Delivered cost, estimated margin and delivery buffer | Old revision, late arrival or unapproved excess quantity |
| [Document reconciliation](skills/document-reconciliation/SKILL.md) | PO, invoice and packing list exceptions | Wrong quantity, duplicate IDs, amount or carton mismatch |
| [Agent evaluation](skills/agent-evaluation/SKILL.md) | Per-message errors against a fixed reference set | Missing IDs, wrong route, invented evidence or invalid output |

Each folder includes an agent instruction file, a zero-dependency Node.js runner and tests. Use a folder with a compatible agent by pointing it to the corresponding SKILL.md and retaining its sibling files. The web demo works independently and does not install anything.

## Run locally

Open [index.html](index.html) in an extracted copy with the folder structure intact. For command-line checks, use Node.js 24 or newer. No npm installation, API key or cloud account is required.

```sh
node --test
node workflow.js --sample
node skills/buyer-email-review/run.js --sample
node skills/rfq-generator/run.js --sample
node skills/supplier-comparison/run.js --sample
node skills/document-reconciliation/run.js --sample
node skills/agent-evaluation/run.js --sample
```

The first workflow sample deliberately stops for source review. Inspect [the integration tests](workflow.test.js) for the full path. Each runner also reads JSON from standard input. The [buyer review instructions](skills/buyer-email-review/SKILL.md) include an input with a model candidate. Run with `--prompt` to prepare the task for an approved model, then validate its response locally.

**AI boundary.** The demo replays saved model responses on selected examples. Editing the email activates conservative English rules. The rule checker can disagree with a model and hold a case. It cannot infer general business intent. The scorer checks fields and substrings, while a person must check meaning and commercial commitments.

**Privacy.** Keep real documents out of this public exercise. The page makes no external service calls. Reports can include entered text, quotes and review notes. Review them before sharing. No message, purchase, ERP posting or payment is sent.

[Related product development case](https://github.com/jeffery60201-sys/hovlem-plush-lab) · [Profile](https://github.com/jeffery60201-sys)
