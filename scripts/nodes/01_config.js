// 1. Config & Synthetic Dataset — every setting and scoring weight in one place.
const incoming = ($input.first() && $input.first().json) || {};
const body = (incoming.body && typeof incoming.body === "object" && !Array.isArray(incoming.body)) ? incoming.body : incoming;

const CONFIG_DEFAULTS = {
  llm_mode: "auto",            // auto | ollama | mock  (mock = replay of recorded live-run answers, explicitly marked in the report)
  quick_demo: false,           // true → 14 signals instead of 40 (quick demo 185 s; full runs 426 s, 547 s and 532 s on qwen2.5:14b)
  simulate_noisy_extraction: false, // mock only: deterministically corrupts 9 answers to show the gate firing
  model: "qwen2.5:14b",
  ollama_url: "http://127.0.0.1:11434",
  seed: 42,
  dataset: "main",             // main | heldout. Held-out labels are not in the extraction prompt.
  num_ctx: 8192,
  as_of_date: "2026-12-01",    // "today" for the renewal window; fixed for reproducibility
  top_n: 10,
  report_dir: defaultReportDir(),
  scoring: {
    // RICE = Reach × Impact × Confidence / Effort
    severity_multiplier: { blocker: 3, high: 2, medium: 1, low: 0.5 },
    renewal_window_days: 90,   // renewal within the next N days → boost
    renewal_boost: 0.5,
    churn_boost: 0.5,
    max_risk_multiplier: 2,
    confidence_base: 0.4,
    confidence_per_extra_signal: 0.15,
    confidence_per_extra_source: 0.1,
    // how much we trust the source: the customer's own words > a manager's retelling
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
// CLI sets ROADMAP_* on `n8n execute`. The UI blocks $env, and that denial must not fail the run.
// report_dir, gate and scoring are never taken from the request or the environment.
let env = {};
try {
  if (typeof $env !== "undefined" && $env) {
    for (const name of ["ROADMAP_LLM_MODE", "ROADMAP_QUICK_DEMO", "ROADMAP_SEED", "ROADMAP_DATASET"]) {
      try {
        const value = $env[name];
        if (value != null && value !== "") env[name] = value;
      } catch (err) {
        env = {};
        break;
      }
    }
  }
} catch (err) {
  env = {};
}
applyRunOverrides(config, body, env);

const pool = config.dataset === "heldout" ? HELDOUT_SIGNALS : SIGNALS;
const signals = config.quick_demo ? pool.filter((s) => QUICK_DEMO_IDS.includes(s.id)) : pool;
const trigger = incoming.webhookUrl ? "webhook" : (incoming.timestamp || incoming.ReadableDate ? "schedule" : "manual");

return [{ json: {
  config,
  dataset: { meta: DATASET_META, name: config.dataset, accounts: ACCOUNTS.length, catalog: FEATURE_CATALOG.length, signals_total: pool.length, signals_in_run: signals.length },
  signal_ids: signals.map((s) => s.id),
  run_meta: { trigger, started_at_ms: Date.now(), timezone: "Europe/Rome" },
} }];
