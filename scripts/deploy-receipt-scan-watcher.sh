#!/bin/bash
# deploy-receipt-scan-watcher.sh - ceka na supabase login spravneho uctu a pak
# automaticky deployne receipt-scan edge funkci. Bezi na pozadi, ukoncen po
# uspechu nebo po 6 hodinach. Log: /tmp/receipt-scan-deploy.log
cd "$(dirname "$0")/.." || exit 1
LOG=/tmp/receipt-scan-deploy.log
REF=joibquoxyefqvhfiywem
deadline=$(( $(date +%s) + 21600 ))

echo "$(date +%H:%M:%S) watcher start - cekam na login uctu s projektem $REF" >> "$LOG"

while [ "$(date +%s)" -lt "$deadline" ]; do
  # test pristupu - link probehne jen s tokenem spravneho uctu
  if supabase link --project-ref "$REF" --yes >/dev/null 2>&1; then
    echo "$(date +%H:%M:%S) pristup ziskan - deployuji" >> "$LOG"
    if supabase functions deploy receipt-scan --project-ref "$REF" --yes >> "$LOG" 2>&1; then
      echo "$(date +%H:%M:%S) DEPLOY OK - receipt-scan je live" >> "$LOG"
      exit 0
    else
      echo "$(date +%H:%M:%S) deploy selhal navzdory pristupu - konec" >> "$LOG"
      exit 1
    fi
  fi
  sleep 120
done
echo "$(date +%H:%M:%S) timeout 6h bez loginu - konec" >> "$LOG"
exit 1
