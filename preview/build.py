#!/usr/bin/env python3
"""Složí preview/index.html ze sdíleného ponk.css a fragmentů v preview/screens/.

Výsledek je jeden soubor, který funguje i po otevření z disku, bez serveru.
Spouští se z kořene repozitáře:  python3 preview/build.py
"""

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PREVIEW = ROOT / "preview"
SCREENS = PREVIEW / "screens"

# Pořadí a rozdělení do sekcí. Klíč je jméno souboru bez přípony.
SEKCE = [
    ("Denní provoz", "Kam se dívám každý den. Panel odpoví na otázku jak na tom jsem, "
                     "nabídka je pod medailonem.", [
        ("01-panel", "Panel"),
        ("03-tyden", "Týdenní pohled"),
        ("02-nabidka", "Hlavní nabídka"),
    ]),
    ("Zakázky", "Rozdělaná práce. Fáze, termíny a jedna věta o tom, co je další krok.", [
        ("04-zakazky", "Seznam zakázek"),
        ("05-zakazka", "Detail zakázky"),
        ("06-nova-zakazka", "Nová zakázka"),
    ]),
    ("Čas a peníze", "Měření času a přehled o penězích. Tady má každá obrazovka "
                     "právě jeden přístroj.", [
        ("07-stopky", "Stopky"),
        ("08-vykaz", "Výkaz hodin"),
        ("09-kasa", "Kasa, měsíc"),
    ]),
    ("Zápis", "Nejpoužívanější věc v celé appce a hromádka, která z ní vzniká.", [
        ("10-zapis", "Zápis, nahrávání"),
        ("11-hromadka", "Nezařazené"),
    ]),
    ("Zbytek", "Hledání pod otočením medailonu a nastavení.", [
        ("12-hledani", "Hledání"),
        ("13-nastaveni", "Nastavení"),
    ]),
]

DEFS = """<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" class="grad-a"/><stop offset="1" class="grad-b"/></linearGradient></defs></svg>"""

STRANKA_CSS = """
/* ===== Stránka náhledu. Stejná doktrína jako appka: vzduch, ne krabice. ===== */
.wrap { max-width: 1240px; margin: 0 auto; padding: 72px 28px 120px; }

.head { text-align: center; margin-bottom: 96px; }
.head .mark { width: 46px; height: 46px; margin: 0 auto 26px; background: var(--ink);
  -webkit-mask: var(--logo) center / contain no-repeat; mask: var(--logo) center / contain no-repeat; }
.head h1 { font-family: "Instrument Serif", "Times New Roman", serif; font-weight: 400;
  font-size: clamp(44px, 7vw, 68px); line-height: 1.02; letter-spacing: -0.015em; text-shadow: var(--engrave); }
.head p { color: var(--ink-2); max-width: 520px; margin: 20px auto 0; font-size: 15px; }

.skin-switch { display: inline-flex; align-items: center; gap: 16px; margin-top: 38px; }
.skin-switch span { font-size: 9.5px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--ink-3); }

.sect { margin-top: 110px; }
.sect > h2 { font-family: "Instrument Serif", "Times New Roman", serif; font-weight: 400;
  font-size: 34px; text-align: center; text-shadow: var(--engrave); }
.sect > .sub { text-align: center; color: var(--ink-2); font-size: 14px; margin: 14px auto 0; max-width: 520px; }
.sect > .line { height: 1px; max-width: 120px; margin: 44px auto 0;
  background: var(--rule-d); box-shadow: 0 1px 0 var(--rule-l); }

.phones { display: flex; flex-wrap: wrap; gap: 60px 54px; justify-content: center; margin-top: 60px; }
.slot-cap { text-align: center; margin-top: 22px; font-size: 9.5px; letter-spacing: 0.22em;
  text-transform: uppercase; color: var(--ink-3); text-shadow: var(--engrave); }

.gal { display: grid; grid-template-columns: repeat(auto-fill, minmax(216px, 1fr)); gap: 56px 40px; margin-top: 60px; }
.cell { text-align: center; }
.cell .demo { min-height: 92px; display: grid; place-items: center; }
.cell .nm { font-size: 9.5px; letter-spacing: 0.22em; text-transform: uppercase;
  color: var(--ink-3); margin-top: 22px; text-shadow: var(--engrave); }
.cell .dsc { font-size: 12.5px; color: var(--ink-2); margin-top: 8px; line-height: 1.5; }

.note { max-width: 640px; margin: 110px auto 0; color: var(--ink-2); font-size: 13.5px; }
.note b { color: var(--ink); font-weight: 500; }
.note ul { margin: 14px 0 0 18px; }
.note li { margin-top: 8px; }
.note .rule { margin-bottom: 30px; }

@media (max-width: 700px) { .wrap { padding: 44px 16px 80px; } .phones { gap: 48px 0; } }
"""

GALERIE = """
<div class="cell">
  <div class="demo"><span class="hero sm">31,5</span></div>
  <div class="nm">Hlavní číslo</div>
  <div class="dsc">Jedno na obrazovku. Rytina do panelu, ne číslo v rámečku.</div>
</div>

<div class="cell">
  <div class="demo" style="display:block;align-self:center">
    <span class="lbl">Tento měsíc</span>
    <div class="rule mt2"></div>
  </div>
  <div class="nm">Popisek a linka</div>
  <div class="dsc">Hierarchii nese typografie. Oddělovač je vlasová rytina.</div>
</div>

<div class="cell">
  <div class="demo"><button class="pill">Stiskni</button></div>
  <div class="nm">Tlačítko</div>
  <div class="dsc">Stisk zapustí o 2 body a stín se obrátí dovnitř.</div>
</div>

<div class="cell">
  <div class="demo"><button class="lever on" onclick="this.classList.toggle('on')"></button></div>
  <div class="nm">Páčka</div>
  <div class="dsc">Nahrazuje systémový přepínač. Drží v poloze, cvakne.</div>
</div>

<div class="cell">
  <div class="demo"><button class="knob"><i class="mark"></i></button></div>
  <div class="nm">Knoflík</div>
  <div class="dsc">Vroubkování říká prstu, že se tím dá otáčet.</div>
</div>

<div class="cell">
  <div class="demo">
    <button class="medallion static running" aria-label="Hlavní nabídka">
      <i class="ring"></i><i class="face"><i class="logo"></i></i>
    </button>
  </div>
  <div class="nm">Medailon</div>
  <div class="dsc">Jediný trvale vystouplý předmět. Prstenec se točí, dokud běží stopky.</div>
</div>

<div class="cell">
  <div class="demo">
    <div class="flaps"><i class="flap">6</i><i class="flap">8</i><i class="flap gap"></i><i class="flap">4</i></div>
  </div>
  <div class="nm">Klapkové počítadlo</div>
  <div class="dsc">Číslice se překlápí postupně zprava. Jen na jedno číslo.</div>
</div>

<div class="cell">
  <div class="demo">
    <svg width="112" height="72" viewBox="0 0 64 42">
      <path class="dial-face" d="M2 40a30 30 0 0 1 60 0z"/>
      <path class="dial-tick major" d="M6 39 L11 38" fill="none"/>
      <path class="dial-tick" d="M32 12 L32 17" fill="none"/>
      <path class="dial-tick major" d="M58 39 L53 38" fill="none"/>
      <line class="dial-hand" x1="32" y1="39" x2="47" y2="26"/>
      <circle class="dial-pin" cx="32" cy="39" r="3"/>
      <path class="dial-glass" d="M2 40a30 30 0 0 1 44-26 34 34 0 0 0-30 26z"/>
    </svg>
  </div>
  <div class="nm">Budík</div>
  <div class="dsc">Ručička má setrvačnost, dojede a kousek přejede.</div>
</div>

<div class="cell">
  <div class="demo" style="gap:20px;display:flex;align-items:center">
    <i class="lamp" style="width:14px;height:14px"></i>
    <i class="lamp off" style="width:14px;height:14px"></i>
  </div>
  <div class="nm">Kontrolka</div>
  <div class="dsc">Nesvítí barvou, ale jasem a pulzem.</div>
</div>

<div class="cell">
  <div class="demo" style="display:block;align-self:center;width:100%">
    <div class="groove">Hledat</div>
  </div>
  <div class="nm">Drážka</div>
  <div class="dsc">Vstupní pole je zapuštěná drážka, ne krabice s rámečkem.</div>
</div>

<div class="cell">
  <div class="demo" style="display:block;align-self:center;width:100%">
    <div class="list tight" style="text-align:left">
      <div class="row"><span class="k">Hovor</span><span class="v">10:30</span></div>
      <div class="row"><span class="k">Podklad</span><span class="v muted">dnes</span></div>
    </div>
  </div>
  <div class="nm">Seznam</div>
  <div class="dsc">Řádky dělí rytá linka. Žádná karta na řádek.</div>
</div>

<div class="cell">
  <div class="demo" style="display:block;align-self:center;width:100%">
    <div class="swatches"></div>
  </div>
  <div class="nm">Tónová stupnice</div>
  <div class="dsc">Sytost vždy nula. Žádný modrý ani teplý nádech.</div>
</div>
"""

SWATCH_CSS = """
.swatches { display: flex; width: 100%; height: 46px; border-radius: 12px; overflow: hidden;
  box-shadow: inset 3px 3px 8px var(--sh), inset -3px -3px 8px var(--hi); }
.swatches i { flex: 1 0 auto; }
"""

SWATCHES = "".join(
    '<i style="background:%s"></i>' % c
    for c in ("#000", "#1e1e1e", "#6b6b6b", "#a8a8a8", "#d6d6d6", "#fff")
)

POZNAMKY = """
<div class="rule"></div>
<b>Poznámky k náhledu.</b>
<ul>
  <li>Statická ukázka v prohlížeči, ne prototyp. Slouží k odsouhlasení směru,
      než vznikne první řádek Swiftu.</li>
  <li>Rozvržení drží tři pravidla: displej je čelní panel přístroje, na obrazovce
      je nejvýš jeden vystouplý předmět, a oddělovat se má nejdřív mezerou,
      pak vlasovou linkou, plochou až nakonec.</li>
  <li>Chybí tu tři věci, které v appce ponesou většinu dojmu: zrno generované
      shaderem, broušený kov s podélným vláknem a hlavně odlesk, který se hýbe
      podle náklonu telefonu.</li>
  <li>Písma jsou nahrazená systémovými. V appce to je Instrument Serif na čísla
      a nadpisy a Google Sans Flex na rozhraní, obě už jsou self hostovaná na webu.</li>
  <li>Logo je vložené jako maska, aby se obarvilo podle skinu a aby náhled fungoval
      i po otevření z disku. Na ikonu aplikace bude potřeba vektor.</li>
  <li>Zdroj: <b>preview/ponk.css</b> a fragmenty v <b>preview/screens/</b>.
      Tenhle soubor je složený, upravovat se má zdroj a pak spustit
      <b>python3 preview/build.py</b>.</li>
</ul>
"""


def nacti(stem: str) -> str:
    p = SCREENS / (stem + ".html")
    if not p.exists():
        return ""
    t = p.read_text(encoding="utf-8").strip()
    # Vlastní styly fragmentu vytáhneme nahoru, ať jsou všechny na jednom místě.
    return t


def main() -> int:
    css = (PREVIEW / "ponk.css").read_text(encoding="utf-8")
    kusy = []
    chybi = []

    for nadpis, popis, polozky in SEKCE:
        telo = []
        for stem, caption in polozky:
            frag = nacti(stem)
            if not frag:
                chybi.append(stem)
                continue
            telo.append(
                '<div class="phone-slot">\n%s\n<p class="slot-cap">%s</p>\n</div>'
                % (frag, caption)
            )
        if not telo:
            continue
        kusy.append(
            '<section class="sect">\n<h2>%s</h2>\n<p class="sub">%s</p>\n'
            '<div class="line"></div>\n<div class="phones">\n%s\n</div>\n</section>'
            % (nadpis, popis, "\n".join(telo))
        )

    galerie = GALERIE.replace('<div class="swatches"></div>',
                              '<div class="swatches">%s</div>' % SWATCHES)
    kusy.append(
        '<section class="sect">\n<h2>Komponenty</h2>\n'
        '<p class="sub">Katalog je krátký schválně. Většina obsahu v appce '
        'není komponenta, je to text na panelu.</p>\n'
        '<div class="line"></div>\n<div class="gal">%s</div>\n</section>' % galerie
    )

    html = """<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Ponk, vizuální náhled</title>
<style>
/* Složeno skriptem preview/build.py. Needituj tenhle soubor, uprav zdroje. */
%s
%s
%s
</style>
</head>
<body class="skin-den">
%s
<div class="wrap">

  <header class="head">
    <i class="mark"></i>
    <h1>Ponk</h1>
    <p>Osobní přístroj pro sólo práci. Skeuomorfismus v čisté černobílé,
       jedno světlo vlevo nahoře, hloubka jen z materiálu a stínu.</p>
    <div class="skin-switch">
      <span>Den</span>
      <button class="lever" id="skin" aria-label="Přepnout skin"></button>
      <span>Noc</span>
    </div>
  </header>

%s

  <div class="note">%s</div>

</div>

<script>
  var lever = document.getElementById('skin');
  lever.addEventListener('click', function () {
    lever.classList.toggle('on');
    document.body.classList.toggle('skin-noc');
    document.body.classList.toggle('skin-den');
  });
</script>
</body>
</html>
""" % (css, STRANKA_CSS, SWATCH_CSS, DEFS, "\n\n".join(kusy), POZNAMKY)

    out = PREVIEW / "index.html"
    out.write_text(html, encoding="utf-8")

    # Znaky se skládají z kódů schválně, ať soubor sám neobsahuje pomlčku
    # a nespouštěl planý poplach při kontrole celého repozitáře.
    zakazane = [chr(c) for c in (0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212)]
    pomlcky = [c for c in zakazane if c in html]
    print("hotovo: %s, %d znaků" % (out, len(html)))
    print("obrazovek: %d" % sum(len(s[2]) for s in SEKCE))
    if chybi:
        print("chybí fragmenty: %s" % ", ".join(chybi))
    if pomlcky:
        print("POZOR, ve výstupu jsou pomlčky: %r" % pomlcky)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
