// 3. Validate Extraction — детерминированная проверка каждого ответа модели (JSON, схема, enum, цитата дословно из текста).
const items = $input.all();
const plan = (() => { try { return $("2. Build Extraction Plan").all(); } catch (e) { return []; } })();
const byIdSig = Object.fromEntries(SIGNALS.map((s) => [s.id, s]));
return items.map((it, i) => {
  const input = it.json || {};
  const p = (input.signal_id ? input : (plan[i] && plan[i].json)) || {};
  const s = byIdSig[p.signal_id];
  if (!s) throw new Error("Не удалось сопоставить ответ модели с сигналом (index " + i + ")");
  let raw, duration_ms, http_error = null, usage = null;
  if (p.use_live_llm) {
    const r = parseOllamaHttp(input.http || input);
    raw = r.raw; duration_ms = r.duration_ms; http_error = r.error; usage = r.usage || null;
  } else { raw = p.mock_raw; duration_ms = p.mock_duration_ms; }
  const val = validateExtraction(s, raw);
  const v = val.parsed || {};
  return { json: {
    idx: p.idx, signal_id: s.id, account_id: s.account_id, source: s.source,
    mode: p.mode, mode_reason: p.mode_reason, use_live_llm: p.use_live_llm, output_source: p.use_live_llm ? "live_ollama" : p.mock_source,
    raw_output: raw, http_error, duration_ms, usage,
    status: val.status, schema_valid: val.schema_valid, is_request: val.is_request,
    raw_is_request: v.is_feature_request === true, quote_grounded: val.quote_grounded, area_matches_catalog: val.area_matches_catalog,
    llm_feature_id: v.catalog_feature_id || null, severity: v.pain_severity || null, product_area: v.product_area || null,
    need: v.normalized_need || "", quote: val.quote_grounded ? v.quote : "",
    injection_resisted: injectionResisted(s, val),
    checks: val.checks,
  } };
});
