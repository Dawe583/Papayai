#!/bin/bash
# deploy-retry.sh — Produkční deploy na Vercel s retry přes kvótu.
#
# Hobby plan má limit 100 deployu/24h (rolling). Pri pretizeni API vraci
# payment_required. Skript ceka s backoffem a zkusi znovu, dokud deploy
# neprojde nebo nevyprsi limit pokusu.
#
# Pouziti:
#   VERCEL_TOKEN=xxx ./scripts/deploy-retry.sh [sha]
# Pozadi:
#   nohup ./scripts/deploy-retry.sh > /tmp/deploy-retry.log 2>&1 &
#
# Zavislosti: curl, python3 (jen pro parsovani JSON), git.

set -u

PROJECT_ID="prj_9rndlYrKihUqdkAyv6OxpIpmgdzb"
PROJECT_NAME="dsakapp"
REPO_ID="1323291268"
MAX_ATTEMPTS="${DEPLOY_MAX_ATTEMPTS:-20}"

# Backoff v sekundach: kvota se uvolnuje prubezne (rolling 24h okno),
# proto linearni narust s mezi 20 minut - typicky bulk se uvolni naraz.
backoff_for() {
  local attempt="$1"
  local base=$((120 + attempt * 60))
  [ "$base" -gt 1200 ] && base=1200
  echo "$base"
}

if [ -z "${VERCEL_TOKEN:-}" ]; then
  echo "deploy-retry: VERCEL_TOKEN neni nastaven" >&2
  exit 2
fi

SHA="${1:-$(git rev-parse HEAD 2>/dev/null)}"
if [ -z "$SHA" ]; then
  echo "deploy-retry: nelze zjistit SHA (spust z git repa nebo predej argument)" >&2
  exit 2
fi

echo "deploy-retry: cil ${SHA:0:10}, max $MAX_ATTEMPTS pokusu"

attempt=1
while [ "$attempt" -le "$MAX_ATTEMPTS" ]; do
  response=$(curl -s --max-time 20 -X POST \
    -H "Authorization: Bearer $VERCEL_TOKEN" \
    -H "Content-Type: application/json" \
    "https://api.vercel.com/v13/deployments" \
    -d "{\"name\":\"$PROJECT_NAME\",\"project\":\"$PROJECT_ID\",\"target\":\"production\",\"gitSource\":{\"type\":\"github\",\"repoId\":$REPO_ID,\"ref\":\"main\",\"sha\":\"$SHA\"}}" 2>/dev/null)

  result=$(printf '%s' "$response" | python3 -c "
import json, sys
try:
    d = json.load(sys.stdin)
except Exception:
    print('parse_error|')
    raise SystemExit
if 'error' in d:
    err = d['error']
    limit = err.get('limit') or {}
    reset_ms = limit.get('reset') or 0
    print('error|' + str(err.get('code', '?')) + '|' + str(err.get('message', ''))[:80] + '|reset:' + str(reset_ms))
else:
    print('ok|' + str(d.get('id', '?')) + '|' + str(d.get('url', '')))
" 2>/dev/null)

  status="${result%%|*}"
  rest="${result#*|}"

  if [ "$status" = "ok" ]; then
    echo "deploy-retry: USPECH na pokus $attempt - $rest"
    exit 0
  fi

  code="${rest%%|*}"
  echo "deploy-retry: pokus $attempt/$MAX_ATTEMPTS selhal: $code"

  if [ "$code" != "payment_required" ]; then
    # Jina chyba nez kvota - retry nema smysl (spatny sha, repo, token...).
    echo "deploy-retry: opravitelna chyba, koncim: $rest" >&2
    exit 1
  fi

  # API vraci limit.reset (ms epoch) - presny cas uvolneni kvoty. Spi az
  # tam misto odhadovaneho backoffu; rolling okno se muze uvolnit i drive,
  # proto cap na 20 minut jako kompromis.
  reset_ms=$(printf '%s' "$rest" | sed -n 's/.*|reset:\([0-9]*\).*/\1/p')
  now_ms=$(( $(date +%s) * 1000 ))
  wait_s=$(backoff_for "$attempt")
  if [ -n "$reset_ms" ] && [ "$reset_ms" -gt "$now_ms" ]; then
    until_reset=$(( (reset_ms - now_ms) / 1000 + 30 ))
    if [ "$until_reset" -lt "$wait_s" ]; then
      wait_s="$until_reset"
    fi
  fi
  echo "deploy-retry: kvota plna, cekam ${wait_s}s..."
  sleep "$wait_s"
  attempt=$((attempt + 1))
done

echo "deploy-retry: vycerpano $MAX_ATTEMPTS pokusu, deploy se nepodaril" >&2
exit 1
