#!/bin/sh
# limit-cpu.sh - snizit CPU zatez bez zabiti procesu.
#
# Nic nemaze ani nekilluje; vsechny procesy zustavaji bezet. Jen:
#   1. renice (nice +19) node procesy, test runnery a Chrome/Chromium headless shells,
#   2. macOS: taskpolicy -c utility (QoS background CPU tier) kde je k dispozici.
#
# Vyjimky: interaktivni shells a agent harnessy (pi, omp, nomo, opencode, Devin,
# iTerm, Ghostty, tmux...) zustavaji na puvodni prioritni, aby nezpomalili
# interaktivni praci. Vyzaduje prava uzivatele; bez rootu nelze sahnout na
# cizi procesy.
#
# Pouziti: sh scripts/limit-cpu.sh

set -u

ME=$$
NICE_LEVEL=${LIMIT_CPU_NICE:-19}

# 1) renice cilene kategorie
#    pattern: node|chrome headless|chromium headless|headless shell|nomo|playwright
ps -eo pid=,comm=,args= 2>/dev/null | while read -r pid comm rest; do
  # preskoc sebe a puvodni interaktivni pozadi
  [ "$pid" = "$ME" ] && continue
  case "$comm $rest" in
    *iTerm*|*Ghostty*|*Terminal*|*tmux*|*zsh*|*bash*|*fish*|*"pi "*|*omp*|*nomo-tui*|*nomo.mjs\ tui*|*opencode*|*Devin*|*Warp*|*kitty*|*alacritty*)
      continue ;;
  esac
  case "$comm $rest" in
    *node*|*Node*|*chrome-headless-shell*|*Chrome\ Headless*|*headless*shell*|*chromium*|*playwright*|*Playwright*)
      # spusteni node pod zastresovacim harnessem nechavame, ale snizime prioritu
      renice "$NICE_LEVEL" -p "$pid" >/dev/null 2>&1 || true
      if command -v taskpolicy >/dev/null 2>&1; then
        # macOS: QoS utility/background tier; nic nezabije
        taskpolicy -c utility -p "$pid" >/dev/null 2>&1 || true
      fi
      ;;
  esac
done

# 1b) macOS Spotlight indexer casto dominuje; snizit prioritu (nic nezabit).
#     Pripadne kompletni vyjmuti adresaru: sudo mdutil -i off <path> (zamerne NE).
for sp in spotlightknowledged spotlightknowledged.updater; do
  for pid in $(pgrep -f "$sp" 2>/dev/null); do
    renice "$NICE_LEVEL" -p "$pid" >/dev/null 2>&1 || true
  done
done

# 2) Chrome/Chromium headless shells explicitne (case-insensitive)
ps -eo pid=,args= 2>/dev/null | grep -iE 'headless|chrome-headless-shell' | grep -v grep | while read -r pid rest; do
  [ "$pid" = "$ME" ] && continue
  renice "$NICE_LEVEL" -p "$pid" >/dev/null 2>&1 || true
done

echo "limit-cpu: hotovo - nic nebylo zabito, vse bezi dal s nizsi prioritou."
echo "Zkontroluj vysledek: ps -eo pid,ni,pcpu,comm | sort -k3 -rn | head -20"
