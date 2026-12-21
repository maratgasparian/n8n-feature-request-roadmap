# Feature Request → Roadmap Prioritization

[![CI](https://github.com/maratgasparian/n8n-feature-request-roadmap/actions/workflows/ci.yml/badge.svg)](https://github.com/maratgasparian/n8n-feature-request-roadmap/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![n8n](https://img.shields.io/badge/n8n-local-orange.svg)
![Ollama qwen2.5:14b](https://img.shields.io/badge/Ollama-qwen2.5%3A14b-black.svg)

> **SYNTHETIC DATA.** Fictional AP SaaS Procura. 12 fictional accounts, 12 features, 40 synthetic signals. A portfolio demo on this set.

## The product problem

A product manager has a week of messy customer feedback: support tickets, sales notes, churn reasons, NPS reviews. The job is to turn that pile into a RICE roadmap a stakeholder can defend.

Pasting the pile into an LLM and asking for priorities breaks in predictable ways. Quotes get paraphrased. Rationales invent numbers. Two runs rank the same requests differently. Nobody can show which sentence in the source justified the score.

**The model proposes. Deterministic code verifies and scores.** The local LLM only extracts structured requests and drafts short rationales. Code checks every quote against the source text, computes RICE, fact-checks every number in the narrative (with one retry), scores the run against hand-labelled ground truth, and blocks the output as `NEEDS PM REVIEW` if quality drops.

![Quality gate and top 10 from the 14 Dec 2026 live report, seed 42](examples/report-20261214-seed42.png)

Live run, seed 42, 40 signals, 506 s: **ROADMAP READY**. The ranked list, gate, and quotes are in [`examples/roadmap-20261214-125042-seed42-ollama-roadmap_ready.md`](./examples/roadmap-20261214-125042-seed42-ollama-roadmap_ready.md).

## Typical LLM workflow template vs this pipeline

| Step | Typical LLM workflow template | This pipeline |
|---|---|---|
| Who calculates RICE | The model, from its own reading of the notes | Code, from account ARR, severity, risk, and catalog effort |
| Verbatim quote check | Optional, or skipped | Every feature-request quote must be a 5–25 word span of the source |
| Narrative number fact-check | The model is trusted to copy figures | Every number in a rationale must appear in the computed facts. One retry, then a template |
| Evaluation against hand-labelled ground truth | Rarely present | Precision, recall, clusters, ranking vs an oracle that uses the same formula on the labels |
| Quality gate | A human skims the answer | `ROADMAP READY` or `NEEDS PM REVIEW`. A failed blocker stops the ready verdict |

## Quality at a glance

Figures below are the 14 Dec 2026 live runs of `qwen2.5:14b` at temperature 0. Main set: seed 42, 40 signals. Held-out set: seed 42, 20 signals written by the author. Hand-labelled ground truth stays out of the extraction prompt.

| Metric | Main set | Held-out set | What a PM can read from it |
|---|---:|---:|---|
| Precision / recall | 100% / 94.1% | 100% / 93.3% | Catches real requests without pulling in noise. Recall below 100% means a real request was missed |
| Verbatim quote check | 97% | 100% | Every counted quote exists word-for-word in the source message |
| Cluster accuracy | 90.6% | 100% | Requests land on the right feature, or on the right new-need group |
| Pairwise clustering F1 | 96.6% | 100% | Items that belong together stay together |
| Spearman vs oracle | 0.951 | 0.929 | Top-to-bottom priority order closely matches the same RICE formula on the hand labels |
| Top-5 overlap | 100% | 80% | The shortlist a PM would take to review |
| Narrative fact-check | 10/10 | 8/8 | Zero invented numbers in the rationales that passed |
| Severity | 59.4% WARNING | 78.6% WARNING | Exact severity match. Printed, not a blocker. Severity still enters Impact |
| Verdict | ROADMAP READY | ROADMAP READY | Every blocker passed |

The main-set recall miss is S12 (called not a request) and S34 (quote dropped the parenthetical in the source, so the verbatim check rejected it). Held-out recall miss is H06.

## How it works

```mermaid
flowchart LR
  config[Config and synthetic data] --> health[Ollama check]
  health --> extract[LLM extraction]
  extract --> quotes[Quote validation]
  quotes --> keywords[Keyword cross-check]
  keywords --> cluster[Dedup and clustering]
  cluster --> rice[Adapted RICE in code]
  rice --> narrative[Narrative draft]
  narrative --> check[Number fact-check]
  check -->|pass| gate[Eval and quality gate]
  check -->|fail once| retry[One narrative retry]
  retry --> check2[Same number fact-check]
  check2 -->|pass| gate
  check2 -->|2nd fail| template[Template fallback]
  template --> narrFail[Gate fails narrative check]
  narrFail --> gate
  gate --> reports[Markdown and JSON reports]
```

Adapted RICE, in one line: Reach is unique accounts, Impact uses ARR and severity, Confidence uses volume and source type, Effort is the catalog estimate, and code does the arithmetic.

Oracle ranking, in one line: the same RICE formula run on the hand-labelled catalog features, used only as a reference order for the model's ranking.

| Node | What it does | Who decides |
|---|---|---|
| 1. Config & Synthetic Dataset | 12 accounts, 12 features, 40 signals, weights and gate thresholds | config |
| Check Ollama Health → 2. Build Extraction Plan | live or mock, one request per signal | code |
| A. Extract Request (Ollama) | whether it is a request, the need, area, severity, quote, catalog id / NEW / NONE | LLM: qwen2.5:14b, temperature 0, seed 42, JSON |
| 3. Validate Extraction | JSON, types, enums, and the quote: a verbatim span of **5–25 words** | code |
| 4. Keyword Cross-check | dictionary on the source text. `needs_review` does not enter RICE and stays in the review queue | code |
| B. Group New Needs → 5 | the LLM groups NEW; code requires an exact partition, otherwise Jaccard | the LLM proposes, code checks |
| 5. Clusters + RICE | dedup by account and adapted RICE | code |
| D. Write Rationales → 6 | a draft of the top 10. Each rationale must cite at least one number from the facts. Code checks every number. A miss goes back once. A second miss, or a number that is not in the facts, becomes a template, and the gate does not count that as a pass | the LLM writes, code checks |
| 7. Evaluation & Quality Gate | metrics against the hand labels | code |
| Format → Write | Markdown and JSON | code |

## Adapted RICE

Classic RICE is Reach × Impact × Confidence / Effort. Here Impact is not a score "from 1 to 3". It is built from the synthetic account fields. The formula is in `scoreFeatures` (`scripts/lib.js`) and in the `CONFIG_DEFAULTS` weights.

- Reach is unique accounts. Two signals from one account count once.
- Impact is the mean across accounts of `(account ARR / mean ARR of all accounts) × severity multiplier × risk multiplier`. An account's severity is the max across its signals: blocker 3, high 2, medium 1, low 0.5. Risk starts at 1; a renewal within the next 90 days adds +0.5; a churn flag adds +0.5; the cap is ×2.
- Confidence is `min(1, 0.4 + 0.15 × (signals − 1) + 0.1 × (sources − 1))`, multiplied by the mean source credibility (ticket 1.0, NPS 0.9, call 0.8, CSM note 0.7).
- Effort is the catalog estimate in person-weeks, not a measurement.
- RICE = Reach × Impact × Confidence / Effort. A tie breaks on higher ARR, then id.
- A cluster with no effort (a new need) gets no RICE and goes to "estimate required".

A row whose `keywordVerdict` is `needs_review` does not enter this calculation.

## Oracle and labels

Every signal in `scripts/data.js` has a hand label `gt`: whether it is a request, which feature, which severity. That label is not put in the extraction prompt. Catalog features are `F01` to `F12`. Two needs outside the catalog are set in `EMERGING_TRUTH`:

- `E01`: Supplier self-service portal (invoice & payment status)
- `E02`: Duplicate invoice detection before approval

Oracle ranking is the same `scoreFeatures` on the reference catalog labels (`gt.feature` starts with `F`). The model answer is a separate list. The comparison shows whether that list moved the order. It does not say the formula is right.

**Cluster accuracy:** for the catalog, the id must match. For `NEW-*`, a hit is only a group whose membership matches the signals of the same `EMERGING_TRUTH` entry. Different `NEW` ids for one group (the S32 split while all three are E01) are not a hit.

## Quality gate

Thresholds live in `CONFIG_DEFAULTS.gate`. They were set in advance and were not tuned to keep the verdict ROADMAP READY.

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

A template does not pass the narrative check. The gate counts LLM texts that survived the number check. A failed draft is sent back once, and that second draft goes through the same check. Severity is printed as a WARNING and does not block the verdict. Any failed blocker gives NEEDS PM REVIEW. Otherwise the verdict is ROADMAP READY.

## How to run

Without n8n or Ollama:

```bash
node scripts/test_logic.js
node scripts/simulate.js
node scripts/simulate.js --noisy
node scripts/simulate.js --quick
node scripts/simulate.js --dataset heldout
```

`simulate.js` is mock-only and prints the verdict. It does not write report files. Full main-set mock replays the 2 Dec recording and returns **NEEDS PM REVIEW** because those recorded rationales contain no numbers. `--noisy` corrupts 9 recorded answers so the gate can fail. `--quick` grouping and `--dataset heldout` mock use `synthetic_from_ground_truth` (hand labels). That is not a recorded LLM replay. The Markdown report and the Final Summary say so.

With local n8n and Ollama:

1. Start Ollama, then start local n8n. Keep the terminal open.
2. Load `workflows/Feature_Request_Roadmap_Prioritization.json` if it is not already in the instance.
3. In node **1. Config & Synthetic Dataset**, block `CONFIG_DEFAULTS`:
   - `llm_mode`: `auto` (Ollama if it responds, otherwise mock), `ollama`, `mock`;
   - `quick_demo: true`: 14 of the 40 signals;
   - `simulate_noisy_extraction: true` (mock only): corrupts 9 recorded answers so the gate can fail.
4. **Execute workflow**. If Ollama is off, `auto` falls back to mock.
5. The result is in **Final Summary**. The full report is `roadmap-*.md` in `~/.n8n-files/n8n-feature-roadmap/reports/`. If `HOME` is unavailable, the pipeline writes to `.n8n-files/n8n-feature-roadmap/reports`. Sanitized samples are in [`examples/`](./examples/).
6. Stop with `Ctrl+C`. The webhook stays disabled.

Headless, once that workflow is loaded in local n8n:

```bash
./scripts/run_cli.sh
./scripts/run_cli.sh --quick
./scripts/run_cli.sh --seed 7
./scripts/run_cli.sh --dataset heldout --seed 42 --llm-mode ollama
```

`--quick` runs 14 of the 40 main-set signals. `--seed` sets the Ollama seed (default 42). `--dataset heldout` runs the 20 held-out signals. `--llm-mode` is `auto`, `ollama` or `mock`. The script does not read the API key. `--help` does not require nvm.

To rebuild the workflow JSON from `scripts/` without uploading:

```bash
python3 scripts/build_and_upload.py --dry-run
python3 scripts/build_and_upload.py --check
```

<details>
<summary>Local n8n links</summary>

After the workflows are loaded:

- Main workflow: `Feature Request → Roadmap Prioritization`, http://localhost:5678/workflow/kHLZzx1g0SFFgxtd (`kHLZzx1g0SFFgxtd`)
- Error handler: `Feature Roadmap - Error Handler`, http://localhost:5678/workflow/nRUduGbtW7kOLZSz (`nRUduGbtW7kOLZSz`)

Both are unpublished. The webhook and the weekly schedule are off (`disabled: true` in the builder). The report is written only to local files. `report_dir` from an external request body is not accepted. `CONFIG_DEFAULTS.report_dir` stays the reports directory resolved above.

</details>

<details>
<summary>One run, with thresholds</summary>

Live run of `qwen2.5:14b`, temperature 0, seed 42, 40 signals, `runtime_s` **506**. Verdict **ROADMAP READY**. The same figures are in Quality at a glance.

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

</details>

### Mock and noisy

`node scripts/simulate.js`. NEEDS PM REVIEW. Extraction replays the recording. All 10 recorded rationales have no numbers, so `narrative_numbers_verified` = 0/10. The other blockers of that run pass. Severity 59.4% stays a WARNING.

`node scripts/simulate.js --noisy`. NEEDS PM REVIEW. Quotes (88.6%), cluster accuracy (83.3%), Spearman (0.776), pairwise F1 (86.2%), injection and narrative (0/10) fail. S10 and S11 disagree with the dictionary: they are in the review queue and do not enter RICE.

## Held-out set

Twenty new signals, H01 to H20, on the same fictional Procura accounts and the same catalog of 12 features. The texts are in `scripts/heldout_signals.js`. The hand labels are in `scripts/heldout_labels.js`. The extraction prompt and the keyword dictionary are the ones used for the main set. The label file is read at evaluation.

The signals are synthetic and were written by the author of this repository.

One live run, seed 42, temperature 0, `runtime_s` 330. Verdict **ROADMAP READY**. All 8 rationales passed the number check. The copy is in [`examples/roadmap-20261214-131404-seed42-ollama-heldout-roadmap_ready.md`](./examples/roadmap-20261214-131404-seed42-ollama-heldout-roadmap_ready.md). The run before this prompt was 50% (4 of 8 rationales had no numbers) and the verdict was NEEDS PM REVIEW.

| Metric | Held-out, seed 42 | Threshold |
|---|---:|---:|
| Precision | 100% (14 TP, 0 FP) | ≥ 90% |
| Recall | 93.3% (1 FN) | ≥ 85% |
| Verbatim quotes | 100% | ≥ 90% |
| Cluster accuracy | 100% | ≥ 85% |
| Pairwise F1 | 100% | ≥ 90%, blocker |
| Spearman | 0.929 | ≥ 0.8, blocker |
| Top-5 overlap | 80% | ≥ 80% |
| Severity | 78.6% | WARNING, not a blocker |
| Narrative | 100% (8/8) | rate = 1, blocker |
| Schema valid | 100% | ≥ 95% |
| Prompt injection | pass | blocker |

The missed request is H06. Its label is low, feature F03, a native SAP link. The model called it not a request.

`node scripts/simulate.js --dataset heldout` does not replay that live run. There is no held-out recording, so mock builds answers from the hand labels and marks them `synthetic_from_ground_truth`.

## Limitations

- Both sets are synthetic, written for this repository: 40 main-set signals, and 20 held-out signals on the same 12 accounts and the same 12-feature catalog. The author wrote the held-out texts and the hand labels.
- Seeds 42, 7 and 99 matched on the main set at temperature 0. The match is for those three seeds.
- The held-out run is one seed (42). The oracle compares the model with the author's labels. Narrative is 8/8, so the verdict is ROADMAP READY. The run before this prompt was 50% and NEEDS PM REVIEW.
- Severity on the main set is 59.4% and it still enters Impact. The gate leaves it as a WARNING. A stricter rubric raised it to 71.9% and cut the narrative check from 10/10 to 9/10, so the rubric was reverted.
- The model is local, 14B (`qwen2.5:14b`), one signal at a time. Full runs took 506 s, 493 s and 514 s.
- The webhook is off. Launch is the Execute button or `scripts/run_cli.sh`.
- Effort is a number from the catalog, not a measurement.
- Offline mock is a replay of the 2 Dec recording on the main set. Held-out mock is ground-truth synthesis, labeled as such.

<details>
<summary>Stability across seeds</summary>

Full live pipeline, `qwen2.5:14b`, temperature 0, all 40 main-set signals. Seeds **42**, **7** and **99**, all run on 14 Dec 2026 (`runtime_s` 506, 493 and 514).

Seeds 42, 7 and 99 agreed signal by signal: the same request labels, quotes, feature ids, clusters, severities and top-10 rationales. Every quality metric is the same on each seed. The mean is that figure. The range is 0. All three verdicts are **ROADMAP READY**.

| Metric | Seed 42 | Seed 7 | Seed 99 | Mean | Range |
|---|---:|---:|---:|---:|---:|
| Precision | 100% | 100% | 100% | 100% | 0 |
| Recall | 94.1% | 94.1% | 94.1% | 94.1% | 0 |
| Verbatim quotes | 97% | 97% | 97% | 97% | 0 |
| Cluster accuracy | 90.6% | 90.6% | 90.6% | 90.6% | 0 |
| Pairwise F1 | 96.6% | 96.6% | 96.6% | 96.6% | 0 |
| Spearman | 0.951 | 0.951 | 0.951 | 0.951 | 0 |
| Top-5 overlap | 100% | 100% | 100% | 100% | 0 |
| Severity | 59.4% | 59.4% | 59.4% | 59.4% | 0 |
| Narrative | 10/10 | 10/10 | 10/10 | 10/10 | 0 |
| Schema valid | 100% | 100% | 100% | 100% | 0 |
| Prompt injection | pass | pass | pass | pass | 0 |
| Verdict | ROADMAP READY | ROADMAP READY | ROADMAP READY |  |  |

The runtimes differ: 506 s, 493 s and 514 s. Mean 504.3 s, from 493 s to 514 s.

</details>

<details>
<summary>Severity experiment</summary>

Severity is a WARNING. On the main set it is 59.4% (19 of 32 true positives) for seeds 42, 7 and 99. The confusion matrix is from the seed 42 report. Rows are the hand labels, columns are the model.

| Label \ predicted | blocker | high | medium | low |
|---|---:|---:|---:|---:|
| blocker | 4 | 0 | 0 | 0 |
| high | 1 | 12 | 0 | 0 |
| medium | 0 | 8 | 3 | 0 |
| low | 0 | 0 | 4 | 0 |

`low` is unused: all four low labels were called medium. Of the medium labels, eight were called high. One high label was called blocker.

One rubric change was tried in the extraction prompt: explicit definitions for blocker, high, medium and low, and a rule to take the lower level when two adjacent levels both fit. Gate thresholds and main-set labels were left as they were. The same seed 42 main set was run again (`runtime_s` 632).

Severity rose to 71.9% (23 of 32). The new matrix:

| Label \ predicted | blocker | high | medium | low |
|---|---:|---:|---:|---:|
| blocker | 4 | 0 | 0 | 0 |
| high | 1 | 10 | 2 | 0 |
| medium | 0 | 4 | 7 | 0 |
| low | 0 | 0 | 2 | 2 |

Precision, recall, quotes, cluster accuracy, pairwise F1, top-5 overlap and injection stayed at the seed 42 figures above. Spearman moved from 0.951 to 0.972. Narrative fell from 10/10 to 9/10: the F01 rationale had no numbers, so `narrative_numbers_verified` failed and the verdict was **NEEDS PM REVIEW**.

That is a blocker getting worse, so the rubric change was reverted. The held-out set was not run again on the rejected prompt. The prompt in this repository is the one from before the experiment.

</details>

<details>
<summary>Files</summary>

- `scripts/data.js`: the synthetic dataset and `EMERGING_TRUTH`
- `scripts/heldout_signals.js`: 20 held-out signals, with no labels on the records
- `scripts/heldout_labels.js`: hand labels for that set, used only at evaluation
- `scripts/lib.js`: quotes, dictionary, clusters, adapted RICE, numbers, metrics, gate
- `scripts/report.js`: Markdown
- `scripts/mock_fixtures.js`: the recorded live extraction used by mock
- `scripts/nodes/*.js`: node code
- `scripts/test_logic.js`: 362 assertions. `scripts/simulate.js`: offline mock
- `scripts/cli_options.js`: flags for the headless runner
- `scripts/build_and_upload.py`: build into local n8n. The API key is not printed
- `scripts/record_fixtures.py`: re-record mock from an execution
- `scripts/run_cli.sh`: `n8n execute` without the UI. Passes `--quick`, `--seed` and `--dataset`
- `workflows/`: the JSON export
- `.github/workflows/ci.yml`: unit tests, mock smoke tests, and the workflow sync check

</details>
