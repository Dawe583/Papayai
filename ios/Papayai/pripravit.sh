#!/bin/bash
# Přibalí sestavenou appku do balíčku aplikace.
#
# Spouští se jako poslední krok buildu v Xcode, takže se do telefonu nikdy
# nedostane starší index.html, než jaký leží v repozitáři. Ručně se dá
# pustit taky, ze složky ios/Papayai: ./pripravit.sh
#
# PROČ SE NEZAPISUJE DO ZDROJŮ. Dřív skript kopíroval do Papayai/Web/, tedy
# do zdrojového stromu vedle projektu. Se zapnutým User Script Sandboxing
# to Xcode odmítne, a odmítá to právem: build, který si přepisuje vlastní
# zdroje, není reprodukovatelný a při druhém spuštění pracuje s jiným
# vstupem než při prvním. Zapisuje se proto rovnou do sestaveného balíčku,
# jehož cestu Xcode předává v TARGET_BUILD_DIR.
set -euo pipefail

# Kořen repozitáře. V Xcode je SRCROOT složka s projektem, tedy ios/Papayai,
# takže kořen leží o dvě patra výš. Při ručním spuštění se odvodí z cesty
# ke skriptu, aby šlo obojí.
ZAKLAD="${SRCROOT:-$(cd "$(dirname "$0")" && pwd)}"
KOREN="$(cd "$ZAKLAD/../.." && pwd)"

if [ ! -f "$KOREN/index.html" ]; then
  echo "error: $KOREN/index.html neexistuje. Spusť nejdřív python3 preview/build.py" >&2
  exit 1
fi

# Cíl. V Xcode přímo do balíčku, jinak do složky vedle projektu, aby si
# ruční spuštění šlo výsledek prohlédnout.
if [ -n "${TARGET_BUILD_DIR:-}" ] && [ -n "${UNLOCALIZED_RESOURCES_FOLDER_PATH:-}" ]; then
  CIL="$TARGET_BUILD_DIR/$UNLOCALIZED_RESOURCES_FOLDER_PATH/Web"
else
  CIL="$ZAKLAD/Papayai/Web"
fi

mkdir -p "$CIL"
cp "$KOREN/index.html" "$CIL/index.html"

echo "přibaleno: $(wc -c < "$CIL/index.html") znaků do $CIL"
