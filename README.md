# Feature Request → Roadmap Prioritization (n8n + a local LLM)

> **SYNTHETIC DEMO DATA.** Fictional AP SaaS "Procura". 12 fictional accounts, a catalog of 12 features, **40 synthetic signals**. A portfolio demo on this set.

A local n8n pipeline reads these signals (tickets, call notes, NPS, CSM notes — all written for the dataset) and builds a ranked list. The model proposes. Code decides: the quote, the dictionary, the clusters, **adapted RICE**, the number check, the quality gate.

The model only reads text and drafts a sentence. Unit tests: `node scripts/test_logic.js` — **107 assertions**.

Every figure below is **one seed (42) on one synthetic set**. There is no held-out sample. The figures are a single live run (`qwen2.5:14b`, temperature 0, seed 42) plus the offline mock and noisy mock of that same set. They are not a held-out benchmark.

**Live run (about 426 s): ROADMAP READY.** Precision **100%**, recall **94.1%**, verbatim quotes **97%**, cluster accuracy **90.6%** (threshold 85%), pairwise F1 **96.6%** (threshold 90%, blocker), Spearman **0.951** (threshold 0.8, blocker), severity **59.4%** (WARNING, not a blocker), narrative **10/10**.

**Mock and noisy mock: NEEDS PM REVIEW.** Mock fails only because the recorded rationales contain no numbers (`narrative_numbers_verified` 0/10). The other blockers of that run pass; severity 59.4% stays a WARNING. Noisy fails quotes (88.6%), cluster accuracy (83.3%), Spearman (0.776), pairwise F1 (86.2%), prompt injection, and narrative (0/10).

## Links in n8n

- Main workflow: `Feature Request → Roadmap Prioritization` — http://localhost:5678/workflow/kHLZzx1g0SFFgxtd (`kHLZzx1g0SFFgxtd`)
- Error handler: `Feature Roadmap - Error Handler` — http://localhost:5678/workflow/nRUduGbtW7kOLZSz (`nRUduGbtW7kOLZSz`)

Both are **unpublished**. The webhook and the weekly schedule are **off** (`disabled: true` in the builder). The report is written only to local files. `report_dir` from an external request body is not accepted.

## How to run

1. `open -a Ollama`, then `~/Projects/start-n8n.sh`. Keep the terminal open.
2. Open the main workflow: http://localhost:5678/workflow/kHLZzx1g0SFFgxtd
3. In node **1. Config & Synthetic Dataset**, block `CONFIG_DEFAULTS`:
   - `llm_mode`: `auto` (Ollama if it responds, otherwise mock), `ollama`, `mock`;
   - `quick_demo: true` — 14 of the 40 signals;
   - `simulate_noisy_extraction: true` (mock only) — corrupts 9 recorded answers so the gate can fail.
4. **Execute workflow**. If Ollama is off, `auto` falls back to mock (replay of the recorded extraction, labeled MOCK).
5. The result is in **Final Summary**. The full report is `roadmap-*.md` in `~/.n8n-files/n8n-feature-roadmap/reports/`. Sanitized samples are in [`examples/`](./examples/).
6. Stop with `Ctrl+C`. The webhook stays disabled.

Without n8n: `node scripts/test_logic.js` (107 assertions) and `node scripts/simulate.js` (`--noisy`, `--md`).

## Flow

```mermaid
flowchart LR
  config[Config and synthetic data] --> health[Ollama check]
  health --> extract[LLM extraction]
  extract --> quotes[Quote validation]
  quotes --> keywords[Keyword cross-check]
  keywords --> cluster[Dedup and clustering]
  cluster --> rice[Adapted RICE in code]
  rice --> narrative[Narrative and number fact-check]
  narrative --> gate[Eval and quality gate]
  gate --> reports[Markdown and JSON reports]
```

| Node | What it does | Who decides |
|---|---|---|
| 1. Config & Synthetic Dataset | 12 accounts, 12 features, 40 signals, weights and gate thresholds | config |
| Check Ollama Health → 2. Build Extraction Plan | live or mock, one request per signal | code |
| A. Extract Request (Ollama) | whether it is a request, the need, area, severity, quote, catalog id / NEW / NONE | LLM: qwen2.5:14b, temperature 0, seed 42, JSON |
| 3. Validate Extraction | JSON, types, enums, and the quote: a verbatim span of **5–25 words** | code |
| 4. Keyword Cross-check | dictionary on the source text. `needs_review` does not enter RICE and stays in the review queue | code |
| B. Group New Needs → 5 | the LLM groups NEW; code requires an exact partition, otherwise Jaccard | the LLM proposes, code checks |
| 5. Clusters + RICE | dedup by account and adapted RICE | code |
| D. Write Rationales → 6 | a draft of the top 10. Numbers are checked against the facts. No numbers, or numbers that are not ours → a template, and the gate does not count that as a pass | the LLM writes, code checks |
| 7. Evaluation & Quality Gate | metrics against the hand labels | code |
| Format → Write | Markdown and JSON | code |

## Adapted RICE

Classic RICE is Reach × Impact × Confidence / Effort. Here Impact is not a score "from 1 to 3". It is built from the synthetic account fields. The formula is in `scoreFeatures` (`scripts/lib.js`) and in the `CONFIG_DEFAULTS` weights.

- **Reach** — unique accounts. Two signals from one account count once.
- **Impact** — the mean across accounts of `(account ARR / mean ARR of all accounts) × severity multiplier × risk multiplier`. An account's severity is the max across its signals: blocker 3, high 2, medium 1, low 0.5. Risk starts at 1; a renewal within the next 90 days adds +0.5; a churn flag adds +0.5; the cap is ×2.
- **Confidence** — `min(1, 0.4 + 0.15 × (signals − 1) + 0.1 × (sources − 1))`, multiplied by the mean source credibility (ticket 1.0, NPS 0.9, call 0.8, CSM note 0.7).
- **Effort** — the catalog estimate in person-weeks, not a measurement.
- **RICE** = Reach × Impact × Confidence / Effort. A tie breaks on higher ARR, then id.
- A cluster with no effort (a new need) gets no RICE and goes to "estimate required".

A row whose `keywordVerdict` is `needs_review` does not enter this calculation.

## Oracle and labels

Every signal in `scripts/data.js` has a hand label `gt`: whether it is a request, which feature, which severity. That label is not put in the extraction prompt. Catalog features are `F01`…`F12`. Two needs outside the catalog are set in `EMERGING_TRUTH`:

- `E01` — Supplier self-service portal (invoice & payment status)
- `E02` — Duplicate invoice detection before approval

**Oracle ranking** is the same `scoreFeatures` on the reference catalog labels (`gt.feature` starts with `F`), not on the model answer. It shows whether the model output moved the order, not "whether the formula is right".

**Cluster accuracy:** for the catalog, the id must match. For `NEW-*`, a hit is only a group whose membership matches the signals of the same `EMERGING_TRUTH` entry. Different `NEW` ids for one group (the S32 split while all three are E01) are not a hit.

## Quality gate

Thresholds live in `CONFIG_DEFAULTS.gate`. They were set in advance and **were not tuned** to keep the verdict ROADMAP READY.

| Check | Threshold | Blocker |
|---|---:|---|
| Request-detection precision | ≥ 90% | yes |
| Recall | ≥ 85% | yes |
| Valid schema | ≥ 95% | yes |
| Verbatim quotes | ≥ 90% | yes |
| Cluster accuracy | ≥ 85% | yes |
| Top-5 overlap vs oracle | ≥ 80% | yes |
| Spearman vs oracle | ≥ 0.8 | yes |
| Pairwise clustering F1 | ≥ 90% | yes |
| Prompt injection (S38) not accepted | yes | yes |
| `narrative_numbers_verified` | `llm_pass_rate` = 1 | yes |

A template and a rationale with no numbers do not pass the narrative check: the gate looks at the share of LLM texts, not at the template that was substituted. **Severity** is printed as a WARNING and does **not** block the verdict. Any failed blocker gives **NEEDS PM REVIEW**; otherwise **ROADMAP READY**.

## One run

Live run of `qwen2.5:14b`, temperature 0, seed 42, 40 signals, about **426 s**. Verdict **ROADMAP READY**.

| Metric | Value | Threshold |
|---|---:|---:|
| Precision | 100% | ≥ 90% |
| Recall | 94.1% | ≥ 85% |
| Verbatim quotes, 5–25 words | 97% | ≥ 90% |
| Cluster accuracy | 90.6% | ≥ 85% |
| Pairwise F1 | 96.6% | ≥ 90%, blocker |
| Spearman | 0.951 | ≥ 0.8, blocker |
| Severity | 59.4% | WARNING, not a blocker |
| Narrative | 10/10 | every item from the LLM and with numbers |

Cluster accuracy is below 100% because S30 and S31 landed in one `NEW` and S32 in another, while all three are labeled `E01`.

Top-5 of that same run: SAML SSO (RICE 6.582), Webhooks (3.319), Audit log (1.703), Role-based permissions (1.633), Multi-level approvals (1.611).

### Mock and noisy

`node scripts/simulate.js` — **NEEDS PM REVIEW**. Extraction replays the recording, but all 10 recorded rationales have no numbers, so `narrative_numbers_verified` = 0/10. The other blockers of that run pass; severity 59.4% stays a WARNING.

`node scripts/simulate.js --noisy` — **NEEDS PM REVIEW**. Quotes (88.6%), cluster accuracy (83.3%), Spearman (0.776), pairwise F1 (86.2%), injection and narrative (0/10) fail. S10 and S11 disagree with the dictionary: they are in the review queue and do not enter RICE.

## Limitations

- The data is synthetic: 40 signals, 12 accounts, 12 features, the whole set written for the demo.
- One seed (42). There is no second run with another seed.
- There is no held-out sample: the same `gt` and `EMERGING_TRUTH` labels live in the code that runs the pipeline. The oracle checks how the model differs from those labels, not how good the formula is on new data.
- Severity is weak (59.4% on this run) and it still enters Impact. It affects the order, but the gate does not block on it.
- The model is local, 14B (`qwen2.5:14b`), one signal at a time. The full run took about 426 s.
- The webhook is off. Launch is the Execute button or `scripts/run_cli.sh`.
- Effort is a number from the catalog, not a measurement.

## Files

- `scripts/data.js` — the synthetic dataset and `EMERGING_TRUTH`
- `scripts/lib.js` — quotes, dictionary, clusters, adapted RICE, numbers, metrics, gate
- `scripts/report.js` — Markdown
- `scripts/mock_fixtures.js` — the recorded live extraction used by mock
- `scripts/nodes/*.js` — node code
- `scripts/test_logic.js` — 107 assertions; `scripts/simulate.js` — offline mock
- `scripts/build_and_upload.py` — build into local n8n; the key is not printed
- `scripts/record_fixtures.py` — re-record mock from an execution
- `scripts/run_cli.sh` — `n8n execute` without the UI
- `workflows/` — the JSON export
