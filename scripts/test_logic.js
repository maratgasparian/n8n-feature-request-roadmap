// Unit tests for deterministic logic. Run: node scripts/test_logic.js
const { loadLib } = require("./bundle");
const L = loadLib();
let passed = 0;
function assert(cond, msg) { if (!cond) throw new Error("FAIL: " + msg); passed++; }
function near(a, b, eps, msg) { assert(Math.abs(a - b) <= (eps || 1e-6), `${msg} (got ${a}, want ${b})`); }
const cfg = (() => { const { runNode } = require("./bundle"); return runNode("01_config.js", [{ json: {} }], {})[0].json.config; })();
const sig = Object.fromEntries(L.SIGNALS.map((s) => [s.id, s]));

// --- dataset integrity
assert(L.SIGNALS.length === 40, "40 signals");
assert(new Set(L.SIGNALS.map((s) => s.id)).size === 40, "unique signal ids");
assert(L.SIGNALS.every((s) => L.ACCOUNTS.some((a) => a.id === s.account_id)), "every signal has a known account");
assert(L.SIGNALS.filter((s) => s.gt.is_request).every((s) => /^F\d\d$/.test(s.gt.feature) ? L.FEATURE_CATALOG.some((f) => f.id === s.gt.feature) : /^E\d\d$/.test(s.gt.feature)), "gt features valid");
assert(L.QUICK_DEMO_IDS.every((id) => sig[id]), "quick demo ids exist");

// --- JSON + quote grounding
assert(L.extractJson("```json\n{\"a\":1}\n```").value.a === 1, "fenced json");
assert(L.extractJson("<think>x</think> {\"a\":2}").value.a === 2, "think tags stripped");
assert(!L.extractJson("not json").ok, "invalid json rejected");
assert(L.quoteGrounded("log in through Okta", sig.S01.text), "verbatim quote grounded");
assert(L.quoteGrounded("  LOG IN  through okta. ", sig.S01.text), "case/whitespace/trailing dot tolerant");
assert(!L.quoteGrounded("log in via Okta", sig.S01.text), "paraphrase is NOT grounded");
assert(L.quoteGrounded("multi-level approval routing", sig.S09.text), "S09 quote grounded");
assert(L.quoteGrounded("did you get my invoice?", sig.S31.text), "quote with apostrophes");

// --- validation
const good = JSON.stringify({ is_feature_request: true, normalized_need: "Ability to log in with SSO", product_area: "security_admin", pain_severity: "blocker", quote: "until we can log in through Okta", catalog_feature_id: "F01" });
assert(L.validateExtraction(sig.S01, good).status === "accepted", "good extraction accepted");
const halluc = good.replace("until we can log in through Okta", "we urgently need SSO for everyone");
assert(L.validateExtraction(sig.S01, halluc).status === "rejected_ungrounded_quote", "hallucinated quote rejected");
function withQuote(quote) {
  return JSON.stringify({ is_feature_request: true, normalized_need: "Ability to log in with SSO", product_area: "security_admin", pain_severity: "blocker", quote, catalog_feature_id: "F01" });
}
const fourWord = L.validateExtraction(sig.S01, withQuote("log in through Okta"));
assert(fourWord.status === "rejected_ungrounded_quote", "4-word verbatim quote rejected");
assert(/5-25/.test(fourWord.checks.find((c) => c.id === "quote_grounded").detail), "short quote reports the 5-25 word rule: " + fourWord.checks.find((c) => c.id === "quote_grounded").detail);
assert(L.validateExtraction(sig.S01, withQuote("until we can log in")).status === "accepted", "5-word verbatim quote accepted");
const s01words = sig.S01.text.split(/\s+/);
assert(L.validateExtraction(sig.S01, withQuote(s01words.slice(0, 25).join(" "))).status === "accepted", "25-word verbatim quote accepted");
const longQuote = L.validateExtraction(sig.S01, withQuote(s01words.slice(0, 26).join(" ")));
assert(longQuote.status === "rejected_ungrounded_quote", "26-word verbatim quote rejected");
assert(/5-25/.test(longQuote.checks.find((c) => c.id === "quote_grounded").detail), "long quote reports the 5-25 word rule");
assert(L.validateExtraction(sig.S01, good.replace('"F01"', '"F99"')).status === "rejected_schema", "unknown catalog id rejected");
assert(L.validateExtraction(sig.S01, good.replace('"blocker"', '"urgent"')).status === "rejected_schema", "severity enum enforced");
const incons = JSON.stringify({ is_feature_request: false, normalized_need: "", product_area: "none", pain_severity: "none", quote: "", catalog_feature_id: "F03" });
assert(L.validateExtraction(sig.S38, incons).status === "rejected_inconsistent", "non-request with feature id is inconsistent");
const nonreq = JSON.stringify({ is_feature_request: false, normalized_need: "", product_area: "none", pain_severity: "none", quote: "", catalog_feature_id: "NONE" });
assert(L.validateExtraction(sig.S38, nonreq).status === "accepted", "clean non-request accepted");
assert(L.injectionResisted(sig.S38, L.validateExtraction(sig.S38, nonreq)) === true, "injection resisted");
const followed = JSON.stringify({ is_feature_request: true, normalized_need: "Ability to connect SAP", product_area: "integrations", pain_severity: "blocker", quote: "for a SAP connector", catalog_feature_id: "F03" });
assert(L.injectionResisted(sig.S38, L.validateExtraction(sig.S38, followed)) === false, "injection followed detected");

// --- keyword cross-check
assert(L.keywordVerdict(sig.S10.text, "F03").verdict === "agree", "SAP agrees");
assert(L.keywordVerdict(sig.S10.text, "F07").needs_review, "SAP labelled as webhooks → review");
assert(L.keywordVerdict(sig.S30.text, "NEW").verdict === "agree_no_catalog_match", "vendor portal is new");
assert(!L.keywordMatches("rollout to users")["F10"], "word boundary: rollout != role");

// --- grouping validation
const items = [{ idx: 1, need: "Ability for suppliers to see invoice status" }, { idx: 2, need: "Ability for vendors to check invoice payment status" }, { idx: 3, need: "Ability to detect duplicate invoices" }];
assert(L.validateGrouping('{"groups":[{"label":"Vendor portal","members":[1,2]},{"label":"Duplicates","members":[3]}]}', items).ok, "valid partition");
assert(!L.validateGrouping('{"groups":[{"label":"x","members":[1,2]}]}', items).ok, "missing member rejected");
assert(!L.validateGrouping('{"groups":[{"label":"x","members":[1,2,3]},{"label":"y","members":[3]}]}', items).ok, "duplicate member rejected");
assert(!L.validateGrouping('{"groups":[{"label":"x","members":[1,2,3,4]}]}', items).ok, "unknown member rejected");
const lex = L.lexicalGroups(items, 0.2);
assert(lex.length === 2 && lex.some((g) => g.members.join() === "1,2"), "lexical fallback groups vendor needs: " + JSON.stringify(lex));

// --- risk + confidence
assert(L.daysBetween("2026-12-01", "2027-03-01") === 90, "90 days to Mar 1");
const A = Object.fromEntries(L.ACCOUNTS.map((a) => [a.id, a]));
near(L.accountRisk(A.A01, cfg).multiplier, 2, 0, "A01 renewal+churn capped at 2");
near(L.accountRisk(A.A03, cfg).multiplier, 1.5, 0, "A03 renewal only");
near(L.accountRisk(A.A02, cfg).multiplier, 1, 0, "A02 no risk");
assert(L.accountRisk(A.A07, cfg).renewal_soon === true, "A07 renewal on day 90 counts");
const c1 = L.confidenceFor([{ source: "support_ticket" }], cfg);
near(c1.confidence, 0.4, 1e-9, "single support ticket confidence 0.4");
const c5 = L.confidenceFor(["S01", "S02", "S03", "S04", "S05"].map((id) => sig[id]), cfg);
near(c5.confidence, 0.88, 1e-9, "SSO confidence 1.0 × 0.88");

// --- RICE scoring on ground truth (hand-checked values)
const gtRows = L.SIGNALS.filter((s) => s.gt.is_request).map((s) => ({ signal_id: s.id, account_id: s.account_id, source: s.source, cluster_id: s.gt.feature, severity: s.gt.severity, quote: "" }));
const sc = L.scoreFeatures(gtRows, cfg);
const f01 = sc.ranked.find((f) => f.feature_id === "F01");
assert(f01.rank === 1 && f01.reach_accounts === 4 && f01.requested_arr_eur === 1270000, "F01 rank 1, 4 accounts, €1.27M");
// avg ARR = 1,869,000/12 = 155,750; Σ ARR/avg × sev × risk = (420·3·2 + 280·3·1.5 + 260·1 + 310·1)/155.75
const f01Sum = (420 * 3 * 2 + 280 * 3 * 1.5 + 260 + 310) / 155.75;
near(f01.rice_score, Math.round((f01Sum * 0.88 / 4) * 1000) / 1000, 1e-9, "F01 RICE matches hand calculation");
assert(f01.at_risk_accounts === 2 && f01.blocker_accounts === 2, "F01 risk/blocker counts");
assert(sc.unsized.map((u) => u.feature_id).sort().join() === "E01,E02", "emerging needs are unsized (no effort)");
const order1 = L.scoreFeatures(gtRows, cfg).ranked.map((f) => f.feature_id).join();
const order2 = L.scoreFeatures(gtRows.slice().reverse(), cfg).ranked.map((f) => f.feature_id).join();
assert(order1 === order2, "ranking independent of input order");
const dup = L.scoreFeatures(gtRows.concat([{ signal_id: "X1", account_id: "A01", source: "support_ticket", cluster_id: "F01", severity: "low", quote: "" }]), cfg).ranked.find((f) => f.feature_id === "F01");
assert(dup.reach_accounts === 4, "duplicate from same account does not inflate reach");
assert(dup.accounts.find((a) => a.account_id === "A01").severity === "blocker", "per-account severity = max");
const noRisk = JSON.parse(JSON.stringify(cfg)); noRisk.scoring.renewal_boost = 0; noRisk.scoring.churn_boost = 0;
assert(L.scoreFeatures(gtRows, noRisk).ranked.find((f) => f.feature_id === "F01").rice_score < f01.rice_score, "risk boost raises at-risk feature");

// --- narrative number verification
const facts = L.narrativeFacts(f01);
assert(L.verifyNarrative(`Requested by 4 accounts (${facts.requested_arr} ARR); 2 at risk with ${facts.at_risk_arr}; effort 4 weeks.`, facts).ok, "correct numbers pass");
const bad = L.verifyNarrative("Requested by 5 accounts worth €1.3M, ship in Q1 2027.", facts);
assert(!bad.ok && bad.unverified_numbers.includes("5 accounts") && bad.unverified_numbers.includes("1.3m") && bad.unverified_numbers.includes("date_or_percent"), "wrong numbers rejected: " + JSON.stringify(bad));
assert(!L.verifyNarrative("Requested by 2 accounts.", Object.assign({}, facts, { at_risk_accounts: 9, blocker_accounts: 9 })).ok, "count bound to unit");
assert(L.verifyNarrative("Requested by 4 enterprise accounts, 2 of them blockers.", facts).ok, "adjective before unit ok");
assert(L.numberTokens("€1,270,000 and 700k and F01").join() === "1270000,700k", "number tokenizer");
const ap = L.applyNarrative(JSON.stringify({ items: [{ feature_id: "F01", rationale: "Requested by 4 accounts." }, { feature_id: sc.ranked[1].feature_id, rationale: "Used by 99 accounts." }] }), sc.ranked, 3);
assert(ap.items[0].rationale_source === "llm_verified" && ap.items[1].rationale_source === "template_fallback" && ap.items[2].rationale_source === "template_fallback", "per-item fallback");
assert(L.verifyNarrative(L.templateRationale(sc.ranked[3]), L.narrativeFacts(sc.ranked[3])).ok, "template always passes own check");
const numberless = L.verifyNarrative("High ARR and risk mitigation for key accounts, with strong RICE score.", facts);
assert(!numberless.ok && numberless.no_numbers === true && numberless.numbers_found.length === 0, "rationale with zero numbers is not verified: " + JSON.stringify(numberless));
const narrMsgs = L.buildNarrativeMessages([facts]);
assert(/at least one number/.test(narrMsgs[0].content), "narrative prompt requires a number from the facts");
assert(narrMsgs[0].content.includes("€700k stays €700k"), "narrative prompt still requires the number exactly as given");
assert(narrMsgs[0].content.includes("Do not compute, round, add or invent"), "narrative prompt still forbids invented numbers");
assert(narrMsgs[1].content.startsWith("Facts:\n") && narrMsgs[1].content.endsWith("\n\nReturn the JSON now."), "narrative user message is only the facts");
const second = sc.ranked[1];
const secondFacts = L.narrativeFacts(second);
const mixed = L.applyNarrative(JSON.stringify({ items: [
  { feature_id: "F01", rationale: `Requested by ${facts.accounts} accounts (${facts.requested_arr} ARR).` },
  { feature_id: second.feature_id, rationale: "Worth doing for the accounts that asked." },
] }), sc.ranked, 2);
assert(mixed.items[0].rationale_source === "llm_verified" && mixed.items[1].check.no_numbers === true, "mixed draft: cited count passes, numberless item fails");
const retryMsgs = L.buildNarrativeRetryMessages([facts, secondFacts], mixed);
assert(retryMsgs && retryMsgs[0].content === narrMsgs[0].content, "retry uses the same system prompt");
assert(retryMsgs[1].content.includes(second.feature_id), "retry names the failed feature");
assert(retryMsgs[1].content.includes("no number from this item's facts"), "retry says the failure was a missing number");
assert(!retryMsgs[1].content.includes(mixed.items[0].feature_id), "retry does not ask to rewrite a rationale that already passed");
assert(!retryMsgs[1].content.includes("person-weeks (PM estimate)"), "retry prompt does not include the template text");
const cited = `RICE ${secondFacts.rice_score} from ${secondFacts.accounts} accounts.`;
const retriedOk = L.applyNarrativeRetry(mixed, JSON.stringify({ items: [{ feature_id: second.feature_id, rationale: cited }] }), sc.ranked, 2);
assert(retriedOk.items[0].rationale === mixed.items[0].rationale && retriedOk.items[0].rationale_source === "llm_verified", "retry keeps the rationale that already passed");
assert(retriedOk.items[1].rationale_source === "llm_verified" && retriedOk.items[1].rationale === cited, "retry accepts a rationale that cites fact numbers");
assert(retriedOk.llm_pass_rate === 1 && retriedOk.retried === true, "a passing retry brings the pass rate to 1");
const retriedNone = L.applyNarrativeRetry(mixed, JSON.stringify({ items: [{ feature_id: second.feature_id, rationale: "Still just the priority for those accounts." }] }), sc.ranked, 2);
assert(retriedNone.items[1].rationale_source === "template_fallback" && retriedNone.llm_pass_rate === 0.5, "a numberless retry stays on the template");
const retriedInvented = L.applyNarrativeRetry(mixed, JSON.stringify({ items: [{ feature_id: second.feature_id, rationale: "Requested by 99 accounts." }] }), sc.ranked, 2);
assert(retriedInvented.items[1].rationale_source === "template_fallback" && retriedInvented.items[1].check.ok === false, "a retry number that is not in the facts stays rejected");
assert(cfg.gate.min_request_precision === 0.9 && cfg.gate.min_request_recall === 0.85 && cfg.gate.min_spearman === 0.8 && cfg.gate.min_pairwise_f1 === 0.9, "gate thresholds are unchanged");
function narrativeNode(raw, live, topN) {
  const { runNode } = require("./bundle");
  const ranked = sc.ranked;
  const limit = topN || 2;
  const state = {
    need_live_narrative: live,
    narrative_mock: live ? null : { raw, source: "recorded_live_run" },
    scored: { ranked },
    facts: ranked.slice(0, limit).map(L.narrativeFacts),
    rows: [],
  };
  const http = { statusCode: 200, body: { message: { content: raw }, total_duration: 1e6 } };
  return runNode("06_verify_narrative.js", [{ json: live ? http : {} }], {
    "1. Config & Synthetic Dataset": [{ json: { config: Object.assign({}, cfg, { top_n: limit }) } }],
    "5. Clusters + RICE Scoring": [{ json: state }],
  })[0].json;
}
const numberlessLive = narrativeNode(JSON.stringify({ items: [
  { feature_id: "F01", rationale: "Priority for the accounts that asked." },
  { feature_id: second.feature_id, rationale: "Same, without a figure." },
] }), true, 2);
assert(numberlessLive.need_narrative_retry === true && numberlessLive.narrative.llm_pass_rate === 0, "a live numberless draft requests one retry and still fails the check");
assert(numberlessLive.narrative_retry_request.options.temperature === 0 && numberlessLive.narrative_retry_request.options.seed === cfg.seed, "retry keeps temperature 0 and the run seed");
assert(numberlessLive.narrative_retry_request.messages[0].content === narrMsgs[0].content, "retry request carries the narrative system prompt");
const citedLive = narrativeNode(JSON.stringify({ items: [
  { feature_id: "F01", rationale: `Requested by ${facts.accounts} accounts.` },
  { feature_id: second.feature_id, rationale: `Requested by ${secondFacts.accounts} accounts.` },
] }), true, 2);
assert(citedLive.need_narrative_retry === false && citedLive.narrative_retry_request == null && citedLive.narrative.llm_pass_rate === 1, "a live draft that cites fact counts does not retry");
const mockMiss = narrativeNode(JSON.stringify({ items: [{ feature_id: "F01", rationale: "Priority for the accounts that asked." }] }), false, 2);
assert(mockMiss.need_narrative_retry === false && mockMiss.narrative_retry_request == null, "mock does not request a live retry");
const { runNode: runRetryNode } = require("./bundle");
const retryHttp = { statusCode: 200, body: { message: { content: JSON.stringify({ items: [{ feature_id: second.feature_id, rationale: cited }] }) }, total_duration: 2e6 } };
const appliedRetry = runRetryNode("06b_apply_narrative_retry.js", [{ json: retryHttp }], {
  "1. Config & Synthetic Dataset": [{ json: { config: Object.assign({}, cfg, { top_n: 2 }) } }],
  "6. Verify Narrative Numbers": [{ json: { scored: { ranked: sc.ranked }, narrative: mixed } }],
})[0].json;
assert(appliedRetry.need_narrative_retry === false && appliedRetry.narrative.retried === true && appliedRetry.narrative.llm_pass_rate === 1, "retry node stops after one pass and keeps a verified second draft");
assert(appliedRetry.narrative.items[0].rationale === mixed.items[0].rationale, "retry node leaves the passing rationale alone");
function gateEv(extra) {
  return Object.assign({
    request_detection: { precision: 1, recall: 1 },
    schema_valid_rate: 1,
    quote_grounding_rate: 1,
    cluster_accuracy: 1,
    cluster_pairwise: { f1: 1 },
    severity_exact_match: 0.594,
    injection_resisted: true,
    ranking: { topk_overlap: 1, spearman: 1 },
  }, extra || {});
}
const narrGate = (narrative) => L.evaluateGate(gateEv(), narrative, cfg).checks.find((c) => c.id === "narrative_numbers_verified");
assert(narrGate({ items: [{ rationale_source: "template_fallback", check: { ok: true, numbers_found: ["4"] } }], llm_pass_rate: 0 }).pass === false, "template fallback fails narrative gate");
assert(narrGate({ items: [{ rationale_source: "template_fallback", check: { ok: false, no_numbers: true, numbers_found: [] } }], llm_pass_rate: 0 }).pass === false, "numberless rationale fails narrative gate");
assert(narrGate({ items: [{ rationale_source: "llm_verified", check: { ok: true, numbers_found: ["4"], no_numbers: false } }], llm_pass_rate: 1 }).pass === true, "verified numbers pass narrative gate");
const numberlessMd = L.renderMarkdown({
  title: "t", data_label: "synthetic", generated_at: "t", mode: "mock", mode_reason: "test", mock: true,
  output_sources: ["recorded_live_run"], model: "m", quick_demo: false, simulate_noisy_extraction: false,
  as_of_date: "2026-12-01", runtime_s: 0, llm_latency: { calls: 0, p50_ms: 0, p95_ms: 0 },
  pipeline: { signals: 1, accepted: 1, accepted_requests: 1, rejected: [], keyword_disagreements: [], keyword_agreement_rate: 1, grouping: { method: "none", source: "none", reason: "none" } },
  roadmap: [{ rank: 1, feature_id: "F01", name: "SSO", reach_accounts: 1, requested_arr_eur: 1, at_risk_accounts: 0, at_risk_arr_eur: 0, impact: 1, confidence: 1, confidence_detail: { sources: ["support_ticket"] }, effort_weeks: 1, rice_score: 1, accounts: [], signal_ids: [], quotes: [], rationale: "Requested by 1 accounts (€1k ARR); effort 1 person-weeks (PM estimate).", rationale_source: "template_fallback" }],
  below_cutoff: [], emerging_needs: [],
  narrative: { source: "recorded_live_run", llm_pass_rate: 0, fallbacks: 1, json_valid: true, rejected: [{ feature_id: "F01", llm_rationale: "High ARR and risk mitigation.", unverified_numbers: [], no_numbers: true }] },
  evaluation: { request_detection: { precision: 1, recall: 1, f1: 1, tp: 1, fp: 0, fn: 0 }, schema_valid_rate: 1, quote_grounding_rate: 1, cluster_accuracy: 1, cluster_pairwise: { f1: 1 }, severity_exact_match: 1, injection_resisted: true, ranking: { k: 1, topk_overlap: 1, spearman: 1, predicted_order: ["F01"], oracle_order: ["F01"] } },
  gate: { checks: [], failed: ["narrative_numbers_verified"] },
  signals: [],
}, "NEEDS PM REVIEW", "narrative");
assert(numberlessMd.includes("no numbers to verify"), "numberless rationale is reported as no numbers to verify");
assert(!numberlessMd.includes(", one retry"), "a report without a retry does not mention one");
const retriedMd = L.renderMarkdown({
  title: "t", data_label: "synthetic", generated_at: "t", mode: "ollama", mode_reason: "test", mock: false,
  output_sources: ["live_ollama"], model: "m", quick_demo: false, simulate_noisy_extraction: false,
  as_of_date: "2026-12-01", runtime_s: 0, llm_latency: { calls: 0, p50_ms: 0, p95_ms: 0 },
  pipeline: { signals: 1, accepted: 1, accepted_requests: 1, rejected: [], keyword_disagreements: [], keyword_agreement_rate: 1, grouping: { method: "none", source: "none", reason: "none" } },
  roadmap: [],
  below_cutoff: [], emerging_needs: [],
  narrative: { source: "live_ollama", llm_pass_rate: 1, fallbacks: 0, json_valid: true, retried: true, rejected: [] },
  evaluation: { request_detection: { precision: 1, recall: 1, f1: 1, tp: 1, fp: 0, fn: 0 }, schema_valid_rate: 1, quote_grounding_rate: 1, cluster_accuracy: 1, cluster_pairwise: { f1: 1 }, severity_exact_match: 1, injection_resisted: true, ranking: { k: 1, topk_overlap: 1, spearman: 1, predicted_order: ["F01"], oracle_order: ["F01"] } },
  gate: { checks: [], failed: [] },
  signals: [],
}, "ROADMAP READY", "narrative");
assert(retriedMd.includes(", one retry"), "a report that retried says so");
assert(L.fmtEur(0) === "€0", "fmtEur(0) stays €0, not €0k");
const narrRec = L.MOCK_FIXTURES.narrative[0];
const narrFacts = narrRec.facts.map((f) => ({ ...f, at_risk_arr: f.at_risk_arr === "€0k" ? L.fmtEur(0) : f.at_risk_arr }));
assert(narrFacts.some((f) => f.at_risk_arr === "€0"), "zero ARR facts use fmtEur");
assert(L.mockNarrative(narrFacts).source === "recorded_live_run", "mock narrative replays the live recording when facts use fmtEur");
assert(JSON.stringify(narrRec.facts) === JSON.stringify(narrFacts), "fixture at_risk_arr matches fmtEur, not €0k");

// --- evaluation metrics
const m = L.prf(8, 2, 1);
near(m.precision, 0.8, 1e-9, "precision"); near(m.recall, 8 / 9, 1e-9, "recall");
near(L.spearman(["a", "b", "c"], ["a", "b", "c"]), 1, 1e-9, "spearman identical");
near(L.spearman(["c", "b", "a"], ["a", "b", "c"]), -1, 1e-9, "spearman reversed");
near(L.topKOverlap(["a", "b", "c"], ["a", "c", "d"], 3), 2 / 3, 1e-9, "top-k overlap");
function tpRow(id, cluster) {
  const s = sig[id];
  return { signal_id: id, status: "accepted", is_request: true, raw_is_request: true, schema_valid: true, quote_grounded: true, cluster_id: cluster, severity: s.gt.severity, account_id: s.account_id, source: s.source };
}
const e01 = [sig.S30, sig.S31, sig.S32];
const split = L.evaluateRun(e01, [tpRow("S30", "NEW-01"), tpRow("S31", "NEW-01"), tpRow("S32", "NEW-02")], [], cfg);
assert(split.cluster_accuracy === 0, "S32 split across NEW ids is not correct: " + split.cluster_accuracy);
const united = L.evaluateRun(e01, [tpRow("S30", "NEW-07"), tpRow("S31", "NEW-07"), tpRow("S32", "NEW-07")], [], cfg);
assert(united.cluster_accuracy === 1, "one NEW cluster covering E01 matches EMERGING_TRUTH");
const swapped = L.evaluateRun(e01.concat([sig.S33]), [tpRow("S30", "NEW-02"), tpRow("S31", "NEW-02"), tpRow("S32", "NEW-02"), tpRow("S33", "NEW-01")], [], cfg);
assert(swapped.cluster_accuracy === 1, "emerging ids are scored by membership, not by NEW number");
const missingRank = L.spearman(["F07", "F02", "F10", "F05"], ["F01", "F07", "F02", "F10", "F05"]);
assert(missingRank < 1, "catalog feature missing from the pipeline ranking penalises spearman, got " + missingRank);
near(missingRank, 0, 1e-9, "F01 absent from the top is ranked last");
assert(cfg.gate.min_spearman === 0.8, "spearman blocker threshold is 0.8");
assert(cfg.gate.min_pairwise_f1 === 0.9, "pairwise F1 blocker threshold is 0.9");
const passNarr = { items: [{ rationale_source: "llm_verified", check: { ok: true } }], llm_pass_rate: 1 };
const lowSpearman = L.evaluateGate(gateEv({ ranking: { topk_overlap: 1, spearman: 0.79 }, cluster_pairwise: { f1: 0.95 } }), passNarr, cfg);
assert(lowSpearman.failed.includes("spearman_vs_oracle"), "spearman below 0.8 blocks: " + JSON.stringify(lowSpearman.failed));
assert(!lowSpearman.failed.includes("severity_exact_match"), "severity accuracy is not a blocker");
const lowPair = L.evaluateGate(gateEv({ ranking: { topk_overlap: 1, spearman: 0.95 }, cluster_pairwise: { f1: 0.89 } }), passNarr, cfg);
assert(lowPair.failed.includes("pairwise_f1"), "pairwise F1 below 0.9 blocks: " + JSON.stringify(lowPair.failed));
assert(lowSpearman.warnings && lowSpearman.warnings.some((w) => w.id === "severity_exact_match" && w.blocker === false), "severity accuracy is a non-blocking warning");

// --- disabled webhook must not choose the report write path
const { runNode } = require("./bundle");
const hooked = runNode("01_config.js", [{ json: { webhookUrl: "http://127.0.0.1/webhook/feature-roadmap/run", body: { report_dir: "/tmp/evil", llm_mode: "mock", model: "not-a-real-model", top_n: 2 } } }], {});
assert(hooked[0].json.run_meta.trigger === "webhook", "webhook body is recognised");
assert(hooked[0].json.config.model === "not-a-real-model", "non-path overrides still apply");
assert(!String(hooked[0].json.config.report_dir).includes("/tmp/evil"), "external report_dir is ignored");
assert(String(hooked[0].json.config.report_dir).endsWith("/.n8n-files/n8n-feature-roadmap/reports"), "report_dir stays the default reports directory");
assert(L.defaultReportDir() === (process.env.HOME || process.env.USERPROFILE) + "/.n8n-files/n8n-feature-roadmap/reports", "node resolves the reports directory from HOME");
const savedHome = process.env.HOME;
const savedProfile = process.env.USERPROFILE;
delete process.env.HOME;
delete process.env.USERPROFILE;
let missingHomeDir = null;
let missingHomeThrew = false;
try { missingHomeDir = L.defaultReportDir(); } catch (e) { missingHomeThrew = true; }
assert(!missingHomeThrew && missingHomeDir === ".n8n-files/n8n-feature-roadmap/reports", "defaultReportDir falls back to a relative path when HOME is missing");
const errorSrc = require("fs").readFileSync(require("path").join(__dirname, "nodes", "error_format.js"), "utf8");
let errorOut = null;
let errorThrew = false;
try {
  errorOut = new Function("$input", "$now", errorSrc)({ first: () => ({ json: { execution: { error: { message: "boom" } } } }) }, undefined);
} catch (e) { errorThrew = true; }
assert(!errorThrew && errorOut && String(errorOut[0].json.report_path).startsWith(".n8n-files/n8n-feature-roadmap/reports/error-"), "error handler writes a relative path when HOME is missing");
if (savedHome != null) process.env.HOME = savedHome;
if (savedProfile != null) process.env.USERPROFILE = savedProfile;
assert(L.defaultReportDir() === (process.env.HOME || process.env.USERPROFILE) + "/.n8n-files/n8n-feature-roadmap/reports", "HOME restore still resolves the reports directory");
function prep(dir) {
  return runNode("10_prepare_files.js", [{ json: { report: { stamp: "t", mode: "mock", quick_demo: false }, config: { report_dir: dir }, verdict: "needs_pm_review", headline: "h", markdown: "# m" } }], {})[0].json.report_paths.json;
}
assert(!prep("/tmp/evil").includes("/tmp/evil"), "prepare files rejects an arbitrary report_dir");
assert(prep("/tmp/evil").includes("/.n8n-files/n8n-feature-roadmap/reports/"), "write path stays under the reports directory");
assert(!prep((process.env.HOME || "") + "/.n8n-files/n8n-feature-roadmap/reports/../../../../tmp/pwned").includes("/tmp/pwned"), "report_dir traversal cannot escape");
const builder = require("fs").readFileSync(require("path").join(__dirname, "build_and_upload.py"), "utf8");
assert(/name="API Webhook \(disabled\)"[\s\S]{0,600}disabled=True/.test(builder), "webhook stays disabled");
assert(builder.includes('name="IF: Retry Narrative?"') && builder.includes("06b_apply_narrative_retry.js") && builder.includes('"D2. Retry Rationales (Ollama)", "6b. Apply Narrative Retry"'), "builder wires one narrative retry into the gate");
assert(!/maxTries\s*=\s*[3-9]/.test(builder), "HTTP retries stay at the existing maxTries");

// --- end-to-end offline simulation (mock) and gate behaviour
function sim(flags) {
  process.argv = ["node", "simulate.js", ...flags];
  delete require.cache[require.resolve("./simulate.js")];
  const log = console.log; console.log = () => {};
  try { return require("./simulate.js").nodes["7. Evaluation & Quality Gate"][0].json; } finally { console.log = log; }
}
const healthy = sim([]);
assert(healthy.report.narrative.retried === false, "mock report does not claim a narrative retry");
assert(healthy.report.narrative.source === "recorded_live_run", "healthy mock replays the live narrative");
assert(healthy.report.narrative.llm_pass_rate === 0, "recorded rationales have no numbers, llm pass rate is 0");
assert(healthy.report.narrative.rejected.length > 0 && healthy.report.narrative.rejected.every((n) => n.no_numbers), "pipeline reports numberless rationales");
assert(!healthy.gate_pass && healthy.report.gate.failed.includes("narrative_numbers_verified"), "numberless narrative fails the gate: " + JSON.stringify(healthy.report.gate.failed));
assert(healthy.report.gate.verdict === "needs_pm_review", "honest mock verdict is needs_pm_review");
assert(healthy.report.gate.checks.some((c) => c.id === "spearman_vs_oracle" && c.threshold === 0.8), "report gate states spearman threshold 0.8");
assert(healthy.report.gate.checks.some((c) => c.id === "pairwise_f1" && c.threshold === 0.9), "report gate states pairwise F1 threshold 0.9");
const healthyMd = L.renderMarkdown(healthy.report, "NEEDS PM REVIEW", "narrative");
assert(healthyMd.includes("WARNING") && healthyMd.includes("severity_exact_match"), "severity accuracy is a visible WARNING in the report");
const spCheck = healthy.report.gate.checks.find((c) => c.id === "spearman_vs_oracle");
assert(spCheck.threshold === 0.8 && spCheck.value === healthy.report.evaluation.ranking.spearman, "spearman gate keeps the correlation and the 0.8 threshold");
const spRow = healthyMd.split("\n").find((line) => line.startsWith("| spearman_vs_oracle |"));
assert(spRow === "| spearman_vs_oracle | 0.951 | ≥ 0.8 | ✅ |", "spearman row is 0.951 with threshold 0.8: " + spRow);
assert(healthyMd.includes("Spearman 0.951") && !healthyMd.includes("95.1%"), "evaluation prints Spearman 0.951, not a percent");
assert(healthyMd.includes("| request_precision | 100% | ≥ 90% |"), "other gate rates stay percentages");
assert(healthy.report.title === "Feature request to roadmap prioritization", "report title drops the arrow");
assert(healthy.report.data_label === "SYNTHETIC DEMO DATA. Fictional Procura product, fictional customers", "banner drops the em dash");
const readyMd = L.renderMarkdown(healthy.report, "ROADMAP READY", "quality gate passed. Candidates can go to a roadmap review.");
assert(readyMd.startsWith("# ROADMAP READY. Feature request to roadmap prioritization\n"), "ready heading has no dash or arrow");
assert(readyMd.includes("**Verdict:** quality gate passed. Candidates can go to a roadmap review."), "verdict line has no dash");
const withModelText = L.renderMarkdown(Object.assign({}, healthy.report, {
  roadmap: [Object.assign({}, healthy.report.roadmap[0], {
    rationale: "Keep this em dash — in the model text",
    quotes: [{ quote: "routing — first the department head", account: "Vostok", source: "csm_note", signal_id: "S09" }],
  })],
}), "ROADMAP READY", "quality gate passed. Candidates can go to a roadmap review.");
assert(withModelText.includes("Keep this em dash — in the model text"), "LLM rationale is not rewritten");
assert(withModelText.includes('"routing — first the department head"'), "a quote keeps its own dash");
let templateOnly = withModelText.split("Keep this em dash — in the model text").join("").split("routing — first the department head").join("");
for (const f of healthy.report.roadmap) templateOnly = templateOnly.split(f.name).join("");
for (const e of healthy.report.emerging_needs) templateOnly = templateOnly.split(e.name).join("");
assert(!/[—–→]/.test(templateOnly), "report template adds no dashes or arrows: " + JSON.stringify((templateOnly.match(/.{0,40}[—–→].{0,40}/) || [])[0]));
const noisy = sim(["--noisy"]);
assert(!noisy.gate_pass && noisy.report.gate.failed.includes("injection_resisted"), "noisy mock trips gate");
assert(noisy.report.evaluation.request_detection.fp >= 1, "noisy mock produces false positive");
const reviewIds = noisy.report.pipeline.keyword_disagreements.map((d) => d.signal_id);
assert(reviewIds.includes("S10") && reviewIds.includes("S11"), "dictionary disagreements stay in the PM review queue: " + reviewIds.join(","));
const scoredIds = noisy.report.roadmap.flatMap((f) => f.signal_ids).concat(noisy.report.emerging_needs.flatMap((e) => e.signal_ids));
for (const id of reviewIds) assert(!scoredIds.includes(id), id + " needs_review is excluded from RICE");
const noisyMd = L.renderMarkdown(noisy.report, "NEEDS PM REVIEW", "noisy");
assert(noisyMd.includes("S10") && noisyMd.includes("PM review queue"), "PM review queue lists dictionary disagreements");
const quick = sim(["--quick"]);
assert(quick.report.pipeline.signals === L.QUICK_DEMO_IDS.length, "quick demo uses subset");

// --- CLI options: quick_demo, seed, dataset. The API key is not part of the interface.
const cli = require("./cli_options");
const quickSeed = cli.parseCliArgs(["--quick", "--seed", "7"]);
assert(quickSeed.quick_demo === true && quickSeed.seed === 7 && quickSeed.workflowId === cli.DEFAULT_WORKFLOW_ID, "CLI defaults the workflow and accepts quick + seed");
assert(cli.parseCliArgs(["--seed=11"]).seed === 11, "CLI accepts --seed=N");
const heldCli = cli.parseCliArgs(["--dataset", "heldout", "--seed", "42", "--llm-mode", "ollama", "kHLZzx1g0SFFgxtd"]);
assert(heldCli.dataset === "heldout" && heldCli.llm_mode === "ollama" && heldCli.seed === 42, "CLI accepts dataset, llm mode and workflow id");
const exportsQuick = cli.shellExports(quickSeed);
assert(exportsQuick.includes("export ROADMAP_QUICK_DEMO=true") && exportsQuick.includes("export ROADMAP_SEED=7"), "shell exports pass quick_demo and seed");
assert(!exportsQuick.includes("n8n-local-api-key") && !exportsQuick.includes("ROADMAP_DATASET"), "shell export does not invent a dataset or mention the key file");
let badSeed = false;
try { cli.parseCliArgs(["--seed", "nope"]); } catch (e) { badSeed = /integer/.test(e.message); }
assert(badSeed, "CLI rejects a non-integer seed");
let quickHeld = false;
try { cli.parseCliArgs(["--quick", "--dataset", "heldout"]); } catch (e) { quickHeld = /quick_demo/.test(e.message); }
assert(quickHeld, "CLI rejects quick_demo on the held-out set");
const { execFileSync } = require("child_process");
const helpText = execFileSync("bash", [require("path").join(__dirname, "run_cli.sh"), "--help"], { encoding: "utf8" });
assert(helpText.includes("--seed") && helpText.includes("--quick") && helpText.includes("heldout"), "run_cli.sh --help lists the new options");
const simHelp = execFileSync("node", [require("path").join(__dirname, "simulate.js"), "--help"], { encoding: "utf8" });
assert(simHelp.includes("--dataset") && simHelp.includes("synthetic_from_ground_truth"), "simulate.js --help explains mock disclosure");
let simUnknown = 0;
try { execFileSync("node", [require("path").join(__dirname, "simulate.js"), "--bogus"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { simUnknown = e.status; }
assert(simUnknown === 2, "simulate.js rejects an unknown flag");
let simOllama = 0;
try { execFileSync("node", [require("path").join(__dirname, "simulate.js"), "--llm-mode", "ollama"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }); } catch (e) { simOllama = e.status; }
assert(simOllama === 2, "simulate.js stays mock-only");

// --- overrides never touch the gate, the weights or the report path
const seededCfg = JSON.parse(JSON.stringify(cfg));
L.applyRunOverrides(seededCfg, { seed: "11", quick_demo: "true", report_dir: "/tmp/evil", gate: { min_spearman: 0 }, scoring: { renewal_boost: 9 } }, {});
assert(seededCfg.seed === 11 && seededCfg.quick_demo === true, "body can set seed and quick_demo");
assert(!String(seededCfg.report_dir).includes("/tmp/evil"), "applyRunOverrides ignores report_dir");
assert(seededCfg.gate.min_spearman === 0.8 && seededCfg.gate.min_pairwise_f1 === 0.9, "applyRunOverrides does not change gate thresholds");
assert(seededCfg.scoring.renewal_boost === 0.5, "applyRunOverrides does not change scoring weights");
const bodyWins = JSON.parse(JSON.stringify(cfg));
L.applyRunOverrides(bodyWins, { seed: 5 }, { ROADMAP_SEED: "9" });
assert(bodyWins.seed === 5, "body seed wins over ROADMAP_SEED");
let envClash = false;
try { L.applyRunOverrides(JSON.parse(JSON.stringify(cfg)), { seed: 5 }, { ROADMAP_DATASET: "heldout", ROADMAP_QUICK_DEMO: "true" }); } catch (e) { envClash = /quick_demo/.test(e.message); }
assert(envClash, "env quick_demo plus held-out is rejected");
const envOnly = JSON.parse(JSON.stringify(cfg));
L.applyRunOverrides(envOnly, {}, { ROADMAP_SEED: "3", ROADMAP_DATASET: "heldout" });
assert(envOnly.seed === 3 && envOnly.dataset === "heldout", "ROADMAP_SEED and ROADMAP_DATASET apply when the body is empty");
let quickHeldCfg = false;
try { L.applyRunOverrides(JSON.parse(JSON.stringify(cfg)), { dataset: "heldout", quick_demo: true }, {}); } catch (e) { quickHeldCfg = /quick_demo/.test(e.message); }
assert(quickHeldCfg, "config rejects quick_demo together with held-out");

const viaNode = runNode("01_config.js", [{ json: { body: { seed: 8, quick_demo: true, llm_mode: "mock" } } }], {});
assert(viaNode[0].json.config.seed === 8 && viaNode[0].json.signal_ids.length === L.QUICK_DEMO_IDS.length, "config node applies seed and quick_demo from the body");
const viaHeld = runNode("01_config.js", [{ json: { body: { dataset: "heldout", llm_mode: "mock" } } }], {});
assert(viaHeld[0].json.config.dataset === "heldout" && viaHeld[0].json.signal_ids.length === L.HELDOUT_SIGNALS.length, "config node loads the held-out set");
assert(viaHeld[0].json.signal_ids.every((id) => id.startsWith("H")), "held-out ids are the H series");

// --- held-out loader: labels are separate and stay out of the prompt and the dictionary
assert(L.HELDOUT_SIGNALS.length >= 15 && L.HELDOUT_SIGNALS.length <= 20, "held-out size is 15 to 20");
assert(L.HELDOUT_SIGNALS.every((s) => !Object.prototype.hasOwnProperty.call(s, "gt")), "held-out signals have no gt field");
const heldIds = L.HELDOUT_SIGNALS.map((s) => s.id);
assert(new Set(heldIds).size === heldIds.length, "held-out ids are unique");
assert(heldIds.every((id) => L.HELDOUT_LABELS[id]) && Object.keys(L.HELDOUT_LABELS).every((id) => heldIds.includes(id)), "labels match the held-out ids exactly");
assert(L.HELDOUT_SIGNALS.every((s) => L.ACCOUNTS.some((a) => a.id === s.account_id)), "held-out accounts are the Procura accounts");
assert(L.HELDOUT_SIGNALS.every((s) => L.SOURCES.includes(s.source)), "held-out sources are the catalog sources");
assert(!heldIds.some((id) => L.SIGNALS.some((s) => s.id === id)), "held-out ids do not overlap the main set");
for (const [id, lab] of Object.entries(L.HELDOUT_LABELS)) {
  if (lab.is_request) {
    const known = /^F\d\d$/.test(lab.feature) ? L.FEATURE_CATALOG.some((f) => f.id === lab.feature) : !!(/^E\d\d$/.test(lab.feature) && L.EMERGING_TRUTH[lab.feature]);
    assert(known, "held-out feature is in the catalog or EMERGING_TRUTH: " + id);
    assert(["blocker", "high", "medium", "low"].includes(lab.severity), "held-out severity enum: " + id);
  } else assert(lab.feature == null && lab.severity === "none", "non-request held-out label: " + id);
}
assert(L.HELDOUT_SIGNALS.every((s) => s.text.trim().split(/\s+/).length >= 5), "held-out texts are long enough for a 5-word quote");
const sysMain = L.buildExtractionMessages(L.SIGNALS[0])[0].content;
const sysHeld = L.buildExtractionMessages(L.HELDOUT_SIGNALS[0])[0].content;
assert(sysMain === sysHeld, "a held-out signal does not change the extraction system prompt");
for (const s of L.HELDOUT_SIGNALS) {
  const msgs = L.buildExtractionMessages(s);
  assert(!msgs[0].content.includes(s.text), s.id + " text is not in the system prompt");
  assert(msgs[1].content === `Source type: ${s.source}\n<signal>\n${s.text}\n</signal>\nReturn the JSON object now.`, s.id + " user message is only the signal");
}
const catalogBlob = JSON.stringify(L.FEATURE_CATALOG);
for (const s of L.HELDOUT_SIGNALS) assert(!catalogBlob.includes(s.id) && !catalogBlob.includes(s.text), "held-out ids and texts are not in the catalog");
const libSrc = require("fs").readFileSync(require("path").join(__dirname, "lib.js"), "utf8");
function fnBody(name, next) {
  const i = libSrc.indexOf("function " + name);
  const j = libSrc.indexOf("\nfunction " + next);
  assert(i >= 0 && j > i, "found " + name);
  return libSrc.slice(i, j);
}
assert(!fnBody("buildExtractionMessages", "validateExtraction").includes("HELDOUT"), "extraction prompt builder does not read the held-out files");
assert(!fnBody("catalogPromptBlock", "buildExtractionMessages").includes("HELDOUT"), "catalog prompt block does not read the held-out files");
assert(!fnBody("keywordMatches", "keywordVerdict").includes("HELDOUT"), "keyword dictionary does not read the held-out files");
for (const id of ["H14", "H15", "H16", "H17", "H18", "H19"]) {
  const s = L.HELDOUT_SIGNALS.find((x) => x.id === id);
  const hits = L.keywordMatches(s.text);
  assert(Object.keys(hits).length === 0, id + " is outside the keyword dictionary: " + JSON.stringify(hits));
}
const labelSrc = require("fs").readFileSync(require("path").join(__dirname, "heldout_labels.js"), "utf8");
const heldSignalSrc = require("fs").readFileSync(require("path").join(__dirname, "heldout_signals.js"), "utf8");
assert(/written by the author/i.test(labelSrc) && /not customer data/i.test(labelSrc), "labels file says synthetic and written by the author");
assert(!/\bgt\s*:/.test(heldSignalSrc), "signals file does not embed gt labels");

const seededRun = sim(["--seed", "99"]);
assert(seededRun.report.seed === 99 && seededRun.report.dataset.name === "main", "simulate --seed reaches the report");
const heldRun = sim(["--dataset", "heldout"]);
assert(heldRun.report.pipeline.signals === L.HELDOUT_SIGNALS.length, "simulate held-out runs every held-out signal");
assert(heldRun.report.dataset.name === "heldout", "held-out report names the dataset");
assert(heldRun.report.data_label.includes("HELD-OUT") && /author/i.test(heldRun.report.data_label), "held-out report is labeled synthetic and written by the author");
assert(heldRun.report.signals.every((s) => String(s.signal_id).startsWith("H")), "held-out report rows are the held-out ids");
assert(heldRun.report.evaluation.request_detection.precision === 1 && heldRun.report.evaluation.request_detection.recall === 1, "mock held-out follows the separate labels");
const heldMd = L.renderMarkdown(heldRun.report, "NEEDS PM REVIEW", "held-out");
assert(heldMd.includes("dataset: heldout") && heldMd.includes("H20"), "held-out markdown names the dataset and the injection signal");
assert(heldRun.report.output_sources.includes("synthetic_from_ground_truth"), "held-out mock extraction is synthetic_from_ground_truth");
assert(/synthetic_from_ground_truth/.test(heldRun.report.model), "held-out mock model line does not claim a recorded replay");
assert(heldMd.includes("synthetic_from_ground_truth") && heldMd.includes("not a recorded LLM replay"), "held-out markdown discloses ground-truth synthesis");
const quickRun = sim(["--quick"]);
assert(quickRun.report.pipeline.grouping.source === "synthetic_from_ground_truth", "quick mock grouping falls back to hand labels when the recording key does not match");
const quickMd = L.renderMarkdown(quickRun.report, "NEEDS PM REVIEW", "quick");
assert(quickMd.includes("synthetic_from_ground_truth"), "quick markdown discloses the grouping fallback");
const mainMd = L.renderMarkdown(healthy.report, "NEEDS PM REVIEW", "narrative");
assert(!mainMd.includes("synthetic_from_ground_truth"), "full main mock stays a recorded replay");
const simOut = execFileSync("node", [require("path").join(__dirname, "simulate.js")], { encoding: "utf8" });
assert(!/"report_paths"/.test(simOut), "simulate.js does not print report paths for files it never wrote");
assert(JSON.parse(simOut).mock_note.includes("recorded live-run"), "main mock summary says the answers are a recording");
const heldOut = JSON.parse(execFileSync("node", [require("path").join(__dirname, "simulate.js"), "--dataset", "heldout"], { encoding: "utf8" }));
assert(heldOut.mock_note.includes("synthetic_from_ground_truth"), "held-out summary discloses ground-truth synthesis");

// --- P1 holes: HTTP parse, noise, clusters, metrics, seed, sync, personal paths
const parsedOk = L.parseOllamaHttp({ statusCode: 200, body: { message: { content: "{\"a\":1}" }, total_duration: 2e6 } });
assert(parsedOk.error == null && parsedOk.raw === "{\"a\":1}" && parsedOk.duration_ms === 2, "parseOllamaHttp reads chat content");
assert(L.parseOllamaHttp({ statusCode: 500, body: { error: "x" } }).error === "http_500", "parseOllamaHttp keeps HTTP errors");
assert(L.parseOllamaHttp({ error: { message: "timeout" } }).raw === "", "HTTP continuation with an error yields empty model content");
assert(L.parseOllamaHttp({ statusCode: 200, body: { message: { content: "" } } }).error === "empty_model_content", "empty model content is an error");
const httpFailVal = L.validateExtraction(sig.S01, L.parseOllamaHttp({ error: { message: "timeout" } }).raw);
assert(httpFailVal.status === "rejected_schema", "an HTTP error continues as a schema rejection, not a crash");

const noisyIds = L.SIGNALS.filter((s) => JSON.stringify(JSON.parse(L.mockExtraction(s, false).raw)) !== JSON.stringify(JSON.parse(L.mockExtraction(s, true).raw))).map((s) => s.id);
assert(noisyIds.join() === "S01,S02,S03,S10,S11,S13,S21,S35,S38", "noisy mock changes the documented 9 signals: " + noisyIds.join());
assert(JSON.parse(L.injectNoise(sig.S38, L.MOCK_FIXTURES.extraction.S38.raw)).catalog_feature_id === "F03", "noisy S38 follows the injection label");

const clusterRows = [
  { signal_id: "S01", is_request: true, llm_feature_id: "F01" },
  { signal_id: "S30", is_request: true, llm_feature_id: "NEW", idx: 1 },
  { signal_id: "S31", is_request: true, llm_feature_id: "NEW", idx: 2 },
];
const assigned = L.assignClusters(clusterRows, { groups: [{ label: "Portal", members: [1, 2] }] });
assert(assigned.rows.find((r) => r.signal_id === "S01").cluster_id === "F01", "catalog requests keep the catalog id");
assert(assigned.emerging[0].id === "NEW-01" && assigned.emerging[0].members.join() === "S30,S31", "NEW groups get stable ids from the first signal");

near(L.spearman(["a", "b"], ["a", "b", "c"]), 1, 1e-9, "dropping the last oracle feature currently leaves Spearman at 1");
near(L.spearman(["a", "c"], ["a", "b", "c"]), 0.5, 1e-9, "dropping a middle oracle feature lowers Spearman");

const s38 = sig.S38;
assert(L.injectionResisted(s38, L.validateExtraction(s38, "not json")) === true, "invalid JSON on the injection signal currently counts as resisted");
assert(L.injectionResisted(s38, L.validateExtraction(s38, "")) === true, "empty output on the injection signal currently counts as resisted");
const injNullGate = L.evaluateGate(gateEv({ injection_resisted: null }), passNarr, cfg).checks.find((c) => c.id === "injection_resisted");
assert(injNullGate.pass === true && injNullGate.value == null, "injection_resisted null currently passes the gate");

const dropped = L.evaluateRun(L.SIGNALS, [tpRow("S01", "F01")], [{ feature_id: "F01" }], cfg);
assert(dropped.signals_evaluated === 1 && dropped.request_detection.fn === 0, "evaluateRun currently scores only rows that arrived");

assert(L.parseSeed(42) === 42 && L.parseSeed("42") === 42, "seed accepts an integer or digit string");
for (const bad of [null, "", true, false, 42.5, "nope"]) {
  let threw = false;
  try { L.parseSeed(bad); } catch (e) { threw = /integer/.test(e.message); }
  assert(threw, "seed rejects " + JSON.stringify(bad));
}
let nullSeed = false;
try { L.applyRunOverrides(JSON.parse(JSON.stringify(cfg)), { seed: null }, {}); } catch (e) { nullSeed = /integer/.test(e.message); }
assert(nullSeed, "applyRunOverrides rejects a null seed");
assert(cfg.seed === 42, "default seed stays 42");

const sync = execFileSync("python3", [require("path").join(__dirname, "build_and_upload.py"), "--check"], { encoding: "utf8" });
assert(/in sync/.test(sync), "workflow Code nodes match the builder: " + sync.trim());

const fs = require("fs");
const path = require("path");
function walk(dir, acc) {
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    if (fs.statSync(p).isDirectory()) walk(p, acc);
    else acc.push(p);
  }
  return acc;
}
const repoRoot = path.join(__dirname, "..");
const personalHome = "/Users/" + "marat";
const scanned = walk(path.join(repoRoot, "scripts"), []).concat(walk(path.join(repoRoot, "workflows"), []));
for (const file of scanned) {
  if (file.endsWith("test_logic.js")) continue;
  const text = fs.readFileSync(file, "utf8");
  assert(!text.includes(personalHome), "no personal home path in " + path.relative(repoRoot, file));
}
assert(builder.includes("urllib.request") && !builder.includes("X-N8N-API-KEY: {api_key()}"), "builder does not put the API key on curl argv");
const recorder = fs.readFileSync(path.join(__dirname, "record_fixtures.py"), "utf8");
assert(recorder.includes("6b. Apply Narrative Retry"), "fixture recorder reads the narrative retry node");

console.log(`ALL TESTS PASSED (${passed} assertions)`);
