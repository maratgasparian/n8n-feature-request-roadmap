// 6. Verify Narrative Numbers — every number in the LLM text must match the computed data, otherwise a template.
const cfg = $("1. Config & Synthetic Dataset").first().json.config;
const st = $("5. Clusters + RICE Scoring").first().json;
let raw = null, source = "none", duration_ms = null, http_error = null;
if (st.need_live_narrative) {
  const r = parseOllamaHttp($input.first().json);
  raw = r.raw; duration_ms = r.duration_ms; http_error = r.error; source = "live_ollama";
} else if (st.narrative_mock) { raw = st.narrative_mock.raw; source = st.narrative_mock.source; }
const narrative = applyNarrative(raw, st.scored.ranked, cfg.top_n);
return [{ json: { ...st, narrative: { ...narrative, source, duration_ms, http_error, raw } } }];
