#!/bin/bash
set -e
export PATH="$HOME/.local/opt/node/bin:$PATH"
cd "/mnt/c/Users/Joaquim Ataides/AppData/Local/Temp/lfv-fix-secrets/scripts" || exit 1
echo "=== set-missing-secrets.unit.mjs ==="
sed -i 's/\r$//' ops/set-missing-secrets.unit.mjs 2>/dev/null || true
node --test ops/set-missing-secrets.unit.mjs 2>&1 | tail -8
echo "=== pos-deploy-functions.unit.mjs ==="
sed -i 's/\r$//' ops/pos-deploy-functions.unit.mjs 2>/dev/null || true
node --test ops/pos-deploy-functions.unit.mjs 2>&1 | tail -12
echo "=== github-settings-guard.unit.mjs (baseline 10 checks) ==="
sed -i 's/\r$//' ci/github-settings-guard.unit.mjs ci/github-settings-baseline.json 2>/dev/null || true
node --test ci/github-settings-guard.unit.mjs 2>&1 | tail -12