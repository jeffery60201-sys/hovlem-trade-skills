# HOVLEM Trade Skills · Verification

2027-01-02 · Node.js 24.24.0 on Windows · Fictional data only

## Reproduce the checks

Run `node --test` in the repository root. No npm installation is needed. The five runners are independent. The integration harness demonstrates which handoffs are allowed in the LT-12 training case.

| Scope | Passed | Examples |
| --- | ---: | --- |
| [Email](skills/buyer-email-review/run.test.js) | 10 | Confirmed change, separate option, missing information, unsafe wording, unsupported evidence |
| [RFQ](skills/rfq-generator/run.test.js) | 8 | Reviewed terms, empty inputs, destination timing and draft boundaries |
| [Supplier comparison](skills/supplier-comparison/run.test.js) | 9 | MOQ, revision, cutoff, consistent price basis and margin |
| [Document checks](skills/document-reconciliation/run.test.js) | 11 | Two item numbers swapped, a cent discrepancy, cartons and duplicate IDs |
| [Evaluation](skills/agent-evaluation/run.test.js) | 9 | Wrong reuse, duplicate IDs, invalid evidence and incomplete output |
| [Workflow](workflow.test.js) | 11 | Human review, selecting a different supplier and matching purchase amount |
| [Cross-module checks](checks.test.js) | 8 | Instructions and links, page wiring, nonpositive margin, extra finish change and four email handoffs |
| [Batch B](lab/score.test.js) | 10 | Conditional handoff, fixed baseline, separate practice, saved trial and invalid batches |
| **Total** | **76** | **0 failed, 0 skipped** |

## Batch B · a real disagreement on synthetic data

[Try the comparison](https://jeffery60201-sys.github.io/hovlem-trade-skills/lab/) or [read the case notes](lab/README.md). The original rule classified B01 as REQUOTE. The saved AI response picked OPTION. The reference decision is CLARIFY because the buyer's condition is unresolved. The revised reader pauses for clarification. On this fixed set of 12 new emails the original rules matched 8 decisions, revised rules matched 9, and one independent AI run matched 11. Only two model responses advanced to human RFQ review. B was used to refine the rule, so its results describe regression coverage only.

A separate DOM simulation exercised the full practice sequence, revisiting a miss, export and reset. No human timing study or live customer sessions were performed.

## Batch A and earlier checks

**Saved trial.** The 12 fictional buyer emails, predetermined labels and one prior AI response batch are preserved in [fixtures.js](skills/agent-evaluation/fixtures.js). The original trial used an independent AI session that received only [the challenge](skills/agent-evaluation/challenge.txt). Replaying that batch through the new scorer passed 12 of 12 mechanical checks at the message level. The wrong-UNCHANGED count was 0 of 10 applicable messages. An intentionally incorrect first decision changes these to 11 of 12 and 1 of 10. Review notes never change those scores. The model version and decoding settings of the saved run were not recorded.

**Separate handoff check.** A fresh AI reader used just the buyer-email instructions on four additional messages. The initial local validator held H2 because the SKU appeared between 1,200 and lanterns. After isolating the SKU in the quantity parser, the three expected routing behaviors are covered by regression tests. H1 and H2 can reach manual review, H3 requires clarification and H4 needs no new RFQ. These cases now form part of the development set.

**Automatic checks are deliberately narrow.** The 12-example score concerns stored model outputs, not the English rules or overall production accuracy. The stricter validator can still hold a reply. For example M04 mentions both the withdrawn dual-LED request and the original single LED. M09 mixes two items. M12 includes instructions inside the buyer message. A person must inspect these conflicts. No throughput, financial savings or customer adoption is inferred.

**UI coverage.** An additional local in-memory DOM exercise loaded the actual page scripts and checked all five sections, draft download, 50/45/33-day changes, old quotes, a supplier switch, document holds, review notes and report reset. This exercise is separate from the original 66 tests. The local browser preview timed out. Desktop and mobile screenshots were not verified in this run.

## 驗收時要注意

- 網頁在範例模式使用已保存的 AI 回覆。輸入自行改寫的郵件後只用本機英文規則，規則不支援完整自由語意。
- 12 封信的評分可檢查欄位、逐字引文和格式。引文是否足以支持決策、是否有對外承諾，仍要人工判斷。
- 本原型只演練固定提燈案例，未串接真實信箱、ERP 或付款系統。三單核對使用結構化輸入，並非辨識掃描件。
- 需要評估導入效益時，請用另行標註、未曝光的資料，比較未經授權的改單次數、漏報異常與每次人工覆核耗時。
