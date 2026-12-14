// 2. Build Extraction Plan — one item per signal, plus the mode choice (live Ollama or mock).
function readJson(name) { try { return $(name).first().json || {}; } catch (e) { return {}; } }
const planned = readJson("1. Config & Synthetic Dataset");
if (!planned.config) throw new Error("Config from node \"1. Config & Synthetic Dataset\" was not found.");
const config = planned.config;

const health = (() => { try { return $("Check Ollama Health").first().json || {}; } catch (e) { return { error: String(e.message || e) }; } })();
const hb = health.body || health;
const ollamaUp = !health.error && (!health.statusCode || (health.statusCode >= 200 && health.statusCode < 300)) && Array.isArray(hb.models);
const models = ollamaUp ? hb.models.map((m) => m.name || m.model).filter(Boolean) : [];
const modelFound = models.some((n) => n === config.model || n.split(":")[0] === config.model);

let mode = config.llm_mode, mode_reason = "explicit";
if (mode === "auto") { mode = ollamaUp && modelFound ? "ollama" : "mock"; mode_reason = ollamaUp ? (modelFound ? "ollama_reachable" : "model_missing_fallback_to_mock") : "ollama_unavailable_fallback_to_mock"; }
if (mode === "ollama" && !ollamaUp) throw new Error("Ollama is not responding on 127.0.0.1:11434. Run `open -a Ollama` or set llm_mode=mock.");
if (mode === "ollama" && !modelFound) throw new Error(`Model ${config.model} was not found in Ollama. Available: ${models.join(", ")}`);
if (mode === "ollama" && config.simulate_noisy_extraction) throw new Error("simulate_noisy_extraction works only in mock mode.");

const use_live_llm = mode === "ollama";
const byIdSig = Object.fromEntries(allSignals().map((s) => [s.id, s]));
return planned.signal_ids.map((sid, idx) => {
  const s = byIdSig[sid];
  const mock = use_live_llm ? null : mockExtraction(s, config.simulate_noisy_extraction);
  return { json: {
    idx, signal_id: s.id, account_id: s.account_id, source: s.source,
    mode, mode_reason, use_live_llm,
    ollama_request: ollamaRequest(config, buildExtractionMessages(s), 300),
    mock_raw: mock ? mock.raw : null,
    mock_duration_ms: mock ? mock.duration_ms : null,
    mock_source: mock ? mock.source : null,
  } };
});
