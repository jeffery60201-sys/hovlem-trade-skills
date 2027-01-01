---
name: rfq-generator
description: Draft a factory request for quotation from a reviewed LED product brief. Use for revised buyer requirements or a separate pricing option, and hold incomplete or ambiguous briefs for clarification.
---

# Draft a supplier RFQ

Turn one reviewed buyer request into an English supplier email for a human to check. Use only the buyer's confirmed requirements and approved sourcing records. Keep the buyer's identity, internal margin and other suppliers' prices out of the message.

## Review the brief

1. Confirm the item, revision, quantity, finish, LED count, named delivery term, currency and warehouse deadline. Check that the revision covers the requested change and that the team knows which event starts the delivery clock. If sources conflict, identify the conflict and ask one specific question. Do not invent a revision or substitute example values.
2. Use `REQUOTE` for a confirmed change. Use `OPTION` when the factory should price an alternative separately. Keep the main order intact in both cases. A missing attachment or an unresolved milestone calls for `CLARIFY`. Use `UNCHANGED` for an unchanged request. Neither of the last two creates a new draft.
3. Enter one JSON object. This fictional example assumes the quote basis and warehouse milestone have been reviewed. The warehouse deadline is separate from the factory's cargo-ready date.

```json
{
  "decision": "REQUOTE",
  "sku": "LT-12",
  "revision": "B",
  "units": 1200,
  "leds": 2,
  "finish": "Antique brass",
  "currency": "USD",
  "term": "FOB",
  "place": "Yantian",
  "maxDays": 50
}
```

| Field | Accepted value |
| --- | --- |
| `sku`, `revision` | Item and revision codes, up to 40 and 12 characters respectively |
| `units`, `leds` | Positive JSON integers up to 1,000,000 pieces and 1,000 LEDs per piece |
| `finish`, `place` | Single-line finish name and named place, up to 80 and 100 characters |
| `currency`, `term` | USD, EUR, CNY or TWD and FOB, EXW or CIF |
| `maxDays` | Positive integer, up to 3,650 days to the buyer's warehouse |

The limits describe this exercise. Validate the commercial meaning of the place, shipping terms and deadline with the team.

## Generate and check

Run from this folder with Node.js 24 or later. No packages or keys are required.

```sh
node run.js --sample
node --test run.test.js
```

For your own reviewed input, save UTF-8 JSON as `brief.json` outside the public repository and pipe its contents to `node run.js`. In PowerShell, use `Get-Content -LiteralPath <path-to-brief> -Raw -Encoding utf8 | node run.js` with the path substituted. In a browser, load `run.js` and call `TradeRFQ.run(brief)`.

- **DRAFT** returns the plain-text `subject` and `body` with an empty `reasons` array. Compare every figure and term to the source. Confirm sample timing, price validity, packaging, tooling and the warehouse deadline before showing the draft to the sender.
- **HOLD** returns empty email fields and Traditional Chinese `reasons`. Report them to the user, obtain missing details and rerun. If the request is unchanged, stop without a new inquiry.

The script performs field validation and text formatting only. It cannot verify the buyer's authority, review attachments or calculate transit time. Never send mail, approve spending, release production or update an order.
