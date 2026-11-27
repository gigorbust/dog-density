#!/usr/bin/env bash
# Keeps a fresh Cloudflare device-login code available for up to ~2h; as soon as
# George approves one, runs setup.sh (D1 + Worker + Pages redeploy + API verify).
cd "$(dirname "$0")"
for i in $(seq 1 24); do
  if npx wrangler whoami 2>/dev/null | grep -qi "associated with the email\|You are logged in"; then
    echo "LOGGED_IN $(date)" > login-current.txt
    ./setup.sh && echo "SETUP_DONE $(date)" >> login-current.txt || echo "SETUP_FAILED $(date) see setup.log" >> login-current.txt
    exit 0
  fi
  npx wrangler login --device --browser=false > login.log 2>&1 &
  PID=$!
  for _ in $(seq 1 20); do grep -q "user_code=\|enter the code" login.log && break; sleep 1; done
  CODE=$(grep -A2 "enter the code" login.log | tail -1 | tr -d ' ')
  echo "CODE $CODE  URL https://dash.cloudflare.com/oauth2/device/verify?user_code=$CODE  issued $(date '+%H:%M:%S %Z') valid 5 min" > login-current.txt
  wait $PID
done
echo "GAVE_UP $(date)" > login-current.txt
