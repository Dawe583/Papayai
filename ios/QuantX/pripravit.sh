#!/bin/sh
# Přibalí sestavenou appku do obalu pro iOS.
#
# Spouští se sám jako první krok každého buildu v Xcode, takže se do
# telefonu nikdy nedostane starší index.html, než jaký leží v repozitáři.
# Ručně se dá pustit taky, ze složky ios/QuantX: ./pripravit.sh
set -e

KOREN=$(cd "$(dirname "$0")/../.." && pwd)
CIL="$(cd "$(dirname "$0")" && pwd)/QuantX/Web"

if [ ! -f "$KOREN/index.html" ]; then
  echo "error: $KOREN/index.html neexistuje. Spusť nejdřív python3 preview/build.py" >&2
  exit 1
fi

mkdir -p "$CIL"
cp "$KOREN/index.html" "$CIL/index.html"

# Manifest a ikony appka v obalu nepotřebuje, ikonu jí dává Xcode.
# Kopíruje se jen to, na co se index.html odkazuje relativně.
for S in logo.png logo.svg; do
  [ -f "$KOREN/$S" ] && cp "$KOREN/$S" "$CIL/$S"
done

echo "přibaleno: $(wc -c < "$CIL/index.html") znaků do $CIL"
