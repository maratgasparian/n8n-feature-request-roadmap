# Example reports

Copies of fresh English runs. The product, accounts, ARR and signals are synthetic demo data. These files contain no personal paths, webhook ids or secrets.

- `roadmap-20261203-105848-ollama-roadmap_ready.md` / `.json` — full live run (`qwen2.5:14b`, 40 signals, `ollama_reachable`, ROADMAP READY, `runtime_s` 426)
- `roadmap-1796291995398-mock-needs_pm_review.md` / `.json` — `node scripts/simulate.js`. Extraction replays the recorded run. Verdict NEEDS PM REVIEW because the recorded rationales have no numbers. Outside n8n there is no `$now`, so the stamp is `Date.now()` and the time is UTC.

The live quick demo (14 signals) is not here. `scripts/run_cli.sh` only accepts a workflow id, the manual trigger emits an empty item, and the webhook that could pass `quick_demo` is disabled. Producing that run would mean editing the workflow or the node code. `node scripts/simulate.js --quick` is a mock, not that live run, so it is not included as a stand-in.
