#!/usr/bin/env bash
# One-shot, idempotent: provision D1 + Worker on George's Cloudflare free account,
# point the Pages build at it, redeploy Pages, verify the API end to end.
# Needs: `npx wrangler whoami` logged in (npx wrangler login --device).
set -euo pipefail
cd "$(dirname "$0")"
LOG=/workspace/dogdensity-app/reports-api/setup.log
exec > >(tee -a "$LOG") 2>&1
echo "== setup $(date)"
npx wrangler whoami | grep -qi "associated with the email\|You are logged in" || { echo "NOT LOGGED IN"; exit 2; }

DBNAME=dog-density-reports
ID=$(npx wrangler d1 list --json 2>/dev/null | python3 -c "import json,sys;print(next((d['uuid'] for d in json.load(sys.stdin) if d['name']=='$DBNAME'),''))")
if [ -z "$ID" ]; then
  npx wrangler d1 create "$DBNAME" || true
  ID=$(npx wrangler d1 list --json | python3 -c "import json,sys;print(next(d['uuid'] for d in json.load(sys.stdin) if d['name']=='$DBNAME'))")
fi
echo "D1 id: $ID"
sed -i -E "s/^database_id = \"[^\"]*\"/database_id = \"$ID\"/" wrangler.toml
npx wrangler d1 migrations apply "$DBNAME" --remote

OUT=$(npx wrangler deploy 2>&1 | tee /dev/stderr)
URL=$(echo "$OUT" | grep -oE 'https://[a-z0-9.-]+\.workers\.dev' | head -1)
[ -n "$URL" ] || { echo "NO workers.dev URL in deploy output"; exit 3; }
echo "$URL" > deployed-url.txt
echo "Worker: $URL"

./verify-api.sh "$URL"

cd /workspace/dogdensity-app
gh variable set REPORTS_API --repo gigorbust/dog-density --body "$URL"
git add -A reports-api .github src
git commit -m "Point check-ins at $URL" --allow-empty -q || true
git push -q origin main
echo "Pages redeploy triggered"
