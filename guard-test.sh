#!/bin/bash
set -e
export PATH="$HOME/.local/opt/node/bin:$PATH"
cd "/mnt/c/Users/Joaquim Ataides/AppData/Local/Temp/lfv-fix-secrets/scripts" || exit 1
sed -i 's/\r$//' ci/github-settings-guard.unit.mjs ci/github-settings-baseline.json 2>/dev/null || true
node --test ci/github-settings-guard.unit.mjs 2>&1 | tail -8