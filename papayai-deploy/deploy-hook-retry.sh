#!/bin/bash
# Deploy retry: produkce musi sedet na aktualnim main. Spousteno launchd
# kazdych 30 min; bezi trvale jako jedina deploy cesta, dokud neni zpet
# GitHub webhook integrace (repo nema zadny webhook - overeno 2026-11-30).
#
# 2026-11-30: hook prepsan z Vercel deploy-hook POSTu na primy CLI deploy.
# Hook joby se na free tieru nikdy nematerializovaly v deploymenty (8 jobu
# viselo v PENDING bez vytvoreni deploymentu), zatimco `vercel deploy --prod`
# probehl za 20 sekund. Token se cte z $REPO/.env (VERCEL_TOKEN).

set -u
# launchd ma minimalni PATH (/usr/bin:/bin:...) - vercel cli ani node by se
# jinak nenasly. Rozsirime o user bin dirs, kde vercel/node ziji.
export PATH="/Users/dawe/.local/bin:/opt/homebrew/bin:/usr/local/bin:$PATH"
REPO="/Users/dawe/Developer/Claude-Projects/Papayai"
MARKER="/tmp/papayai-deploy-hook-done"
LOG="/tmp/papayai-deploy-hook.log"
DEADLINE_FILE="/tmp/papayai-deploy-hook-deadline"
QUOTA_BACKOFF_FILE="/tmp/papayai-deploy-hook-quota-backoff"
# Deadline mechanismus odstranen (2026-12-10): file v /tmp prezil boot a po 24h
# se skript tise ukoncoval navzdy - produkce zamrzla. Trvaly provoz je zamer.

# Marker vypnut (2026-11-30): verifikace prod-vs-remote sama ukonci skript tise,
# kdyz produkce sedi. Trvaly marker by zastavil automatiku navzdy i pro budouci
# commity - a bez GitHub webhooku je tenhle skript jedina deploy cesta.
# [ -f "$MARKER" ] && exit 0
# (deadline check odstranen - vyse)

# Quota backoff: po vycerpani free limitu dal nenasazujeme, dokud backoff
# nevyprsi - jinak kazdy retry pali dalsi pokusy do jeste zavreneho okna.
if [ -f "$QUOTA_BACKOFF_FILE" ] && [ "$(date +%s)" -lt "$(cat "$QUOTA_BACKOFF_FILE" 2>/dev/null || echo 0)" ]; then
  exit 0
fi

# Verifikace bez Vercel API: produkcni index.html nese
# <meta name="build-commit"> z VERCEL_GIT_COMMIT_SHA.
prod_commit() {
  curl -sL --max-time 20 "https://dsakapp.vercel.app/index.html" 2>/dev/null \
    | grep -oE 'name="build-commit" content="[a-f0-9]+"' | grep -oE '[a-f0-9]{7,}' | head -1
}
REMOTE_SHA=$(git -C "$REPO" ls-remote origin main 2>/dev/null | cut -f1)
[ -z "$REMOTE_SHA" ] && exit 0  # bez site zkusime priste
PROD_SHA=$(prod_commit)
if [ -n "$PROD_SHA" ] && [ "${REMOTE_SHA:0:${#PROD_SHA}}" = "$PROD_SHA" ]; then
  echo "$(date -u) production already on main ($PROD_SHA) - done" >> "$LOG"
  exit 0
fi

# CLI deploy: token z .env, .vercel/project.json uz je linknuty v repu.
# --yes potvrzuje interaktivni dotazy; vystup do logu pro diagnostiku.
TOKEN=$(grep "^VERCEL_TOKEN=" "$REPO/.env" 2>/dev/null | cut -d= -f2 | tr -d '\r' | tr -d '"'"'"' ')
if [ -z "$TOKEN" ]; then
  echo "$(date -u) no VERCEL_TOKEN in .env - cannot deploy" >> "$LOG"
  exit 0
fi
echo "$(date -u) cli deploy starting (prod $PROD_SHA != main ${REMOTE_SHA:0:10})" >> "$LOG"
(cd "$REPO" && vercel deploy --prod --yes --token "$TOKEN" >> "$LOG" 2>&1)
DEPLOY_RC=$?
if [ $DEPLOY_RC -ne 0 ]; then
  echo "$(date -u) cli deploy failed rc=$DEPLOY_RC - retry next run" >> "$LOG"
  # Quota backoff: free limit 100 deployu/den se sam obnovi za 24h. Bez
  # backoffu retry kazdych 30 min znovu vycerpava kvotu jeste pred tim,
  # nez se okno posune - self-inflicted loop. Po quota erroru pauza 25h.
  if tail -30 "$LOG" | grep -q "api-deployments-free-per-day"; then
    echo $(( $(date +%s) + 21600 )) > "$QUOTA_BACKOFF_FILE"
    echo "$(date -u) quota exhausted - backoff 6h (rolling window se uvolnuje prubezne)" >> "$LOG"
  fi
  exit 0
fi

# Overeni: produkce musi nasadit remote main (CLI deploy bere aktualni
# stav repa, takze po git push shoda plati).
sleep 15
for i in 1 2 3; do
  PROD_SHA=$(prod_commit)
  if [ -n "$PROD_SHA" ] && [ "${REMOTE_SHA:0:${#PROD_SHA}}" = "$PROD_SHA" ]; then
    echo "$(date -u) SUCCESS production on main ($PROD_SHA)" >> "$LOG"
    osascript -e 'display notification "Papayai produkce nasazena na aktualni main" with title "Deploy" sound name "Glass"' 2>/dev/null
    exit 0
  fi
  sleep 45
done
echo "$(date -u) deploy finished but prod not visible yet - retry next run" >> "$LOG"
exit 0
