# Example reports

Copies of English runs. The product, accounts, ARR and signals are synthetic demo data. These files contain no personal paths, webhook ids or secrets.

- `roadmap-20261214-125042-seed42-ollama-roadmap_ready.md` / `.json`: full live run, seed 42 (`qwen2.5:14b`, 40 signals, ROADMAP READY, `runtime_s` 506). Seeds 7 and 99 matched the request labels, quotes, feature ids, clusters, severities and top-10 rationales. Their runtimes were 493 s and 514 s.
- `roadmap-20261214-113324-seed42-ollama-quick-roadmap_ready.md` / `.json`: live quick demo, 14 signals, seed 42, ROADMAP READY, `runtime_s` 185. From `./scripts/run_cli.sh --quick --seed 42 --llm-mode ollama`.
- `roadmap-20261214-131404-seed42-ollama-heldout-roadmap_ready.md` / `.json`: 20 held-out signals written by the author, seed 42, ROADMAP READY, narrative 8/8, `runtime_s` 330.
- `roadmap-1796291995398-mock-needs_pm_review.md` / `.json`: `node scripts/simulate.js`. Extraction replays the recorded run. Verdict NEEDS PM REVIEW because the recorded rationales have no numbers. Outside n8n there is no `$now`, so the stamp is `Date.now()` and the time is UTC.
