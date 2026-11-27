#!/usr/bin/env bash
# Post a test report, confirm it reads back as "latest", delete it, confirm it's gone.
set -euo pipefail
API=${1:?api url}
SLUG=${2:-johnny_steele_dog_park_houston_tx_way341274250}
DEV="verify-$(date +%s)-$RANDOM-abcdef"
O="Origin: https://gigorbust.github.io"
echo "POST:"; R=$(curl -sf -XPOST "$API/reports" -H "$O" -H 'Content-Type: application/json' \
  -d "{\"place_id\":\"$SLUG\",\"dogs\":3,\"kids\":1,\"device_id\":\"$DEV\"}"); echo "$R"
RID=$(echo "$R" | python3 -c "import json,sys;print(json.load(sys.stdin)['id'])")
echo "GET:"; curl -sf "$API/reports?places=$SLUG" -H "$O" | tee /tmp/verify-get.json; echo
python3 -c "import json;d=json.load(open('/tmp/verify-get.json'))['places']['$SLUG']['latest'];assert d and d['dogs']==3 and d['kids']==1, d;print('OK latest =',d)"
echo "DELETE:"; curl -sf -XDELETE "$API/reports/$RID" -H "$O" -H "X-Device-Id: $DEV"; echo
echo "GET after delete:"; curl -sf "$API/reports?places=$SLUG" -H "$O"; echo
