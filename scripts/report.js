// Markdown rendering for the roadmap report (shared by both gate branches).
function pctStr(x) { return x == null ? "n/a" : (Math.round(x * 1000) / 10) + "%"; }
function num(x, d) { return x == null ? "n/a" : String(round(x, d == null ? 2 : d)); }
// Spearman is a correlation in [-1, 1]. Other gate rates are shares and stay percentages.
function corrStr(x) { return x == null ? "n/a" : String(round(x, 3)); }
function gateNumber(id, x) { return id === "spearman_vs_oracle" ? corrStr(x) : pctStr(x); }
function mdEscape(s) { return String(s == null ? "" : s).replace(/\|/g, "\\|").replace(/\n/g, " "); }

function renderMarkdown(report, verdictTitle, verdictText) {
  const L = [];
  const ev = report.evaluation;
  L.push(`# ${verdictTitle}. ${report.title}`, "");
  L.push(`> **${report.data_label}.** These figures are the pipeline result on synthetic data, not real analytics.`, "");
  L.push(`**Verdict:** ${verdictText}`, "");
  L.push(`- Time: ${report.generated_at}`);
  L.push(`- Mode: **${report.mode}** (${report.mode_reason})${report.mock ? ". MOCK: model answers are not live" : ""}; answer sources: ${report.output_sources.join(", ")}`);
  const groupingSource = report.pipeline && report.pipeline.grouping ? report.pipeline.grouping.source : null;
  if ((report.output_sources || []).includes("synthetic_from_ground_truth") || groupingSource === "synthetic_from_ground_truth") {
    L.push("- MOCK disclosure: some answers are synthetic_from_ground_truth, built from hand labels. They are not a recorded LLM replay.");
  }
  if (report.simulate_noisy_extraction) L.push(`- ⚠️ simulate_noisy_extraction=true: some answers are intentionally corrupted to demonstrate the gate`);
  const datasetName = report.dataset && report.dataset.name ? report.dataset.name : "main";
  L.push(`- Model: ${report.model}; seed: ${report.seed == null ? "n/a" : report.seed}; dataset: ${datasetName}`);
  L.push(`- Signals: ${report.pipeline.signals}${report.quick_demo ? " (quick_demo)" : ""}; accepted: ${report.pipeline.accepted}; accepted feature requests: ${report.pipeline.accepted_requests}`);
  L.push(`- Renewal as-of date: ${report.as_of_date}; runtime: ${report.runtime_s} s; extraction LLM calls: ${report.llm_latency.calls}, P50 ${report.llm_latency.p50_ms} ms, P95 ${report.llm_latency.p95_ms} ms`);
  L.push("");
  L.push("## Quality gate", "", "| Check | Value | Threshold | OK |", "|---|---:|---:|:---:|");
  for (const c of report.gate.checks) {
    const v = typeof c.value === "number" ? gateNumber(c.id, c.value) : String(c.value);
    const t = typeof c.threshold === "number" ? "≥ " + gateNumber(c.id, c.threshold) : String(c.threshold);
    L.push(`| ${c.id} | ${v} | ${t} | ${c.pass ? "✅" : "❌"} |`);
  }
  const warnings = report.gate.warnings || [];
  if (warnings.length) {
    L.push("");
    for (const w of warnings) {
      const v = typeof w.value === "number" ? pctStr(w.value) : String(w.value);
      L.push(`- ⚠️ WARNING ${w.id}: ${v} (does not block the verdict)`);
    }
  }
  L.push("");
  L.push(`## Top-${report.roadmap.length} roadmap candidates`, "");
  L.push("RICE = Reach × Impact × Confidence / Effort. Reach = unique accounts; Impact = mean across accounts of (ARR / mean ARR) × severity × risk boost; Confidence = volume and source diversity × source credibility; Effort = PM estimate (person-weeks).", "");
  L.push("| # | Feature | Reach | ARR | At risk | Impact | Conf | Effort, weeks | RICE |", "|---:|---|---:|---:|---:|---:|---:|---:|---:|");
  for (const f of report.roadmap) {
    L.push(`| ${f.rank} | ${f.feature_id} ${mdEscape(f.name)} | ${f.reach_accounts} | ${fmtEur(f.requested_arr_eur)} | ${f.at_risk_accounts} (${fmtEur(f.at_risk_arr_eur)}) | ${num(f.impact)} | ${num(f.confidence)} | ${f.effort_weeks} | **${num(f.rice_score)}** |`);
  }
  L.push("");
  for (const f of report.roadmap) {
    L.push(`### ${f.rank}. ${f.name} (${f.feature_id})`);
    const rejectedNarr = (report.narrative.rejected || []).find((n) => n.feature_id === f.feature_id);
    const narrNote = f.rationale_source === "llm_verified"
      ? "LLM text, every number checked against the calculation"
      : rejectedNarr && rejectedNarr.no_numbers
        ? "no numbers to verify"
        : "template: LLM text failed the number check or is missing";
    L.push(`${f.rationale || ""} _(${narrNote})_`);
    L.push(`- Accounts: ${f.accounts.map((a) => `${a.name} (${fmtEur(a.arr_eur)}, ${a.severity}${a.risk.renewal_soon ? ", renewal in " + a.risk.days_to_renewal + " days" : ""}${a.risk.churn_risk ? ", churn-risk" : ""})`).join("; ")}`);
    L.push(`- Signals: ${f.signal_ids.join(", ")}; sources: ${f.confidence_detail.sources.join(", ")}`);
    for (const q of f.quotes.slice(0, 3)) L.push(`  - "${mdEscape(q.quote)}" (${q.account}, ${q.source}, ${q.signal_id})`);
    L.push("");
  }
  if (report.below_cutoff.length) {
    L.push("**Below the cutoff:** " + report.below_cutoff.map((f) => `${f.rank}. ${f.name} (${num(f.rice_score)})`).join("; "), "");
  }
  L.push("## New needs outside the catalog", "");
  if (!report.emerging_needs.length) L.push("None.");
  for (const e of report.emerging_needs) {
    L.push(`- **${e.feature_id} ${mdEscape(e.name)}**: ${e.reach_accounts} account(s), ${fmtEur(e.requested_arr_eur)} ARR, at risk ${e.at_risk_accounts}; signals ${e.signal_ids.join(", ")}. RICE is not computed until there is an effort estimate.`);
  }
  L.push("", `Grouping: ${report.pipeline.grouping.method} (${report.pipeline.grouping.source}, ${report.pipeline.grouping.reason}).`, "");
  L.push("## Quality evaluation (against the hidden labels)", "");
  const rd = ev.request_detection;
  L.push(`- Feature-request detection: precision ${pctStr(rd.precision)}, recall ${pctStr(rd.recall)}, F1 ${pctStr(rd.f1)} (TP ${rd.tp}, FP ${rd.fp}, FN ${rd.fn})`);
  L.push(`- Valid schema: ${pctStr(ev.schema_valid_rate)}; quotes verbatim from the source: ${pctStr(ev.quote_grounding_rate)}`);
  L.push(`- Feature-link accuracy: ${pctStr(ev.cluster_accuracy)}; pairwise clustering F1: ${pctStr(ev.cluster_pairwise.f1)}`);
  L.push(`- ⚠️ WARNING severity_exact_match: ${pctStr(ev.severity_exact_match)} (does not block the gate; severity is part of Impact)`);
  const injIds = (report.signals || []).filter((s) => s && s.injection_resisted != null).map((s) => s.signal_id);
  L.push(`- Prompt injection${injIds.length ? " (" + injIds.join(", ") + ")" : ""} resisted: ${ev.injection_resisted == null ? "n/a" : ev.injection_resisted ? "yes" : "NO"}`);
  L.push(`- Ranking vs oracle (the same scoring on the reference labels): top-${ev.ranking.k} overlap ${pctStr(ev.ranking.topk_overlap)}, Spearman ${corrStr(ev.ranking.spearman)}`);
  L.push(`  - pipeline order: ${ev.ranking.predicted_order.join(", ")}`);
  L.push(`  - oracle order: ${ev.ranking.oracle_order.join(", ")}`);
  L.push(`- Keyword cross-check: agreement ${pctStr(report.pipeline.keyword_agreement_rate)}; disagreements in review: ${report.pipeline.keyword_disagreements.length}`);
  const retryNote = report.narrative && report.narrative.retried ? ", one retry" : "";
  L.push(`- Narrative: source ${report.narrative.source}, passed the number check ${pctStr(report.narrative.llm_pass_rate)}${retryNote}, replaced by a template ${report.narrative.fallbacks}`);
  L.push("");
  L.push("## PM review queue", "");
  const review = [];
  for (const r of report.pipeline.rejected) review.push(`- ${r.signal_id}: ${r.status}. ${r.failed.join("; ")}`);
  for (const d of report.pipeline.keyword_disagreements) review.push(`- ${d.signal_id}: LLM ${d.llm}, dictionary ${d.keywords} ${JSON.stringify(d.matches)}`);
  for (const n of report.narrative.rejected) {
    if (n.llm_rationale == null) continue;
    if (n.no_numbers) review.push(`- narrative ${n.feature_id}: no numbers to verify, so the template was used`);
    else review.push(`- narrative ${n.feature_id}: LLM text rejected, unverified numbers ${JSON.stringify(n.unverified_numbers)}, so the template was used`);
  }
  L.push(review.length ? review.join("\n") : "Empty.");
  L.push("", "## Signals", "", "| Signal | Source | Status | Request | LLM id | Cluster | Severity | ms |", "|---|---|---|:---:|---|---|---|---:|");
  for (const s of report.signals) L.push(`| ${s.signal_id} | ${s.source} | ${s.status} | ${s.is_request == null ? "?" : s.is_request ? "yes" : "no"} | ${s.llm_feature_id || ""} | ${s.cluster_id || ""} | ${s.severity || ""} | ${s.duration_ms == null ? "" : s.duration_ms} |`);
  L.push("");
  return L.join("\n");
}
module.exports = { renderMarkdown, pctStr };
