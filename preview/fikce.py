"""Hledac vymyslenych dat. Rika, KDE jsou; zakaz vynucuje build.py.

    python3 preview/fikce.py preview/screens/09-kasa.html
    python3 preview/fikce.py seo/                 (adresar, projde se rekurzivne)
    python3 preview/fikce.py                      (cely preview, docs, hunter, tym)

JEDNA DEFINICE, DVE POUZITI. Vzory a povolene vyjimky se ctou
z preview/build.py (oddil HLIDAC VYMYSLENYCH DAT), ne z kopie tady.
Druha kopie seznamu by se s prvni rozesla v den, kdy nekdo prida tvar,
a rozesla by se TISE: hledac by mlcel a sestaveni padalo, nebo naopak.

Konci jednickou, kdyz neco najde, aby se dal retezit, a dvojkou, kdyz
nektera zadana cesta neexistuje. Do 5. zari 2026 bral jen soubory:
adresar v argumentu tise preskocil a stejne tise preskocil i cestu,
ktera neexistuje. Namereno 4. zari 2026: "python3 preview/fikce.py seo/"
vratilo 0 a "vymyslenych zaznamu celkem: 0", a totez vratilo nad
neexistujici cestou. Nula, ktera nic nezmerila, vypada jako prosla brana,
a to je horsi nez pad.
"""
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build import VYMYSLENE_TVARY, POVOLENE   # noqa: E402

# Pripony textovych souboru, ktere se berou, kdyz je v argumentu adresar.
# Soubor zadany jmenem se cte vzdy, bez ohledu na priponu: kdo ho jmenuje,
# chce ho videt (hunter/vzorek/res.csv se tak zkousi po jednom).
# Pripona .jsx pribyla 17. 11. 2026 (D73): prezencni vrstva zije v
# preview/ui/**/*.jsx a cizi jmeno v React workspacichi je skutecny nalez.
PRIPONY = ('.js', '.jsx', '.py', '.html', '.css', '.md', '.json', '.txt', '.xml', '.yml', '.sql')

# Adresare, do kterych se pri prochazeni neleze: historie gitu, cizi balicky
# a vystupy znalostniho grafu nejsou zdroj appky a hlasily by cizi text.
# Meri se podle casti cesty POD zadanym adresarem, takze kdo zada primo
# "graphify-out/", dostane ho prohledany.
PRESKOCIT = {'.git', 'node_modules', 'graphify-out'}


def rozbal(cesty):
    """Z argumentu udela seznam souboru. Vraci (soubory, chybejici)."""
    soubory, chybejici = [], []
    for c in cesty:
        p = pathlib.Path(c)
        if p.is_file():
            soubory.append(c)
        elif p.is_dir():
            for x in sorted(p.rglob('*')):
                if not x.is_file() or x.suffix not in PRIPONY:
                    continue
                if PRESKOCIT & set(x.relative_to(p).parts[:-1]):
                    continue
                soubory.append(str(x))
        else:
            chybejici.append(c)
    return soubory, chybejici


def hledej(cesty):
    celkem = 0
    for c in cesty:
        p = pathlib.Path(c)
        if not p.is_file():
            continue
        try:
            telo = p.read_text(encoding='utf-8')
        except (UnicodeDecodeError, OSError) as chyba:
            # Soubor, ktery se necte, se hlasi, ne preskakuje potichu:
            # ticha nula je presne to, co se tu 5. zari 2026 opravovalo.
            print('preskoceno %s: %s' % (c, chyba), file=sys.stderr)
            continue
        for druh, vzor in VYMYSLENE_TVARY:
            for m in re.finditer(vzor, telo):
                if m.group() in POVOLENE:
                    continue
                radek = telo.count('\n', 0, m.start()) + 1
                print('%s:%d  %s  %r' % (c, radek, druh, m.group()))
                celkem += 1
    print('prohledano souboru: %d' % len(cesty))
    print('vymyslenych zaznamu celkem: %d' % celkem)
    return celkem


if __name__ == '__main__':
    chybejici = []
    if len(sys.argv) > 1:
        cile, chybejici = rozbal(sys.argv[1:])
        for c in chybejici:
            print('CHYBA: cesta neexistuje: %s' % c, file=sys.stderr)
    else:
        koren = pathlib.Path(__file__).resolve().parent.parent
        # Stejny duvod jako u PRIPONY: od D73 (17. 11. 2026) se take
        # prohledava prezencni vrstva v preview/ui/**/*.jsx.
        cile = [str(x) for d in ('preview', 'docs', 'hunter', 'tym', 'seo', '.github')
                for x in (koren / d).rglob('*')
                if x.suffix in ('.js', '.jsx', '.html', '.py', '.md', '.json')
                and not x.name.startswith('_')
                and 'lenis' not in x.parts and 'motion' not in x.parts]
    nalezu = hledej(cile)
    if chybejici:
        sys.exit(2)
    sys.exit(1 if nalezu else 0)
