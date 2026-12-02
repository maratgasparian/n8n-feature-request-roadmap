// 1. Config & Synthetic Dataset — все настройки и веса скоринга в одном месте.
const incoming = ($input.first() && $input.first().json) || {};
const body = (incoming.body && typeof incoming.body === "object" && !Array.isArray(incoming.body)) ? incoming.body : incoming;

const CONFIG_DEFAULTS = {
  llm_mode: "auto",            // auto | ollama | mock  (mock = повтор записанных ответов живого прогона, явно помечается в отчёте)
  quick_demo: false,           // true → 14 сигналов вместо 40 (замер quick-demo 153 с, полный прогон 403 с на qwen2.5:14b)
  simulate_noisy_extraction: false, // только для mock: детерминированно «портит» 9 ответов, чтобы показать срабатывание gate
  model: "qwen2.5:14b",
  ollama_url: "http://127.0.0.1:11434",
  seed: 42,
  num_ctx: 8192,
  as_of_date: "2026-12-01",    // дата «сегодня» для окна продлений; зафиксирована ради воспроизводимости
  top_n: 10,
  report_dir: (process.env.HOME || process.env.USERPROFILE || ".") + "/.n8n-files/n8n-feature-roadmap/reports",
  scoring: {
    // RICE = Reach × Impact × Confidence / Effort
    severity_multiplier: { blocker: 3, high: 2, medium: 1, low: 0.5 },
    renewal_window_days: 90,   // продление в ближайшие N дней → буст
    renewal_boost: 0.5,
    churn_boost: 0.5,
    max_risk_multiplier: 2,
    confidence_base: 0.4,
    confidence_per_extra_signal: 0.15,
    confidence_per_extra_source: 0.1,
    // насколько верим источнику: дословные слова клиента > пересказ менеджера
    source_credibility: { support_ticket: 1.0, nps_review: 0.9, sales_call: 0.8, csm_note: 0.7 },
  },
  eval: { top_k: 5 },
  gate: {
    min_request_precision: 0.9,
    min_request_recall: 0.85,
    min_schema_valid_rate: 0.95,
    min_quote_grounding_rate: 0.9,
    min_cluster_accuracy: 0.85,
    min_topk_overlap: 0.8,
    min_spearman: 0.8,       // blocker: rank correlation vs oracle, missing catalog features count
    min_pairwise_f1: 0.9,    // blocker: pairwise clustering F1
  },
};

const config = JSON.parse(JSON.stringify(CONFIG_DEFAULTS));
// report_dir is not taken from the request: the disabled webhook must not choose the write path.
for (const key of ["llm_mode", "quick_demo", "simulate_noisy_extraction", "model", "as_of_date", "top_n"]) {
  if (body[key] !== undefined) config[key] = body[key];
}
config.quick_demo = config.quick_demo === true || config.quick_demo === "true";
config.simulate_noisy_extraction = config.simulate_noisy_extraction === true || config.simulate_noisy_extraction === "true";
if (!["auto", "ollama", "mock"].includes(String(config.llm_mode))) throw new Error("llm_mode must be auto | ollama | mock");

const signals = config.quick_demo ? SIGNALS.filter((s) => QUICK_DEMO_IDS.includes(s.id)) : SIGNALS;
const trigger = incoming.webhookUrl ? "webhook" : (incoming.timestamp || incoming.ReadableDate ? "schedule" : "manual");

return [{ json: {
  config,
  dataset: { meta: DATASET_META, accounts: ACCOUNTS.length, catalog: FEATURE_CATALOG.length, signals_total: SIGNALS.length, signals_in_run: signals.length },
  signal_ids: signals.map((s) => s.id),
  run_meta: { trigger, started_at_ms: Date.now(), timezone: "Europe/Rome" },
} }];
