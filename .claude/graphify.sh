#!/bin/sh
# Obsluha znalostního grafu pro hooky Claude Code.
#
# Volá se z .claude/settings.json ve čtyřech režimech:
#   stav    při startu session: kde graf je a jak je starý
#   hledej  před grepem: připomene, že odpověď možná leží v grafu
#   ctu     před čtením souboru: totéž, a poprvé za session i zablokuje
#   obnov   po dokončení odpovědi: dopíše do grafu, co se změnilo
#
# Všechno padá naměkko. Když graphify na stroji není, každý režim skončí
# tiše nulou; hook, který by rozbil čtení souborů pokaždé, když někdo
# nemá doinstalovaný balíček, je horší než žádný hook.

set -u

KOREN="${CLAUDE_PROJECT_DIR:-$(pwd)}"
cd "$KOREN" 2>/dev/null || exit 0

# Bez nástroje se nedá dělat nic. Jediná výjimka je "stav", který o tom
# smí říct, aby se dalo poznat, proč graf nefunguje.
if ! command -v graphify >/dev/null 2>&1; then
    if [ "${1:-}" = "stav" ]; then
        echo "Znalostní graf: graphify není nainstalovaný (pip install graphifyy)."
        echo "Do té doby se na kód ptej čtením souborů, graf není k dispozici."
    fi
    exit 0
fi

# Interpret, který vidí modul graphify. Bere se ze shebangu spustitelného
# souboru, takže se trefí do venv i do pipx; python3 je až záchrana.
PY=""
BIN="$(command -v graphify 2>/dev/null)"
if [ -n "$BIN" ]; then
    SHEBANG="$(head -1 "$BIN" 2>/dev/null | tr -d '#!')"
    case "$SHEBANG" in
        *[!a-zA-Z0-9/_.@-]*) ;;
        "") ;;
        *) "$SHEBANG" -c "import graphify" >/dev/null 2>&1 && PY="$SHEBANG" ;;
    esac
fi
[ -z "$PY" ] && python3 -c "import graphify" >/dev/null 2>&1 && PY="python3"

case "${1:-}" in
    stav)
        if [ ! -f graphify-out/graph.json ]; then
            echo "Znalostní graf: graphify-out/graph.json chybí. Postav ho: /graphify ."
            exit 0
        fi
        UZLU=$(graphify god-nodes --top 1 --json 2>/dev/null | head -c 0; \
               grep -o '"id"' graphify-out/graph.json 2>/dev/null | wc -l | tr -d ' ')
        echo "Znalostní graf: graphify-out/graph.json, ${UZLU} uzlů."
        echo "Na dotazy o kódu použij graphify query/path/explain dřív než grep."
        # Kód, který je v repozitáři novější než graf, znamená, že graf lže.
        if [ -n "$(find . -name '*.js' -newer graphify-out/graph.json \
                    -not -path './graphify-out/*' -not -path './.git/*' \
                    -print -quit 2>/dev/null)" ]; then
            echo "Pozor: kód je novější než graf. Spusť graphify update ."
        fi
        ;;
    hledej)
        graphify hook-guard search 2>/dev/null
        ;;
    ctu)
        graphify hook-guard read --strict 2>/dev/null
        ;;
    obnov)
        [ -f graphify-out/graph.json ] || exit 0
        VYSTUP="$(graphify update . 2>&1)"
        # Přejmenovat komunity zpátky do češtiny má smysl jen tehdy, když
        # update doopravdy přestavěl. Bez změny kódu neudělá nic a psát
        # kvůli tomu znovu graph.json a report by byl jenom šum v gitu.
        case "$VYSTUP" in
            *Rebuilt*)
                [ -n "$PY" ] && [ -f graphify-out/popisky.py ] \
                    && "$PY" graphify-out/popisky.py >/dev/null 2>&1
                echo "Graf aktualizován po změně kódu."
                ;;
        esac
        # Poučení z uložených dotazů. Bez nových zápisů je to no-op.
        [ -d graphify-out/memory ] && graphify reflect >/dev/null 2>&1
        exit 0
        ;;
esac
exit 0
