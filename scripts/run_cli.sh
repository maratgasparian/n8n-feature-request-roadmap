#!/usr/bin/env bash
# Run the workflow headless via `n8n execute` next to a running n8n (separate task-runner port).
# Usage: scripts/run_cli.sh [--quick] [--seed N] [--dataset main|heldout] [--llm-mode auto|ollama|mock] [workflow_id]
# Does not read or print the n8n API key. quick_demo and seed are passed as ROADMAP_* env vars
# into workflow kHLZzx1g0SFFgxtd. The UI run keeps the defaults (env access stays blocked there).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

if [[ " $* " == *" --help "* || " $* " == *" -h "* ]]; then
  node "$ROOT/scripts/cli_options.js" --help
  exit 0
fi

unset ROADMAP_QUICK_DEMO ROADMAP_SEED ROADMAP_DATASET ROADMAP_LLM_MODE
eval "$(node "$ROOT/scripts/cli_options.js" --shell "$@")"

# Use nvm when it is installed. --help never reaches this block.
if [[ -z "${NVM_DIR:-}" ]]; then
  export NVM_DIR="$HOME/.nvm"
fi
if [[ -s "$NVM_DIR/nvm.sh" ]]; then
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh"
  if command -v nvm >/dev/null 2>&1; then
    nvm use 24.22.1 >/dev/null 2>&1 || nvm use default >/dev/null 2>&1 || true
  fi
fi

export GENERIC_TIMEZONE="${GENERIC_TIMEZONE:-Europe/Rome}" TZ="${TZ:-Europe/Rome}"
export N8N_RESTRICT_FILE_ACCESS_TO="${N8N_RESTRICT_FILE_ACCESS_TO:-${HOME}/.n8n-files;${ROOT}}"
# Own task-runner port so this execute does not share 5690 with another n8n execute.
export N8N_RUNNERS_BROKER_PORT="${N8N_RUNNERS_BROKER_PORT:-5692}" N8N_PORT="${N8N_PORT:-5693}"
# The config node reads only ROADMAP_QUICK_DEMO, ROADMAP_SEED, ROADMAP_DATASET and ROADMAP_LLM_MODE.
export N8N_BLOCK_ENV_ACCESS_IN_NODE=false

if ! command -v n8n >/dev/null 2>&1; then
  echo "n8n is not on PATH. Install n8n, or load nvm, then retry." >&2
  exit 1
fi
exec n8n execute --id="$WORKFLOW_ID"
