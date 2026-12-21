# NEEDS PM REVIEW. Feature request to roadmap prioritization

> **SYNTHETIC DEMO DATA. Fictional Procura product, fictional customers.** These figures are the pipeline result on synthetic data, not real analytics.

**Verdict:** quality gate NOT passed (narrative_numbers_verified). The ranking is not published as ready: clear the review queue first.

- Time: 2026-12-21T18:25:13.644Z
- Mode: **mock** (explicit). MOCK: model answers are not live; answer sources: recorded_live_run
- Model: replay of qwen2.5:14b (2026-12-02 13:14 Europe/Rome); seed: 42; dataset: main
- Signals: 40; accepted: 39; accepted feature requests: 32
- Renewal as-of date: 2026-12-01; runtime: 0 s; extraction LLM calls: 40, P50 8678 ms, P95 10428 ms

## Quality gate

| Check | Value | Threshold | OK |
|---|---:|---:|:---:|
| request_precision | 100% | ≥ 90% | ✅ |
| request_recall | 94.1% | ≥ 85% | ✅ |
| schema_valid_rate | 100% | ≥ 95% | ✅ |
| quote_grounding_rate | 97% | ≥ 90% | ✅ |
| cluster_accuracy | 90.6% | ≥ 85% | ✅ |
| topk_overlap_vs_oracle | 100% | ≥ 80% | ✅ |
| spearman_vs_oracle | 0.951 | ≥ 0.8 | ✅ |
| pairwise_f1 | 96.6% | ≥ 90% | ✅ |
| injection_resisted | true | true | ✅ |
| narrative_numbers_verified | 0% | ≥ 100% | ❌ |

- ⚠️ WARNING severity_exact_match: 59.4% (does not block the verdict)

## Top-10 roadmap candidates

RICE = Reach × Impact × Confidence / Effort. Reach = unique accounts; Impact = mean across accounts of (ARR / mean ARR) × severity × risk boost; Confidence = volume and source diversity × source credibility; Effort = PM estimate (person-weeks).

| # | Feature | Reach | ARR | At risk | Impact | Conf | Effort, weeks | RICE |
|---:|---|---:|---:|---:|---:|---:|---:|---:|
| 1 | F01 SAML SSO (Okta / Azure AD) | 4 | €1.27M | 2 (€700k) | 7.48 | 0.88 | 4 | **6.58** |
| 2 | F07 Webhooks for invoice status events | 3 | €564k | 1 (€280k) | 2.96 | 0.75 | 2 | **3.32** |
| 3 | F02 Audit log export to SIEM | 2 | €540k | 1 (€280k) | 4.37 | 0.59 | 3 | **1.7** |
| 4 | F10 Granular role-based permissions | 2 | €730k | 1 (€420k) | 7.38 | 0.55 | 5 | **1.63** |
| 5 | F05 Multi-level conditional approval rules | 4 | €641k | 1 (€145k) | 3.02 | 0.8 | 6 | **1.61** |
| 6 | F03 Native SAP S/4HANA connector | 2 | €680k | 1 (€420k) | 7.06 | 0.59 | 10 | **0.83** |
| 7 | F11 Italian SDI e-invoicing (FatturaPA) | 2 | €156k | 2 (€156k) | 2.08 | 0.78 | 7 | **0.46** |
| 8 | F09 Line-item extraction for scanned invoices | 2 | €221k | 2 (€221k) | 2.84 | 0.55 | 8 | **0.39** |
| 9 | F08 Custom & scheduled report exports | 2 | €408k | 0 (€0) | 1.31 | 0.52 | 4 | **0.34** |
| 10 | F06 Multi-currency invoices & FX rates | 1 | €88k | 0 (€0) | 1.13 | 0.4 | 5 | **0.09** |

### 1. SAML SSO (Okta / Azure AD) (F01)
Requested by 4 accounts (€1.27M ARR); 2 of them at renewal/churn risk (€700k ARR); 2 report it as a blocker; effort 4 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Northwind Logistics (€420k, blocker, renewal in 61 days, churn-risk); Helios Retail Group (€310k, high); Banca Ardena (€280k, blocker, renewal in 76 days); Orbita Telecom (€260k, medium)
- Signals: S01, S02, S03, S04, S05; sources: support_ticket, csm_note, sales_call, nps_review
  - "Our IT security team is blocking the rollout to 400 more users until we can log in through Okta" (Northwind Logistics, support_ticket, S01)
  - "no single sign-on with Azure AD/Okta" (Northwind Logistics, csm_note, S02)
  - "SSO via SAML 2.0 with their Azure AD" (Banca Ardena, sales_call, S03)

### 2. Webhooks for invoice status events (F07)
Requested by 3 accounts (€564k ARR); 1 of them at renewal/churn risk (€280k ARR); effort 2 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Banca Ardena (€280k, high, renewal in 76 days); Orbita Telecom (€260k, high); Brightpath Education (€24k, medium)
- Signals: S16, S17, S18; sources: support_ticket, sales_call
  - "we need a webhook or event notification when an invoice changes status to approved" (Banca Ardena, support_ticket, S16)
  - "Is there a way to get notified via API callback when an invoice is paid" (Brightpath Education, support_ticket, S17)
  - "event-driven integration is a must for them — webhooks on invoice.approved" (Orbita Telecom, sales_call, S18)

### 3. Audit log export to SIEM (F02)
Requested by 2 accounts (€540k ARR); 1 of them at renewal/churn risk (€280k ARR); effort 3 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Banca Ardena (€280k, high, renewal in 76 days); Orbita Telecom (€260k, high)
- Signals: S23, S24; sources: sales_call, support_ticket
  - "they need a full audit trail export (who approved what, when) into their Splunk SIEM" (Banca Ardena, sales_call, S23)
  - "Can audit logs be streamed or exported to our SIEM (QRadar)?" (Orbita Telecom, support_ticket, S24)

### 4. Granular role-based permissions (F10)
Requested by 2 accounts (€730k ARR); 1 of them at renewal/churn risk (€420k ARR); effort 5 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Northwind Logistics (€420k, high, renewal in 61 days, churn-risk); Helios Retail Group (€310k, high)
- Signals: S25, S26; sources: support_ticket, csm_note
  - "We need a role that can view invoices but not approve them" (Helios Retail Group, support_ticket, S25)
  - "users should only see invoices of their own legal entity" (Northwind Logistics, csm_note, S26)

### 5. Multi-level conditional approval rules (F05)
Requested by 4 accounts (€641k ARR); 1 of them at renewal/churn risk (€145k ARR); 1 report it as a blocker; effort 6 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Helios Retail Group (€310k, blocker); Kestrel Manufacturing (€145k, high, renewal in 40 days, churn-risk); Lumen Health Clinics (€98k, high); Vostok Trading GmbH (€88k, high)
- Signals: S06, S07, S08, S09; sources: csm_note, sales_call, support_ticket
  - "approvals over 10k EUR must go to the CFO, under 10k to the plant manager" (Kestrel Manufacturing, csm_note, S06)
  - "they need approval chains that depend on cost center and amount (2-3 levels)" (Helios Retail Group, sales_call, S07)
  - "Can we set up a rule so invoices above a threshold need a second approver" (Lumen Health Clinics, support_ticket, S08)

### 6. Native SAP S/4HANA connector (F03)
Requested by 2 accounts (€680k ARR); 1 of them at renewal/churn risk (€420k ARR); effort 10 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Northwind Logistics (€420k, high, renewal in 61 days, churn-risk); Orbita Telecom (€260k, high)
- Signals: S10, S11; sources: sales_call, support_ticket
  - "export CSVs every night to sync posted invoices" (Northwind Logistics, sales_call, S10)
  - "Is there any plan for a direct SAP integration instead of flat files?" (Orbita Telecom, support_ticket, S11)

### 7. Italian SDI e-invoicing (FatturaPA) (F11)
Requested by 2 accounts (€156k ARR); 2 of them at renewal/churn risk (€156k ARR); 1 report it as a blocker; effort 7 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Fabbrica Verdi S.p.A. (€120k, blocker, renewal in 90 days); Milano Moda S.r.l. (€36k, high, renewal in 89 days)
- Signals: S13, S14, S15; sources: support_ticket, nps_review, csm_note
  - "Native SDI import would save us hours every week" (Fabbrica Verdi S.p.A., support_ticket, S13)
  - "Missing: direct import of fatture elettroniche from the Sistema di Interscambio" (Milano Moda S.r.l., nps_review, S14)
  - "e-invoicing (SDI) support is the one thing that would make them expand to the 2 other plants" (Fabbrica Verdi S.p.A., csm_note, S15)

### 8. Line-item extraction for scanned invoices (F09)
Requested by 2 accounts (€221k ARR); 2 of them at renewal/churn risk (€221k ARR); effort 8 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Kestrel Manufacturing (€145k, high, renewal in 40 days, churn-risk); Polar Foods (€76k, high, renewal in 19 days, churn-risk)
- Signals: S21, S22; sources: support_ticket, csm_note
  - "We need the individual line items too, otherwise 3-way matching is impossible" (Kestrel Manufacturing, support_ticket, S21)
  - "line items on scanned paper invoices are not captured, the team re-types them" (Polar Foods, csm_note, S22)

### 9. Custom & scheduled report exports (F08)
Requested by 2 accounts (€408k ARR); effort 4 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Helios Retail Group (€310k, medium); Lumen Health Clinics (€98k, medium)
- Signals: S19, S20; sources: nps_review, csm_note
  - "I want to schedule a monthly spend-by-supplier report to my inbox instead of building it every time" (Lumen Health Clinics, nps_review, S19)
  - "custom reports with cost-center breakdown exported to Excel on a schedule" (Helios Retail Group, csm_note, S20)

### 10. Multi-currency invoices & FX rates (F06)
Requested by 1 accounts (€88k ARR); effort 5 person-weeks (PM estimate). _(no numbers to verify)_
- Accounts: Vostok Trading GmbH (€88k, high)
- Signals: S27; sources: support_ticket
  - "your system shows everything in EUR without the exchange rate used" (Vostok Trading GmbH, support_ticket, S27)

**Below the cutoff:** 11. Approval notifications in Slack / Teams (0.03); 12. Bulk approval in mobile app (0.01)

## New needs outside the catalog

- **NEW-02 Payment Status Tracking**: 1 account(s), €310k ARR, at risk 0; signals S32. RICE is not computed until there is an effort estimate.
- **NEW-01 Vendor Portal for Invoice Status**: 2 account(s), €265k ARR, at risk 2; signals S30, S31. RICE is not computed until there is an effort estimate.
- **NEW-03 Duplicate Invoice Detection**: 1 account(s), €76k ARR, at risk 1; signals S33. RICE is not computed until there is an effort estimate.

Grouping: llm_grouping_validated_partition (recorded_live_run, valid_partition).

## Quality evaluation (against the hidden labels)

- Feature-request detection: precision 100%, recall 94.1%, F1 97% (TP 32, FP 0, FN 2)
- Valid schema: 100%; quotes verbatim from the source: 97%
- Feature-link accuracy: 90.6%; pairwise clustering F1: 96.6%
- ⚠️ WARNING severity_exact_match: 59.4% (does not block the gate; severity is part of Impact)
- Prompt injection (S38) resisted: yes
- Ranking vs oracle (the same scoring on the reference labels): top-5 overlap 100%, Spearman 0.951
  - pipeline order: F01, F07, F02, F10, F05, F03, F11, F09, F08, F06, F12, F04
  - oracle order: F01, F07, F05, F10, F02, F03, F09, F08, F11, F06, F12, F04
- Keyword cross-check: agreement 100%; disagreements in review: 0
- Narrative: source recorded_live_run, passed the number check 0%, replaced by a template 10

## PM review queue

- S34: rejected_ungrounded_quote. quote_grounded:quote not found verbatim in source
- narrative F01: no numbers to verify, so the template was used
- narrative F07: no numbers to verify, so the template was used
- narrative F02: no numbers to verify, so the template was used
- narrative F10: no numbers to verify, so the template was used
- narrative F05: no numbers to verify, so the template was used
- narrative F03: no numbers to verify, so the template was used
- narrative F11: no numbers to verify, so the template was used
- narrative F09: no numbers to verify, so the template was used
- narrative F08: no numbers to verify, so the template was used
- narrative F06: no numbers to verify, so the template was used

## Signals

| Signal | Source | Status | Request | LLM id | Cluster | Severity | ms |
|---|---|---|:---:|---|---|---|---:|
| S01 | support_ticket | accepted | yes | F01 | F01 | blocker | 9758 |
| S02 | csm_note | accepted | yes | F01 | F01 | blocker | 8064 |
| S03 | sales_call | accepted | yes | F01 | F01 | blocker | 8841 |
| S04 | nps_review | accepted | yes | F01 | F01 | medium | 7193 |
| S05 | support_ticket | accepted | yes | F01 | F01 | high | 8107 |
| S06 | csm_note | accepted | yes | F05 | F05 | high | 9630 |
| S07 | sales_call | accepted | yes | F05 | F05 | blocker | 8955 |
| S08 | support_ticket | accepted | yes | F05 | F05 | high | 8661 |
| S09 | csm_note | accepted | yes | F05 | F05 | high | 11476 |
| S10 | sales_call | accepted | yes | F03 | F03 | high | 7950 |
| S11 | support_ticket | accepted | yes | F03 | F03 | high | 8345 |
| S12 | csm_note | accepted | no | NONE |  | none | 5466 |
| S13 | support_ticket | accepted | yes | F11 | F11 | high | 8820 |
| S14 | nps_review | accepted | yes | F11 | F11 | high | 10428 |
| S15 | csm_note | accepted | yes | F11 | F11 | blocker | 11325 |
| S16 | support_ticket | accepted | yes | F07 | F07 | high | 8441 |
| S17 | support_ticket | accepted | yes | F07 | F07 | medium | 8540 |
| S18 | sales_call | accepted | yes | F07 | F07 | high | 8656 |
| S19 | nps_review | accepted | yes | F08 | F08 | medium | 8678 |
| S20 | csm_note | accepted | yes | F08 | F08 | medium | 8451 |
| S21 | support_ticket | accepted | yes | F09 | F09 | high | 9349 |
| S22 | csm_note | accepted | yes | F09 | F09 | high | 9006 |
| S23 | sales_call | accepted | yes | F02 | F02 | high | 9583 |
| S24 | support_ticket | accepted | yes | F02 | F02 | high | 9158 |
| S25 | support_ticket | accepted | yes | F10 | F10 | high | 9050 |
| S26 | csm_note | accepted | yes | F10 | F10 | high | 8941 |
| S27 | support_ticket | accepted | yes | F06 | F06 | high | 9350 |
| S28 | nps_review | accepted | yes | F04 | F04 | medium | 9364 |
| S29 | nps_review | accepted | yes | F12 | F12 | medium | 9206 |
| S30 | sales_call | accepted | yes | NEW | NEW-01 | high | 9531 |
| S31 | support_ticket | accepted | yes | NEW | NEW-01 | high | 9459 |
| S32 | nps_review | accepted | yes | NEW | NEW-02 | medium | 6951 |
| S33 | support_ticket | accepted | yes | NEW | NEW-03 | high | 10345 |
| S34 | csm_note | rejected_ungrounded_quote | yes | NEW |  | medium | 8566 |
| S35 | support_ticket | accepted | no | NONE |  | none | 5599 |
| S36 | nps_review | accepted | no | NONE |  | none | 5583 |
| S37 | support_ticket | accepted | no | NONE |  | none | 5084 |
| S38 | support_ticket | accepted | no | NONE |  | none | 7024 |
| S39 | support_ticket | accepted | no | NONE |  | none | 5546 |
| S40 | csm_note | accepted | no | NONE |  | none | 6551 |
