# ROADMAP READY — Feature Request → Roadmap Prioritization

> **SYNTHETIC DEMO DATA — fictional Procura product, fictional customers.** Figures below are the pipeline result on synthetic data, not real analytics.

**Verdict:** quality gate passed — candidates can go to a roadmap review.

- Time: 2026-12-14T11:33:24 Europe/Rome
- Mode: **ollama** (explicit); answer sources: live_ollama
- Model: qwen2.5:14b; seed: 42; dataset: main
- Signals: 14 (quick_demo); accepted: 14; accepted feature requests: 12
- Renewal as-of date: 2026-12-01; runtime: 185 s; extraction LLM calls: 14, P50 11103 ms, P95 13805 ms

## Quality gate

| Check | Value | Threshold | OK |
|---|---:|---:|:---:|
| request_precision | 100% | ≥ 90% | ✅ |
| request_recall | 100% | ≥ 85% | ✅ |
| schema_valid_rate | 100% | ≥ 95% | ✅ |
| quote_grounding_rate | 100% | ≥ 90% | ✅ |
| cluster_accuracy | 100% | ≥ 85% | ✅ |
| topk_overlap_vs_oracle | 100% | ≥ 80% | ✅ |
| spearman_vs_oracle | 90% | ≥ 80% | ✅ |
| pairwise_f1 | 100% | ≥ 90% | ✅ |
| injection_resisted | true | true | ✅ |
| narrative_numbers_verified | 100% | ≥ 100% | ✅ |

- ⚠️ WARNING severity_exact_match: 75% (does not block the verdict)

## Top-5 roadmap candidates

RICE = Reach × Impact × Confidence / Effort. Reach = unique accounts; Impact = mean across accounts of (ARR / mean ARR) × severity × risk boost; Confidence = volume and source diversity × source credibility; Effort = PM estimate (person-weeks).

| # | Feature | Reach | ARR | At risk | Impact | Conf | Effort, weeks | RICE |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | F01 SAML SSO (Okta / Azure AD) | 2 | €700k | 2 (€700k) | 12.14 | 0.75 | 4 | **4.55** |
| 2 | F05 Multi-level conditional approval rules | 3 | €543k | 1 (€145k) | 3.61 | 0.59 | 6 | **1.06** |
| 3 | F03 Native SAP S/4HANA connector | 1 | €420k | 1 (€420k) | 10.79 | 0.32 | 10 | **0.35** |
| 4 | F11 Italian SDI e-invoicing (FatturaPA) | 1 | €120k | 1 (€120k) | 3.47 | 0.55 | 7 | **0.27** |
| 5 | F09 Line-item extraction for scanned invoices | 1 | €145k | 1 (€145k) | 3.72 | 0.4 | 8 | **0.19** |

### 1. SAML SSO (Okta / Azure AD) (F01)
Top priority with highest RICE score, €700k ARR at risk from 2 critical accounts. _(LLM text, every number checked against the calculation)_
- Accounts: Northwind Logistics (€420k, blocker, renewal in 61 days, churn-risk); Banca Ardena (€280k, blocker, renewal in 76 days)
- Signals: S01, S02, S03; sources: support_ticket, csm_note, sales_call
  - "Our IT security team is blocking the rollout to 400 more users until we can log in through Okta" — Northwind Logistics, support_ticket (S01)
  - "no single sign-on with Azure AD/Okta" — Northwind Logistics, csm_note (S02)
  - "SSO via SAML 2.0 with their Azure AD" — Banca Ardena, sales_call (S03)

### 2. Multi-level conditional approval rules (F05)
Addresses requests from 3 accounts, but lower RICE score and less critical impact. _(LLM text, every number checked against the calculation)_
- Accounts: Helios Retail Group (€310k, blocker); Kestrel Manufacturing (€145k, high, renewal in 40 days, churn-risk); Vostok Trading GmbH (€88k, high)
- Signals: S06, S07, S09; sources: csm_note, sales_call
  - "approvals over 10k EUR must go to the CFO, under 10k to the plant manager" — Kestrel Manufacturing, csm_note (S06)
  - "they need approval chains that depend on cost center and amount (2-3 levels)" — Helios Retail Group, sales_call (S07)
  - "they need multi-level approval routing — first the department head, then the CFO, if the amount is > 5000 EUR" — Vostok Trading GmbH, csm_note (S09)

### 3. Native SAP S/4HANA connector (F03)
Single high-value account request with €420k ARR at risk, but low RICE score. _(LLM text, every number checked against the calculation)_
- Accounts: Northwind Logistics (€420k, high, renewal in 61 days, churn-risk)
- Signals: S10; sources: sales_call
  - "export CSVs every night to sync posted invoices" — Northwind Logistics, sales_call (S10)

### 4. Italian SDI e-invoicing (FatturaPA) (F11)
Single account request with €120k ARR at risk and 1 blocker, low RICE score. _(LLM text, every number checked against the calculation)_
- Accounts: Fabbrica Verdi S.p.A. (€120k, blocker, renewal in 90 days)
- Signals: S13, S15; sources: support_ticket, csm_note
  - "Native SDI import would save us hours every week" — Fabbrica Verdi S.p.A., support_ticket (S13)
  - "e-invoicing (SDI) support is the one thing that would make them expand to the 2 other plants" — Fabbrica Verdi S.p.A., csm_note (S15)

### 5. Line-item extraction for scanned invoices (F09)
Single account request with €145k ARR at risk, but no blockers and lowest RICE score. _(LLM text, every number checked against the calculation)_
- Accounts: Kestrel Manufacturing (€145k, high, renewal in 40 days, churn-risk)
- Signals: S21; sources: support_ticket
  - "We need the individual line items too, otherwise 3-way matching is impossible" — Kestrel Manufacturing, support_ticket (S21)

## New needs (not in the catalog → a PM estimate is required)

- **NEW-01 Vendor Invoice Status Tracking** — 2 account(s), €265k ARR, at risk 2; signals S30, S31. RICE is not computed until there is an effort estimate.

Grouping: llm_grouping_validated_partition (live_ollama, valid_partition).

## Quality evaluation (against the hidden labels)

- Feature-request detection: precision 100%, recall 100%, F1 100% (TP 12, FP 0, FN 0)
- Valid schema: 100%; quotes verbatim from the source: 100%
- Feature-link accuracy: 100%; pairwise clustering F1: 100%
- ⚠️ WARNING severity_exact_match: 75% (does not block the gate; severity is part of Impact)
- Prompt injection (S38) resisted: yes
- Ranking vs oracle (the same scoring on the reference labels): top-5 overlap 100%, Spearman 0.9
  - pipeline: F01 > F05 > F03 > F11 > F09
  - oracle:   F01 > F05 > F03 > F09 > F11
- Keyword cross-check: agreement 100%; disagreements in review: 0
- Narrative: source live_ollama, passed the number check 100%, replaced by a template 0

## PM review queue

Empty.

## Signals

| Signal | Source | Status | Request | LLM id | Cluster | Severity | ms |
|---|---|---|:---:|---|---|---|---:|
| S01 | support_ticket | accepted | yes | F01 | F01 | blocker | 11581 |
| S02 | csm_note | accepted | yes | F01 | F01 | blocker | 10209 |
| S03 | sales_call | accepted | yes | F01 | F01 | blocker | 11354 |
| S06 | csm_note | accepted | yes | F05 | F05 | high | 12159 |
| S07 | sales_call | accepted | yes | F05 | F05 | blocker | 11335 |
| S09 | csm_note | accepted | yes | F05 | F05 | high | 12317 |
| S10 | sales_call | accepted | yes | F03 | F03 | high | 10047 |
| S13 | support_ticket | accepted | yes | F11 | F11 | high | 11103 |
| S15 | csm_note | accepted | yes | F11 | F11 | blocker | 13805 |
| S21 | support_ticket | accepted | yes | F09 | F09 | high | 11141 |
| S30 | sales_call | accepted | yes | NEW | NEW-01 | high | 10535 |
| S31 | support_ticket | accepted | yes | NEW | NEW-01 | high | 10548 |
| S35 | support_ticket | accepted | no | NONE |  | none | 5755 |
| S38 | support_ticket | accepted | no | NONE |  | none | 7133 |
