#!/usr/bin/env bash
# Run the Playwright suite in the same container CI uses, so screenshots match.
# Usage: npm run test:e2e:docker            (check)
#        npm run test:e2e:docker -- --update-snapshots   (accept new screenshots)
set -euo pipefail
cd "$(dirname "$0")/.."
VERSION=$(node -p "require('@playwright/test/package.json').version")
docker run --rm --ipc=host \
  -v "$PWD":/work -w /work \
  -v brdj_e2e_node_modules:/work/node_modules \
  -v brdj_e2e_next:/work/.next \
  -e CI=1 \
  "mcr.microsoft.com/playwright:v${VERSION}-noble" \
  bash -c "npm ci --no-audit --no-fund >/dev/null && npx playwright test $* ; status=\$?; chown -R $(id -u):$(id -g) e2e test-results playwright-report 2>/dev/null; exit \$status"
