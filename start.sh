#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
export PORT

: "${OPENCODE_WEB_DIR:=/home/runner/work/_temp/omgithub-web}"
mkdir -p "$OPENCODE_WEB_DIR"

if [[ -f package-lock.json ]]; then
  /usr/bin/time -p npm ci --no-audit --no-fund
else
  /usr/bin/time -p npm install --no-audit --no-fund
fi

if [[ ! -f dist/index.html || scripts/build.mjs -nt dist/index.html || package.json -nt dist/index.html ]]; then
  /usr/bin/time -p npm run build
fi

/usr/bin/time -p node --input-type=module -e 'import { mkdirSync, writeFileSync } from "node:fs"; import { resolve } from "node:path"; const project = resolve(process.env.PROJECT_DIR || process.cwd()); const directory = resolve(project, "dist"); mkdirSync(process.env.OPENCODE_WEB_DIR, { recursive: true }); writeFileSync(resolve(process.env.OPENCODE_WEB_DIR, "deployment-output.json"), JSON.stringify({ project, directory })); console.log(`Deployment output: ${directory}`)'

exec /usr/bin/time -p node scripts/serve.mjs
