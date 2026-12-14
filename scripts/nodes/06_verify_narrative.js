// 6. Verify Narrative Numbers — every number in the LLM text must match the computed data.
// A live miss asks for one retry. The retry uses the same check. Mock does not retry.
const cfg = $("1. Config & Synthetic Dataset").first().json.config;
const st = $("5. Clusters + RICE Scoring").first().json;
let raw = null, source = "none", duration_ms = null, http_error = null;
if (st.need_live_narrative) {
  const r = parseOllamaHttp($input.first().json);
  raw = r.raw; duration_ms = r.duration_ms; http_error = r.error; source = "live_ollama";
} else if (st.narrative_mock) { raw = st.narrative_mock.raw; source = st.narrative_mock.source; }
const narrative = applyNarrative(raw, st.scored.ranked, cfg.top_n);
const need_narrative_retry = !!(st.need_live_narrative && narrative.items.some((i) => i.rationale_source !== "llm_verified"));
const factsList = (st.facts && st.facts.length) ? st.facts : st.scored.ranked.slice(0, cfg.top_n).map(narrativeFacts);
const retryMessages = need_narrative_retry ? buildNarrativeRetryMessages(factsList, narrative) : null;
const narrative_retry_request = retryMessages ? ollamaRequest(cfg, retryMessages, 1200) : null;
return [{ json: {
  ...st,
  need_narrative_retry,
  narrative_retry_request,
  narrative: { ...narrative, source, duration_ms, http_error, raw, retried: false },
} }];
