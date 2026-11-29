#!/bin/bash
# Deploy hook retry: ceka na reset Vercel free-tier limitu (rolling 24h),
# pak spusti deploy hook a overi, ze produkce sedi na aktualnim main.
# Spousteno launchd kazdych 30 min; po uspechu se samo vypne (marker).
# Idempotentni - pokud produkce uz sedi, skonci okamzite tise.

set -u
REPO="/Users/dawe/Developer/Claude-Projects/Papayai"
HOOK_URL="https://api.vercel.com/v1/integrations/deploy/prj_9rndlYrKihUqdkAyv6OxpIpmgdzb/sDZoIirwEI"
PRJ="prj_9rndlYrKihUqdkAyv6OxpIpmgdzb"
MARKER="/tmp/papayai-deploy-hook-done"
LOG="/tmp/papayai-deploy-hook.log"
DEADLINE_FILE="/tmp/papayai-deploy-hook-deadline"
[ -f "$DEADLINE_FILE" ] || echo $(( $(date +%s) + 86400 )) > "$DEADLINE_FILE"
DEADLINE_EPOCH=$(cat "$DEADLINE_FILE")

[ -f "$MARKER" ] && exit 0
[ "$(date +%s)" -gt "$DEADLINE_EPOCH" ] && echo "$(date -u) deadline passed, giving up" >> "$LOG" && exit 0

TOKEN=$(python3 -c "import json; print(json.load(open('$HOME/Library/Application Support/com.vercel.cli/auth.json'))['token'])" 2>/dev/null)
[ -z "$TOKEN" ] && echo "$(date -u) no token" >> "$LOG" && exit 1

# Uz nasazeno? produkce READY na aktualnim remote main
REMOTE_SHA=$(git -C "$REPO" ls-remote origin main 2>/dev/null | cut -f1)
[ -z "$REMOTE_SHA" ] && exit 0  # bez site zkusime priste

LATEST=$(curl -s --max-time 20 -H "Authorization: Bearer $TOKEN" \
  "https://api.vercel.com/v6/deployments?projectId=$PRJ&limit=1&target=production" 2>/dev/null)
echo "$LATEST" | grep -q "${REMOTE_SHA:0:12}" && {
  echo "$(date -u) production already on $REMOTE_SHA - done" >> "$LOG"
  touch "$MARKER"; exit 0
}

# Vystrel hook
RESP=$(curl -s --max-time 30 -X POST "$HOOK_URL" 2>/dev/null)
echo "$(date -u) hook fired: $RESP" >> "$LOG"
echo "$RESP" | grep -q '"job"' || exit 0  # limit porad aktivni, priste znovu

# Pockej na build a over
sleep 200
for i in 1 2 3; do
  LATEST=$(curl -s --max-time 20 -H "Authorization: Bearer $TOKEN" \
    "https://api.vercel.com/v6/deployments?projectId=$PRJ&limit=1&target=production" 2>/dev/null)
  if echo "$LATEST" | grep -q "${REMOTE_SHA:0:12}"; then
    echo "$(date -u) SUCCESS production on $REMOTE_SHA" >> "$LOG"
    touch "$MARKER"
    osascript -e 'display notification "Papayai produkce nasazena na aktualni main" with title "Deploy hook" sound name "Glass"' 2>/dev/null
    exit 0
  fi
  sleep 60
done
echo "$(date -u) hook accepted but deploy not visible yet - retry next run" >> "$LOG"
exit 0
