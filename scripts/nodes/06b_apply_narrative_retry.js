// 6b. Apply Narrative Retry — second draft, same number check. There is no third call.
const cfg = $("1. Config & Synthetic Dataset").first().json.config;
const st = $("6. Verify Narrative Numbers").first().json;
const http = parseOllamaHttp($input.first().json);
const merged = applyNarrativeRetry(st.narrative, http.raw, st.scored.ranked, cfg.top_n);
const duration = (st.narrative.duration_ms || 0) + (http.duration_ms || 0);
return [{ json: {
  ...st,
  need_narrative_retry: false,
  narrative: {
    ...merged,
    source: st.narrative.source,
    duration_ms: duration || null,
    http_error: http.error || st.narrative.http_error,
    raw: st.narrative.raw,
    retry_raw: http.raw,
    retry_http_error: http.error,
  },
} }];
