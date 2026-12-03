#!/bin/sh
# Compares screenshots inside Playwright's own Linux image, so text looks the same on every computer.
# The app must be running: docker compose up --build --wait --detach
# To accept a new look: pnpm --filter @asset-lens/web test:visual --update-snapshots
set -eu
cd "$(dirname "$0")/.."
version=$(node -p "require('@playwright/test/package.json').version")
exec docker run --rm --platform linux/amd64 --ipc=host \
  --network "${VISUAL_NETWORK:-asset-lens_default}" \
  --volume "$(cd ../.. && pwd):/repo" --workdir /repo/apps/web \
  --env CI --env DEMO_USER_EMAIL --env DEMO_USER_PASSWORD --env E2E_BASE_URL=http://web:3000 \
  "mcr.microsoft.com/playwright:v${version}-noble" \
  node node_modules/@playwright/test/cli.js test --project=visual "$@"
