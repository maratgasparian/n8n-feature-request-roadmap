// Внутри цикла: приклеиваем к ответу Ollama, какой это был сигнал (HTTP-узел заменяет json своим ответом).
const p = $("Loop Over Signals").item.json;
return { json: { idx: p.idx, signal_id: p.signal_id, account_id: p.account_id, source: p.source, mode: p.mode, mode_reason: p.mode_reason,
  use_live_llm: p.use_live_llm, mock_source: null, http: $json } };
