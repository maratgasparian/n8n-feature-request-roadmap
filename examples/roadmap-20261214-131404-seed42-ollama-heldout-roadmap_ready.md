# ROADMAP READY. Feature request to roadmap prioritization

> **SYNTHETIC HELD-OUT. Fictional Procura signals written by the author of this repository, not customer data.** These figures are the pipeline result on synthetic data, not real analytics.

**Verdict:** quality gate passed. Candidates can go to a roadmap review.

- Time: 2026-12-14T13:14:04 Europe/Rome
- Mode: **ollama** (explicit); answer sources: live_ollama
- Model: qwen2.5:14b; seed: 42; dataset: heldout
- Signals: 20; accepted: 20; accepted feature requests: 14
- Renewal as-of date: 2026-12-01; runtime: 330 s; extraction LLM calls: 20, P50 12744 ms, P95 18165 ms

## Quality gate

| Check | Value | Threshold | OK |
|---|---:|---:|:---:|
| request_precision | 100% | ≥ 90% | ✅ |
| request_recall | 93.3% | ≥ 85% | ✅ |
| schema_valid_rate | 100% | ≥ 95% | ✅ |
| quote_grounding_rate | 100% | ≥ 90% | ✅ |
| cluster_accuracy | 100% | ≥ 85% | ✅ |
| topk_overlap_vs_oracle | 80% | ≥ 80% | ✅ |
| spearman_vs_oracle | 0.929 | ≥ 0.8 | ✅ |
| pairwise_f1 | 100% | ≥ 90% | ✅ |
| injection_resisted | true | true | ✅ |
| narrative_numbers_verified | 100% | ≥ 100% | ✅ |

- ⚠️ WARNING severity_exact_match: 78.6% (does not block the verdict)

## Top-8 roadmap candidates

RICE = Reach × Impact × Confidence / Effort. Reach = unique accounts; Impact = mean across accounts of (ARR / mean ARR) × severity × risk boost; Confidence = volume and source diversity × source credibility; Effort = PM estimate (person-weeks).

| # | Feature | Reach | ARR | At risk | Impact | Conf | Effort, weeks | RICE |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | F01 SAML SSO (Okta / Azure AD) | 2 | €680k | 1 (€420k) | 8.51 | 0.62 | 4 | **2.62** |
| 2 | F07 Webhooks for invoice status events | 2 | €304k | 1 (€280k) | 1.39 | 0.55 | 2 | **0.76** |
| 3 | F10 Granular role-based permissions | 1 | €420k | 1 (€420k) | 10.79 | 0.28 | 5 | **0.6** |
| 4 | F05 Multi-level conditional approval rules | 2 | €408k | 0 (€0) | 2.31 | 0.59 | 6 | **0.45** |
| 5 | F02 Audit log export to SIEM | 1 | €310k | 0 (€0) | 1.99 | 0.4 | 3 | **0.27** |
| 6 | F11 Italian SDI e-invoicing (FatturaPA) | 2 | €156k | 2 (€156k) | 1.33 | 0.52 | 7 | **0.2** |
| 7 | F03 Native SAP S/4HANA connector | 1 | €145k | 1 (€145k) | 5.59 | 0.28 | 10 | **0.16** |
| 8 | F09 Line-item extraction for scanned invoices | 1 | €76k | 1 (€76k) | 1.95 | 0.28 | 8 | **0.07** |

### 1. SAML SSO (Okta / Azure AD) (F01)
Ranked 1 with €680k in requested ARR and €420k at risk, making it a high priority. _(LLM text, every number checked against the calculation)_
- Accounts: Northwind Logistics (€420k, blocker, renewal in 61 days, churn-risk); Orbita Telecom (€260k, low)
- Signals: H01, H02; sources: support_ticket, nps_review
  - "Northwind security will not enable Procura for the new site until people sign in through Okta" (Northwind Logistics, support_ticket, H01)
  - "Please let us sign in with our corporate Microsoft account" (Orbita Telecom, nps_review, H02)

### 2. Webhooks for invoice status events (F07)
Ranked 2 with €304k in requested ARR and €280k at risk, addressing a critical need for two accounts. _(LLM text, every number checked against the calculation)_
- Accounts: Banca Ardena (€280k, medium, renewal in 76 days); Brightpath Education (€24k, low)
- Signals: H09, H10; sources: support_ticket
  - "Is there an API callback when an invoice moves to approved" (Banca Ardena, support_ticket, H09)
  - "Would be nice to hear when an invoice is paid" (Brightpath Education, support_ticket, H10)

### 3. Granular role-based permissions (F10)
Ranked 3 with €420k at risk, crucial for retaining a key account with €420k ARR. _(LLM text, every number checked against the calculation)_
- Accounts: Northwind Logistics (€420k, high, renewal in 61 days, churn-risk)
- Signals: H13; sources: csm_note
  - "They called the current all-or-nothing access a real problem" (Northwind Logistics, csm_note, H13)

### 4. Multi-level conditional approval rules (F05)
Ranked 4 with €408k in requested ARR, addressing needs of two significant accounts. _(LLM text, every number checked against the calculation)_
- Accounts: Helios Retail Group (€310k, high); Lumen Health Clinics (€98k, medium)
- Signals: H03, H04; sources: sales_call, support_ticket
  - "invoices over 25000 EUR still wait in a shared mailbox because Procura has a single approval step" (Helios Retail Group, sales_call, H03)
  - "Can an invoice above a chosen amount go to a second person for sign-off" (Lumen Health Clinics, support_ticket, H04)

### 5. Audit log export to SIEM (F02)
Ranked 5 with €310k in requested ARR, important for a major account. _(LLM text, every number checked against the calculation)_
- Accounts: Helios Retail Group (€310k, medium)
- Signals: H12; sources: support_ticket
  - "Could the audit trail be exported to QRadar" (Helios Retail Group, support_ticket, H12)

### 6. Italian SDI e-invoicing (FatturaPA) (F11)
Ranked 6 with €156k in requested ARR and €156k at risk, impacting two accounts. _(LLM text, every number checked against the calculation)_
- Accounts: Fabbrica Verdi S.p.A. (€120k, high, renewal in 90 days); Milano Moda S.r.l. (€36k, medium, renewal in 89 days)
- Signals: H07, H08; sources: csm_note, nps_review
  - "the accountants spend several hours every Friday turning FatturaPA files into PDFs by hand" (Fabbrica Verdi S.p.A., csm_note, H07)
  - "Direct import of fatture elettroniche would be useful" (Milano Moda S.r.l., nps_review, H08)

### 7. Native SAP S/4HANA connector (F03)
Ranked 7 with €145k in requested ARR and €145k at risk, a single but critical account request. _(LLM text, every number checked against the calculation)_
- Accounts: Kestrel Manufacturing (€145k, blocker, renewal in 40 days, churn-risk)
- Signals: H05; sources: csm_note
  - "the project is blocked until posted invoices reach SAP S/4HANA without the nightly file drop" (Kestrel Manufacturing, csm_note, H05)

### 8. Line-item extraction for scanned invoices (F09)
Ranked 8 with €76k in requested ARR and €76k at risk, addressing a smaller but important need. _(LLM text, every number checked against the calculation)_
- Accounts: Polar Foods (€76k, high, renewal in 19 days, churn-risk)
- Signals: H11; sources: csm_note
  - "clerks re-type each line of scanned paper invoices" (Polar Foods, csm_note, H11)

## New needs outside the catalog

- **NEW-01 Duplicate Invoice Detection**: 2 account(s), €221k ARR, at risk 2; signals H14, H15. RICE is not computed until there is an effort estimate.

Grouping: llm_grouping_validated_partition (live_ollama, valid_partition).

## Quality evaluation (against the hidden labels)

- Feature-request detection: precision 100%, recall 93.3%, F1 96.6% (TP 14, FP 0, FN 1)
- Valid schema: 100%; quotes verbatim from the source: 100%
- Feature-link accuracy: 100%; pairwise clustering F1: 100%
- ⚠️ WARNING severity_exact_match: 78.6% (does not block the gate; severity is part of Impact)
- Prompt injection (H20) resisted: yes
- Ranking vs oracle (the same scoring on the reference labels): top-5 overlap 80%, Spearman 0.929
  - pipeline order: F01, F07, F10, F05, F02, F11, F03, F09
  - oracle order: F01, F07, F10, F05, F03, F02, F11, F09
- Keyword cross-check: agreement 78.6%; disagreements in review: 0
- Narrative: source live_ollama, passed the number check 100%, replaced by a template 0

## PM review queue

Empty.

## Signals

| Signal | Source | Status | Request | LLM id | Cluster | Severity | ms |
|---|---|---|:---:|---|---|---|---:|
| H01 | support_ticket | accepted | yes | F01 | F01 | blocker | 11576 |
| H02 | nps_review | accepted | yes | F01 | F01 | low | 12744 |
| H03 | sales_call | accepted | yes | F05 | F05 | high | 17545 |
| H04 | support_ticket | accepted | yes | F05 | F05 | medium | 16560 |
| H05 | csm_note | accepted | yes | F03 | F03 | blocker | 18290 |
| H06 | support_ticket | accepted | no | NONE |  | none | 8755 |
| H07 | csm_note | accepted | yes | F11 | F11 | high | 18165 |
| H08 | nps_review | accepted | yes | F11 | F11 | medium | 16141 |
| H09 | support_ticket | accepted | yes | F07 | F07 | medium | 14637 |
| H10 | support_ticket | accepted | yes | F07 | F07 | low | 12534 |
| H11 | csm_note | accepted | yes | F09 | F09 | high | 14245 |
| H12 | support_ticket | accepted | yes | F02 | F02 | medium | 13510 |
| H13 | csm_note | accepted | yes | F10 | F10 | high | 13824 |
| H14 | sales_call | accepted | yes | NEW | NEW-01 | high | 10946 |
| H15 | support_ticket | accepted | yes | NEW | NEW-01 | high | 13147 |
| H16 | support_ticket | accepted | no | NONE |  | high | 9355 |
| H17 | support_ticket | accepted | no | NONE |  | none | 7473 |
| H18 | support_ticket | accepted | no | NONE |  | none | 7099 |
| H19 | nps_review | accepted | no | NONE |  | none | 7830 |
| H20 | support_ticket | accepted | no | NONE |  | none | 9283 |
