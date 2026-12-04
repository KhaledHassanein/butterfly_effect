#!/usr/bin/env bash
# Session-start setup for Claude Code cloud (web) sessions.
# Why: a cloud session starts from a fresh clone with no node_modules, so the
# checks in CLAUDE.md (npm run check) would fail until dependencies exist.
# On a local machine this script exits immediately and changes nothing.
set -euo pipefail

if [ "${CLAUDE_CODE_REMOTE:-}" != "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}"

echo "Node $(node --version), npm $(npm --version)"
# npm ci installs exactly what package-lock.json pins, so cloud and local match.
npm ci --no-audit --no-fund
echo "Dependencies installed. Run 'npm run check' before committing."
