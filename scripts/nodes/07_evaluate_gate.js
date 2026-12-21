// 7. Evaluation & Quality Gate — comparison with ground truth (precision/recall, clusters, ranking vs oracle) and the decision.
const cfgNode = $("1. Config & Synthetic Dataset").first().json;
const cfg = cfgNode.config;
const st = $input.first().json;
const pool = cfg.dataset === "heldout" ? HELDOUT_SIGNALS : SIGNALS;
const runSignals = pool.filter((s) => cfgNode.signal_ids.includes(s.id));
const ev = evaluateRun(runSignals, st.rows, st.scored.ranked, cfg);
const gate = evaluateGate(ev, st.narrative, cfg);
const durations = st.rows.map((r) => r.duration_ms).filter((d) => typeof d === "number" && d > 0);
const mode = st.rows[0] ? st.rows[0].mode : "unknown";
const outputSources = Array.from(new Set(st.rows.map((r) => r.output_source)));
const n = typeof $now !== "undefined" ? $now.setZone("Europe/Rome") : null;
const report = {
  title: "Feature request to roadmap prioritization",
  data_label: cfg.dataset === "heldout"
    ? "SYNTHETIC HELD-OUT. Fictional Procura signals written by the author of this repository, not customer data"
    : DATASET_META.label,
  generated_at: n ? n.toFormat("yyyy-MM-dd'T'HH:mm:ss") + " Europe/Rome" : new Date().toISOString(),
  stamp: n ? n.toFormat("yyyyMMdd-HHmmss") : String(Date.now()),
  mode, mode_reason: st.rows[0] && st.rows[0].mode_reason,
  mock: mode !== "ollama", output_sources: outputSources,
  simulate_noisy_extraction: cfg.simulate_noisy_extraction,
  model: mode === "ollama" ? cfg.model
    : (outputSources.includes("synthetic_from_ground_truth") && !outputSources.includes("recorded_live_run")
      ? "synthetic_from_ground_truth (hand labels, not a recorded LLM replay)"
      : (typeof MOCK_FIXTURES !== "undefined" && MOCK_FIXTURES.model ? "replay of " + MOCK_FIXTURES.model + " (" + MOCK_FIXTURES.recorded_at + ")" : "synthetic")),
  quick_demo: cfg.quick_demo,
  seed: cfg.seed,
  as_of_date: cfg.as_of_date,
  runtime_s: Math.round((Date.now() - cfgNode.run_meta.started_at_ms) / 1000),
  llm_latency: { calls: durations.length, p50_ms: Math.round(percentile(durations, 50) || 0), p95_ms: Math.round(percentile(durations, 95) || 0),
    grouping_ms: st.grouping.duration_ms ? Math.round(st.grouping.duration_ms) : null, narrative_ms: st.narrative.duration_ms ? Math.round(st.narrative.duration_ms) : null },
  dataset: cfgNode.dataset,
  config: { scoring: cfg.scoring, gate: cfg.gate, top_n: cfg.top_n },
  pipeline: {
    signals: st.rows.length,
    accepted: st.rows.filter((r) => r.status === "accepted").length,
    accepted_requests: st.rows.filter((r) => r.status === "accepted" && r.is_request).length,
    rejected: st.rows.filter((r) => r.status !== "accepted").map((r) => ({ signal_id: r.signal_id, status: r.status, failed: r.checks.filter((c) => !c.pass).map((c) => c.id + ":" + c.detail) })),
    keyword_disagreements: st.rows.filter((r) => r.keyword_check && r.keyword_check.needs_review).map((r) => ({ signal_id: r.signal_id, llm: r.llm_feature_id, keywords: r.keyword_check.keyword_top, matches: r.keyword_check.matches })),
    keyword_agreement_rate: (() => { const k = st.rows.filter((r) => r.keyword_check); const a = k.filter((r) => /^agree/.test(r.keyword_check.verdict)); return k.length ? a.length / k.length : null; })(),
    grouping: { method: st.grouping.method, source: st.grouping.source, reason: st.grouping.reason },
  },
  roadmap: st.scored.ranked.slice(0, cfg.top_n).map((f) => ({ ...f, rationale: (st.narrative.items.find((i) => i.feature_id === f.feature_id) || {}).rationale, rationale_source: (st.narrative.items.find((i) => i.feature_id === f.feature_id) || {}).rationale_source })),
  below_cutoff: st.scored.ranked.slice(cfg.top_n).map((f) => ({ feature_id: f.feature_id, name: f.name, rank: f.rank, rice_score: f.rice_score })),
  emerging_needs: st.scored.unsized,
  narrative: { source: st.narrative.source, llm_pass_rate: st.narrative.llm_pass_rate, fallbacks: st.narrative.fallbacks, json_valid: st.narrative.json_valid, retried: !!st.narrative.retried,
    rejected: st.narrative.items.filter((i) => i.rationale_source === "template_fallback").map((i) => ({ feature_id: i.feature_id, llm_rationale: i.llm_rationale, unverified_numbers: i.check.unverified_numbers, no_numbers: !!i.check.no_numbers })) },
  evaluation: ev,
  gate,
  signals: st.rows.map((r) => ({ signal_id: r.signal_id, account_id: r.account_id, source: r.source, status: r.status, is_request: r.is_request, llm_feature_id: r.llm_feature_id, cluster_id: r.cluster_id, severity: r.severity, need: r.need, quote: r.quote, duration_ms: r.duration_ms ? Math.round(r.duration_ms) : null, output_source: r.output_source, injection_resisted: r.injection_resisted, raw_output: r.raw_output })),
};
return [{ json: { report, gate_pass: gate.pass, config: cfg } }];
