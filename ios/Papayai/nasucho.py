#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Obal pro macOS nasucho. Spouští se z kořene repozitáře:

    python3 ios/Papayai/nasucho.py

CO TVRDÍ A CO NE. Projekt vznikl a mění se na Linuxu, kde není Xcode ani
macOS SDK, takže se odsud nedá zjistit, jestli build projde. Zjistit se dá
to druhé: že je projekt CELÝ. Že závorky sedí, že žádný odkaz nemíří do
prázdna, že soubory, na které projekt ukazuje, doopravdy leží na disku,
a že v nastavení stojí ta čtveřice hodnot, na které stojí slib "otevřít
a zmáčknout Cmd R".

Je to táž role, jakou má hunter/nasucho.js a tym/nasucho.js: chytit vadu,
která by se jinak našla až na cizím stroji.
"""
import json
import pathlib
import struct
import plistlib
import re
import sys
import xml.etree.ElementTree as ET

KOREN = pathlib.Path(__file__).resolve().parents[2]
OBAL = KOREN / "ios" / "Papayai"
PBX = OBAL / "Papayai.xcodeproj" / "project.pbxproj"
WORKFLOW = KOREN / ".github" / "workflows" / "obal.yml"

potize = []


def rekni(ano, veta):
    print(("  ano   " if ano else "  NE    ") + veta)
    if not ano:
        potize.append(veta)


def zavorky(s):
    hloubka = {"{": 0, "(": 0}
    for ch in s:
        if ch == "{":
            hloubka["{"] += 1
        elif ch == "}":
            hloubka["{"] -= 1
        elif ch == "(":
            hloubka["("] += 1
        elif ch == ")":
            hloubka["("] -= 1
        if hloubka["{"] < 0 or hloubka["("] < 0:
            return False
    return hloubka["{"] == 0 and hloubka["("] == 0


def main():
    if not PBX.exists():
        print("project.pbxproj neexistuje: %s" % PBX)
        return 1
    s = PBX.read_text(encoding="utf-8")

    print("Projekt")
    rekni(zavorky(s), "závorky v project.pbxproj sedí")

    # Objekt je definovaný, když stojí na začátku řádku o dvou tabulátorech.
    definovane = set(re.findall(r"^\t\t([0-9A-F]{24})\b", s, flags=re.M))
    pouzite = set(re.findall(r"\b([0-9A-F]{24})\b", s))
    chybi = sorted(pouzite - definovane)
    rekni(not chybi, "žádný odkaz nemíří do prázdna (%d objektů)" % len(definovane))
    for x in chybi:
        print("        odkaz do prázdna: %s" % x)

    print("\nNastavení, na kterém stojí build")
    # Každá hodnota musí stát v OBOU konfiguracích, Debug i Release.
    # Jedna z nich by znamenala, že build projde jen napůl a druhá půlka
    # se najde až ve chvíli, kdy se přepne na Release.
    #
    # ČTYŘI Z TĚCHHLE HODNOT SE 27. SRPNA OTOČILY a stálo to pět planých
    # nálezů, tak ať je důvod na jednom místě. Do vlny 9 stavěl projekt
    # jenom pro macOS: SDKROOT = macosx, podpis nastojato identitou "-",
    # styl Manual. Bylo to schválně, protože ad hoc podpis nepotřebuje
    # účet ani tým a "otevřít a Cmd R" tím platilo doslova.
    #
    # Ad hoc podpis ale platí JEN na Macu. Do telefonu s ním appka nejde
    # a vlna 9 přidala telefon jako cíl, viz docs/29-appstore.md, oddíl 2.
    # Proto je SDKROOT = auto a v SUPPORTED_PLATFORMS stojí obě soustavy,
    # proto je styl Automatic a proto je CODE_SIGN_IDENTITY pryč.
    # Na Macu se ad hoc podpis nepoužívat nepřestal, jen se předává na
    # příkazové řádce, viz .github/workflows/obal.yml.
    for klic, hodnota, kolikrat in (
            ("SDKROOT", "auto", 2),
            ("CODE_SIGN_STYLE", "Automatic", 2),
            ("TARGETED_DEVICE_FAMILY", '"1,2"', 2),
            ("ENABLE_HARDENED_RUNTIME", "NO", 2),
            ("ASSETCATALOG_COMPILER_APPICON_NAME", "AppIcon", 2),
            ("PRODUCT_BUNDLE_IDENTIFIER", "tech.dsak.papayai", 2),
            ("INFOPLIST_FILE", "Papayai/Info.plist", 2)):
        n = len(re.findall(r"%s = %s;" % (re.escape(klic), re.escape(hodnota)), s))
        rekni(n >= kolikrat, "%s = %s v obou konfiguracích" % (klic, hodnota))

    # Obě soustavy v jedné hodnotě, ne dva cíle. Jeden záznam v obchodě,
    # jedna sada review. Rodina 1,2 výš je podmínka toho, aby appka na
    # Apple silicon Macu dostala okno šířky iPadu a ne šířky telefonu.
    for co in ("iphoneos", "macosx"):
        n = len(re.findall(r'SUPPORTED_PLATFORMS = "[^"]*\b%s\b[^"]*";' % co, s))
        rekni(n >= 2, "SUPPORTED_PLATFORMS zná %s v obou konfiguracích" % co)

    # TEAM ID SEM NEPATŘÍ. Repozitář je veřejný a Team ID je údaj Davidova
    # účtu. Není to tajemství jako klíč, ale je to jeho jméno v Applu
    # a nemá důvod ležet v cizím klonu. Do Xcode se doplní na místě.
    # Tahle kontrola je jediná v souboru, která hlídá únik, ne build.
    tymy = set(re.findall(r"DEVELOPMENT_TEAM = ([^;]*);", s))
    rekni(tymy <= {'""'}, "DEVELOPMENT_TEAM je prázdný, Team ID není v repozitáři")
    for x in sorted(tymy - {'""'}):
        print("        team v projektu: %s" % x)

    # Ad hoc podpis se do projektu nesmí vrátit: s ním by build pro telefon
    # tiše vyrobil balíček, který na telefonu neběží, a poznalo by se to až
    # při instalaci.
    rekni('CODE_SIGN_IDENTITY = "-"' not in s,
          'CODE_SIGN_IDENTITY = "-" v projektu není, ad hoc podpis platí jen na Macu')

    print("\nSoubory, na které projekt ukazuje")
    for cesta in ("Papayai/PapayaiApp.swift",
                  "Papayai/Info.plist",
                  "Papayai/Assets.xcassets/Contents.json",
                  "Papayai/Assets.xcassets/AppIcon.appiconset/Contents.json",
                  "pripravit.sh",
                  "Papayai.xcodeproj/xcshareddata/xcschemes/Papayai.xcscheme"):
        rekni((OBAL / cesta).exists(), cesta)
    rekni((KOREN / "index.html").exists(),
          "index.html v kořeni, tedy je co přibalit")

    # Skript musí být spustitelný. Bez toho fáze buildu spadne na
    # Permission denied a hláška o tom nic neřekne.
    rekni((OBAL / "pripravit.sh").stat().st_mode & 0o111 != 0,
          "pripravit.sh má nastavený příznak spustitelnosti")

    print("\nIkona")
    kat = OBAL / "Papayai" / "Assets.xcassets" / "AppIcon.appiconset"
    try:
        obsah = json.loads((kat / "Contents.json").read_text(encoding="utf-8"))
    except Exception as e:
        obsah = {"images": []}
        rekni(False, "Contents.json ikony se nedá přečíst: %s" % e)
    obrazky = obsah.get("images", [])
    macove = [o for o in obrazky if o.get("idiom") == "mac"]
    telefonni = [o for o in obrazky if o.get("idiom") in ("universal", "ios-marketing")]
    # D24 (30. zari 2026): ikona je plochy raster, ne vrstvena ikona
    # v Icon Composer. Jediny zdroj pravdy je jeden obrazek 1024x1024 a
    # system si mensi varianty odvodi sam, takze katalog nese JEDNU
    # univerzalni polozku. Deset mac slotu tvrdilo, ze umime deset
    # rasternu, coz nebyla pravda, a tahle brana tenhle stav vynucovala:
    # katalog spravny proste nemohl projit. Proto je tu pocet zadany
    # rucne a nejde odvozeny z jineho souboru.
    rekni(not macove,
          "v katalogu neni zadna polozka pro mac (nalezeno %d)" % len(macove))
    rekni(len(obrazky) == 1,
          "katalog nese jedinou polozku, tedy jeden zdroj pravdy (nalezeno %d)"
          % len(obrazky))
    rekni(len(obrazky) == len(telefonni),
          "kazda polozka je pro telefon, zadna jina (jine nez univerzalni %d)"
          % (len(obrazky) - len(telefonni)))
    for o in obrazky:
        rekni(o.get("idiom") == "universal" and o.get("platform") == "ios"
              and o.get("size") == "1024x1024",
              "polozka je univerzalni 1024x1024 pro iOS (idiom %s, platforma %s, velikost %s)"
              % (o.get("idiom"), o.get("platform"), o.get("size")))
        rekni("scale" not in o,
              "polozka nema scale, mensi variantu odvodi system")
    chybne = [o.get("filename") for o in obrazky
              if not (kat / (o.get("filename") or "")).exists()]
    rekni(not chybne, "každá položka ukazuje na soubor, který existuje")
    for x in chybne:
        print("        chybí: %s" % x)
    # PNG ve slozce, ktery katalog neuvadi, je pravy opak toho, co katalog
    # rika: rasternu navic, o kterem nevi ani Xcode a ktery nic nestrili.
    # Po smazani deseti mac souboru nesmi zustat ani jeden.
    na_disku = sorted(p.name for p in kat.glob("*.png"))
    v_katalogu = sorted(o.get("filename") or "" for o in obrazky)
    rozdil = (["v katalogu, ale ne na disku: %s" % x
               for x in sorted(set(v_katalogu) - set(na_disku))]
              + ["na disku, ale ne v katalogu: %s" % x
                 for x in sorted(set(na_disku) - set(v_katalogu))])
    rekni(na_disku == v_katalogu,
          "ve slozce lezi jen ty png, ktere katalog uvadi (%d na disku, %d v katalogu)"
          % (len(na_disku), len(v_katalogu)))
    for x in rozdil:
        print("        %s" % x)

    # ALFA V IKONE PRO OBCHOD JE TVRDY BLOKATOR, ne kosmetika. App Store
    # Connect odmitne nahrani s ITMS-90717 a udela to az po nahrani
    # celeho balicku, takze se to jinak zjisti na konci, ne na zacatku.
    # Proto se cte typ barvy z hlavicky PNG, bajt 25. Typ 4 a 6 nesou
    # alfu, typ 0 a 2 ne; typ 3 je paleta a ta muze nest alfu ve
    # zvlastnim useku tRNS. Hlida se to u kazde polozky katalogu, ne
    # jen u jedne vybrane.
    for o in telefonni:
        f = kat / (o.get("filename") or "")
        if not f.exists():
            continue
        d = f.read_bytes()
        if d[:8] != b"\x89PNG\r\n\x1a\n":
            rekni(False, "ikona pro telefon není PNG: %s" % f.name)
            continue
        sirka, vyska, _hloubka, typ = struct.unpack(">IIBB", d[16:26])
        rekni(sirka == vyska == 1024,
              "ikona pro telefon je 1024x1024 (je %dx%d)" % (sirka, vyska))
        rekni(typ in (0, 2) and b"tRNS" not in d[:2000],
              "ikona pro telefon nemá alfu, typ barvy %d (ITMS-90717)" % typ)

    print("\nInfo.plist")
    try:
        plist = plistlib.loads((OBAL / "Papayai" / "Info.plist").read_bytes())
    except Exception as e:
        plist = {}
        rekni(False, "Info.plist se nedá přečíst: %s" % e)
    # Mikrofon je jediný klíč, jehož chybění appku ZABIJE, ne jen omezí.
    rekni(bool(plist.get("NSMicrophoneUsageDescription")),
          "NSMicrophoneUsageDescription je vyplněný")
    rekni(plist.get("LSMinimumSystemVersion") == "14.0",
          "LSMinimumSystemVersion sedí s MACOSX_DEPLOYMENT_TARGET")
    rekni(plist.get("CFBundleDisplayName") == "Papayai",
          "jméno na displeji je Papayai")

    print("\nSchéma")
    scheme = OBAL / "Papayai.xcodeproj" / "xcshareddata" / "xcschemes" / "Papayai.xcscheme"
    try:
        korenXml = ET.parse(scheme).getroot()
        rekni(korenXml.tag == "Scheme", "schéma je platné XML")
        odkazy = korenXml.iter("BuildableReference")
        cile = {r.get("BlueprintIdentifier") for r in odkazy}
        rekni(cile <= definovane,
              "schéma ukazuje na cíl, který v projektu existuje")
    except Exception as e:
        rekni(False, "schéma se nedá přečíst: %s" % e)

    print("\nObal pro macOS")
    swift = (OBAL / "Papayai" / "PapayaiApp.swift").read_text(encoding="utf-8")
    rekni("papayai://" in swift, "obal načítá appku z vlastního schématu")

    print("\nBalíčky z GitHub Actions")
    try:
        workflow = WORKFLOW.read_text(encoding="utf-8")
    except OSError as e:
        workflow = ""
        rekni(False, "workflow obalu se nedá přečíst: %s" % e)
    rekni("hdiutil create" in workflow and "Papayai-mac.dmg" in workflow,
          "workflow vyrábí instalační obraz Papayai-mac.dmg")
    rekni("hdiutil verify Papayai-mac.dmg" in workflow
          and "hdiutil attach Papayai-mac.dmg -readonly" in workflow,
          "workflow DMG ověří a znovu připojí jen ke čtení")
    rekni("CODE_SIGN_IDENTITY='-'" in workflow
          and 'grep -q \'Signature=adhoc\'' in workflow,
          "macOS appka má v CI ad hoc podpis a workflow ho tvrdě ověří")
    rekni("CODE_SIGNING_ALLOWED=NO" in workflow
          and "CODE_SIGNING_REQUIRED=NO" in workflow
          and "Papayai-ios.ipa" in workflow,
          "telefonní IPA zůstává v CI nepodepsaná")
    rekni("balicky/Papayai-mac.dmg" in workflow
          and "balicky/Papayai-ios.ipa" in workflow,
          "vydání očekává DMG i IPA pod jednoznačnými cestami")

    print("\nAppka proti obalu")
    # PROČ SE TOHLE MĚŘÍ PROTI SESTAVENÉ APPCE. Obal drží slib "podá
    # index.html a nic víc", jenže o tři věci si stránka říká systému
    # a WebKit se na ně ptá obalu, ne systému. Když v appce takové místo
    # přibude a obal o něm neví, NIC NESPADNE: tlačítko jen přestane
    # dělat cokoli. Přesně takhle se 26. srpna našlo, že appka od vlny 5
    # vyváží soubory a od vlny 8 otevírá odkazy ven, a obal ani jedno
    # neuměl. Seznam v hlavě by se rozešel znovu, změřený počet ne.
    html = (KOREN / "index.html").read_text(encoding="utf-8", errors="replace")
    vyvozu = len(re.findall(r"\.download\s*=", html))
    oken = len(re.findall(r'target="_blank"', html)) + len(re.findall(r"window\.open", html))
    mikrofonu = len(re.findall(r"getUserMedia", html))

    rekni(mikrofonu == 0 or ("requestMediaCapturePermissionFor" in swift and "uiDelegate" in swift),
          "appka nahrává hlas na %d místech, obal má povolení kdo obsloužit" % mikrofonu)
    rekni(vyvozu == 0 or ("WKDownloadDelegate" in swift
                          and "decideDestinationUsing" in swift
                          and "navigationDelegate" in swift),
          "appka vyváží soubory na %d místech, obal má stahování kdo dokončit" % vyvozu)
    rekni(oken == 0 or "createWebViewWith" in swift,
          "appka otevírá odkazy ven na %d místech, obal má kam je poslat" % oken)

    # Soubory, o které si appka řekne adresou. Podat je umí jedině Zdroj
    # z balíčku, a v balíčku je jen to, co tam dá pripravit.sh. Sedm
    # známých adres se tam vědomě nedostane a u každé je napsané proč;
    # nová adresa je nález, protože by se na obrazovce projevila jako
    # tiché prázdno.
    ZNAME = {
        "/sw.js": "service worker se na vlastním schématu neregistruje",
        "/nalezy.json": "mimo http se o něj appka nehlásí, Radar má osivo v sestavení",
        "/tym.json": "mimo http se o něj appka nehlásí, Team zůstává prázdný",
        "/seo.json": "nactiSeo() mimo http končí před fetch, SEO přizná chybějící běh",
        "/manifest.webmanifest": "manifest čte prohlížeč, obal ne",
        "/icons/icon-180.png": "ikonu appky nese Assets.xcassets",
        "/icons/icon-192.png": "ikonu appky nese Assets.xcassets",
    }
    adresy = set(re.findall(
        r"""['"](/[A-Za-z0-9][A-Za-z0-9./_-]*"""
        r"""\.(?:json|js|css|png|svg|webmanifest|woff2))['"]""", html))
    nove = sorted(a for a in adresy if a not in ZNAME)
    rekni(not nove,
          "appka si neříká o soubor, o kterém obal neví (adres celkem %d)" % len(adresy))
    for x in nove:
        print("        neznámá adresa: %s" % x)

    # RYCHLÉ AKCE. Manifest webu a obal musí nést TUTÉŽ čtveřici. Zadání
    # docs/29-appstore.md, oddíl 5, položka C3 to říká slovem "zrcadlí
    # se, nevymýšlí". Naměřeno 27. srpna: manifest nese 4 zkratky
    # (zapis, zakazky, kasa, vyhled) a obal tytéž 4 ve výčtu Zkratka,
    # se stejnými jmény. Kdyby se rozešly, NIC NESPADNE: dlouhý stisk
    # ikony na telefonu jen nabídne něco jiného než táž appka
    # v prohlížeči, a všimne si toho až člověk. Týž důvod jako u tří
    # měření výš, proto to stojí tady a ne v store.py.
    try:
        manifest = json.loads(
            (KOREN / "manifest.webmanifest").read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        manifest = {}
        rekni(False, "manifest.webmanifest se nedá přečíst: %s" % e)
    zkratky = [(z.get("url", "").split("#")[-1], z.get("name", ""))
               for z in manifest.get("shortcuts", [])]
    rozesle = [p for p, jmeno in zkratky
               if ('case .%s: return "%s"' % (p, jmeno)) not in swift]
    rekni(bool(zkratky) and not rozesle,
          "obal nese tytéž rychlé akce jako manifest (v manifestu jich je %d)"
          % len(zkratky))
    for x in rozesle:
        print("        zkratka z manifestu, kterou obal nezná: %s" % x)

    print("\nPsaní")
    zakazane = [chr(c) for c in (0x2010, 0x2011, 0x2012, 0x2013, 0x2014, 0x2015, 0x2212)]
    nalez = []
    for p in sorted(OBAL.rglob("*")):
        if not p.is_file() or p.suffix == ".png":
            continue
        try:
            t = p.read_text(encoding="utf-8")
        except (UnicodeDecodeError, ValueError):
            continue
        if any(z in t for z in zakazane):
            nalez.append(str(p.relative_to(KOREN)))
    rekni(not nalez, "v žádném souboru obalu není pomlčka")
    for x in nalez:
        print("        pomlčka v: %s" % x)

    print("")
    if potize:
        print("Obal nasucho: %d potíží. Build z Linuxu ověřit nejde, tohle ano."
              % len(potize))
        return 1
    print("Obal nasucho: všechno prošlo. Že build projde, to netvrdí nikdo,"
          " Xcode tady není.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
