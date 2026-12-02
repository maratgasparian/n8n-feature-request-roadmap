#!/bin/zsh
# Run the workflow headless via `n8n execute` next to a running n8n (separate task-runner port).
# Usage: scripts/run_cli.sh <workflow_id>
export NVM_DIR="$HOME/.nvm"; [ -s "$NVM_DIR/nvm.sh" ] && . "$NVM_DIR/nvm.sh"; nvm use 24.22.1 >/dev/null
export GENERIC_TIMEZONE="Europe/Rome" TZ="Europe/Rome"
export N8N_RESTRICT_FILE_ACCESS_TO="${HOME}/.n8n-files;${HOME}/Projects/n8n-feature-roadmap"
export N8N_RUNNERS_BROKER_PORT=5690 N8N_PORT=5691
exec n8n execute --id="$1"
