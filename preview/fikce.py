"""Hledac vymyslenych dat. Rika, KDE jsou; zakaz vynucuje build.py.

    python3 preview/fikce.py preview/screens/09-kasa.html
    python3 preview/fikce.py                (cely preview, docs, lovec, tym)

JEDNA DEFINICE, DVE POUZITI. Vzory a povolene vyjimky se ctou
z preview/build.py (oddil HLIDAC VYMYSLENYCH DAT), ne z kopie tady.
Druha kopie seznamu by se s prvni rozesla v den, kdy nekdo prida tvar,
a rozesla by se TISE: hledac by mlcel a sestaveni padalo, nebo naopak.

Konci jednickou, kdyz neco najde, aby se dal retezit.
"""
import pathlib
import re
import sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from build import VYMYSLENE_TVARY, POVOLENE   # noqa: E402


def hledej(cesty):
    celkem = 0
    for c in cesty:
        p = pathlib.Path(c)
        if not p.is_file():
            continue
        try:
            telo = p.read_text(encoding='utf-8')
        except (UnicodeDecodeError, OSError):
            continue
        for druh, vzor in VYMYSLENE_TVARY:
            for m in re.finditer(vzor, telo):
                if m.group() in POVOLENE:
                    continue
                radek = telo.count('\n', 0, m.start()) + 1
                print('%s:%d  %s  %r' % (c, radek, druh, m.group()))
                celkem += 1
    print('vymyslenych zaznamu celkem: %d' % celkem)
    return celkem


if __name__ == '__main__':
    if len(sys.argv) > 1:
        cile = sys.argv[1:]
    else:
        koren = pathlib.Path(__file__).resolve().parent.parent
        cile = [str(x) for d in ('preview', 'docs', 'lovec', 'tym')
                for x in (koren / d).rglob('*')
                if x.suffix in ('.js', '.html', '.py', '.md', '.json')
                and not x.name.startswith('_')
                and 'lenis' not in x.parts and 'motion' not in x.parts]
    sys.exit(1 if hledej(cile) else 0)
