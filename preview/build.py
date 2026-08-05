#!/usr/bin/env python3
"""Složí dva výstupy ze sdíleného etalon.css a fragmentů v preview/screens/.

  /index.html         Etalon jako web appka, průchozí, na celý displej
  /nahled/index.html  galerie všech obrazovek v rámečcích telefonu

Obojí je jeden soubor, který funguje i po otevření z disku, bez serveru.
Spouští se z kořene repozitáře:  python3 preview/build.py
"""

import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PREVIEW = ROOT / "preview"
SCREENS = PREVIEW / "screens"

# ============================================================
# SPOLEČNÉ
# ============================================================

DEFS = """<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" class="grad-a"/><stop offset="1" class="grad-b"/></linearGradient>
<linearGradient id="glassBand" x1="0" y1="0.08" x2="1" y2="0.62">
<stop offset="0" class="gb-0"/><stop offset="0.5" class="gb-1"/><stop offset="1" class="gb-2"/></linearGradient>
<linearGradient id="glassLift" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" class="gl-0"/><stop offset="1" class="gl-1"/></linearGradient></defs></svg>"""

# Pořadí obrazovek. Klíč souboru, jméno pohledu v appce, popisek.
OBRAZOVKY = [
    ("01-panel", "panel", "Panel"),
    ("03-tyden", "tyden", "Týdenní pohled"),
    ("02-nabidka", "nabidka", "Hlavní nabídka"),
    ("04-zakazky", "zakazky", "Seznam zakázek"),
    ("05-zakazka", "zakazka", "Detail zakázky"),
    ("06-nova-zakazka", "nova", "Nová zakázka"),
    ("07-stopky", "stopky", "Stopky"),
    ("08-vykaz", "vykaz", "Výkaz hodin"),
    ("09-kasa", "kasa", "Kasa, měsíc"),
    ("10-zapis", "zapis", "Zápis, nahrávání"),
    ("11-hromadka", "hromadka", "Nezařazené"),
    ("12-hledani", "hledani", "Hledání"),
    ("13-nastaveni", "nastaveni", "Nastavení"),
]

# Rozdělení galerie do sekcí.
SEKCE = [
    ("Denní provoz", "Kam se dívám každý den. Panel odpoví na otázku jak na tom jsem, "
                     "nabídka je pod medailonem.",
     ["01-panel", "03-tyden", "02-nabidka"]),
    ("Zakázky", "Rozdělaná práce. Fáze, termíny a jedna věta o tom, co je další krok.",
     ["04-zakazky", "05-zakazka", "06-nova-zakazka"]),
    ("Čas a peníze", "Měření času a přehled o penězích. Tady má každá obrazovka "
                     "právě jeden přístroj.",
     ["07-stopky", "08-vykaz", "09-kasa"]),
    ("Zápis", "Nejpoužívanější věc v celé appce a hromádka, která z ní vzniká.",
     ["10-zapis", "11-hromadka"]),
    ("Zbytek", "Hledání pod tažením od horní hrany a nastavení.",
     ["12-hledani", "13-nastaveni"]),
]

POPISKY = {stem: nazev for stem, _, nazev in OBRAZOVKY}


def nacti(stem: str) -> str:
    p = SCREENS / (stem + ".html")
    return p.read_text(encoding="utf-8").strip() if p.exists() else ""


# ============================================================
# APPKA: propojení obrazovek
# ============================================================

# Sloty v liště, zleva doprava.
SLOTY = ["zakazky", "stopky", "kasa", "hromadka"]

# Moduly v hlavní nabídce podle popisku.
MODULY = {
    "Zakázky": "zakazky",
    "Stopky": "stopky",
    "Kasa": "kasa",
    "Diktafon": "hromadka",
    "Nastavení": "nastaveni",
}

# Cílené propojení uvnitř jednotlivých obrazovek.
SPOJE = {
    "01-panel": [
        ('<span class="lbl mt3">Pondělí',
         '<span class="lbl mt3" data-go="tyden">Pondělí'),
        ('<div class="pair mt4">\n        <span class="lbl">Tento měsíc</span>',
         '<div class="pair mt4" data-go="kasa">\n        <span class="lbl">Tento měsíc</span>'),
        ('<div class="hstack mt4">\n        <i class="lamp"></i>',
         '<div class="hstack mt4" data-go="zakazky">\n        <i class="lamp"></i>'),
    ],
    "04-zakazky": [
        ('<div class="item">', '<div class="item" data-go="zakazka">'),
        ('<div class="head-line mt3">', '<div class="head-line mt3" data-go="nova">'),
    ],
    "07-stopky": [
        ('<div class="txt muted center mt2">38,5 z 60 hodin',
         '<div class="txt muted center mt2" data-go="vykaz">38,5 z 60 hodin'),
    ],
    "12-hledani": [('<div class="item">', '<div class="item" data-go="zakazka">')],
    "13-nastaveni": [
        ('<span class="v">Podle systému</span>',
         '<button class="lever" data-skin role="switch" aria-checked="false" '
         'aria-label="Tmavý skin"></button>'),
        ('<span class="lbl mt5">Etalon 1.0, sestavení 84</span>',
         '<div class="pair mt4">\n          <span class="lbl">Náhled</span>\n'
         '          <div class="list tight">\n'
         '            <div class="row" data-go="rejstrik">\n'
         '              <span class="k">Všechny obrazovky</span>\n'
         '              <span class="v muted">13</span>\n'
         '            </div>\n          </div>\n        </div>\n\n'
         '        <span class="lbl mt5">Etalon 1.0, sestavení 84</span>'),
    ],
}

# Tlačítka, která někam vedou. Hledá se podle textu uvnitř.
TLACITKA = {
    "06-nova-zakazka": {"Založit": "zakazky"},
    "07-stopky": {"Stop": "panel"},
    "08-vykaz": {"Podklad k faktuře": "kasa"},
    "09-kasa": {"Fakturovat": "vykaz"},
    "11-hromadka": {"Potvrdit vše": "panel", "Projít po jednom": "zakazka"},
}


def propoj(stem: str, frag: str) -> str:
    """Z fragmentu galerie udělá průchozí obrazovku appky."""
    t = frag

    # Falešný stavový řádek a výřez patří do rámečku telefonu, ne na displej.
    t = t.replace('<i class="notch"></i>\n', "")
    t = re.sub(r'\s*<div class="statusbar">.*?</div>\s*\n', "\n", t, flags=re.S)

    # Sloty v liště, zleva doprava.
    poradi = iter(SLOTY)

    def slot(m):
        try:
            kam = next(poradi)
        except StopIteration:
            return m.group(0)
        return '<button data-go="%s" class="slot' % kam
    t = re.sub(r'<button class="slot', slot, t)

    # Medailon: stisk nabídka, podržení zápis. V nabídce vede zpátky na panel.
    kam = "panel" if stem == "02-nabidka" else "nabidka"
    t = t.replace('<button class="medallion',
                  '<button data-go="%s" data-hold="zapis" class="medallion' % kam)

    # Šipka zpět.
    t = t.replace('<button class="back', '<button data-back="1" class="back')

    # Moduly v nabídce.
    if stem == "02-nabidka":
        def modul(m):
            vnitrek = m.group(1)
            popis = re.search(r'<span class="lbl">([^<]+)</span>', vnitrek)
            jmeno = popis.group(1).strip() if popis else ""
            cil = MODULY.get(jmeno)
            atr = ('data-go="%s"' % cil) if cil else \
                  ('data-go="zatim-ne" data-nazev="%s"' % jmeno)
            return '<button %s class="mod">%s</button>' % (atr, vnitrek)
        t = re.sub(r'<button class="mod">(.*?)</button>', modul, t, flags=re.S)

    # Celá obrazovka zápisu je jedno velké tlačítko, puštění uloží.
    if stem == "10-zapis":
        t = t.replace('<div class="stage">', '<div class="stage" data-go="hromadka">')

    for hledej, nahrad in SPOJE.get(stem, []):
        if hledej in t:
            t = t.replace(hledej, nahrad)

    for popis, cil in TLACITKA.get(stem, {}).items():
        t = re.sub(r'(<button class="pill[^"]*")(>\s*' + re.escape(popis) + r')',
                   r'\1 data-go="' + cil + r'"\2', t)

    return t


def vyrez_obrazovku(frag: str):
    """Vrátí (vlastní styl, obsah .screen i s jeho třídami)."""
    styl = "\n".join(re.findall(r"<style>(.*?)</style>", frag, flags=re.S))
    telo = re.sub(r"<style>.*?</style>", "", frag, flags=re.S)
    m = re.search(r'<div class="phone">\s*(<div class="screen.*</div>)\s*</div>',
                  telo, flags=re.S)
    return styl, (m.group(1) if m else telo).strip()


REJSTRIK = """<div class="screen rejstrik">
  <div class="stage">
    <span class="lbl mt3">Náhled</span>
    <div class="pair mt4">
      <span class="lbl">Všechny obrazovky</span>
      <div class="list tight">
%s
      </div>
    </div>
    <span class="lbl mt5">Rozcestník náhledu, ne obrazovka appky.
      Vede i tam, kam se z appky zatím nedá doklikat.</span>
  </div>
  <div class="dock">
    <i class="dock-rule"></i>
    <div class="slots">
      <button data-go="zakazky" class="slot"><svg width="20" height="20" viewBox="0 0 24 24"><path d="M3 8h18M5 8v11h14V8M9 8V5h6v3"/></svg><span class="nm">Zakázky</span></button>
      <button data-go="stopky" class="slot"><svg width="20" height="20" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg><span class="nm">Čas</span></button>
      <span class="hole"></span>
      <button data-go="kasa" class="slot"><svg width="20" height="20" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 11h18M7 15h4"/></svg><span class="nm">Kasa</span></button>
      <button data-go="hromadka" class="slot"><svg width="20" height="20" viewBox="0 0 24 24"><rect x="8" y="3" width="8" height="12" rx="4"/><path d="M5 12a7 7 0 0 0 14 0M12 19v3"/></svg><span class="nm">Zápis</span></button>
    </div>
    <i class="well-round"></i>
    <button data-go="nabidka" data-hold="zapis" class="medallion" aria-label="Hlavní nabídka">
      <i class="ring"></i><i class="face"><i class="logo"></i></i>
    </button>
  </div>
</div>"""

UVOD = """<div class="uvod" id="uvod">
  <i class="znak"></i>
  <div class="title mt4">Etalon</div>
  <div class="list mt4">
    <div class="row"><span class="k">Medailon</span><span class="v">nabídka</span></div>
    <div class="row"><span class="k">Podržet medailon</span><span class="v">zápis</span></div>
    <div class="row"><span class="k">Tažení od horní hrany</span><span class="v">hledání</span></div>
    <div class="row"><span class="k">Datum na panelu</span><span class="v">týden</span></div>
  </div>
  <span class="lbl mt5">Ťukni kamkoli. Tohle se ukáže jen jednou.</span>
</div>"""


def sestav_appku(css: str) -> str:
    styly, pohledy = [], []
    for stem, jmeno, nazev in OBRAZOVKY:
        frag = nacti(stem)
        if not frag:
            continue
        styl, obrazovka = vyrez_obrazovku(propoj(stem, frag))
        if styl.strip():
            styly.append(styl.strip())
        pohledy.append('<div class="view" data-view="%s" data-nazev="%s">\n%s\n</div>'
                       % (jmeno, nazev, obrazovka))

    radky = "\n".join(
        '        <div class="row" data-go="%s"><span class="k">'
        '<i class="cislo">%02d</i>%s</span></div>' % (jmeno, i + 1, nazev)
        for i, (_, jmeno, nazev) in enumerate(OBRAZOVKY)
    )
    pohledy.append('<div class="view" data-view="rejstrik" data-nazev="Rejstřík">\n%s\n</div>'
                   % (REJSTRIK % radky))

    app_css = (PREVIEW / "app.css").read_text(encoding="utf-8")
    app_js = (PREVIEW / "app.js").read_text(encoding="utf-8")

    return """<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no">
<title>Etalon</title>
<meta name="description" content="Osobní přístroj pro sólo práci. Zakázky, čas, peníze a zápisky na jednom místě.">
<meta name="theme-color" content="#ececec">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b0b0b">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Etalon">
<meta name="robots" content="noindex">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<link rel="icon" href="/icons/icon-192.png" sizes="192x192">
<style>
/* Složeno skriptem preview/build.py. Needituj tenhle soubor, uprav zdroje. */
%s
%s
%s
</style>
</head>
<body class="app skin-den">
%s
%s
%s
<div class="hlaska" id="hlaska"></div>
%s
<script>
%s
</script>
</body>
</html>
""" % (css, app_css, "\n".join(styly), DEFS, "\n\n".join(pohledy), UVOD, "", app_js)


# ============================================================
# GALERIE
# ============================================================

GALERIE_CSS = """
.wrap { max-width: 1240px; margin: 0 auto; padding: 72px 28px 120px; }
.head { text-align: center; margin-bottom: 96px; }
.head .mark { width: 46px; height: 46px; margin: 0 auto 26px; background: var(--ink);
  -webkit-mask: var(--logo) center / contain no-repeat; mask: var(--logo) center / contain no-repeat; }
.head h1 { font-family: "Instrument Serif", "Times New Roman", serif; font-weight: 400;
  font-size: clamp(44px, 7vw, 68px); line-height: 1.02; letter-spacing: -0.015em; text-shadow: var(--engrave); }
.head p { color: var(--ink-2); max-width: 520px; margin: 20px auto 0; font-size: 15px; }
.head .odkaz { display: inline-block; margin-top: 26px; font-size: 12.5px; color: var(--ink-2);
  border-bottom: 1px solid var(--rule-d); text-decoration: none; padding-bottom: 3px; }
.skin-switch { display: inline-flex; align-items: center; gap: 16px; margin-top: 30px; }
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
.swatches { display: flex; width: 100%; height: 46px; border-radius: 12px; overflow: hidden;
  box-shadow: inset 3px 3px 8px var(--sh), inset -3px -3px 8px var(--hi); }
.swatches i { flex: 1 0 auto; }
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
    <span class="lbl">Tento měsíc</span><div class="rule mt2"></div>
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
  <div class="dsc">Nese značku O a I, takže stav drží i tvarem, ne jen polohou.</div>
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
      <path class="dial-hand" transform="rotate(49 32 39)" d="M32 14.6 L32.85 39 L31.15 39 Z"/>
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
  <div class="demo" style="display:block;align-self:center;width:100%"><div class="groove">Hledat</div></div>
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
  <div class="demo" style="display:block;align-self:center;width:100%"><div class="swatches">SWATCHES</div></div>
  <div class="nm">Tónová stupnice</div>
  <div class="dsc">Sytost vždy nula. Žádný modrý ani teplý nádech.</div>
</div>
"""

POZNAMKY = """
<div class="rule"></div>
<b>Poznámky k náhledu.</b>
<ul>
  <li>Tohle je galerie. Průchozí appka je na <b><a href="/" style="color:inherit">kořeni webu</a></b>,
      dá se přidat na plochu telefonu a funguje i offline.</li>
  <li>Rozvržení drží tři pravidla: displej je čelní panel přístroje, na obrazovce
      je nejvýš jeden vystouplý předmět, a oddělovat se má nejdřív mezerou,
      pak vlasovou linkou, plochou až nakonec.</li>
  <li>Chybí tu tři věci, které v nativní appce ponesou většinu dojmu: zrno generované
      shaderem, broušený kov s podélným vláknem a hlavně odlesk, který se hýbe
      podle náklonu telefonu.</li>
  <li>Písma jsou nahrazená systémovými. V appce to je Instrument Serif na čísla
      a nadpisy a Google Sans Flex na rozhraní, obě už jsou self hostovaná na webu.</li>
  <li>Zdroj: <b>preview/etalon.css</b> a fragmenty v <b>preview/screens/</b>.
      Skládá se to příkazem <b>python3 preview/build.py</b>.</li>
</ul>
"""

SWATCHES = "".join('<i style="background:%s"></i>' % c
                   for c in ("#000", "#1e1e1e", "#6b6b6b", "#a8a8a8", "#d6d6d6", "#fff"))


def sestav_galerii(css: str) -> str:
    kusy = []
    for nadpis, popis, polozky in SEKCE:
        telo = []
        for stem in polozky:
            frag = nacti(stem)
            if frag:
                telo.append('<div class="phone-slot">\n%s\n<p class="slot-cap">%s</p>\n</div>'
                            % (frag, POPISKY.get(stem, stem)))
        if telo:
            kusy.append('<section class="sect">\n<h2>%s</h2>\n<p class="sub">%s</p>\n'
                        '<div class="line"></div>\n<div class="phones">\n%s\n</div>\n</section>'
                        % (nadpis, popis, "\n".join(telo)))

    kusy.append('<section class="sect">\n<h2>Komponenty</h2>\n'
                '<p class="sub">Katalog je krátký schválně. Většina obsahu v appce '
                'není komponenta, je to text na panelu.</p>\n'
                '<div class="line"></div>\n<div class="gal">%s</div>\n</section>'
                % GALERIE.replace("SWATCHES", SWATCHES))

    return """<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Etalon, vizuální náhled</title>
<meta name="robots" content="noindex">
<style>
/* Složeno skriptem preview/build.py. Needituj tenhle soubor, uprav zdroje. */
%s
%s
</style>
</head>
<body class="skin-den">
%s
<div class="wrap">
  <header class="head">
    <i class="mark"></i>
    <h1>Etalon</h1>
    <p>Osobní přístroj pro sólo práci. Skeuomorfismus v čisté černobílé,
       jedno světlo vlevo nahoře, hloubka jen z materiálu a stínu.</p>
    <br><a class="odkaz" href="/">Otevřít průchozí appku</a>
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
""" % (css, GALERIE_CSS, DEFS, "\n\n".join(kusy), POZNAMKY)


# ============================================================
def main() -> int:
    css = (PREVIEW / "etalon.css").read_text(encoding="utf-8")

    app = sestav_appku(css)
    (ROOT / "index.html").write_text(app, encoding="utf-8")

    galerie = sestav_galerii(css)
    (ROOT / "nahled").mkdir(exist_ok=True)
    (ROOT / "nahled" / "index.html").write_text(galerie, encoding="utf-8")

    print("appka:   /index.html, %d znaků" % len(app))
    print("galerie: /nahled/index.html, %d znaků" % len(galerie))
    print("obrazovek: %d" % len(OBRAZOVKY))

    chybi = [s for s, _, _ in OBRAZOVKY if not nacti(s)]
    if chybi:
        print("chybí fragmenty: %s" % ", ".join(chybi))

    zakazane = [chr(c) for c in (0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212)]
    for jmeno, obsah in (("appka", app), ("galerie", galerie)):
        p = [c for c in zakazane if c in obsah]
        if p:
            print("POZOR, v %s jsou pomlčky: %r" % (jmeno, p))
            return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
