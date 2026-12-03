// 5. Clusters + RICE Scoring — deterministic merge into features and scoring in code (no LLM in the formula).
const cfg = $("1. Config & Synthetic Dataset").first().json.config;
const st = $("4. Keyword Cross-check & Grouping Request").first().json;
const items = st.new_items;
let groupingRaw = null, grouping_source = "none_needed", grouping_duration_ms = null, http_error = null;
if (items.length) {
  if (st.need_live_grouping) {
    const r = parseOllamaHttp($input.first().json);
    groupingRaw = r.raw; grouping_duration_ms = r.duration_ms; http_error = r.error; grouping_source = "live_ollama";
  } else { groupingRaw = st.grouping_mock.raw; grouping_source = st.grouping_mock.source; }
}
let grouping = { ok: true, reason: "no_new_items", groups: [] };
let grouping_method = "none";
if (items.length) {
  grouping = validateGrouping(groupingRaw, items);
  grouping_method = grouping.ok ? "llm_grouping_validated_partition" : "lexical_fallback";
  if (!grouping.ok) grouping = { ok: false, reason: grouping.reason, groups: lexicalGroups(items, 0.2) };
}
const accepted = st.rows.filter((r) => r.status === "accepted" && r.is_request).map((r) => ({ ...r, idx: (items.find((x) => x.signal_id === r.signal_id) || {}).idx }));
const assigned = assignClusters(accepted, grouping);
const clusterOf = Object.fromEntries(assigned.rows.map((r) => [r.signal_id, r.cluster_id]));
const rows = st.rows.map((r) => ({ ...r, cluster_id: clusterOf[r.signal_id] || null }));
const scoringRows = assigned.rows.filter((r) => !(r.keyword_check && r.keyword_check.needs_review)).map((r) => ({ signal_id: r.signal_id, account_id: r.account_id, source: r.source, cluster_id: r.cluster_id, severity: r.severity, quote: r.quote }));
const scored = scoreFeatures(scoringRows, cfg);
for (const u of scored.unsized) {
  const e = assigned.emerging.find((x) => x.id === u.feature_id);
  u.name = e ? e.label : u.feature_id;
}
const top = scored.ranked.slice(0, cfg.top_n);
const facts = top.map(narrativeFacts);
const live = rows.length ? rows[0].use_live_llm : false;
const narrative_mock = live ? null : mockNarrative(facts);
return [{ json: {
  rows, emerging: assigned.emerging, grouping: { method: grouping_method, source: grouping_source, reason: grouping.reason, duration_ms: grouping_duration_ms, http_error, raw: groupingRaw },
  scored, facts, need_live_narrative: live && facts.length > 0,
  narrative_request: facts.length ? ollamaRequest(cfg, buildNarrativeMessages(facts), 1200) : null,
  narrative_mock,
} }];
