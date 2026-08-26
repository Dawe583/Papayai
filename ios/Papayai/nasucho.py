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

Je to táž role, jakou má lovec/nasucho.js a tym/nasucho.js: chytit vadu,
která by se jinak našla až na cizím stroji.
"""
import json
import pathlib
import plistlib
import re
import sys
import xml.etree.ElementTree as ET

KOREN = pathlib.Path(__file__).resolve().parents[2]
OBAL = KOREN / "ios" / "Papayai"
PBX = OBAL / "Papayai.xcodeproj" / "project.pbxproj"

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

    print("\nNastavení, na kterém stojí Cmd R")
    # Každá hodnota musí stát v OBOU konfiguracích, Debug i Release.
    # Jedna z nich by znamenala, že build projde jen napůl a druhá půlka
    # se najde až ve chvíli, kdy se přepne na Release.
    for klic, hodnota, kolikrat in (
            ("SDKROOT", "macosx", 2),
            ("CODE_SIGN_IDENTITY", '"-"', 2),
            ("CODE_SIGN_STYLE", "Manual", 2),
            ("ENABLE_HARDENED_RUNTIME", "NO", 2),
            ("ASSETCATALOG_COMPILER_APPICON_NAME", "AppIcon", 2),
            ("PRODUCT_BUNDLE_IDENTIFIER", "tech.dsak.papayai", 2),
            ("INFOPLIST_FILE", "Papayai/Info.plist", 2)):
        n = len(re.findall(r"%s = %s;" % (re.escape(klic), re.escape(hodnota)), s))
        rekni(n >= kolikrat, "%s = %s v obou konfiguracích" % (klic, hodnota))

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
    rekni(len(obrazky) == 10, "deset položek, tedy pět velikostí ve dvou měřítkách")
    chybne = [o.get("filename") for o in obrazky
              if not (kat / (o.get("filename") or "")).exists()]
    rekni(not chybne, "každá položka ukazuje na soubor, který existuje")
    for x in chybne:
        print("        chybí: %s" % x)
    rekni(all(o.get("idiom") == "mac" for o in obrazky),
          "všechny položky jsou pro mac")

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
    # z balíčku, a v balíčku je jen to, co tam dá pripravit.sh. Šest
    # známých adres se tam vědomě nedostane a u každé je napsané proč;
    # nová adresa je nález, protože by se na obrazovce projevila jako
    # tiché prázdno.
    ZNAME = {
        "/sw.js": "service worker se na vlastním schématu neregistruje",
        "/nalezy.json": "mimo http se o něj appka nehlásí, Radar má osivo v sestavení",
        "/tym.json": "mimo http se o něj appka nehlásí, Team zůstává prázdný",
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
