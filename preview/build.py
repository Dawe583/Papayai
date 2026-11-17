#!/usr/bin/env python3
"""Složí dva výstupy ze sdíleného etalon.css a fragmentů v preview/screens/.

  /index.html         Papayai jako web appka, průchozí, na celý displej
  /nahled/index.html  galerie všech obrazovek v rámečcích telefonu

Obojí je jeden soubor, který funguje i po otevření z disku, bez serveru.
Spouští se z kořene repozitáře:  python3 preview/build.py
"""

import hashlib
import json
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
PREVIEW = ROOT / "preview"
SCREENS = PREVIEW / "screens"

SESTAVENI = "100"

# Jméno appky tak, jak ho vidí člověk. Jediné místo v sestavení, odkud se
# bere: v title, v jméně na ploše telefonu, v načítací obrazovce i v hlavičce
# galerie. Soubor etalon.css, jmenná oblast window.Etalon, klíč úložiště
# 'etalon-data' a jméno databáze 'etalon' se tím NEMĚNÍ, jsou to
# identifikátory a jejich přejmenování by osiřelo lidem data. Proč to tak
# je, stojí v docs/11-pojmenovani.md, oddíl Proč se jméno appky mění jen
# na displeji.
JMENO = "Papayai"

# ============================================================
# HLIDAC VYMYSLENYCH DAT
#
# ZADANI DAVIDA ZE 3. ZARI 2026, doslova: "vsechny vymyslena data,
# ktera jsem sam nezapsal uplne odstran (...) Nechci tam mit zadna
# fiktivni data co jsi pridal nebo vytvoril a uz nikdy tam nic
# takoveho nedavej absolutne."
#
# CO TU BYLO DRIV A PROC TO NESTACILO. Hlidac byl seznam peti jmen
# vymyslenych klientu (Galochrom, MedicalStore, Ippa Caffe, Autoservis
# Topinka, Ergosenc), ktera v repozitari kdysi lezela. Seznam jmen je
# slaby hlidac, protoze kazde nove vymyslene jmeno ho obejde, a taky
# obeslo: 3. zari 2026 bylo v sestavene appce 30 vymyslenych zaznamu
# (patnact klientu tvaru slovo Client plus pismeno A az E, trinact
# cisel faktur, jedna objednavka a jeden mail) a v galerii 110,
# a sestaveni u toho hlasilo
# "vymyslena data: ani v appce, ani v galerii". Brana lhala.
#
# HLIDA SE TVAR, NE JMENO. Zaznam Davidova businessu ma tvar: jmeno
# klienta, cislo faktury, cislo objednavky, mail, telefon, ICO. Kdyz
# takovy tvar vznikne v sestaveni, je to vymysleny zaznam, protoze
# skutecna data do sestaveni nikdy nejdou: appka je cte ze Supabase
# a fragmenty jsou navrh, ne obsah.
#
# CO NENI VYMYSLENY ZAZNAM. Davidova vlastni adresa, kterou appka
# ukazuje jako svoji, a zastupny tvar v napovede pole (placeholder),
# ktery ukazuje FORMAT, ne konkretni zaznam. Oboji stoji v POVOLENE
# nize, jmenovite a s duvodem.
#
# ZKUSEBNI DATA KE ZKOUSKAM se vyrabeji za behu ve vyrobData()
# v preview/projdi.js, zapisuji se do uloziste prohlizece, ktery brana
# zahodi, a do zadneho sestaveni se nedostanou. Tenhle hlidac je proto
# nevidi a videt nema.
# ============================================================
VYMYSLENE_TVARY = (
    ("jmeno klienta", r"\b(?:Client|Klient)\s+[A-Z]\b"),
    ("jmeno dodavatele", r"\b(?:Supplier|Dodavatel)\s+[A-Z]\b"),
    ("jmeno osoby", r"\b(?:Person|Osoba)\s+[A-Z]\d?\b"),
    ("jmeno mesta", r"\b(?:City|Mesto|M\u011bsto)\s+[A-Z]\b"),
    ("cislo faktury", r"\b20\d{2}/\d{3}\b"),
    ("cislo objednavky", r"\bOBJ\s+20\d{2}/\d{3}\b"),
    ("ICO", r"\b0000000\d\b"),
    ("telefon", r"\+420[\s0-9]{7,}"),
    # 28. zari 2026, plany k Apple: vzor mailu cetl i suffix
    # meritka. V "papayai-16x16@1x.png", coz je skutecny soubor v
    # ios/Papayai/Papayai/Assets.xcassets/AppIcon.appiconset/, se
    # \b pred "papayai-16x16" pres zavinac naskocil na domenu
    # "1x.png" a brana hlasila 28 nalezu, zadny zaznam. Vylucene
    # jsou jen 1x, 2x a 3x za zavinacem, tri meritka od Apple.
    # Adresu, ktera je vymysleny zaznam, vzor hlasi porad: ma za
    # zavinacem domenu, ktera meritkem neni, a ta projde. Toto je
    # jedina zmena, zbytek vzoru je stejny.
    ("mail", r"\b[A-Za-z0-9._%%-]+@(?!1x\b|2x\b|3x\b)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    # 4. zari 2026, faze 0 vlny 18: jmeno osoby tvaru iniciala, tecka
    # a prijmeni. Prezilo v 45-pipeline.html, protoze zadny z tvaru
    # vyse ho nezna. Lookbehind misto \b vlevo, protoze proste \b
    # chytalo konce verzalkovych slov v komentarich (namereno na
    # 15-faktura.html, 30-report.html a 31-ukony.html) a lookbehind na
    # pismeno zase chytal prozu v docs ("draha H. Mereni", "B.\nSestaveni").
    # Zaznam businessu stoji ve fragmentu jako HODNOTA POLE, tedy hned za
    # znackou, uvozovkou nebo na zacatku radku; tam se meri, v proze ne.
    # Namereno 4. zari nad screens, moduly, css, js i docs: jediny nalez
    # byl 45-pipeline.html:137, ten pravy.
    (
        "jmeno osoby s inicialou",
        r"(?:(?<=>)|(?<=\")|(?<=')|(?<=\n)|^)[A-Z]\. ?[A-Z][a-z\u00e0-\u017f]{2,}\b",
    ),
)

# Jmenovite povolene vyjimky. Kazda musi rict, PROC neni vymysleny
# zaznam. Kdo sem pripise radek bez duvodu, obesel zadani vyse.
POVOLENE = {
    # Adresa, na kterou appka hlasi chyby a pod kterou se David
    # prihlasuje. Je to jeho vlastni udaj, ne vymysleny zaznam.
    "david@dsak.tech",
    # Adresa autora commitu, kterou predepisuje CLAUDE.md (oddil
    # Autorstvi commitu) a kterou nesou workflow hunter.yml, tym.yml
    # a seo.yml v kroku commitu. Vzor mailu vyse nezna plus, takze ji
    # hlidac vidi bez "62934141+" pred zavinacem: fikce.py nad
    # .github/workflows/seo.yml hlasil 5. zari 2026 jeden nalez
    # (radek 316). Je to Davidova vlastni adresa na GitHubu, ne
    # vymysleny zaznam; kazda JINA adresa users.noreply.github.com
    # zustava zakazana, patri skutecnym lidem.
    "Dawe583@users.noreply.github.com",
}

# ============================================================
# SPOLEČNÉ
# ============================================================

# Sdílené SVG definice. Přechody nese sklo ciferníků; maska skinSrpek
# patří značce Skin v patě boku (PATA v app.js): krytka masky ve skinu
# Noc přejede do kola a ukousne z něj srpek, pohyb řeší app.css.
# Kopie těchhle definic je v preview/dev.js a musí sedět, viz tam.
DEFS = """<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" class="grad-a"/><stop offset="1" class="grad-b"/></linearGradient>
<linearGradient id="glassBand" x1="0" y1="0.08" x2="1" y2="0.62">
<stop offset="0" class="gb-0"/><stop offset="0.5" class="gb-1"/><stop offset="1" class="gb-2"/></linearGradient>
<linearGradient id="glassLift" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" class="gl-0"/><stop offset="1" class="gl-1"/></linearGradient>
<mask id="skinSrpek" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24">
<rect width="24" height="24" fill="#fff"/><circle class="srpek" cx="22" cy="1" r="7" fill="#000"/></mask></defs></svg>"""

# Pořadí obrazovek. Klíč souboru, jméno pohledu v appce, popisek.
#
# SLOUČENÍ OBRAZOVEK NA JEDENÁCT (docs/16-backlog.md, položka 12) ubralo
# první dávkou pět položek. Panel zanikl celý a domovskou obrazovkou je
# Cash, protože obě nesly totéž hlavní číslo z téže funkce. Audit se stal
# oddílem Runwaye. Rok s předpovědí, Podklad k faktuře a Scenarios
# přestaly být obrazovkami a jsou z nich vysunuté plochy, viz PLACHTY níž.
OBRAZOVKY = [
    ("21-uvod", "uvod", "First run"),
    ("36-prehled", "prehled", "Overview"),
    ("02-nabidka", "nabidka", "Main menu"),
    ("04-zakazky", "zakazky", "Jobs"),
    ("05-zakazka", "zakazka", "Job detail"),
    ("06-nova-zakazka", "nova", "New job"),
    ("23-vyhled", "vyhled", "Runway"),
    ("09-kasa", "kasa", "Cash"),
    ("10-zapis", "zapis", "Capture, recording"),
    ("11-hromadka", "hromadka", "Inbox"),
    ("12-hledani", "hledani", "Search"),
    ("51-knihovna", "knihovna", "Library"),
    ("17-klienti", "klienti", "Clients"),
    ("18-klient", "klient", "Client detail"),
    ("19-nabidky", "nabidky", "Proposals"),
    ("20-sliby", "sliby", "Promises"),
    ("24-terminy", "terminy", "Deadlines"),
    # Kalendar, viz docs/25-vlna5-funkce.md. Jedina obrazovka, kterou
    # registrace zaklada predem jako prazdny skeleton, aby agent vlny 5B
    # nemusel sahat do build.py (vlastnictvi souboru, docs/22-agenti.md).
    ("37-kalendar", "kalendar", "Calendar"),
    ("50-seo", "seo", "SEO"),
    ("26-radar", "radar", "Radar"),
    ("27-outreach", "outreach", "Outreach"),
    # LAutomation, viz docs/27-vlna8.md, oddíl 5. Dva moduly nad cizí
    # pipeline (Next.js + Supabase). Čtou RESTem (PostgREST) jen pro
    # čtení; připojení si člověk vyplní v Settings, takže appka se do
    # cizí databáze nepřihlašuje natvrdo.
    ("38-automation-leads", "automation-leads", "Leads"),
    ("39-automation-sends", "automation-sends", "Sends"),
    # Tri obrazovky vlny dodelani mainu (docs/28-main-dodelani.md).
    # Registrace je zaklada predem jako prazdny skeleton, tymz postupem
    # jako Kalendar vys: registrace saha na ctyri mista naraz a kdyby si
    # ji delal kazdy agent sam, prepsali by si praci v build.py, data.js
    # i v nabidce. Agent pak vlastni jediny soubor, svou obrazovku.
    ("40-automation-accounts", "automation-accounts", "Accounts"),
    ("41-automation-replies", "automation-replies", "Replies"),
    ("42-automation", "automation", "Automation"),
    # Tým, viz docs/15-rozdelovnik-reporty-github.md. Board a Report jsou
    # moduly a stojí v nabídce, Actions ne: ty se otevírají tažením
    # medailonu nahoru, protože rozcestník vede na místa, ne na úkony.
    #
    # ZMĚŘENO A OPRAVENO 26. září 2026. Tato věta byla dlouho napůl
    # pravdivá: Report v `Etalon.data.MODULY` byl a v `MENU_SKUPINY`
    # v `preview/moduly/50-system.js` také, ale Board tam chyběl v obou,
    # takže `seskupMenu()` pro něj vrátil prázdný řádek a v nabídce se
    # nikdy neukázal. Dostupný byl jen přes Index a přes
    # `data-go="board"` v `33-pripojeni.html:495`. Dnes je Board v
    # `MODULY` (`preview/data.js:2190`) a ve skupině Tools
    # (`preview/moduly/50-system.js:403`), tedy v pořadí této registrace.
    # Změnu hlídá `node prime/brany.js build`, který vypisuje počet
    # modulů v nabídce: před opravou 19, po opravě 20.
    ("29-board", "board", "Board"),
    ("30-report", "report", "Report"),
    ("31-ukony", "ukony", "Actions"),
    ("32-github", "github", "GitHub"),
    ("33-pripojeni", "pripojeni", "GitHub connection"),
    ("34-prihlaseni", "prihlaseni", "Sign in"),
    ("22-data", "data", "Data and backup"),
    ("13-nastaveni", "nastaveni", "Settings"),
    # Zásady soukromí, docs/29-appstore.md oddíl 4, položky B1 a B2.
    # Guideline 5.1.1(i) chce obojí: pole s adresou v obchodě a odkaz
    # uvnitř appky. Obrazovka schválně NENÍ v Etalon.data.MODULY:
    # rozcestník vede na místa, kam se chodí pracovat, a modul se dá
    # v úpravě nabídky vypnout (50-system.js, zapnuteModuly). Odkaz na
    # zásady, který jde vypnout, je odkaz, který u recenze nemusí být.
    # Cesta do ní je řádek Indexu, na který je tlačítko v Settings
    # (13-nastaveni.html:1188), tedy táž cesta, jakou mají Data a
    # Připojení. Řádek pod mřížkou v 02-nabidka.html je dnes jen ve skle:
    # kůže Surface schová celý .console-aside (console.css:159 a :290),
    # a body:is(.skin-den,.skin-noc) si appka nasazuje vždy (app.js:2315), takže ve
    # skutečně dodávané kůži tenhle řádek nemá box. Změřeno v Chromium
    # na sestaveném index.html 26. září 2026, 1440 i 402, obě kůže:
    # Nastavení → Index → Privacy policy, dvě kliky, cíl data-view=
    # "soukromi". Tlačítko v menu zůstává jako funkce ve skle.
    ("43-soukromi", "soukromi", "Privacy policy"),
    # BUSINESS vlna, docs/38-vlna15.md. Sest novych obrazovek nad
    # vlastnimi daty: cashflow, pipeline, klient-plus, provoz,
    # dokumenty a ridic. Renderery uz v modulech jsou, tady se jen
    # registruji do appky i galerie.
    ("44-cashflow", "cashflow", "Cashflow"),
    ("45-pipeline", "pipeline", "Pipeline"),
    ("46-klient", "klient-plus", "Client plus"),
    ("47-provoz", "provoz", "Operations"),
    ("48-dokumenty", "dokumenty", "Documents"),
    ("49-ridic", "ridic", "Driver overview"),
]

# Rozdělení galerie do sekcí. Jména sekcí jdou podle docs/11-pojmenovani.md,
# takže se nadpis v galerii shoduje s tím, co je vidět v liště a v nabídce.
#
# JEDNA OBRAZOVKA V GALERII CHYBI ZAMYSLENE: 50-seo. Je v OBRAZOVKY
# (radek 192) a v aplikaci bezi, jen neni soucasti prezentacni galerie.
# PROC: SEO studio se do ramu nevejde. V rozvrzeni galerie vychazi plocha
# 1863 proti ramecku, tedy preteceni -1810 bodu, coz brana check
# nameri. Bez priznane vyjimky ji brana vyridi jako POZOR a to je jeji
# spravne chovani: ma odmitnout obrazovku, ktera se do ramu nevejde.
# VYJIMKU NEPRIDAVAME. Oslabila by branu kvuli jednomu kosmetickemu
# bodu, coz je presne to, kvuli cemu tu nejsou. Spravna odpoved je
# "obrazovka do galerie nepatri", ne "vpustime ji a pridame vyjimku".
# VYJIMKY ziraji preview/check.js, radek 146, a to neni soubor, ktery
# se kvuli galerii upravuje.
SEKCE = [
    (
        "Every day",
        "What I look at every day. Home opens first and sums it "
        "all up at once, Cash answers the money question, the menu "
        "sits under the papaya.",
        ["36-prehled", "09-kasa", "02-nabidka"],
    ),
    (
        "Jobs",
        "A job is created, moved through phases and paid off. Hour "
        "tracking is gone entirely; a job runs on price, phase and deadline.",
        ["04-zakazky", "05-zakazka", "06-nova-zakazka"],
    ),
    (
        "Money",
        "Stage two. Cash is counted from payments, the VAT threshold "
        "watches the calendar year and the invoice draft falls out of it. "
        "The year and the draft are sheets of Cash and the job detail, "
        "not screens of their own.",
        ["14-kasa-rok"],
    ),
    (
        "Runway",
        "Predictable income, the main pain according to 05-vyzkum.md. "
        "Days left, the weighted pipeline and the deadlines work flows from. "
        "Audit is a section of Runway and Scenarios its sheet.",
        ["23-vyhled", "28-scenarios", "24-terminy"],
    ),
    (
        "Calendar",
        "Everything that is coming: job phases and deadlines, "
        "invoice due dates, promises given and findings from the Radar. "
        "One month at a time, with an .ics export for the phone calendar.",
        ["37-kalendar"],
    ),
    (
        "Capture",
        "Stage three. Catch a note, process the Inbox, search everything, "
        "and keep filed notes in the Library.",
        ["10-zapis", "11-hromadka", "12-hledani", "51-knihovna"],
    ),
    (
        "Sales",
        "Stage four. Who the client is, what I promised and which "
        "proposal lies unanswered.",
        [
            "17-klienti",
            "18-klient",
            "19-nabidky",
            "20-sliby",
            "26-radar",
            "27-outreach",
        ],
    ),
    (
        "Automation",
        "The LinkedIn pipeline lives in LAutomation, its own Supabase "
        "project. Leads is the queue of companies to approach, Sends is "
        "what went out today against the daily cap. Read only: the "
        "sending itself stays inside LAutomation.",
        [
            "42-automation",
            "38-automation-leads",
            "39-automation-sends",
            "40-automation-accounts",
            "41-automation-replies",
        ],
    ),
    (
        "Team",
        "The roster, who does what, a report for a period and actions in "
        "one tap. Both table and report are built from work already in the "
        "device; no new data is made for them.",
        [
            "29-board",
            "30-report",
            "31-ukony",
            "32-github",
            "33-pripojeni",
            "34-prihlaseni",
        ],
    ),
    (
        "Frame",
        "First run, data backup and settings. This is not a module, "
        "it is the frame around everything else. The privacy policy sits "
        "here too: it is the same promise the App Store listing links to, "
        "written once and shown inside the app.",
        ["21-uvod", "22-data", "13-nastaveni", "43-soukromi"],
    ),
    (
        "Business",
        "The whole company from one app. Cashflow with overdue "
        "reminders, sales pipeline, client contacts, operations, "
        "documents with numbering, and the driver overview with alerts.",
        [
            "49-ridic",
            "44-cashflow",
            "45-pipeline",
            "46-klient",
            "47-provoz",
            "48-dokumenty",
        ],
    ),
]

# Vysunuté plochy. Klíč souboru, jméno plochy, popisek.
#
# Není to obrazovka: nemá lištu, nevede na ni historie a zavírá se tažením
# dolů. Do appky jde jako <template>, ze kterého si modul obsah vytáhne
# a pošle ho do plachta() v app.js; do galerie jde jako každý jiný
# fragment, protože referenční list má ukazovat i to, co se vysouvá.
#
# Modul o ni říká rámu jménem (window.Etalon.plochy), takže staré cesty
# jdi('faktura', id) a data-go="scenarios" fungují dál a nikdo je nemusel
# přepisovat.
#
# Plocha nemusí žít ve vlastním fragmentu. Od vlny 20 ji smí hostit i
# obrazovka: značka <template data-plocha="..."> za jejím .stage, kterou
# sesbírá plochy_ze_vstricenych() v sestav_appku. Podklad k faktuře tak
# stojí v 05-zakazka.html, ne tady a ne ve vlastním souboru.
PLACHTY = [
    ("14-kasa-rok", "kasa-rok", "Year and forecast"),
    ("28-scenarios", "scenarios", "Scenarios"),
]

POPISKY = {stem: nazev for stem, _, nazev in OBRAZOVKY + PLACHTY}


def nacti(stem: str) -> str:
    # Chybejici soubor ted neni tichy prazdny retezec, ale chyba.
    # Predtym to vracelo "" a build selhal potom, az nekde jinde, nebo
    # vubec: prazdny fragment se v sestaveni projevi jako prazdna
    # obrazovka, kterou projde kazda brana, protoze v ni neni co merit.
    # Nalezeno 26. zari 2026 pri pridavani nove obrazovky: zaznam v
    # OBRAZOVKY bez souboru ve screens/ je nejlevnejsi chyba, jakou
    # pri pridani udelat, a nejmene zjistitelna. Tady to pada rovnou.
    p = SCREENS / (stem + ".html")
    if not p.exists():
        raise SystemExit(
            "Build zastaven: v OBRAZOVKY nebo PLACHTY je %s, ale soubor %s chybi.\n"
            "Bud zaznam smaz, nebo soubor vytvor. Tichy prazdny fragment by se\n"
            "projevil jako prazdna obrazovka, kterou zadna brana neodhalila."
            % (stem, p)
        )
    text = p.read_text(encoding="utf-8").strip()
    return (
        text.replace("<!-- PUBLIC_SEO -->", panel_seo_public())
        if "<!-- PUBLIC_SEO -->" in text
        else text
    )


# ============================================================
# APPKA
#
# Fragmenty se tímhle skriptem needitují. Navigace je přímo v nich jako
# data-go, protože je to součást obrazovky, ne něco, co se na ni při
# skládání přilepí regulárním výrazem. Skript dělá jen dvě věci:
#   * pro appku vyhodí falešný výřez a stavový řádek, ty patří do rámečku
#     telefonu v galerii, ne na skutečný displej,
#   * rozbalí <div class="dock"></div> na celou lištu, aby se čtyři sloty
#     a medailon nemusely opisovat do každé obrazovky zvlášť.
# ============================================================

# Výchozí obsazení lišty, zleva doprava. V appce ho přepíše app.js podle
# nastavení, tohle je start a zároveň to, co vidí galerie.
SLOTY = [
    (
        "zakazky",
        "Jobs",
        '<path d="M4 8.5h16V20H4z"/><path d="M9.5 8.5V6h5v2.5"/><path d="M4 12.5h16"/>',
    ),
    (
        "vyhled",
        "Runway",
        '<path d="M4 16.5 9 11.5l3.5 3 5.5-5.5"/><path d="M14 8.5h3.5V12"/>',
    ),
    (
        "kasa",
        "Cash",
        '<path d="M4 7.5h16v11H4z"/><path d="M4 11h16"/><path d="M8.5 15h3.5"/>',
    ),
    (
        "hromadka",
        "Inbox",
        '<path d="M20 13.5 17.5 6h-11L4 13.5"/><path d="M4 13.5v6.5h16v-6.5"/>',
    ),
]


def slot(kam, jmeno, ikona, aktivni, prochozi):
    # NEU LISTA: slot je neu tlacitko, aktivni je prolis.
    # Trida slot zustava kvuli mechanice v app.js a etalon.css.
    # Pocet a cile se nemeni, aria-current a popisky zustavaji.
    # Prolis nese aria-pressed, stin kresli neu.css z var(--neu-*).
    tridy = "slot on" if kam == aktivni else "slot"
    atr = ' data-go="%s"' % kam if prochozi else ""
    if kam == aktivni:
        aria = ' aria-current="page" aria-pressed="true"'
    else:
        aria = ""
    return (
        '<button%s class="%s"%s>'
        '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">%s</svg>'
        '<span class="nm">%s</span></button>' % (atr, tridy, aria, ikona, jmeno)
    )


def dock(aktivni: str, prochozi: bool) -> str:
    """Statická lišta pro galerii a pro první vykreslení appky.

    MUSÍ SE ZNAK PO ZNAKU SHODOVAT S TÍM, CO KRESLÍ app.js
    (slotyKresli), a je to brána, ne úhlednost. Galerie data.js nepouští,
    takže co se tady složí, to se v ní i vyfotí, a brány kontrastu
    a kompozice měří právě galerii. Když se ty dvě lišty rozejdou, měří
    brána jinou lištu, než jaká se odesílá do telefonu, a nález i jeho
    nepřítomnost přestanou o appce cokoli tvrdit.

    VLNA 11 TU SROVNALA TŘI ROZDÍLY. Statická lišta nesla celou barevnou
    papáju ze zavaděče (značku z build.py, od 2. října 2026 pryč),
    kdežto appka od 30. srpna kreslí tři pecky; neměla vrstvu záře pod
    prstem ani lem čočky; a sloty stály v <div>, ne v <nav>, takže
    odečítač na telefonu o hlavní navigaci appky nevěděl, ačkoli na
    stole ji jako navigaci hlásila.

    NEU LISTA: deska je mekka vystoupla plocha neu-card, sloty jsou
    neu-btn s ikonou a popiskem, aktivni slot je prolis pres
    aria-pressed a More je paty pojmenovany cil.
    aria-current a popisky zustavaji.
    Stin kresli jen neu.css z var(--neu-*), nic jineho stin nenese.
    """
    kusy = [slot(k, j, i, aktivni, prochozi) for k, j, i in SLOTY]
    vice = slot(
        "nabidka",
        "More",
        '<circle cx="5" cy="12" r="1.5" fill="currentColor" stroke="none"/>'
        '<circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none"/>'
        '<circle cx="19" cy="12" r="1.5" fill="currentColor" stroke="none"/>',
        aktivni == "nabidka",
        prochozi,
    )
    return (
        '<div class="dock neu-card"%s>\n'
        '      <i class="zar"></i>\n'
        '      <i class="dock-rule"></i>\n'
        '      <nav class="slots" aria-label="Primary navigation">\n        %s\n      </nav>\n'
        '      <i class="well-round"></i>\n    </div>'
        % (
            ' data-slot="%s"' % aktivni if aktivni else "",
            "\n        ".join(kusy + [vice]),
        )
    )


def rozbal_listu(frag: str, prochozi: bool) -> str:
    """Nahradí <div class="dock" data-slot="x"></div> celou lištou."""

    def nahrad(m):
        return dock(m.group(1) or "", prochozi)

    return re.sub(
        r'<div class="dock"(?:\s+data-slot="([a-z-]+)")?\s*></div>', nahrad, frag
    )


def moduly_z_dat() -> list:
    """Trojice (jméno, pohled, ikona) z Etalon.data.MODULY, v pořadí, jak
    jsou tam. Ikona se čte od 30. září 2026, aby se porovnávala i
    geometrie, ne jen název a pohled."""
    zdroj = (PREVIEW / "data.js").read_text(encoding="utf-8")
    m = re.search(r"var MODULY = \[(.*?)\n  \];", zdroj, flags=re.S)
    if not m:
        return []
    return [
        (jm, kam, ico or "")
        for jm, kam, ico in re.findall(
            r"\{ jm: '([^']+)', kam: '([^']+)'(?:,\s*ico: '([^']*)')?\s*\}",
            m.group(1),
            flags=re.S,
        )
    ]


def moduly_z_fragmentu() -> list:
    """Totéž ze statického opisu v 02-nabidka.html."""
    frag = nacti("02-nabidka")
    mrizka = re.search(
        r'<div class="mods[^"]*"[^>]*>(.*?)\n      </div>', frag, flags=re.S
    )
    if not mrizka:
        return []
    return [
        (jm, kam)
        for kam, jm in re.findall(
            # Pohled smí nést i pomlčku (automation-leads), proto [a-z-].
            r'<button class="mod" data-go="([a-z-]+)">.*?<span class="lbl">([^<]+)</span>',
            mrizka.group(1),
            flags=re.S,
        )
    ]


def ikony_z_fragmentu() -> dict:
    """Geometrie ikony ze statického opisu v 02-nabidka.html, podle
    (jméno, pohled). Nové od 30. září 2026: dřív se v této bráně
    porovnávaly jen názvy a pohledy, takže duplikát kresby v tomhle
    souboru vedle `preview/data.js` prošel bez hlasu."""
    frag = nacti("02-nabidka")
    mrizka = re.search(
        r'<div class="mods[^"]*"[^>]*>(.*?)\n      </div>', frag, flags=re.S
    )
    if not mrizka:
        return {}
    vysledek = {}
    for kam, vnitro, jm in re.findall(
        r'<button class="mod" data-go="([a-z-]+)">(.*?)'
        r'<span class="lbl">([^<]+)</span>',
        mrizka.group(1),
        flags=re.S,
    ):
        # Ikona leží uvnitř obalů `<span class="q-polozka klik">` a
        # `<span class="znak">`, takže se hledá až za `data-go`, ne
        # těsně za závorku tlačítka. První pokus tohoto pravidla hledal
        # `<svg` těsně za `>` a našel dvacet prázdnýchikon, tedy nulu
        # geometrie, a kontrola ztiše nic nekontrolovala.
        svg = re.search(r"<svg[^>]*>(.*?)</svg>", vnitro, flags=re.S)
        vysledek[(jm, kam)] = svg.group(1).strip() if svg else ""
    return vysledek


def normalizuj_ikonu(ico: str) -> str:
    """Geometrie ikony bez ohledu na pořadí atributů.

    Nalez 30. září 2026: kontrola na první pokus spadla na skutečný
    rozdíl a na neskutečný zároveň. `Board` má v `preview/data.js`
    `<rect width="7" height="9" x="3" y="3" ...>` a ve fragmentu
    `<rect x="3" y="3" width="7" height="9" ...>`, tedy stejnou geometrii
    jiným pořadím atributů. Kdyby se porovnával řetězec, brána by hlásila
    nález, který na displeji není, a to je nejhorší druh falešného
    nálezu, jaký tato brána sama popisuje ve své hlavičce.

    Proto se každý zápis rozloží na dvojici (jméno značky, abecedně
    seřazené dvojice atributů) a porovnává se to. Pořadí atributů je
    kresba, kterou prohlížeč překvapí ne, a je tedy podle
    `docs/apple-plans/01-materials.md` a pravidla D9 v repu věc, kterou
    se nesmí vydávat za shodu jen proto, že je nevidět."""
    casti = []
    for znacka, atributy in re.findall(r"<([a-zA-Z]+)\s*([^>/]*)/?>", ico or ""):
        dvojice = tuple(sorted(re.findall(r'([a-zA-Z-]+)="([^"]*)"', atributy)))
        casti.append((znacka.lower(), dvojice))
    return "|".join(
        "%s(%s)" % (z, ", ".join("%s=%s" % d for d in dvojice)) for z, dvojice in casti
    )


def zkontroluj_nabidku() -> tuple:
    """Nabídka se v appce kreslí z MODULY, v galerii ze statického opisu.
    Tři seznamy téhož se rozejdou vždycky, tak ať se to pozná při sestavení
    a ne až na snímku, kde v nabídce chybí obrazovka, která tam patří.

    OD 30. ZÁŘÍ 2026 SE POROVNÁVÁ TAKÉ GEOMETRIE IKONY. Dřív se
    porovnávaly jen dvojice `{ jm, kam }` a pole `ico` se v tomto
    porovnání neprovádělo, takže duplikát kresby v `02-nabidka.html`
    byl nechráněný, i když vedle ležela brána, která by ho chránila
    mohla.

    TVRZENÍ O ROZDIELNÉ GEOMETRII BYLO VADNÉ A 2. ŘÍJNA 2026 JE OPRAVENO.
    Původní text tu stál: "geometrie se přitom liší i mezi různými
    Lucide cestami, třeba chevron vpravo je v Lucide `m9 18 6-6-6-6` a
    v ruční kresbě `m9 6 6 6-6 6`. Rozdíl není kosmetický, je to jiná
    ikona." Naměřeno 2. října 2026 přes všechny zdroje v `preview/`:
    v repu je pět různých zápisů šipky a všechny pět kreslí stejné tři
    body, jen od jiného konce.

    | zápis | počet | body, které kreslí |
    | --- | --- | --- |
    | `m6 9 6 6 6-6` (chevron dolů, Lucide) | 36 | (6,9) (12,15) (18,9) |
    | `m9 6 6 6-6 6` (ruční chevron vpravo) | 21 | (9,6) (15,12) (9,18) |
    | `m15 6-6 6 6 6` (ruční chevron vlevo) | 8 | (15,6) (9,12) (15,18) |
    | `m9 18 6-6-6-6` (chevron vpravo, Lucide) | 1 | (9,18) (15,12) (9,6) |
    | `m15 18-6-6 6-6` (chevron vlevo, Lucide) | 1 | (15,18) (9,12) (15,6) |

    Dvojice vpravo a vlevo jsou tedy tatáž lomená čára obrácená od konce,
    ne dvě ikony. To má jeden praktický důsledek, který je dnes
    důležitější než estetika: **porovnávání zápisem je na šipku
    nespolehlivé.** `normalizuj_ikonu()` navíc nepoznává, že dvě cesty
    vedou přes stejné body, takže kdyby se šipka jednou ocitla v
    `data.js` a podruhé v `02-nabidka.html`, sestavení by hlásilo rozdíl
    tam, kde žádný není. Proto se tady šipka nepřepisuje na kanonický
    zápis: to by bylo kosmetické sjednocení, které by samo o sobě
    nic nezaručilo, a pravidlo, které by jednou selhalo, je horší než
    žádné.

    Co zůstává platit: jedna a tatáž ikona má v repu na desítky míst
    (dnes 36krát chevron dolů, 21krát chevron vpravo, 8krát chevron
    vlevo) a je uložená na více místech. To je důvod, proč existuje
    `preview/ikony.js` a proč je jeho geometrie zapsaná jednou.

    Kmen zůstává stejný: rozejít se dají dvěma způsoby a každý znamená
    něco jiného.

    Rozejít se dají dvěma způsoby a každý znamená něco jiného:

      * Ve fragmentu stojí modul, který v MODULY není, nebo mají společné
        moduly jiné pořadí. To je vada. Galerie je referenční list a
        ukazovala by nabídku, kterou appka nemá, tedy snímek, který lže.
        Sestavení se zastaví.

      * V MODULY je modul, který ve fragmentu ještě není. To není vada,
        to je opis, který zaostal. Appka je v pořádku, protože si mřížku
        kreslí z MODULY sama, jen galerie o modulu zatím neví. Sestavení
        doběhne a vypíše, co komu do fragmentu dopsat.

    Rozdíl je v tom, kdo tu opravu má udělat. Modul přibývá v data.js,
    obrazovka nabídky patří někomu jinému, a zastavit kvůli tomu celé
    sestavení znamená, že do sejití dvou lidí nad dvěma soubory nesestaví
    nikdo nic.

    Vrací (chyby, zaostává)."""
    data, frag = moduly_z_dat(), moduly_z_fragmentu()
    if not data:
        return (["MODULY se v data.js nenašly, nabídka se nezkontrolovala"], [])
    if not frag:
        return (["mřížka .mods se v 02-nabidka.html nenašla"], [])

    data_dvojice = [(j, k) for j, k, _ in data]
    chyby = [
        "přebývá ve fragmentu: %s (%s)" % (jm, kam)
        for jm, kam in frag
        if (jm, kam) not in data_dvojice
    ]
    # Geometrie ikony, porovnávaná od 30. září 2026. Porovnává se jen
    # tam, kde se názvy shodují, a prázdné `ico` se nepočítá jako shoda,
    # protože prázdná ikona a chybějící ikona nejsou totéž.
    mapa_ico = {j: i for j, _, i in data}
    ikony = ikony_z_fragmentu()
    for jm, kam in frag:
        if (jm, kam) not in data_dvojice:
            continue
        z_dat = mapa_ico.get(jm, "")
        z_fragmentu = ikony.get((jm, kam), "")
        if (
            z_dat
            and z_fragmentu
            and normalizuj_ikonu(z_dat) != normalizuj_ikonu(z_fragmentu)
        ):
            chyby.append(
                "ikona '%s' se v 02-nabidka.html liší od data.js: %s vs %s"
                % (jm, z_fragmentu[:40], z_dat[:40])
            )

    # Pořadí se porovnává jen na tom, co mají oba seznamy. Modul, který
    # ve fragmentu ještě není, pořadí zbytku nemíchá.
    spolecne_data = [m for m in data_dvojice if m in frag]
    spolecne_frag = [m for m in frag if m in data_dvojice]
    if spolecne_data != spolecne_frag:
        chyby.append(
            "stejné položky, jiné pořadí: %s vs %s"
            % ([j for j, _ in spolecne_data], [j for j, _ in spolecne_frag])
        )
    if chyby:
        chyby.insert(0, "nabídka v galerii nesedí s Etalon.data.MODULY")

    zaostava = [m for m in data_dvojice if m not in frag]
    return (chyby, zaostava)


# Tvar databáze se tady už nekontroluje. Dřív se porovnávalo osivo()
# z data.js proti ukazka() z preview/ukazka.js, klíč po klíči, čtením
# obou literálů ze zdroje. Ukázkový soubor je pryč, takže tady není co
# s čím srovnávat, a stejná kontrola se přestěhovala do preview/projdi.js,
# kde běží nad živou appkou: prázdná appka je osivo, a proti jejím klíčům
# se poměřuje tvar zkušebních dat vyrobených za běhu. Je to poctivější
# než regulární výraz nad zdrojem, protože se čte, co appka doopravdy má.


def paprsky(stem: str) -> str:
    """Plátno paprsků kůže skla, první dítě .screen (Kokonut UI
    beams-background.tsx 1.0.0, rodina q-zem-paprsky).

    Sází ho sestavení, ne modul: je to zem pod celou obrazovkou, tedy
    rám, a kreslí ho preview/kokonut.js (12 pruhů jednoho tónu, hue 210,
    krytí strop 0,10, canvas blur 15, rAF jen při viditelném dokumentu
    a jen ve skle). Bez kokonut.js zůstává plátno prázdné a s atributem
    hidden, tedy display none (app.css, oddíl PAPRSKY), takže brány
    kompozice a mezer, které canvas počítají mezi kresby, měří dnešní
    stav: žádná plocha navíc. kokonut.js hidden sundá až při prvním
    kreslení ve skle a v kůži Surface ho vrátí (jeden zdroj světla,
    etalon.css --sk-zem-lesk; app.css to jistí i stylem).

    Přihlášení má nad zemí jen jednu kartu, tak paprsky smí být o něco
    silnější: data-kryti 0,14. Strop plyne z kontrastu: check.js měří
    text proti nejtmavšímu bodu podkladu a --ink-3 drží při krytí 0,10
    5,3:1, při 0,28 by spadla pod 4,5:1 (inventura Kokonut, konflikt
    Beams Background). Galerie plátno nedostává: neběží v ní skript,
    prázdné plátno by tam jen měnilo počet prvků na obrazovce."""
    kryti = ' data-kryti="0.14"' if stem == "34-prihlaseni" else ""
    return '<canvas class="q-zem-paprsky" aria-hidden="true" hidden%s></canvas>' % kryti


def propoj(stem: str, frag: str) -> str:
    """Z fragmentu galerie udělá obrazovku appky."""
    # Starší fragmenty jsou víceřádkové, pět CRM fragmentů je záměrně
    # zhuštěných do jediné řádky. Odstranění falešné telefonní lišty proto
    # nesmí záviset na zalomení zdroje: neviditelný flexový statusbar by na
    # stole rezervoval 48 px a odsunul celou pracovní plochu doprava.
    t = re.sub(r'\s*<i class="notch"></i>\s*', "\n", frag)
    t = re.sub(r'\s*<div class="statusbar">.*?</div>\s*', "\n", t, flags=re.S)
    # Plátno paprsků jako první dítě .screen, jen v appce (viz paprsky).
    t = re.sub(
        r'(<div class="screen[^"]*"[^>]*>)',
        lambda m: m.group(1) + "\n    " + paprsky(stem),
        t,
        count=1,
    )
    return rozbal_listu(t, True)


def telo_znacky(frag: str, od: int):
    """Rozsah vnitřku elementu, jehož značka začíná na indexu od.
    Vrací (začátek, konec), nebo None, když se konec nenajde."""
    m = re.compile(r"<([a-zA-Z][\w-]*)").match(frag, od)
    if not m:
        return None
    konec_znacky = frag.find(">", od)
    if konec_znacky < 0:
        return None
    vzor = re.compile(r"<(/?)%s\b" % re.escape(m.group(1)), re.I)
    hloubka, i = 1, konec_znacky + 1
    while True:
        k = vzor.search(frag, i)
        if not k:
            return None
        hloubka += -1 if k.group(1) else 1
        if hloubka == 0:
            return konec_znacky + 1, k.start()
        i = k.end()


def psane_pres_promennou(zdroj: str) -> set:
    """Klíče slotů, do kterých modul píše až přes proměnnou.

    Host se v modulech běžně nedrží v zápisu, ale v proměnné: nejdřív
    var host = q(el, 'rozpis'), a teprve pak se do hosta skládají řádky.
    Vzory nad zápisem takový slot neviděly, takže do množiny padal jen
    tehdy, když se slot stejného jména psal ještě někde jinde přímo.
    Rozpis faktury tak z množiny vypadl ve chvíli, kdy zanikl Timesheet,
    a do sestavené appky se poprvé dostal vymyšlený řádek faktury.

    Samotná vazba ale zápis není. Slot se do proměnné bere i kvůli
    schování nebo kvůli třídě, a takový slot si musí text nechat, jinak
    appka na jeho místě nemá co ukázat: přesně tím se prázdné stavy
    rozbily v 5ea563f. Za psaný se proto počítá teprve ten slot, do
    jehož proměnné se dál doopravdy píše obsah."""
    VAZBA = re.compile(
        r"\b(?:var|let|const)\s+([A-Za-z_$][\w$]*)\s*=\s*"
        r"[pq]\(\s*[\w.]+\s*,\s*'([^']+)'\s*\)\s*;"
    )
    klice = set()
    for m in VAZBA.finditer(zdroj):
        jmeno, klic = m.group(1), m.group(2)
        # Hledá se jen do konce funkce, ve které vazba stojí. Stejné jméno
        # proměnné, typicky host, nese skoro každá kreslicí funkce v modulu.
        konec = zdroj.find("\n  function ", m.end())
        telo = zdroj[m.end() : konec if konec > 0 else len(zdroj)]
        n = re.escape(jmeno)
        zapis = (
            r"\b%s\s*\.\s*(?:textContent|innerHTML)\s*=(?!=)"
            r"|(?:seznam|slozeni|radek)\(\s*%s\b"
            r"|\b%s\s*\.\s*(?:appendChild|insertAdjacentHTML|replaceChildren)\("
        ) % (n, n, n)
        if re.search(zapis, telo):
            klice.add(klic)
    return klice


def zaloha_kopie(p: pathlib.Path) -> bool:
    """Je tenhle soubor zapomenutá kopie svého souseda?

    Správce souborů dělá kopii tak, že za jméno přilepí mezeru a číslo:
    z 75-report.js vznikne "75-report 2.js". Obrazovky takovou kopii
    odchytí, protože jdou do sestavení podle jmenného seznamu OBRAZOVKY
    a to, co v seznamu není, se hlásí jako "fragmenty mimo pořadí".
    Moduly seznam nemají, berou se slepě přes glob("*.js"), takže se
    kopie do appky zapekla: naměřeno na sestavení z 26. srpna, kdy
    "75-report 2.js" nesl 67063 znaků mrtvého kódu, který stejnou
    obrazovku O.report zapsal jako první a živý 75-report.js ho hned
    za ním přepsal. V appce se to neprojevilo ničím než velikostí,
    a právě proto to nikdo nenašel.

    Poznat se to musí měřením, ne citem: nestačí, že jméno končí číslem
    (05-graf.js taky začíná číslem). Kopie je jen ten soubor, u kterého
    po odříznutí " <číslo>" zbyde jméno, které vedle něj doopravdy leží.
    Když sourozenec chybí, je to samostatný soubor a do sestavení jde."""
    m = re.match(r"^(.+) \d+$", p.stem)
    return bool(m) and (p.with_name(m.group(1) + p.suffix)).exists()


def moduly_soubory() -> tuple:
    """Moduly do sestavení, a zvlášť kopie, které se vynechaly.

    Jediné místo, kde se sáhne na preview/moduly/*.js. Dřív se tentýž
    glob psal dvakrát, v psane_sloty() a při skládání skriptů, takže
    kopie kazila obojí: zvětšovala appku a mluvila do toho, které sloty
    se v appce vyprazdňují.

    Vrací (moduly, kopie), obojí seřazené."""
    if not (PREVIEW / "moduly").exists():
        return ([], [])
    vse = sorted((PREVIEW / "moduly").glob("*.js"))
    kopie = [p for p in vse if zaloha_kopie(p)]
    return ([p for p in vse if p not in kopie], kopie)


def psane_sloty() -> set:
    """Klíče slotů, do kterých moduly píšou obsah.

    Čte se to ze zdroje modulů, protože jedině tam je vidět, co je obsah
    a co konstrukce. Slot, který se jen ukazuje a schovává, tedy výzva
    na Runway nebo prázdný stav, musí zůstat i s textem: kdyby se
    vyprázdnil, appka by na jeho místě neměla co ukázat.

    Stejně tak slot, ze kterého si modul text zase čte. To není ukázka,
    ale výchozí hodnota: typ práce a způsob ceny ve formuláři nové
    zakázky stojí ve fragmentu proto, že se z nich zakázka zakládá."""
    zdroje, _ = moduly_soubory()
    zdroj = "".join(p.read_text(encoding="utf-8") for p in zdroje)
    if (PREVIEW / "app.js").exists():
        zdroj += (PREVIEW / "app.js").read_text(encoding="utf-8")
    klice = set()
    for vzor in (
        r"pis\w*\(\s*[\w.]+\s*,\s*'([^']+)'",
        r"(?:slozeni|seznam)\(\s*[pq]\(\s*(?:[\w.]+\s*,\s*)?'([^']+)'",
        r"[pq]\(\s*(?:[\w.]+\s*,\s*)?'([^']+)'\s*\)\s*\.\s*(?:textContent|innerHTML)\s*=",
    ):
        klice |= set(re.findall(vzor, zdroj, flags=re.S))
    klice |= psane_pres_promennou(zdroj)
    ctene = set(
        re.findall(
            r"[pq]\(\s*(?:[\w.]+\s*,\s*)?'([^']+)'\s*\)\s*\.\s*textContent(?!\s*=)",
            zdroj,
            flags=re.S,
        )
    )
    return klice - ctene


def bez_ukazky(frag: str, psane: set) -> str:
    """Vypíchne z obrazovky ukázkový obsah, ale jen pro appku.

    Fragmenty v preview/screens jsou psané s obsahem schválně: galerie je
    referenční list a prázdná obrazovka se posoudit nedá. Appka je ostrá
    a otevírá se prázdná, takže tam ukázka nesmí ani probliknout, než se
    moduly stačí vykreslit.

    Vyprazdňují se jen sloty, do kterých modul prokazatelně píše, a k nim
    předvyplněná políčka. Slot, ve kterém je zanořený další slot, drží
    konstrukci, ne obsah, a slot bez jediného písmene je kresba (třeba
    čárky průběhu zvuku), takže se obojí nechává být."""

    def bez_ukazkovych_atributu(m):
        # Ukázka není jen text mezi značkami. Předvyplněná políčka nesou
        # hodnotu v atributu a odkaz na klienta má v href jeho adresu,
        # obojí si modul stejně dopisuje sám.
        znacka = m.group(0)
        if 'data-pole="' in znacka:
            znacka = re.sub(r'\svalue="[^"]*"', "", znacka)
        if 'data-p="' in znacka:
            znacka = re.sub(r'\s(?:href|src)="[^"]*"', "", znacka)
        return znacka

    frag = re.sub(r"<[a-zA-Z][^>]*>", bez_ukazkovych_atributu, frag)

    zmeny = []
    for m in re.finditer(r'<[a-zA-Z][^>]*\sdata-p="([^"]+)"', frag):
        if m.group(1) not in psane:
            continue
        rozsah = telo_znacky(frag, m.start())
        if not rozsah:
            continue
        vnitrek = frag[rozsah[0] : rozsah[1]]
        if 'data-p="' in vnitrek:
            continue
        if not re.sub(r"<[^>]*>", "", vnitrek).strip():
            continue
        zmeny.append(rozsah)
    for zacatek, konec in reversed(zmeny):
        frag = frag[:zacatek] + frag[konec:]
    return frag


def vyrez_obrazovku(frag: str):
    """Vrátí (vlastní styl, obsah .screen i s jeho třídami)."""
    styl = "\n".join(re.findall(r"<style>(.*?)</style>", frag, flags=re.S))
    telo = re.sub(r"<style>.*?</style>", "", frag, flags=re.S)
    m = re.search(
        r'<div class="phone">\s*(<div class="screen.*</div>)\s*</div>', telo, flags=re.S
    )
    return styl, (m.group(1) if m else telo).strip()


# Lišta se sem nekopíruje, skládá ji dock(). Opsaná lišta se rozešla se
# SLOTY hned, jak se změnil modul: ještě po zrušení Času tady visel slot
# na stopky, které už neexistovaly.
REJSTRIK = """<div class="screen rejstrik">
  <canvas class="q-zem-paprsky" aria-hidden="true" hidden></canvas>
  <div class="stage">
    <span class="lbl mt3">Preview</span>
    <div class="pair mt4">
      <span class="lbl">All screens</span>
      <div class="list tight">
%s
      </div>
    </div>
    <span class="lbl mt5">A preview index, not an app screen.
      It leads even where the app cannot click through yet.</span>
  </div>
  %s
</div>"""

# Závěs před plachtou: vrstva pod deskou plachty, přes celou obrazovku.
# Do 2. září plachta ležela přímo přes obsah bez ztlumení podkladu
# (nález 9 kritiků, stůl 1440, snímek dialog-stul-noc: plachta 640 x 370
# na x 400 az 1040, podklad kolem plný kontrast). Vrstva je vlastní
# prvek, ne ::before plachty: plachta nese transform (pohyb.css .sheet),
# takže by fixed pseudoprvek uvnitř ní měl za kotvu ji samu a zakryl by
# jen ji. Nasazuje ho app.js spolu s třídou on plachty a odchází za
# 150 ms (vkus P4: odchod kratší, jen krytí); kreslí ho app.css, oddíl
# ZÁVĚS PLACHTY, a jen v kůži Surface, protože sklo měří kontrast
# obrazovek pod plachtou ve dnešních číslech.
ZAVES = """<div class="zaves" id="zaves" aria-hidden="true"></div>"""
PLOCHA = ZAVES + """<div class="sheet plocha" id="plocha"></div>"""

ZAMEK = """<div class="zamek" id="zamek">
  <button class="medallion static" aria-label="Unlock">
    <i class="ring"></i><i class="face"></i>
  </button>
  <span class="lbl">Unlocking</span>
</div>"""

# Než doběhne úložiště. Jediný ukazatel načítání v celé appce.
#
# Kryt se kreslí hned, ale součástky na něm mají zpoždění, viz etalon.css.
# Když appka naběhne dřív, než zpoždění doběhne, neukáže se z nich nic
# a kryt se jen zvedne. Načítání je tak vidět jen tehdy, když se opravdu
# čeká, a rychlý náběh nestojí ani milisekundu navíc.
#
# Medailon je tatáž součástka, jakou appka nese v liště, jen zvětšená:
# stejné značky, stejné třídy, velikost přepisuje etalon.css. Kdyby se
# tady kreslil vlastní kroužek, měl by přístroj dva různé medailony.
#
# ŘÁDEK STAVU, VLNA 13. Do vlny 12 se pod jménem čekalo mlčky a bylo to
# správně: data ležela v přístroji, takže se čekalo jen na úložiště a to
# trvalo desítky milisekund. Od vlny 13 leží data jedině v databázi
# a první stažení jde po síti, tedy se čeká na něco, co může trvat vteřinu
# a může i selhat. Mlčet o tom by znamenalo ukázat prázdnou appku
# a nechat člověka hádat, jestli je prázdná, nebo se plní.
#
# Řádek je PRÁZDNÝ, dokud ho app.js nenaplní. Když se nečeká na nic,
# nenaplní ho vůbec a nikdo se nedozví, že tam byl; místo si drží,
# aby náběh neposkočil, až se text objeví.
START = (
    """<div class="start probouzeni" id="start" aria-hidden="true">
  <div class="medallion static">
    <i class="beh"></i>
    <i class="ring"></i>
    <i class="face"></i>
  </div>
  <div class="ryty">
    <span class="jm">"""
    + JMENO
    + """</span>
    <i class="rule"></i>
    <i class="start-pas"></i>
  </div>
  <span class="start-stav" id="start-stav"></span>
</div>"""
)


def osivo_tym() -> str:
    """Snímek tym.json do sestavení. Když soubor chybí nebo se nepodaří
    přečíst, vkládá se prázdný objekt; tymZpracuj({}) v app.js vrátí null.

    Proč to vzniklo: app.js (tymNacti) čte window.Etalon.tymOsivo od
    zadání B4, ale nikdo ho nevyráběl, takže ta půlka byla nečinná.
    Naměřeno v sestavené appce před opravou: window.Etalon.tymOsivo bylo
    undefined a Team v obalu, kde fetch přes schéma papayai: ven vůbec
    nejde, zůstal na 12 viditelných prvcích a 2,0 procenta pokrytí
    inkoustem proti dolní mezi 12 procent (docs/29-appstore.md,
    pravidlo 7).

    Živý /tym.json má přednost, tenhle snímek je záloha pro obal
    a offline. Strop stáří sedmi dnů platí i na osivo, takže snímek se
    musí péct z čerstvého souboru: dnešní tym.json vznikl 2026-08-15,
    tedy 12 dní, a app.js ho zahodí."""
    cesta = pathlib.Path("tym.json")
    try:
        data = json.loads(cesta.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or "repa" not in data:
            return "{}"
        return json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    except Exception:
        return "{}"


def osivo_seo() -> str:
    """Snímek seo.json do sestavení jako JSON, doslovný protějšek
    osivo_nalezy() a osivo_tym() nad třetím souborem (docs/42-seo.md,
    S8; vlna 18, předání D6b). Když soubor chybí (do prvního běhu
    seo.yml chybí vždycky) nebo se nedá přečíst, vkládá se prázdný
    objekt a sestavení jede dál: seoZpracuj({}) v app.js vrátí prázdno
    a karta SEO na Client plus zůstane v prázdném stavu, což je hlavní
    stav prvního dne.

    Proč to vzniklo: app.js (seoNacti, řádek 3288 a dál) čte
    window.Etalon.seoOsivo stejně, jako tymNacti čte tymOsivo; bez osiva
    je v obalu (protokol papayai:) a z disku karta SEO vždycky prázdná,
    protože fetch tam nemá koho se zeptat. Naměřeno dráhou D6b nad kopií
    sestavení s podstrčeným osivem (scratchpad/wf/D6b/osivo-snimky.js,
    log osivo-snimky2.log): karta klienta k2 kreslí číselník 46 a 8
    řádků i z file://. Živý /seo.json má přednost; strop stáří 14 dnů
    (SEO_STARI) a archiv 60 (SEO_ARCHIV) platí i na osivo."""
    cesta = ROOT / "seo.json"
    try:
        data = json.loads(cesta.read_text(encoding="utf-8"))
        if not isinstance(data, dict) or "weby" not in data:
            return "{}"
        return json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    except Exception:
        return "{}"


def sestav_seo_verejny() -> str:
    """Vyrobí sanitizovaný /seo.json, který se smí dát na veřejnou adresu.

    PROČ TO VZNIKLO. app.js čte /seo.json (SEO_KDE), ale .vercelignore
    vyřazuje syrový seo.json z repozitáře z nasazení, takže produkce
    dostávala 404 a prázdnou kartu SEO. Syrový soubor tam nesmí (brána
    seo-public-browser hlídá, že se neposílá), přitom veřejný seo-public.json
    má jiný tvar a app.js by ho jako celek odmítl. Proto se z kanonického
    veřejného souboru bere jen datum a vyrábí se tvar, který app.js přijme.

    Soukromí: jen verze, datum a prázdné weby. Žádné domény, maily, otisky
    ani klienti, takže se ven nic nevyzradí. Determinismus: pevné pořadí
    klíčů, žádné běhové časové razítko, jediným vstupem je snapshot_date
    z přejatého seo-public.json."""
    den = ""
    try:
        data = json.loads((ROOT / "seo-public.json").read_text(encoding="utf-8"))
        kandidat = data.get("snapshot_date", "")
        if isinstance(kandidat, str) and re.fullmatch(r"\d{4}-\d{2}-\d{2}", kandidat):
            den = kandidat
    except Exception:
        # Chybějící nebo poškozený veřejný soubor nesmí zastavit sestavení;
        # prázdné datum jen řekne app.js, že karta nemá co ukázat.
        pass
    return (
        json.dumps(
            {"verze": 1, "vzniklo": den, "weby": []},
            ensure_ascii=True,
            sort_keys=True,
            separators=(",", ":"),
        )
        + "\n"
    )


def osivo_seo_public() -> str:
    """Validate the served public artifact; only its absence permits legacy input."""
    cesta = ROOT / "seo-public.json"
    try:
        with cesta.open("rb") as stream:
            content = stream.read(131073)
    except FileNotFoundError:
        payload = {"canonical": False, "value": json.loads(osivo_seo())}
    else:
        if len(content) > 131072:
            raise ValueError("Public SEO artifact exceeds the public feed byte limit")

        def unique_keys(pairs):
            value = {}
            for key, item in pairs:
                if key in value:
                    raise ValueError("Duplicate public JSON key")
                value[key] = item
            return value

        try:
            value = json.loads(content, object_pairs_hook=unique_keys)
        except (ValueError, UnicodeError):
            raise ValueError("Invalid public SEO artifact") from None
        payload = {"canonical": True, "value": value}
    program = (
        "const fs=require('node:fs');"
        "const api=require('./preview/seo-public.js');"
        "const input=JSON.parse(fs.readFileSync(0,'utf8'));"
        "const value=input.canonical?input.value:api.project(input.value);"
        "const clean=api.sanitize(value);"
        "if(input.canonical&&(!clean||!require('node:util').isDeepStrictEqual(value,clean)))"
        "throw Error('Invalid or noncanonical public SEO artifact');"
        "process.stdout.write(JSON.stringify(clean));"
    )
    result = subprocess.run(
        ["node", "-e", program],
        input=json.dumps(payload),
        text=True,
        capture_output=True,
        check=True,
        timeout=10,
        cwd=PREVIEW.parent,
    )
    return json.dumps(
        json.loads(result.stdout), ensure_ascii=True, separators=(",", ":")
    )


def panel_seo_public() -> str:
    """One sanitized report markup for both generated surfaces, including no-JS."""
    program = (
        "const fs=require('node:fs');"
        "const view=require('./preview/seo-public-view.js');"
        "process.stdout.write(view.render(JSON.parse(fs.readFileSync(0,'utf8')),'ready'));"
    )
    result = subprocess.run(
        ["node", "-e", program],
        input=osivo_seo_public(),
        text=True,
        capture_output=True,
        check=True,
        timeout=10,
        cwd=PREVIEW.parent,
    )
    return (
        '<section class="public-seo" data-public-seo aria-label="dsak.tech Website health">'
        + result.stdout
        + "</section>"
    )


def skript_skinu() -> str:
    """Synchronní nasazení skinu, dřív než se cokoli vykreslí.

    Kostra má natvrdo skin-den a skripty appky jedou až na konci body,
    takže tmavý systém na okamžik blýskl Dnem. Tenhle kousek přečte
    localStorage synchronně hned za <body>: ruční volba platí, jinak
    rozhodne systém, tedy stejná pravidla jako nastavRezimy() v app.js.
    Tokeny Noci se do žádného @media v etalon.css nekopírují, to by byla
    druhá pravda o barvách; tady se jen dřív nasadí táž třída.

    Čte pouze přístrojový klíč s volbou skinu a materiálu. Provozní
    data se od vlny 13 na disk neukládají. D10 sjednocuje material:
    i drive ulozene false otevre neumorphism, skin zustava zachovany.

    Klíč úložiště se vytahuje ze zdroje data.js regexem, stejně jako to
    dělá projdi.js, aby řetězec nežil dvakrát. Když ho regex nenajde,
    sestavení spadne nahlas: tichý špatný klíč by znamenal záblesk pro
    každého a nikdo by nevěděl proč.

    Skript musí přežít prázdný i rozbitý localStorage, proto try/catch
    a žádná další práce; projdi.js třídu stejně přepisuje v odkliz(),
    takže mu tohle nevadí."""
    zdroj = (PREVIEW / "data.js").read_text(encoding="utf-8")
    klic = re.search(r"var KLIC = '([^']+)'", zdroj)
    if not klic:
        raise SystemExit(
            "build.py: klíč úložiště nejde vytáhnout z preview/data.js "
            "(hledá se \"var KLIC = '...'\"), inline skript skinu by mířil vedle"
        )
    return """<script>
(function () {
  try {
    var n = {};
    try { n = JSON.parse(localStorage.getItem('%s-zarizeni')) || {}; } catch (e) {}
    var s = n.skin;
    if (s !== 'skin-den' && s !== 'skin-noc') {
      s = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'skin-noc' : 'skin-den';
    }
    document.body.className = 'app ' + s;
  } catch (e) {}
})();
</script>""" % klic.group(1)


def vyrez_plochu(frag: str) -> str:
    """Vnitřek .stage fragmentu, tedy to, co se vysune na plachtu.

    Rám plachty skládá app.js (úchyt, .stage a nadpis), takže se z fragmentu
    bere jenom obsah. Falešný výřez, stavový řádek ani lišta se nekopírují:
    plocha není obrazovka a žádné z toho nemá."""
    m = re.search(r'<div class="stage">', frag)
    if not m:
        return ""
    rozsah = telo_znacky(frag, m.start())
    return frag[rozsah[0] : rozsah[1]].strip() if rozsah else ""


def plochy_ze_vstricenych(frag: str) -> list:
    """Dvojice (jméno, obsah) ploch vložených rovnou do obrazovky.

    Do vlny 20 bydlela každá plocha ve vlastním fragmentu a do seznamu
    PLACHTY je přihlašoval build. Od vlny 20 může plochu hostit přímo
    obrazovka: značka <template data-plocha="..."> stojí za jejím .stage
    a tahle čtečka ji odtud vezme. Vysledek v sestavení je stejny jako ze
    samostatneho fragmentu: <template data-plocha="...">, ktery modul
    otevira na pachte (20-penize.js). Zakazka tak hosti podklad k fakture,
    ktery drive zil ve vlastnim 15-faktura.html.

    Kvůli komentářům se nejdřív uklidí. Značka uvnitř <!-- --> je text,
    ne HTML, a nemá se za ni považovat."""

    bez_komentaru = re.sub(r"<!--.*?-->", "", frag, flags=re.S)
    return re.findall(
        r'<template data-plocha="([^"]+)">(.*?)</template>', bez_komentaru, flags=re.S
    )


# ============================================================
# ÚKLID KOMENTÁŘŮ ZE SESTAVENÍ
#
# PROČ TO VZNIKLO. Sestavení mělo 30. srpna 3 055 277 znaků a měření
# ukázalo, že 41 az 49 procent z toho jsou komentáře. Není to plýtvání
# ve zdrojích: komentáře v tomhle repozitáři nesou naměřená čísla a
# důvody rozhodnutí a bez nich by se práce nedala převzít. Je to
# plýtvání v SESTAVENÍ, tedy v souboru, který se posílá do telefonu a
# který prohlížeč musí celý stáhnout, uložit do keše obsluhy a při
# každém startu rozparsovat. Do telefonu nepatří ani jeden z nich.
#
# ZDROJE SE TÍM NEMĚNÍ. Škrtá se až při skládání, takže preview/*
# zůstává, jak je, a kdo čte kód, čte ho i s důvody.
#
# PROČ VLASTNÍ ČTEČKA A NE REGULÁRNÍ VÝRAZ. Regulární výraz na /* */
# vyžere i to, co stojí uvnitř řetězce nebo uvnitř regulárního výrazu
# v JavaScriptu, a rozbije appku tiše. Čtečka proto jede znak po znaku
# a ví, jestli je zrovna v řetězci, v šablonovém řetězci nebo
# v regulárním výrazu.
#
# POJISTKA JE NAVÍC ZVENKU. Po škrtu se celý JavaScript pošle do
# node --check (viz sestav_appku). Když čtečka udělá chybu, sestavení
# skončí kódem 1 a nic se nezapíše; mlčky vadné sestavení z tohohle
# vzniknout nemůže.
#
# CO SE NECHÁVÁ. Komentáře s licencí (@license, @preserve, SPDX nebo
# Copyright) zůstávají celé: cizí kód se vozí i s podmínkami, za
# kterých se vozit smí.
# ============================================================

LICENCNI = ("@license", "@preserve", "SPDX-License-Identifier", "Copyright", "(c) 20")


class SyntaxeSpadla(Exception):
    """Škrtání komentářů rozbilo skript. Sestavení se nesmí zapsat."""


def zkontroluj_syntaxi(skript: str) -> None:
    """Pošle složený skript do node --check. Když node na stroji není,
    kontrola se přeskočí: brána, která zastaví práci kvůli chybějícímu
    nástroji, je horší než žádná. Když node je a nesouhlasí, sestavení
    končí, protože vadný skript by se v prohlížeči projevil mlčky."""
    try:
        hotovo = subprocess.run(
            ["node", "--check", "-"],
            input=skript,
            capture_output=True,
            text=True,
        )
    # Zavorky nejsou ozdoba: bez nich je to zapis z Pythonu 2 a cely
    # build.py se ani nenacte. FileNotFoundError je potomek OSError,
    # takze druhe jmeno chyta zbytek pripadu, kdy node na stroji je,
    # ale spustit se neda (prava, rozbity symlink).
    except (FileNotFoundError, OSError):
        print("syntaxe sestavení: node nenalezen, kontrola přeskočena")
        return
    if hotovo.returncode != 0:
        raise SyntaxeSpadla(
            "škrtání komentářů rozbilo skript, node --check hlásí:\n"
            + (hotovo.stderr or hotovo.stdout or "").strip()
        )
    print("syntaxe sestavení: node --check prošel")


def _licencni(telo: str) -> bool:
    return any(z in telo for z in LICENCNI)


def bez_komentaru_css(zdroj: str) -> str:
    """Vyhodí /* */ z CSS. Řetězce a url() zůstávají nedotčené."""
    ven = []
    i, n = 0, len(zdroj)
    while i < n:
        z = zdroj[i]
        if z in ('"', "'"):
            konec = i + 1
            while konec < n:
                if zdroj[konec] == "\\":
                    konec += 2
                    continue
                if zdroj[konec] == z:
                    konec += 1
                    break
                konec += 1
            ven.append(zdroj[i:konec])
            i = konec
            continue
        if z == "/" and i + 1 < n and zdroj[i + 1] == "*":
            konec = zdroj.find("*/", i + 2)
            konec = n if konec < 0 else konec + 2
            telo = zdroj[i:konec]
            if _licencni(telo):
                ven.append(telo)
            elif ven and ven[-1] and not ven[-1][-1].isspace():
                # Komentář uprostřed hodnoty odděluje dva kusy zápisu,
                # takže po sobě musí nechat aspoň mezeru.
                ven.append(" ")
            i = konec
            continue
        ven.append(z)
        i += 1
    hotovo = "".join(ven)
    # Prázdné řádky po vyškrtnutých komentářích. Necháme jeden zlom, ne
    # deset: sestavení se nemá číst, ale nemá být ani jedna řádka.
    return re.sub(r"\n[ \t]*(?:\n[ \t]*)+", "\n", hotovo)


# Znaky, po kterých lomítko NEMŮŽE začínat regulární výraz, protože
# před ním stojí hodnota a lomítko je tedy dělení.
_PO_HODNOTE = set(")]}") | set("_$")


def bez_komentaru_js(zdroj: str) -> str:
    """Vyhodí // a /* */ z JavaScriptu. Řetězce, šablony a regulární
    výrazy zůstávají nedotčené."""
    ven = []
    i, n = 0, len(zdroj)
    posledni = ""  # poslední významný znak, kvůli rozlišení dělení a regulárního výrazu

    def zapis(kus: str):
        ven.append(kus)

    while i < n:
        z = zdroj[i]

        if z in ('"', "'", "`"):
            konec = i + 1
            while konec < n:
                if zdroj[konec] == "\\":
                    konec += 2
                    continue
                if zdroj[konec] == z:
                    konec += 1
                    break
                konec += 1
            zapis(zdroj[i:konec])
            posledni = z
            i = konec
            continue

        if z == "/" and i + 1 < n and zdroj[i + 1] == "/":
            konec = zdroj.find("\n", i)
            i = n if konec < 0 else konec
            continue

        if z == "/" and i + 1 < n and zdroj[i + 1] == "*":
            konec = zdroj.find("*/", i + 2)
            konec = n if konec < 0 else konec + 2
            telo = zdroj[i:konec]
            if _licencni(telo):
                zapis(telo)
            else:
                zapis(" ")
            i = konec
            continue

        if z == "/":
            # Regulární výraz, nebo dělení? Rozhoduje poslední významný
            # znak: po hodnotě je to dělení, po operátoru nebo po
            # otevřené závorce je to regulární výraz.
            je_regulak = not (
                posledni.isalnum()
                or posledni in _PO_HODNOTE
                or posledni in ('"', "'", "`")
            )
            if je_regulak:
                konec = i + 1
                v_hranatych = False
                while konec < n:
                    zz = zdroj[konec]
                    if zz == "\\":
                        konec += 2
                        continue
                    if zz == "[":
                        v_hranatych = True
                    elif zz == "]":
                        v_hranatych = False
                    elif zz == "/" and not v_hranatych:
                        konec += 1
                        break
                    elif zz == "\n":
                        break
                    konec += 1
                while konec < n and zdroj[konec].isalpha():
                    konec += 1
                zapis(zdroj[i:konec])
                posledni = "/"
                i = konec
                continue

        zapis(z)
        if not z.isspace():
            posledni = z
        i += 1

    hotovo = "".join(ven)
    return re.sub(r"\n[ \t]*(?:\n[ \t]*)+", "\n", hotovo)


def sestav_vision_ui() -> tuple[str, str]:
    import tempfile

    with tempfile.TemporaryDirectory(prefix="papayai-vision-ui-") as temporary:
        bundle = pathlib.Path(temporary) / "vision-ui.js"
        result = subprocess.run(
            ["node", str(PREVIEW / "ui" / "build.mjs"), str(bundle)],
            cwd=ROOT,
            capture_output=True,
            encoding="utf-8",
            check=False,
        )
        if result.returncode:
            raise RuntimeError(
                "Vision UI bundle failed:\n%s\n%s" % (result.stdout, result.stderr)
            )
        script = bundle.read_text(encoding="utf-8").replace("</script", "<\\/script")
        style = bundle.with_suffix(".css").read_text(encoding="utf-8")
    return script, style


def sestav_appku(css: str) -> str:
    vision_js, vision_css = sestav_vision_ui()
    styly, pohledy, sablony = [], [], []
    psane = psane_sloty()
    for stem, jmeno, nazev in OBRAZOVKY:
        frag = nacti(stem)
        if not frag:
            continue
        cist = bez_ukazky(frag, psane)
        # Plochy, které hostí tahle obrazovka (značka za jejím .stage).
        # Vyndají se PŘED vyrez_obrazovku: značka stojí za .phone a
        # pohled by do sebe pojala i ji, kdyby v textu zůstala.
        vstricene = plochy_ze_vstricenych(cist)
        cist = re.sub(
            r'<template data-plocha="[^"]+">.*?</template>', "", cist, flags=re.S
        )
        styl, obrazovka = vyrez_obrazovku(propoj(stem, cist))
        if re.search(r'class="(?:[^"]*\s)?(?:statusbar|notch)(?:\s[^"]*)?"', obrazovka):
            raise ValueError(
                f"{stem}: app output still contains a simulated phone status element"
            )
        if styl.strip():
            styly.append(styl.strip())
        pohledy.append(
            '<div class="view" data-view="%s" data-nazev="%s">\n%s\n</div>'
            % (jmeno, nazev, obrazovka)
        )
        # Vysunuté plochy hostitele jdou do <template>, z vyprázdněného
        # zdroje jako obrazovka sama: moduly v nich píšou do prázdných
        # slotů, ne přes ukázkový obsah.
        for plJmeno, plObsah in vstricene:
            sablony.append(
                '<template data-plocha="%s">\n%s\n</template>'
                % (plJmeno, plObsah.strip())
            )

    # Vysunuté plochy. Jdou do <template>, tedy do značek, které prohlížeč
    # nevykreslí a modul si z nich vezme obsah, až se plocha otevře. Styl
    # se sbírá stejně jako u obrazovek, protože plocha vypadá jako appka
    # a ne jako cizí okno.
    for stem, jmeno, _ in PLACHTY:
        frag = nacti(stem)
        if not frag:
            continue
        styl, telo = vyrez_obrazovku(bez_ukazky(frag, psane))
        if styl.strip():
            styly.append(styl.strip())
        sablony.append(
            '<template data-plocha="%s">\n%s\n</template>' % (jmeno, vyrez_plochu(telo))
        )

    radky = "\n".join(
        '        <div class="row" data-go="%s"><span class="k">'
        '<i class="cislo">%02d</i>%s</span></div>' % (jmeno, i + 1, nazev)
        for i, (_, jmeno, nazev) in enumerate(OBRAZOVKY)
    )
    pohledy.append(
        '<div class="view" data-view="rejstrik" data-nazev="Index">\n%s\n</div>'
        % (REJSTRIK % (radky, dock("", True)))
    )

    def cti(jmeno):
        c = PREVIEW / jmeno
        return c.read_text(encoding="utf-8") if c.exists() else ""

    # Pořadí je závazné: knihovny Lenis a Motion jdou přede vším, aby
    # window.Lenis i window.Motion existovaly, než je kdo zapne. Pak data
    # jako smlouva, pohyb a zvuk jako nářadí, moduly kreslí obrazovky
    # a app.js je rám, který to spustí. Vymyšlená data tu nejsou žádná
    # a nikdy být nesmí, viz UKAZKOVE dole.
    #
    # Lenis je přibalený v preview/lenis/ (viz tamní README.md), žádné CDN:
    # appka je offline a pro kód nesmí na síť. Odkaz na mapu se odřízne,
    # mapa v sestavení není a devtools by ji marně hledaly.
    lenis = "\n".join(
        r
        for r in cti("lenis/lenis.min.js").splitlines()
        if not r.startswith("//# sourceMappingURL")
    )
    # Motion (motion.dev) je přibalený stejně jako Lenis v preview/motion/
    # (viz tamní README.md). Jde hned za Lenis, aby window.Motion
    # existoval, než se po něm sáhne integrační vrstva motion.js níže: ta bez
    # něho vrací hotovo:false a appka běží dál, takže prázdný soubor je jako
    # u Lenis dovolený stav a sestavení projde. Odkaz na mapu se odřezává
    # ze stejného důvodu: mapa v sestavení není a devtools by ji marně
    # hledaly.
    motion = "\n".join(
        r
        for r in cti("motion/motion.min.js").splitlines()
        if not r.startswith("//# sourceMappingURL")
    )
    moduly, _ = moduly_soubory()
    skripty = "\n".join(
        [lenis, motion]
        +
        # ucet.js je nářadí vedle gh.js: síť a trezor, žádná kresba.
        # Musí stát před moduly, protože 74-ucet.js se na window.Etalon.ucet
        # ptá při prvním vykreslení, a před app.js, protože brána v něm
        # se ptá hned po startu, jestli je relace.
        #
        # sklad.js stojí hned za ucet.js, a to je jediné místo, kam smí:
        # ptá se ucet.adresa(), ucet.klic() a ucet.token(), takže musí být
        # za ním, a 74-ucet.js kreslí nabídku prvního srovnání z jeho
        # prvniNabidka(), takže musí být před moduly. Frontu plní data.js
        # samo a na sklad se neptá, proto smí být až za ním.
        #
        # Čtyři soubory upgradu ze 21. srpna jsou nářadí jako pohyb a zvuk,
        # takže stojí ve stejné řadě a před moduly. Pořadí mezi nimi je
        # dané tím, kdo se koho ptá: soucastky.js nese chování součástek
        # (past na zaostření, putovní tabindex, vrstva, která se zavírá),
        # kresba.js a tabulka.js si ho berou pro bublinu a pro hlavičku
        # tabulky, povel.js si bere obojí. Prázdný soubor je dovolený
        # stav, cti() vrátí prázdno a sestavení projde.
        [
            cti(j)
            for j in (
                # esc.js stojí úplně první, protože window.Etalon.esc si
                # bere každý další soubor na vrcholu svého obalu. Kdyby
                # stál později, vezmuli by si prázdnou hodnotu jednou při
                # načtení a esc() by pak nic neescapoval. Vyjímka je
                # screens/42-automation.html, jehož inline skript běží
                # před touto sloučeninou, ten volá window.Etalon.esc(...)
                # přímo a až při kreslení.
                "esc.js",
                "seo-public.js",
                "seo-public-feed.js",
                "data.js",
                "gh.js",
                "ucet.js",
                "sklad.js",
                # sync.js stojí hned za skladem, protože se ptá jeho
                # i dat, a před moduly, protože 74-ucet.js na něj sahá.
                # Sám na síť nevede ani jednou řádkou, vozí data sklad.js.
                # Bez tohohle řádku je celý soubor mrtvý: window.Etalon.sync
                # v sestavené appce nevznikne a blok Sync v Settings
                # zůstane napořád skrytý (naměřeno: výskytů Etalon.sync
                # v index.html 0, výška bloku 0 bodů).
                "sync.js",
                "zvuk.js",
                "pohyb.js",
                # motion.js je nářadí vedle pohyb.js: překládá značky
                # data-motion v fragmentech na animace přibalené knihovny
                # a samo se nesvěří ničemu, co by nešlo bez něj. Stojí
                # za pohyb.js, protože je jiné vrstvy a nesahá mu do
                # řádky, a před moduly, protože značky čekají v jejich
                # obrazovkách. Prázdný soubor je dovolený stav jako
                # všude tady: Etalon.motion pak vznikne bez knihovny
                # (hotovo:false) a appka běží dál.
                "motion.js",
                # Jednotná sada lokálních SVG značek z Lucide nahrazuje
                # typografické +, -, x a sponku i v obsahu vloženém později.
                # Stojí před moduly; MutationObserver pak pokryje jejich render.
                "ikony.js",
                # premium.js sits above the existing motion contract. It only
                # decorates rendered controls and keeps safe fallbacks when
                # newer observers or precise pointers are unavailable.
                "premium.js",
                "qr.js",
                "sablony.js",
                "soucastky.js",
                # kokonut.js hned za soucastky.js: 22 rodin z Kokonut UI
                # (Etalon.kokonut.navesit) staví na jeho vrstvách
                # (q-nabidka pod q-ucet, putovní tabindex v q-kolotoc)
                # a moduly i app.js se na něj ptají až za stráží
                # if (window.Etalon.kokonut), takže prázdný soubor nic
                # nepoloží. Vlna 15, 2. září.
                "kokonut.js",
                "vendor/floating-ui/core-1.8.0.umd.min.js",
                "vendor/floating-ui/dom-1.8.0.umd.min.js",
                "kresba.js",
                # kresby.js hned za kresba.js: 17 kreseb z bklit
                # (Etalon.kresby, K2) si od kresba.js bere bublinu,
                # mirim a tokeny os, a modulům se nabízí za stráží
                # if (K2 && K2.trychtyr). Vlna 15, 2. září.
                "kresby.js",
                "tabulka.js",
                "povel.js",
            )
        ]
        + [
            "window.Etalon.liBalicky = "
            + json.dumps(
                {
                    name: json.loads(
                        (ROOT / "zpravy" / (name + ".json")).read_text(encoding="utf-8")
                    )
                    for name in ("automatizace", "leadgen", "agenti", "weby")
                },
                ensure_ascii=True,
            ).replace("</", "<\\/")
            + ";",
            (ROOT / "zpravy" / "render.js").read_text(encoding="utf-8"),
            (ROOT / "lihunt" / "plan.js").read_text(encoding="utf-8"),
        ]
        + [m.read_text(encoding="utf-8") for m in moduly]
        + [cti("seo-public-view.js"), cti("app.js")]
    )

    # ÚKLID KOMENTÁŘŮ. Viz oddíl nad bez_komentaru_css. Skript se
    # zkontroluje node --check, protože chyba čtečky by se jinak
    # projevila až v prohlížeči a mlčky.
    # Skin je hotová značka i se <script>, ne holý skript, takže se do
    # kontroly neposílá a komentáře v něm žádné nejsou.
    skripty = bez_komentaru_js(skripty)
    skripty += "\n;\n" + vision_js
    skin = skript_skinu()
    zkontroluj_syntaxi(skripty)
    css = bez_komentaru_css(css)
    pohyb_css = bez_komentaru_css(cti("pohyb.css"))
    app_css = bez_komentaru_css(cti("app.css"))
    styly_css = bez_komentaru_css(
        cti("design-system.css")
        + "\n"
        + "\n".join(styly)
        + "\n"
        + cti("surface.css")
        + "\n"
        + cti("components.css")
        + "\n"
        + cti("neu.css")
        + "\n"
        + cti("liquid-vrstva.css")
        + "\n"
        + cti("console.css")
        + "\n"
        + cti("chart-design.css")
        + "\n"
        + cti("crm-console.css")
        + cti("seo-public.css")
        + "\n"
        # The premium layer is last on purpose: it unifies finish and tactile
        # response without changing the measured layout of individual screens.
        + cti("premium.css")
        + "\n"
        # Závěrečné vrstvy drží Apple materiály, rozdílné kompozice obrazovek
        # a společné ovládací stavy. Akce a data obrazovek zůstávají zachované.
        + cti("apple-liquid.css")
        + "\n"
        + cti("apple-pages.css")
        + "\n"
        + cti("apple-components.css")
    )
    styly_css += "\n" + vision_css
    print_css = bez_komentaru_css(cti("print.css"))

    return """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<!-- VIEWPORT BEZ ZÁMKU ŠKÁLOVÁNÍ. Do vlny 20 tu stálo
     "minimum-scale=1, maximum-scale=1, user-scalable=no". maximum-scale
     a user-scalable přímo vyjímají to, co Apple v jediné větě s číslem
     požaduje: accessibility#Vision "Ideally, give people the option to
     enlarge text by at least 200 percent (or 140 percent in watchOS
     apps)". minimum-scale=1 je zákaz oddálit, patří k témuž zámku a
     brána accessibility ho dnes vyžaduje, aby v meta nebyl, takže
     odešel s nimi. Zbývá width, počáteční měřítko a viewport-fit=cover,
     který potřebuje výřez pro plochu u Safe Area.

     ZOOM LOCK IS OPEN IN ALL THREE LAYERS NOW. This tag used to be
     only the first of three: app.css (html and body.app carried
     touch-action: pan-x pan-y, which excludes zoom per Pointer
     Events) and app.js (touchmove cancelled two fingers and
     gesturestart, gesturechange and gestureend were all cancelled).
     All of that is gone. app.css sets no touch-action on html or body
     at all; the only one left is .app .medallion
     { touch-action: manipulation }, which removes the double-tap delay
     on a single circular control and never locked the page.
     app.js:2204 lets a two-finger touchmove pass instead of cancelling
     it, and app.js has no gesturestart, gesturechange or gestureend
     listener at all. See the comment above that listener, and the
     accessibility gate, which requires the two-finger touchmove and
     gesturestart to stay uncancelled. Nothing else holds the lock;
     see docs/apple-plans/05-accessibility.md, finding 3.8a. -->
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>%s</title>
<meta name="description" content="A personal instrument for solo work. Jobs, time, money and notes in one place.">
<!-- POŘADÍ ROZHODUJE. Prohlížeč bere PRVNÍ theme-color, jehož media
     sedí, takže zápis bez media musel stát až za tím tmavým: dokud
     stál první, byl tmavý nedosažitelný a lišta prohlížeče zůstala
     v Noci světlá. Nejdřív se tedy ptáme na tmu a obecná hodnota je
     záloha pro všechny ostatní. -->
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b0b0b">
<meta name="theme-color" content="#ececec">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="%s">
<meta name="robots" content="noindex">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/icons/icon-180.png">
<link rel="icon" href="/icons/icon-192.png" sizes="192x192">
<style>
/* Složeno skriptem preview/build.py. Needituj tenhle soubor, uprav zdroje. */
%s
%s
%s
%s
</style>
<style media="print">
/* Tiskový styl Reportu (docs/24-vlna5-design.md, D2), zdroj preview/print.css.
   Needituj tenhle soubor, uprav zdroj. */
%s
</style>
</head>
<body class="app skin-den">
<div id="papayai-vision-shell-root" aria-live="off"></div>
%s
%s
%s
<div class="hlaska" id="hlaska"></div>
%s
%s
%s
<script>
window.Etalon = window.Etalon || {};
window.Etalon.sestaveni = "%s";
// Jméno na displeji. Jmenná oblast zůstává window.Etalon, protože je to
// identifikátor, na kterém stojí všechny soubory. Kdo píše text pro
// člověka, ať sáhne sem, ne aby si jméno psal do řetězce znovu.
window.Etalon.jmeno = "%s";
// SNÍMEK TÝMU ZE SESTAVENÍ (docs/29-appstore.md, blokátor B4).
// Živý /tym.json má přednost; obal přes papayai: používá tento snímek.
window.Etalon.tymOsivo = %s;
// Public-only bootstrap. Raw crawl inputs are never served with the app.
window.Etalon.seoPublicOsivo = %s;
%s
</script>
</body>
</html>
""" % (
        JMENO,
        JMENO,
        css,
        pohyb_css,
        app_css,
        styly_css,
        print_css,
        skin,
        DEFS,
        "\n\n".join(pohledy) + "\n\n" + "\n".join(sablony),
        PLOCHA,
        ZAMEK,
        START,
        SESTAVENI,
        JMENO,
        osivo_tym(),
        osivo_seo_public(),
        skripty,
    )


# ============================================================
# GALERIE
# ============================================================

GALERIE_CSS = """
/* POHYB V GALERII NEJDE. Fragmenty nesou tridu prijel z appky, ale
   galerie je staticky nahled: pohyb.js tu nebezi, takze animace
   q-vyrostl zustava viset v both a pri mereni kontrastu (check.js,
   400 ms po nacteni) stihne jen cast prichodu, kde je odznak jeste
   pruhledny. Naměřeno: i.znak \"2\" v Main menu 1.99:1 v klidu,
   po vypnuti animace plnych 15.5:1. Vypina se jen animace, ne stav. */
.phone-slot .prijel,
.phone-slot i.znak {
  animation: none !important;
  opacity: 1 !important;
}
.wrap { max-width: 1240px; margin: 0 auto; padding: 72px 28px 120px; }
.head { text-align: center; margin-bottom: 96px; }
.head h1 { font-family: "Space Grotesk", Inter, system-ui, sans-serif; font-weight: 500;
  font-size: clamp(44px, 7vw, 68px); line-height: 1.02; letter-spacing: -0.015em; text-shadow: var(--engrave); }
.head p { color: var(--ink-2); max-width: 520px; margin: 20px auto 0; font-size: 15px; }
.head .odkaz { display: inline-block; margin-top: 26px; font-size: 12.5px; color: var(--ink-2);
  border-bottom: 1px solid var(--rule-d); text-decoration: none; padding-bottom: 3px; }
.skin-switch { display: inline-flex; align-items: center; gap: 16px; margin-top: 30px; }
.skin-switch span { font-size: 9.5px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--ink-3); }
.sect { margin-top: 110px; }
.sect > h2 { font-family: "Space Grotesk", Inter, system-ui, sans-serif; font-weight: 500;
  font-size: 34px; text-align: center; text-shadow: var(--engrave); }
.sect > .sub { text-align: center; color: var(--ink-2); font-size: 14px; margin: 14px auto 0; max-width: 520px; }
.sect > .line { height: 1px; max-width: 120px; margin: 44px auto 0;
  background: var(--rule-d); box-shadow: 0 1px 0 var(--rule-l); }
.phones { display: flex; flex-wrap: wrap; gap: 60px 54px; justify-content: center; margin-top: 60px; }
/* Rámeček má skutečnou velikost zařízení, 322 na 668. Galerie ho zmenší,
   aby se jich vedle sebe vešlo víc, geometrie uvnitř zůstane taková, jaká
   bude. Místo v mřížce musí být zmenšený rámeček, ne původní: jinak kolem
   každého telefonu zůstane pás mrtvého místa a popiska se utrhne od snímku.
   Proto se rozměr počítá ze stejných čísel jako měřítko. */
.ram { width: calc(322px * 0.78); height: calc(668px * 0.78); }
.ram .phone { transform: scale(0.78); transform-origin: top left; }
/* Plocha se v rámečku chová jako na zařízení: co se nevejde, se roluje,
   ne kreslí přes lištu. Bez tohohle vypadala dlouhá obrazovka v galerii
   rozbitě, i když je v appce v pořádku. Stejná dvě pravidla má appka
   v app.css, tady se opisují proto, že galerie třídu .app nemá.
   Vzduch nad lištou drží stejných 24 bodů jako v appce. */
.ram .stage { overflow-y: auto; scrollbar-width: none; }
.ram .stage::-webkit-scrollbar { display: none; }
.ram .stage::after { content: ""; display: block; flex: none; height: 24px; }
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
  <div class="nm">Hero number</div>
  <div class="dsc">One per screen. Engraved into the panel, not a number in a box.</div>
</div>
<div class="cell">
  <div class="demo" style="display:block;align-self:center">
    <span class="lbl">This month</span><div class="rule mt2"></div>
  </div>
  <div class="nm">Label and rule</div>
  <div class="dsc">Typography carries the hierarchy. The divider is a hairline.</div>
</div>
<div class="cell">
  <div class="demo"><button class="pill">Press</button></div>
  <div class="nm">Button</div>
  <div class="dsc">A press sinks it by 2 points and the shadow turns inward.</div>
</div>
<div class="cell">
  <div class="demo"><button class="lever on" onclick="this.classList.toggle('on')"></button></div>
  <div class="nm">Lever</div>
  <div class="dsc">It carries an O and an I, so shape holds the state, not just position.</div>
</div>
<div class="cell">
  <div class="demo"><button class="knob"><i class="mark"></i></button></div>
  <div class="nm">Knob</div>
  <div class="dsc">The knurling tells the finger that it turns.</div>
</div>
<div class="cell">
  <div class="demo">
    <button class="medallion static nahrava" aria-label="Main menu">
      <i class="ring"></i><i class="face"></i>
    </button>
  </div>
  <div class="nm">Papaya</div>
  <div class="dsc">The only permanently raised object. The ring turns while a note is held.</div>
</div>
<div class="cell">
  <div class="demo">
    <div class="flaps"><i class="flap">6</i><i class="flap">8</i><i class="flap gap"></i><i class="flap">4</i></div>
  </div>
  <div class="nm">Flap counter</div>
  <div class="dsc">Digits flip one by one from the right. For a single number only.</div>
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
  <div class="nm">Dial</div>
  <div class="dsc">The hand has inertia, it settles and overshoots a little.</div>
</div>
<div class="cell">
  <div class="demo" style="gap:20px;display:flex;align-items:center">
    <i class="lamp" style="width:14px;height:14px"></i>
    <i class="lamp off" style="width:14px;height:14px"></i>
  </div>
  <div class="nm">Indicator</div>
  <div class="dsc">It does not signal by colour, but by brightness and pulse.</div>
</div>
<div class="cell">
  <div class="demo" style="display:block;align-self:center;width:100%"><div class="groove">Search</div></div>
  <div class="nm">Groove</div>
  <div class="dsc">An input is a sunken groove, not a box with a border.</div>
</div>
<div class="cell">
  <div class="demo" style="display:block;align-self:center;width:100%">
    <div class="list tight" style="text-align:left">
      <div class="row"><span class="k">Call</span><span class="v">10:30</span></div>
      <div class="row"><span class="k">Draft</span><span class="v muted">today</span></div>
    </div>
  </div>
  <div class="nm">List</div>
  <div class="dsc">Rows are split by an engraved line. No card per row.</div>
</div>
<div class="cell">
  <div class="demo" style="display:block;align-self:center;width:100%"><div class="swatches">SWATCHES</div></div>
  <div class="nm">Tone scale</div>
  <div class="dsc">Saturation always zero. No blue or warm cast.</div>
</div>
"""

POZNAMKY = """
<div class="rule"></div>
<b>Notes on the preview.</b>
<ul>
  <li>This is the gallery. The working app sits at the <b><a href="/" style="color:inherit">root of the site</a></b>,
      it can be added to a phone home screen. Working records require a connection and sign in.</li>
  <li>The interface uses one neumorphic material in Day and Night. Space separates
      work areas, soft depth identifies controls, and text explains their state.</li>
  <li>The working app fills its charts and agenda from your records. This gallery
      shows screen structure; it does not connect to your business data.</li>
  <li>The typeface is a bundled Space Grotesk, a variable weight axis and tabular
      figures, a subset with its origin and fingerprint in <b>preview/pismo/README.md</b>.
      It carries display and interface alike, with weight and spacing separating their roles.</li>
  <li>Material: <b>preview/neu.css</b>. Screen sources: <b>preview/screens/</b>.
      It is assembled with <b>python3 preview/build.py</b>.</li>
</ul>
"""

SWATCHES = "".join(
    '<i style="background:%s"></i>' % c
    for c in ("#000", "#1e1e1e", "#6b6b6b", "#a8a8a8", "#d6d6d6", "#fff")
)


def sestav_galerii(css: str) -> str:
    kusy = []
    styly_obrazovek = []
    for nadpis, popis, polozky in SEKCE:
        telo = []
        for stem in polozky:
            frag = nacti(stem)
            if frag:
                styly_obrazovek.extend(
                    re.findall(r"<style>(.*?)</style>", frag, flags=re.S)
                )
                frag = re.sub(r"<style>.*?</style>", "", frag, flags=re.S)
                telo.append(
                    '<div class="phone-slot">\n<div class="ram">%s</div>\n'
                    '<p class="slot-cap">%s</p>\n</div>'
                    % (rozbal_listu(frag, False), POPISKY.get(stem, stem))
                )
        if telo:
            kusy.append(
                '<section class="sect">\n<h2>%s</h2>\n<p class="sub">%s</p>\n'
                '<div class="line"></div>\n<div class="phones">\n%s\n</div>\n</section>'
                % (nadpis, popis, "\n".join(telo))
            )

    kusy.append(
        '<section class="sect">\n<h2>Components</h2>\n'
        '<p class="sub">The catalogue is short on purpose. Most of what is '
        "in the app is not a component, it is text on a panel.</p>\n"
        '<div class="line"></div>\n<div class="gal">%s</div>\n</section>'
        % GALERIE.replace("SWATCHES", SWATCHES)
    )

    return """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>%s, visual preview</title>
<meta name="robots" content="noindex">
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
    <h1>%s</h1>
    <p>A focused workspace in Graphite &amp; Marigold, built around clear
       priorities, calm surfaces and direct actions.</p>
    <br><a class="odkaz" href="/">Open the working app</a>
    <div class="skin-switch">
      <span>Day</span>
      <button class="lever" id="skin" aria-label="Toggle skin"></button>
      <span>Night</span>
    </div>
    <span class="q-chip">Graphite &amp; Marigold</span>
  </header>

%s

  <div class="note">%s</div>
</div>
<script>
  // Galerie nemá žádná data a nemá je odkud vzít. Bývala tu ukázková
  // databáze z preview/ukazka.js, aby si ji mohl přečíst, kdo si galerii
  // prochází nástrojem. Byla vymyšlená, tak je pryč i s ní. Obrazovky
  // ukazují svůj tvar z fragmentů v preview/screens a nic za nimi
  // nepočítá.
  window.Etalon = window.Etalon || {};
</script>
<script>
%s
</script>
<script>
  document.addEventListener('click', function (e) {
    var u = e.target.closest('.drawer > .uchop');
    if (u) u.parentNode.classList.toggle('ven');
    var v = e.target.closest('.krytka .viko');
    if (v) v.closest('.krytka').classList.add('odklopena');
  });
  var lever = document.getElementById('skin');
  lever.addEventListener('click', function () {
    lever.classList.toggle('on');
    document.body.classList.toggle('skin-noc');
    document.body.classList.toggle('skin-den');
  });
</script>
</body>
</html>
""" % (
        JMENO,
        css,
        (PREVIEW / "pohyb.css").read_text(encoding="utf-8")
        if (PREVIEW / "pohyb.css").exists()
        else "",
        GALERIE_CSS
        + "\n"
        + (PREVIEW / "design-system.css").read_text(encoding="utf-8")
        + "\n"
        + "\n".join(
            line.rstrip() for style in styly_obrazovek for line in style.splitlines()
        )
        + "\n"
        + (PREVIEW / "surface.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "neu.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "liquid-vrstva.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "console.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "chart-design.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "crm-console.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "seo-public.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "apple-liquid.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "apple-pages.css").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "apple-components.css").read_text(encoding="utf-8"),
        DEFS,
        JMENO,
        "\n\n".join(kusy),
        POZNAMKY,
        # esc.js jde do galerie z téhož důvodu jako do appky: inline skript
        # fragmentu 42-automation.html je součástí galerie a kreslí přes
        # window.Etalon.esc. Galerie data nemá, takže se kreslí jen tam,
        # kde se kreslilo dřív, ale esc v ní být musí.
        (PREVIEW / "esc.js").read_text(encoding="utf-8")
        + "\n"
        + (PREVIEW / "ikony.js").read_text(encoding="utf-8"),
    )


# ============================================================
def sestav_obsluhu(app: str) -> str:
    """Jméno keše servisní obsluhy odvodí z obsahu appky.

    PROČ TO VZNIKLO. Jméno bylo napsané v sw.js natvrdo jako 'etalon-v4'
    a zvedalo se RUČNĚ. Komentář nad ním to i přiznává: verze se zvedla,
    když do index.html přibylo písmo, aby se předkešovaná '/' na
    zařízeních obnovila hned. Od té doby ji nikdo nezvedl.

    Co to dělá: install se pustí jedině tehdy, když se změní SOUBOR
    sw.js. Když se nezmění, addAll(ZAKLAD) se znovu nepustí a v keši
    zůstane ta '/', která se tam dostala kdysi. Na telefonu s appkou na
    ploše to znamená, že člověk může koukat na týden starou appku,
    přestože je nasazená nová, a nepozná to.

    Ruční krok, na který se zapomíná, není pojistka, je to vada. Jméno
    keše proto nese otisk sestavené appky: změní se obsah, změní se
    jméno, změní se sw.js, pustí se install a stará keš se v activate
    smaže, protože se jmenuje jinak. Nezmění se nic, nezmění se ani
    otisk, takže sestavení nedělá zbytečné změny v gitu.
    """
    zdroj = PREVIEW / "sw.js"
    cil = ROOT / "sw.js"
    if not zdroj.exists():
        return ""
    otisk = hashlib.sha256(app.encode("utf-8")).hexdigest()[:12]
    sablona = zdroj.read_text(encoding="utf-8")
    hotovo = re.sub(
        r"const KES = '[^']*';", "const KES = 'etalon-%s';" % otisk, sablona, count=1
    )
    cil.write_text(hotovo, encoding="utf-8")
    return otisk


def zkontroluj_zapsane(cesty) -> list:
    """Sestavení nesmí končit nulou nad souborem, který se nedá spustit.

    PROČ TO VZNIKLO. sw.js ležel od commitu f28d6ec s neuklizenými
    znaky sloučení (<<<<<<< HEAD, =======, >>>>>>>) a se dvěma
    deklaracemi const KES. `node --check sw.js` na něm končil
    SyntaxError, servisní obsluha se nikdy nezaregistrovala a appka
    přestala jet offline, což je základní požadavek projektu. Nikdo si
    toho nevšiml ze dvou důvodů: registrace v preview/app.js měla
    prázdný .catch, takže pád mlčel, a žádná z pěti bran (build.py,
    check.js, stul.js, projdi.js, dev.js) se na sw.js nedívala.
    Sestavení přitom soubor skládá ze zdroje preview/sw.js
    (sestav_obsluhu), takže musí ověřit právě hotový výstup.

    Co to kontroluje. Za prvé znaky sloučení v každém souboru, který
    sestavení právě zapsalo: vzorek je řádek začínající přesně sedmi
    znaky <, = nebo > a za nimi mezera nebo konec řádku, aby oddělovač
    z osmi a víc rovnítek nebo komentář '# ====' nebyl falešný nález.
    Za druhé, že sw.js je platný JavaScript, přes `node --check`.

    Když node na stroji není, kontrola syntaxe se přizná, že neproběhla,
    a nezastaví sestavení: build.py jinak node nepotřebuje. Hledání
    znaků sloučení běží vždy, to je čistě textová práce.
    """
    potize = []
    znacka = re.compile(r"^(<{7}|={7}|>{7})(\s|$)")
    for cesta in cesty:
        if not cesta.exists():
            continue
        for i, radek in enumerate(cesta.read_text(encoding="utf-8").splitlines(), 1):
            if znacka.match(radek):
                potize.append(
                    "%s:%d nese znak sloučení: %s"
                    % (cesta.relative_to(ROOT), i, radek[:40])
                )

    sw = ROOT / "sw.js"
    if sw.exists():
        try:
            hotovo = subprocess.run(
                ["node", "--check", str(sw)], capture_output=True, text=True
            )
        except (OSError, ValueError):
            print("syntaxe sw.js: neověřeno, node na tomhle stroji není")
        else:
            if hotovo.returncode != 0:
                prvni = (hotovo.stderr.strip().splitlines() or [""])[0]
                potize.append("sw.js není platný JavaScript: %s" % prvni)
            else:
                print("syntaxe sw.js: node --check prošel")
    return potize


# Vrstvy stylu, v pořadí, ve kterém se skládají. Etalon nese základ,
# tedy tokeny, plochy a sazbu; knihovna nese součástky převzaté z MUI
# a HeroUI; grafy nesou kresbu dat. Rozdělení není kosmetické: dokud
# byl styl jeden soubor, nemohly na něm dvě ruce pracovat najednou,
# protože se přepisovaly. Tři soubory jdou upravovat souběžně a pořadí
# skládání drží tenhle seznam, ne náhoda.
#
# Upgrade ze 21. srpna přidal dvě vrstvy a obě stojí ZA knihovnou a PŘED
# grafy. Za knihovnou proto, že tabulka i paleta stavějí na jejích
# součástkách a musí je umět přebít; před grafy proto, že kresba dat je
# nejvyšší vrstva a nesmí ji přebít nic, jinak by graf vypadal jinak
# podle toho, co kolem něj na obrazovce stojí.
#
# Vlna 15 (2. září) přidává šestou vrstvu kokonut.css ZA grafy.css: nese
# 22 nových rodin přenesených z Kokonut UI (q-psaci-pole, q-stoh,
# q-kolotoc, q-ucet a další), tedy součástky, ne kresbu dat, a stojí až
# za grafy proto, že kresba se přebíjet nesmí, kdežto rodina, která
# graf hostí (q-kostra.graf, q-preklop s grafem uvnitř), musí umět
# přebít knihovnu i tabulku. Chybějící soubor slozeny_styl() přeskočí,
# takže sestavení jede i v kole, kdy kokonut.css ještě nikdo nenapsal
# (2. září dopoledne: soubor neexistuje, sestavení 0 chyb).
VRSTVY = (
    "etalon.css",
    "knihovna.css",
    "tabulka.css",
    "povel.css",
    "grafy.css",
    "kokonut.css",
)


def slozeny_styl() -> str:
    """Spojí vrstvy stylu do jednoho textu. Chybějící vrstva se přeskočí,
    aby se dal repozitář sestavit i uprostřed přestavby."""
    kusy = []
    for jmeno in VRSTVY:
        soubor = PREVIEW / jmeno
        if not soubor.exists():
            continue
        kusy.append(
            "/* ===== vrstva %s ===== */\n%s"
            % (jmeno, soubor.read_text(encoding="utf-8"))
        )
    return "\n\n".join(kusy)


def kam_sestavit() -> pathlib.Path:
    """Kam se zapíše sestavení. Normálně kořen repozitáře, tedy /index.html
    a /nahled/index.html, protože to jsou soubory, které se nasazují.

    Proměnná prostředí PAPAYAI_OUT to přesměruje jinam. Vzniklo to
    21. srpna, když na upgradu pracovalo dvanáct agentů naráz: každý si
    sestavoval appku a pouštěl nad ní brány, a všichni psali do téhož
    /index.html. Brána pak měřila cizí sestavení a hlásila vadu, která
    v cizí práci ani nebyla. Vlastní výstup ten souběh rozplete.

    Do repozitáře se commituje jedině sestavení z kořene. Cizí cesta je
    pracovní, ne nasaditelná: obsluha sw.js se sestavuje podle appky
    v kořeni a razítko z vedlejší cesty by keši lhalo."""
    import os

    kam = os.environ.get("PAPAYAI_OUT", "").strip()
    if not kam:
        return ROOT
    cil = pathlib.Path(kam).expanduser().resolve()
    cil.mkdir(parents=True, exist_ok=True)
    return cil


def main() -> int:
    css = slozeny_styl()
    ven = kam_sestavit()
    vlastni = ven != ROOT

    app = sestav_appku(css)
    (ven / "index.html").write_text(app, encoding="utf-8")
    # Sanitizovaný /seo.json sedí vedle index.html v témže výstupu. Když
    # PAPAYAI_OUT přesměruje sestavení, putuje jen tam, ne do kořene.
    (ven / "seo.json").write_text(sestav_seo_verejny(), encoding="utf-8")
    # Obsluha se skládá ze zdroje preview/sw.js jen pro nasaditelný
    # výstup v kořeni. Vedlejší pracovní sestavení vlastní obsluhu nemá.
    razitko = sestav_obsluhu(app) if not vlastni else ""

    galerie = sestav_galerii(css)
    (ven / "nahled").mkdir(exist_ok=True)
    (ven / "nahled" / "index.html").write_text(galerie, encoding="utf-8")

    zapsane = [ven / "index.html", ven / "seo.json", ven / "nahled" / "index.html"]
    if not vlastni:
        zapsane.insert(1, ROOT / "sw.js")
    potize = zkontroluj_zapsane(zapsane)
    if potize:
        for veta in potize:
            print("POZOR, %s" % veta)
        return 1

    kde = "" if not vlastni else " (%s)" % ven
    print("appka:   /index.html, %d znaků%s" % (len(app), kde))
    if not vlastni:
        print("keš obsluhy: etalon-%s" % razitko)
    print("galerie: /nahled/index.html, %d znaků" % len(galerie))
    print("obrazovek: %d, vysunutých ploch: %d" % (len(OBRAZOVKY), len(PLACHTY)))

    chybi = [s for s, _, _ in OBRAZOVKY + PLACHTY if not nacti(s)]
    if chybi:
        print("chybí fragmenty: %s" % ", ".join(chybi))

    navic = sorted(
        p.stem
        for p in SCREENS.glob("*.html")
        if p.stem not in {s for s, _, _ in OBRAZOVKY + PLACHTY}
    )
    if navic:
        print("fragmenty mimo pořadí: %s" % ", ".join(navic))

    # Kopie modulu se do sestavení nedostane, ale zamlčet se nesmí:
    # dokud leží v preview/moduly/, čte ji každý, kdo tam přijde hledat.
    _, kopie = moduly_soubory()
    if kopie:
        print(
            "moduly vynechané jako kopie: %s"
            % ", ".join(
                "%s (%d znaků)" % (p.name, len(p.read_text("utf-8"))) for p in kopie
            )
        )

    rozpor, zaostava = zkontroluj_nabidku()
    if rozpor:
        print("POZOR, %s" % "\n  ".join(rozpor))
        return 1
    print("moduly v nabídce: %d" % len(moduly_z_dat()))
    if zaostava:
        print(
            "opis nabídky v 02-nabidka.html zaostává o: %s"
            % ", ".join("%s (%s)" % (jm, kam) for jm, kam in zaostava)
        )
        print(
            "  appka je v pořádku, mřížku si kreslí z MODULY. Doplnit "
            "to patří k obrazovce nabídky, ne k datům."
        )

    zakazane = [
        chr(c) for c in (0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212)
    ]
    # Entity jsou druhá cesta, kterou se zakázaný glyf dostane do výstupu:
    # v zdroji je ASCII, v okně U+2212. Naměřeno 10. 9. 2026 na &minus;
    # v 29-board.html a jinde; brána tehdy mlčela, protože četla jen znaky.
    zakazane_entity = [
        "&minus;",
        "&ndash;",
        "&mdash;",
        "&horbar;",
        "&hyphen;",
        "&#8210;",
        "&#8211;",
        "&#8212;",
        "&#8213;",
        "&#8214;",
        "&#8215;",
        "&#x2010;",
        "&#x2011;",
        "&#x2012;",
        "&#x2013;",
        "&#x2014;",
        "&#x2015;",
        "&#x2212;",
        "&#8722;",
    ]
    for jmeno, obsah in (("appka", app), ("galerie", galerie)):
        p = [c for c in zakazane if c in obsah]
        if p:
            print("POZOR, v %s jsou pomlčky: %r" % (jmeno, p))
            return 1
        e = [ent for ent in zakazane_entity if ent in obsah]
        if e:
            print("POZOR, v %s jsou entity zakázaných pomlček: %r" % (jmeno, e))
            return 1

    # Jedno pravidlo pro obojí: vymyšlená data nesmí být nikde. Dřív se
    # galerii dovolovalo, ba přikazovalo, mít je, protože bez nich není
    # co posoudit. Ta výjimka padla i s daty, tak se tu prochází appka
    # i galerie stejným seznamem.
    spatne = 0
    for jmeno, obsah in (("appce", app), ("galerii", galerie)):
        nalezene = []
        for druh, vzor in VYMYSLENE_TVARY:
            for m in re.finditer(vzor, obsah):
                if m.group() in POVOLENE:
                    continue
                nalezene.append("%s %r" % (druh, m.group()))
        if nalezene:
            jedinecne = sorted(set(nalezene))
            print(
                "POZOR, v %s jsou vymyšlená data, %d výskytů:" % (jmeno, len(nalezene))
            )
            for r in jedinecne[:20]:
                print("  " + r)
            if len(jedinecne) > 20:
                print("  a dalších %d druhů" % (len(jedinecne) - 20))
            spatne = 1
    if spatne:
        print("Vymyšlený záznam do sestavení nepatří, ani do appky, ani do")
        print("galerie. Zkušební data se vyrábějí za běhu ve vyrobData()")
        print("v preview/projdi.js a do sestavení se nedostanou.")
        return 1
    if (PREVIEW / "ukazka.js").exists():
        print(
            "POZOR, preview/ukazka.js je zpátky, vymyšlená databáze do repozitáře nepatří"
        )
        return 1
    print("vymyšlená data: ani v appce, ani v galerii")
    return 0


if __name__ == "__main__":
    # Jeden rozbalený fragment na výstup, pro preview/dev.js. Lišta se
    # skládá jen tady, aby nebyla ve dvou souborech dvakrát.
    if len(sys.argv) > 2 and sys.argv[1] == "--fragment":
        sys.stdout.write(
            rozbal_listu(pathlib.Path(sys.argv[2]).read_text(encoding="utf-8"), False)
        )
        sys.exit(0)
    sys.exit(main())
