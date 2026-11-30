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

# Verifikace bez Vercel API (token v auth.json v6 API odmita): produkcni
# index.html nese <meta name="build-commit"> z VERCEL_GIT_COMMIT_SHA.
# Shoda s remote main = produkce sedi. Zadne tokeny, zadne lokalni buildy.
prod_commit() {
  curl -sL --max-time 20 "https://dsakapp.vercel.app/index.html" 2>/dev/null \
    | grep -oE 'name="build-commit" content="[a-f0-9]+"' | grep -oE '[a-f0-9]{7,}' | head -1
}
REMOTE_SHA=$(git -C "$REPO" ls-remote origin main 2>/dev/null | cut -f1)
[ -z "$REMOTE_SHA" ] && exit 0  # bez site zkusime priste
PROD_SHA=$(prod_commit)
if [ -n "$PROD_SHA" ] && [ "${REMOTE_SHA:0:${#PROD_SHA}}" = "$PROD_SHA" ]; then
  echo "$(date -u) production already on main ($PROD_SHA) - done" >> "$LOG"
  touch "$MARKER"; exit 0
fi

# Vystrel hook
RESP=$(curl -s --max-time 30 -X POST "$HOOK_URL" 2>/dev/null)
echo "$(date -u) hook fired: $RESP" >> "$LOG"
echo "$RESP" | grep -q '"job"' || exit 0  # limit porad aktivni, priste znovu

# Pockej na build a over
sleep 200
for i in 1 2 3; do
  PROD_SHA=$(prod_commit)
  if [ -n "$PROD_SHA" ] && [ "${REMOTE_SHA:0:${#PROD_SHA}}" = "$PROD_SHA" ]; then
    echo "$(date -u) SUCCESS production on main ($PROD_SHA)" >> "$LOG"
    touch "$MARKER"
    osascript -e 'display notification "Papayai produkce nasazena na aktualni main" with title "Deploy hook" sound name "Glass"' 2>/dev/null
    exit 0
  fi
  sleep 60
done
echo "$(date -u) hook accepted but deploy not visible yet - retry next run" >> "$LOG"
exit 0
