#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Jedenáctá brána: odeslatelnost na App Store. Spouští se z kořene:

    python3 ios/Papayai/store.py

CO HLÍDÁ A PROČ PRÁVĚ TOHLE. Deset věcí z docs/29-appstore.md, oddílu 8.
Každá z nich má společnou vlastnost: na Linuxu se nepozná vůbec a na
Davidově stroji se pozná až v okamžiku, kdy je drahá. Ikona s alfa kanálem
projde Xcodem i archivem a spadne až při uploadu na ITMS-90717. Chybějící
položka pro iOS v Contents.json dá appce v obchodě prázdné místo místo
ikony. Podpis "-" se přeloží, ale do telefonu ta appka nepůjde. Dotazník
o šifrování se otevře při každém odeslání znovu. Nic z toho nepozná
nasucho.py: ten hlídá, že projekt je CELÝ, tahle brána hlídá, že je
ODESLATELNÝ, a to jsou dvě různé otázky.

CO NETVRDÍ. Že build projde ani že review projde. Guideline 4.2 rozhoduje
člověk a na to kontrolní seznam neexistuje (oddíl 5 zadání).

PROČ U KAŽDÉHO NÁLEZU STOJÍ SOUBOR A ŘÁDEK. Brána, která řekne "verze je
natvrdo" a neukáže kde, se ověřuje ručním hledáním, tedy dráž než stojí
sama oprava. Číslo bez místa je tvrzení, číslo s místem je důkaz.

PROČ SE NESMÍ ROZBÍT NA CHYBĚJÍCÍM SOUBORU. Píše se souběžně s tím, co
měří: v době vzniku téhle brány nebyly zásady soukromí v repozitáři vůbec.
Brána, která na chybějícím souboru spadne s výjimkou, nehlásí nález, hlásí
sama sebe. Každé čtení je proto v try a chybějící soubor je NÁLEZ.
"""
import json
import pathlib
import plistlib
import re
import struct
import subprocess
import sys

KOREN = pathlib.Path(__file__).resolve().parents[2]
OBAL = KOREN / "ios" / "Papayai"
PBX = OBAL / "Papayai.xcodeproj" / "project.pbxproj"
PLIST = OBAL / "Papayai" / "Info.plist"
SOUKROMI = OBAL / "Papayai" / "PrivacyInfo.xcprivacy"
IKONY = OBAL / "Papayai" / "Assets.xcassets" / "AppIcon.appiconset"
INDEX = KOREN / "index.html"

potize = []
overeno = []


def kde(p):
    """Cesta tak, jak se dá vložit do editoru: od kořene repozitáře."""
    try:
        return p.relative_to(KOREN).as_posix()
    except ValueError:
        return str(p)


def text(p):
    """Obsah, nebo None. None znamená nález, ne pád."""
    try:
        return p.read_text(encoding="utf-8")
    except (OSError, UnicodeDecodeError):
        return None


def radky(p, vzorek, strop=6):
    """Místa, kde vzorek sedí, jako 'soubor:řádek  text'.

    Strop je proti tomu, aby jeden nález utopil zbytek výpisu: index.html
    má 64 433 řádků a dotaz na běžné slovo v něm sedí ve stovkách míst.
    """
    t = text(p)
    if t is None:
        return []
    vz = re.compile(vzorek)
    ven = []
    for n, r in enumerate(t.splitlines(), 1):
        if vz.search(r):
            ven.append("%s:%d  %s" % (kde(p), n, r.strip()[:90]))
            if len(ven) >= strop:
                break
    return ven


def rekni(ano, veta, dukazy=()):
    """Jeden řádek verdiktu a pod ním místa, ze kterých se spočítal.

    Důkazy se tisknou i u toho, co prošlo. Brána, která ukáže místo jen
    u nálezu, se u průchodu ověřuje stejně draho jako bez brány.
    """
    overeno.append(veta)
    print(("  ano   " if ano else "  NE    ") + veta)
    for d in list(dukazy)[:6]:
        print("        " + d)
    zbytek = len(list(dukazy)) - 6
    if zbytek > 0:
        print("        ... a dalších %d míst" % zbytek)
    if not ano:
        potize.append(veta)


def hlavicka_png(p):
    """(šířka, výška, hloubka, typ barvy, alfa, poznámka) z bajtů PNG.

    Čte se hlavička, ne knihovna: Pillow v tomhle repozitáři není a kvůli
    třinácti bajtům se nepřidává. IHDR je v PNG vždy první chunk a leží na
    pevných bajtech 16 až 25, takže se nedá přečíst špatně.

    Alfa nese typ barvy 4 (šedá + alfa) a 6 (RGBA), a mimo ně ještě chunk
    tRNS, kterým průhlednost dostane i paleta. Apple na ITMS-90717 hlídá
    obojí, proto se hledá obojí.
    """
    try:
        b = p.read_bytes()
    except OSError as e:
        return None, "soubor se nedá přečíst: %s" % e
    if len(b) < 26 or b[:8] != b"\x89PNG\r\n\x1a\n":
        return None, "není to PNG (prvních osm bajtů nesedí)"
    sirka, vyska = struct.unpack(">II", b[16:24])
    hloubka, typ = b[24], b[25]
    trns = False
    i, konec = 8, len(b)
    while i + 8 <= konec:
        try:
            dl = struct.unpack(">I", b[i:i + 4])[0]
        except struct.error:
            break
        if b[i + 4:i + 8] == b"tRNS":
            trns = True
            break
        i += 12 + dl
    return (sirka, vyska, hloubka, typ, typ in (4, 6) or trns, trns), None


def hodnoty_pbx(s, klic):
    """Všechny hodnoty jednoho klíče v project.pbxproj i s číslem řádku.

    Vrací seznam (řádek, hodnota). Klíč stojí v projektu vícekrát, jednou
    za konfiguraci, a nález na jednom místě neříká nic o druhém: to je
    přesně ta vada, kterou zadání popisuje slovem "v projektu i v cíli".
    """
    ven = []
    vz = re.compile(r"^\s*%s\s*=\s*([^;]*);" % re.escape(klic))
    for n, r in enumerate(s.splitlines(), 1):
        m = vz.match(r)
        if m:
            ven.append((n, m.group(1).strip().strip('"')))
    return ven


# --- 2. Ikona pro iOS -------------------------------------------------------


def ikona(obsah):
    print("\n2. Ikona pro iOS")
    if not IKONY.is_dir():
        rekni(False, "AppIcon.appiconset neexistuje", ["chybí: %s" % kde(IKONY)])
        return
    # Kazda polozka katalogu, ne jen ta s platform ios. Brana predtim
    # poustela deset mac slotu mezi sebou a vsechny jejich soubory nechala
    # bez kontroly. D24 (30. zari 2026) zredukoval katalog na jednu
    # univerzalni polozku 1024x1024, takze se ted chodi cely katalog od
    # prvniho rádku do posledniho. Podminka "katalog neni prazdny" je tu
    # schvalne: bez ni by prazdny seznam prosel smyckou bez jedineho
    # verdiktu a brana by byla tautologie.
    rekni(bool(obsah),
          "katalog má aspoň jednu položku (položek: %d)" % len(obsah),
          ["%s: %d položek v seznamu images"
           % (kde(IKONY / "Contents.json"), len(obsah))]
          if obsah
          else ["%s: seznam images je prázdný" % kde(IKONY / "Contents.json")])
    for poradi, o in enumerate(obsah, 1):
        jmeno = o.get("filename") or ""
        p = IKONY / jmeno
        misto = radky(IKONY / "Contents.json", re.escape(jmeno)) if jmeno else []
        popis = "položka %d z %d, idiom %s, platforma %s" % (
            poradi, len(obsah), o.get("idiom"), o.get("platform"))
        if not jmeno or not p.is_file():
            rekni(False, "%s: soubor ikony chybí na disku" % popis,
                  misto + ["čekáno v %s" % kde(p)])
            continue
        h, chyba = hlavicka_png(p)
        if h is None:
            rekni(False, "%s: ikona se nedá přečíst" % popis,
                  ["%s: %s" % (kde(p), chyba)])
            continue
        sirka, vyska, hloubka, typ, alfa, trns = h
        dukaz = ["%s: IHDR bajty 16 az 25, %dx%d, hloubka %d, typ barvy %d%s"
                 % (kde(p), sirka, vyska, hloubka, typ,
                    ", chunk tRNS" if trns else "")]
        rekni((sirka, vyska) == (1024, 1024),
              "%s: je 1024x1024 (naměřeno %dx%d)" % (popis, sirka, vyska),
              dukaz + misto)
        # Typ barvy 6 je RGBA a typ 4 je sedy s alfou; oboji odmita App
        # Store Connect s ITMS-90717 a udela to az po nahrani celeho
        # balicku. Driv tuto hlidku nesla jedina polozka s platform ios,
        # dnes ji nese kazda polozka katalogu, at je to jakykoli idiom.
        rekni(not alfa,
              "%s: nemá alfa kanál (typ barvy %d, tRNS %s)"
              % (popis, typ, "ano" if trns else "ne"),
              dukaz)


# --- 1. Contents.json -------------------------------------------------------


def katalog():
    print("\n1. Contents.json katalogu ikon")
    p = IKONY / "Contents.json"
    t = text(p)
    if t is None:
        rekni(False, "Contents.json katalogu ikon se nedá přečíst",
              ["chybí nebo není v UTF-8: %s" % kde(p)])
        return []
    try:
        obsah = json.loads(t).get("images", [])
    except (ValueError, AttributeError) as e:
        rekni(False, "Contents.json katalogu ikon není platný JSON",
              ["%s: %s" % (kde(p), e)])
        return []
    mac = [o for o in obsah if o.get("idiom") == "mac"]
    rekni(len(obsah) > len(mac),
          "katalog není jen pro mac (%d položek celkem, %d idiom mac)"
          % (len(obsah), len(mac)),
          ["%s: nalezeno %d položek, z toho %d mac"
           % (kde(p), len(obsah), len(mac))])
    chybi = [o.get("filename") or "(bez filename)" for o in obsah
             if not (IKONY / (o.get("filename") or "")).is_file()]
    rekni(not chybi,
          "každá z %d položek ukazuje na soubor, který leží na disku" % len(obsah),
          ["chybí soubor: %s" % x for x in chybi] or ["ověřeno v %s" % kde(IKONY)])
    return obsah


# --- 3. Platformy a rodina zařízení ----------------------------------------


def platformy(s):
    print("\n3. Platformy a rodina zařízení")
    if s is None:
        rekni(False, "project.pbxproj se nedá přečíst", ["chybí: %s" % kde(PBX)])
        return
    plat = hodnoty_pbx(s, "SUPPORTED_PLATFORMS")
    spatne = [(n, v) for n, v in plat if "iphoneos" not in v]
    rekni(bool(plat) and not spatne,
          "SUPPORTED_PLATFORMS obsahuje iphoneos na všech %d místech" % len(plat),
          ["%s:%d  %s" % (kde(PBX), n, v) for n, v in plat]
          or ["%s: klíč SUPPORTED_PLATFORMS se nenašel ani jednou" % kde(PBX)])
    # SDKROOT = macosx by iPhone build zabil bez ohledu na seznam platforem:
    # SDK se vybírá tímhle klíčem, seznam jen povoluje. Hodnota auto nechá
    # výběr na cíli, kterým se zrovna staví.
    sdk = hodnoty_pbx(s, "SDKROOT")
    rekni(bool(sdk) and all(v == "auto" for _, v in sdk),
          "SDKROOT je auto na všech %d místech" % len(sdk),
          ["%s:%d  SDKROOT = %s" % (kde(PBX), n, v) for n, v in sdk]
          or ["%s: klíč SDKROOT se nenašel" % kde(PBX)])
    # Rodina musí stát v OBOU konfiguracích cíle. Jedna z nich by znamenala,
    # že Debug běží na iPadu a Release ne, a pozná se to až v archivu.
    rod = hodnoty_pbx(s, "TARGETED_DEVICE_FAMILY")
    rekni(len(rod) >= 2 and all(v == "1,2" for _, v in rod),
          'TARGETED_DEVICE_FAMILY je "1,2" v obou konfiguracích (nalezeno %d)'
          % len(rod),
          ["%s:%d  TARGETED_DEVICE_FAMILY = %s" % (kde(PBX), n, v) for n, v in rod]
          or ["%s: klíč TARGETED_DEVICE_FAMILY se nenašel" % kde(PBX)])


# --- 4. Podpis --------------------------------------------------------------


def podpis(s):
    print("\n4. Podpis")
    if s is None:
        # Nepřečtený projekt není průchod. Brána, která mlčí, když nemá
        # z čeho počítat, hlásí totéž jako brána, která nenašla vadu.
        rekni(False, "podpis se nedá ověřit, project.pbxproj chybí",
              ["čekán v %s" % kde(PBX)])
        return
    styl = hodnoty_pbx(s, "CODE_SIGN_STYLE")
    rekni(len(styl) >= 2 and all(v == "Automatic" for _, v in styl),
          "CODE_SIGN_STYLE je Automatic v obou konfiguracích (nalezeno %d)"
          % len(styl),
          ["%s:%d  CODE_SIGN_STYLE = %s" % (kde(PBX), n, v) for n, v in styl]
          or ["%s: klíč CODE_SIGN_STYLE se nenašel" % kde(PBX)])
    # Ad hoc podpis "-" platí jen na Macu. S ním se appka přeloží, spustí
    # na vývojářském stroji a do telefonu nepůjde nikdy: to je ta nejdražší
    # kombinace, protože vypadá jako by všechno fungovalo.
    ident = [(n, v) for n, v in hodnoty_pbx(s, "CODE_SIGN_IDENTITY") if v == "-"]
    rekni(not ident,
          'CODE_SIGN_IDENTITY = "-" v projektu není (nalezeno %d)' % len(ident),
          ["%s:%d  ad hoc podpis" % (kde(PBX), n) for n, v in ident]
          or ["%s: hledán vzorek CODE_SIGN_IDENTITY = \"-\", sedí nula řádků"
              % kde(PBX)])


# --- 5. Šifrování -----------------------------------------------------------


def sifrovani(plist):
    print("\n5. Šifrování")
    je = plist is not None and "ITSAppUsesNonExemptEncryption" in plist
    rekni(je,
          "ITSAppUsesNonExemptEncryption je v Info.plist"
          + (" (hodnota %s)" % plist.get("ITSAppUsesNonExemptEncryption") if je else ""),
          radky(PLIST, r"ITSAppUsesNonExemptEncryption")
          or ["%s: klíč se nenašel, dotazník se otevře při každém uploadu"
              % kde(PLIST)])


# --- 6. Manifest soukromí ---------------------------------------------------


def manifest(s):
    print("\n6. Manifest soukromí")
    t = text(SOUKROMI)
    if t is None:
        rekni(False, "PrivacyInfo.xcprivacy neexistuje", ["čekán v %s" % kde(SOUKROMI)])
        return
    try:
        p = plistlib.loads(t.encode("utf-8"))
    except Exception as e:
        rekni(False, "PrivacyInfo.xcprivacy není platný plist",
              ["%s: %s" % (kde(SOUKROMI), e)])
        return
    rekni(True, "PrivacyInfo.xcprivacy je platný plist (klíčů v kořeni: %d)" % len(p),
          ["%s:1  kořen je dict" % kde(SOUKROMI)])
    chybi = [k for k in ("NSPrivacyTracking", "NSPrivacyTrackingDomains",
                         "NSPrivacyAccessedAPITypes", "NSPrivacyCollectedDataTypes")
             if k not in p]
    rekni(not chybi,
          "manifest má všechny čtyři povinné klíče (chybí %d)" % len(chybi),
          ["chybí klíč: %s" % k for k in chybi]
          or radky(SOUKROMI, r"<key>NSPrivacy"))
    # Manifest, který není v Resources, se do balíčku nedostane, a Apple
    # nepozná rozdíl mezi "appka manifest nemá" a "manifest leží vedle".
    # Nález je proto stejně vážný jako chybějící soubor.
    v_projektu = s is not None and "PrivacyInfo.xcprivacy" in s
    rekni(v_projektu,
          "PrivacyInfo.xcprivacy je zapsaný v project.pbxproj, tedy dojde do balíčku",
          radky(PBX, r"PrivacyInfo")
          or ["%s: jméno souboru se v projektu nevyskytuje ani jednou" % kde(PBX)])


# --- 7. Verze z proměnných --------------------------------------------------


def verze(plist, s):
    print("\n7. Verze z proměnných, ne natvrdo")
    for klic, promenna in (("CFBundleShortVersionString", "MARKETING_VERSION"),
                           ("CFBundleVersion", "CURRENT_PROJECT_VERSION")):
        hodnota = (plist or {}).get(klic)
        ceka = "$(%s)" % promenna
        rekni(hodnota == ceka,
              "%s se čte z %s (v plistu stojí %r)" % (klic, ceka, hodnota),
              radky(PLIST, re.escape(klic))
              or ["%s: klíč %s se nenašel" % (kde(PLIST), klic)])
        # Proměnná musí být i na druhé straně. Prázdná se v plistu roztáhne
        # na prázdný řetězec a upload spadne na chybějící verzi, což je
        # hláška, která o příčině neřekne nic.
        if s is None:
            rekni(False, "%s se nedá ověřit, project.pbxproj chybí" % promenna,
                  ["čekán v %s" % kde(PBX)])
            continue
        zdroj = hodnoty_pbx(s, promenna)
        rekni(len(zdroj) >= 2 and all(v for _, v in zdroj),
              "%s je vyplněná v projektu na %d místech" % (promenna, len(zdroj)),
              ["%s:%d  %s = %s" % (kde(PBX), n, promenna, v) for n, v in zdroj]
              or ["%s: proměnná %s se nenašla" % (kde(PBX), promenna)])


# --- 8. UIRequiresFullScreen ------------------------------------------------


def cela_obrazovka(plist):
    print("\n8. Info.plist podle oddílu 6 zadání")
    # Pryč být MUSÍ, ne SMÍ. S rodinou "1,2" by na Macu držel okno v pevné
    # velikosti telefonu a široké rozvržení stolu od 900 bodů by se
    # neukázalo nikdy. Od iPadOS 26 je klíč navíc zastaralý (TN3192).
    if plist is None:
        rekni(False, "UIRequiresFullScreen se nedá ověřit, Info.plist se nerozebral",
              ["čekán v %s" % kde(PLIST)])
        return
    je = "UIRequiresFullScreen" in plist
    # Rozhoduje rozebraný plist, ne hledání ve slově: jméno klíče stojí
    # v Info.plist i v komentáři, kterým se jeho odchod vysvětluje, a brána
    # postavená na grepu by na tom komentáři hlásila falešný nález.
    zminky = radky(PLIST, r"UIRequiresFullScreen")
    rekni(not je,
          "UIRequiresFullScreen v rozebraném Info.plist není",
          zminky if je
          else ["%s: klíč v plistu není, zmínek jména v komentáři: %d"
                % (kde(PLIST), len(zminky))])

    # ORIENTACE, oddíl 6, řádek D3. Patří k UIRequiresFullScreen a k rodině
    # "1,2" jako trojice, která bez sebe nedává smysl (oddíl 2 zadání):
    # samotný portrét by na Macu držel okno v šířce telefonu a dvě dráhy
    # stolu, které začínají na 900 bodech, by nikdo neuviděl. Hlídají se
    # OBA klíče: bez varianty ~ipad platí na iPadu a na Macu ten první,
    # takže by se tichým vypuštěním jednoho řádku vrátil portrét zpátky.
    CTYRI = ["UIInterfaceOrientationPortrait",
             "UIInterfaceOrientationPortraitUpsideDown",
             "UIInterfaceOrientationLandscapeLeft",
             "UIInterfaceOrientationLandscapeRight"]
    for klic in ("UISupportedInterfaceOrientations",
                 "UISupportedInterfaceOrientations~ipad"):
        mam = list(plist.get(klic) or [])
        chybi = [o for o in CTYRI if o not in mam]
        rekni(not chybi,
              "%s nese všechny čtyři orientace (nalezeno %d)" % (klic, len(mam)),
              ["%s: chybí %s" % (kde(PLIST), ", ".join(chybi))] if chybi
              else radky(PLIST, re.escape(klic), 1))

    # COPYRIGHT, oddíl 6, řádek D4. Prázdné pole je v App Store Connectu
    # vidět jako prázdný řádek u appky, ne jako nic. Držitele volí člověk,
    # brána hlídá jen to, že tam něco stojí.
    cop = str(plist.get("NSHumanReadableCopyright") or "").strip()
    rekni(bool(cop),
          "NSHumanReadableCopyright je vyplněný (%d znaků)" % len(cop),
          radky(PLIST, r"NSHumanReadableCopyright", 1))

    # CO SE NEPŘIDÁVÁ, oddíl 6, řádek D5. Každý z těch tří klíčů je
    # v recenzi otázka navíc a ani na jednu z nich appka nemá důvod
    # odpovídat. Brána je hlídá proto, že se přidávají snadno a mlčky:
    # kdokoliv, kdo bude ladit síť nebo schéma, po nich sáhne první.
    NEPRIDAVAT = (
        ("NSAppTransportSecurity", "všechno jde přes https, výjimka není k čemu"),
        ("UIBackgroundModes", "na pozadí neběží nic"),
        ("CFBundleURLTypes", "schéma papayai:// se registruje v kódu obalu"),
    )
    for klic, duvod in NEPRIDAVAT:
        rekni(klic not in plist,
              "%s v plistu není (%s)" % (klic, duvod),
              radky(PLIST, re.escape(klic), 3))


# --- 9. Odkaz na zásady soukromí --------------------------------------------

# Hledá se pojmenování, ne konkrétní obrazovka: zásady píše souběžně jiná
# ruka a brána nesmí předepisovat, jak se ta obrazovka bude jmenovat.
# Vzorek je schválně užší než samotné slovo "soukromí": to v appce stojí
# 9x v komentářích o soukromém okně prohlížeče (změřeno 26. srpna
# v preview/*.js) a brána by na nich prošla naprázdno.
ZASADY = re.compile(
    r"(?i)zásad\w*\s+(?:ochrany\s+)?soukrom"
    r"|ochran\w*\s+soukrom"
    r"|privacy[\s_-]?polic"
    r"|zasady[_-]soukromi")


def zasady():
    print("\n9. Odkaz na zásady soukromí v appce")
    t = text(INDEX)
    if t is None:
        rekni(False, "index.html se nedá přečíst, odkaz nemá kde být",
              ["chybí: %s" % kde(INDEX)])
        return
    v_appce = [n for n, r in enumerate(t.splitlines(), 1) if ZASADY.search(r)]
    rekni(bool(v_appce),
          "sestavená appka zmiňuje zásady soukromí na %d řádcích" % len(v_appce),
          ["%s:%d" % (kde(INDEX), n) for n in v_appce[:6]]
          or ["%s: vzorek nesedí ani na jednom z %d řádků"
              % (kde(INDEX), len(t.splitlines()))])
    # Kde se to opravuje. index.html se needituje ručně, skládá ho
    # preview/build.py, takže samotné číslo řádku v něm je k opravě k ničemu.
    zdroje = []
    for p in sorted((KOREN / "preview").rglob("*")):
        if p.is_file() and p.suffix in (".js", ".html", ".css"):
            zdroje += radky(p, ZASADY.pattern, strop=2)
    print("        zdroj v preview/: %s"
          % (zdroje[0] if zdroje else "žádný soubor v preview/ zásady nezmiňuje"))


# --- 10. Tajemství ----------------------------------------------------------

# Repozitář je veřejný. Vzorky jsou tvarové, ne slovníkové: hledá se tvar
# klíče, ne slovo "klíč". Změřeno 26. srpna nad 457 soubory: nula nálezů
# a nula falešných poplachů, tedy vzorky se dají nechat přísné.
TAJEMSTVI = (
    ("JWT, tedy i klíč Supabase",
     re.compile(r"eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}")),
    ("token GitHubu",
     re.compile(r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b")),
    ("jemný token GitHubu",
     re.compile(r"\bgithub_pat_[A-Za-z0-9_]{30,}\b")),
    ("klíč OpenAI nebo Stripe",
     re.compile(r"\b(?:sk|rk)-[A-Za-z0-9]{20,}\b|\b(?:sk|pk)_live_[A-Za-z0-9]{16,}\b")),
    ("token Slacku", re.compile(r"\bxox[abprs]-[A-Za-z0-9-]{10,}\b")),
    ("klíč AWS", re.compile(r"\bAKIA[0-9A-Z]{16}\b")),
    ("klíč Google", re.compile(r"\bAIza[0-9A-Za-z_-]{35}\b")),
    ("soukromý klíč v PEM",
     re.compile(r"-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----")),
    ("klíč service_role Supabase",
     re.compile(r"service_role[\"']?\s*[:=]\s*[\"'][^\"']{20,}")),
    # NOVÉ KLÍČE SUPABASE. Přibyly 27. srpna a byla to díra: Supabase od
    # roku 2025 rozdává vedle starých JWT i klíče tvaru sb_secret_ a sbp_,
    # a ani jeden z nich neprojde vzorkem na JWT, protože to JWT není.
    # Publikovatelný sb_publishable_ se schválně NEHLÁSÍ: ten v appce
    # veřejně leží (preview/ucet.js a preview/moduly/96-lautomation.js)
    # a hlídá ho RLS, ne utajení. Tajný a osobní jsou opak: sb_secret_
    # obchází RLS a sbp_ je admin k celému účtu.
    ("tajný klíč Supabase", re.compile(r"\bsb_secret_[A-Za-z0-9_-]{20,}\b")),
    ("osobní token Supabase", re.compile(r"\bsbp_[A-Za-z0-9]{30,}\b")),
    # PŘIPOJOVACÍ ŘETĚZEC K POSTGRESU. Přibyl 27. srpna a byla to díra:
    # ostatní vzorky hledají klíče, tenhle tvar ale klíč není, je to
    # adresa s heslem uvnitř. Zrovna u Supabase se rozdává v dashboardu
    # vedle klíčů, takže se do repozitáře dostane nejsnáz ze všech,
    # a přitom je ze všech nejhorší: obchází RLS i PostgREST a dává
    # databázi celou, včetně mazání. Heslo se poznává tím, že za
    # dvojtečkou něco stojí; postgres://host bez hesla je adresa,
    # ne tajemství, a ten se hlásit nemá.
    ("připojovací řetězec s heslem",
     re.compile(r"\bpostgres(?:ql)?://[^\s:@/]+:[^\s@/]+@")),
    ("Team ID",
     re.compile(r"(?:DEVELOPMENT_TEAM|TeamIdentifierPrefix|teamID|team_id)"
                r"\s*[:=]\s*[\"']?[0-9A-Z]{10}\b")),
    ("heslo nebo token v přiřazení",
     re.compile(r"(?i)\b(?:api[_-]?key|apikey|auth[_-]?token|access[_-]?token"
                r"|secret|password|heslo)\b\s*[:=]\s*[\"'][A-Za-z0-9_\-/+]{20,}[\"']")),
)

# VYJÍMKA S DŮVODEM, NE VYJÍMKA BEZ NĚJ. Jediný nález, který tato brána
# kdy vrátila za 663 sledovaných textových souborů, je
# `lihunt/klic-test.cjs:27`, kde stojí vymyšlená hodnota ve tvaru tajného
# klíče Supabase. Není to tajemství: je to zkušební hodnota ve zkušebním
# souboru, a hned nad ní to píše sám autor: "Hodnoty jsou vymyslene,
# jmenuji se tak, aby neslo byly s realnymi tvary bez jejich opakovani"
# (`lihunt/klic-test.cjs:26`).
#
# POZOR, TA VÝJÍMKA JE SELF-REFERENCE, A TO JE POČÍTÁNO. Klíčová hodnota
# v tomhle slovníku musí být napsaná doslova, jinak by se výjímka nedala
# vyhledat, a to znamená, že **tento soubor sám obsahuje řetězec, který
# vypadá jako tajný klíč**. Poprvé to takhle dopadlo: brána našla sama
# sebe na dvou řádcích tohoto komentáře. Proto se hodnota tady neopakuje
# a odkazuje se na ni místo, a to je jediný důvod, proč tato věta existuje.
#
# PROČ NENÍ VÝJÍMKA PODLE JMÉNA SOUBORU. Pravidlo "soubor s test ve
# jméně se přeskočí" je přesně to, čím se v oborech pustí pravý klíč do
# repozitáře, protože testovací soubor může obsahovat i skutečnou hodnotu
# z kopie incidentu. Výjímka tedy drží **konkrétní řádek s konkrétní
# hodnotou**, kterou člověk přečetl, a kdyby se hodnota změnila, výjímka
# přestane sedět a brána spadne znovu. To je rozdíl mezi výjimkou a
# vypnutým pravidlem.
TAJEMSTVI_VYJIMKY = {
    "lihunt/klic-test.cjs": {
        "sb_secret_" + "testovaci_klic_0000000":
            "vymyšlená zkušební hodnota ve zkušebním souboru, autor to píše "
            "na lihunt/klic-test.cjs:26",
    },
    # tasks/todo.md:3226 cituje tu samou vymyslenou hodnotu, kdyz popisuje
    # vysvetleni vyjimky vyse. Je to jedina zminka v repu mimo zkuzebni
    # soubor, a je to zminka, ne pouziti. Stejny duvod jako vyse: soubor
    # s `test` ve jmenu se nepreskakuje, drzi se konkretni hodnota, ktery
    # se zmeni, takze vyjimka prestane sedet a brana spadne znovu.
    "tasks/todo.md": {
        "sb_secret_" + "testovaci_klic_0000000":
            "ledgerova poznamka, ktera tu hodnotu jen cituje pri popisu "
            "vyjimky na radeku 3226, neni to pouzita hodnota",
    },
}

# CO SE DO PROHLÍDKY NEDOSTANE. Vedle .git a přeloženého Pythonu ještě
# to, co v repozitáři NENÍ: denní snímky grafu, keš a paměť graphify jsou
# v .gitignore, tedy do veřejného repozitáře se nikdy nedostanou a klíč
# v nich by nikoho neohrozil. Přitom váží 32,9 MB z 42,5 MB veškerého
# textu pod kořenem (změřeno 26. srpna), takže by prodloužily prohlídku
# skoro pětkrát za odpověď na otázku, kterou nikdo nepoložil. Committnutý
# graph.json a GRAPH_REPORT.md se prohlížejí normálně: ty v repozitáři
# leží a nesou úryvky kódu.
MIMO = ("/.git/", "__pycache__", "/graphify-out/cache/",
        "/graphify-out/memory/", "/graphify-out/reflections/",
        "/.claude/worktrees/", "/ios/Papayai/Papayai/Web/", "/node_modules/")
SNIMEK = re.compile(r"^graphify-out/\d{4}-\d\d-\d\d/")

BINARNI = {".png", ".jpg", ".jpeg", ".gif", ".ico", ".webp", ".woff", ".woff2",
           ".ttf", ".otf", ".pdf", ".zip", ".dmg", ".ipa", ".mp4", ".mov"}


def soubory_repozitare():
    """Právě to, co git sleduje, jako cesty od kořene.

    PROČ NE rglob. Tato brána tvrdí "tajemství v repozitáři", a do
    repozitáře se nedostane to, co je v .gitignore. Měřeno 28. září
    2026: rglob nalezl lokální `.env` se SUPABASE_ACCESS_TOKEN, který
    `.gitignore:58` vyřazuje a který v repu nikdy nebyl, a brána padla
    kvůli souboru, který odeslat na App Store ani nejde. Totéž platí
    pro `node_modules` a pro kopie repozitáře v `.worktrees`, kde se
    každý nález zopakuje.

    Není to slabší kontrola, je to kontrola toho, co brána slibuje:
    spustí se nad přesně tím, co by šlo pushnout. Nezsledovaný soubor
    bez výjimky v .gitignore chytí CI při prvním `git add`, ne tady.

    Selže-li git, vrátí prázdný seznam a brána to označí jako nález:
    ticho by tvrdila, že prohledala něco, co neprohledala.
    """
    try:
        hotovo = subprocess.run(
            ["git", "-C", str(KOREN), "ls-files", "-z"],
            capture_output=True, text=True, timeout=60, check=True)
    except (OSError, subprocess.SubprocessError):
        return []
    return [x for x in hotovo.stdout.split("\0") if x]

def tajemstvi():
    print("\n10. Tajemství v repozitáři")
    nalezy, souboru, vylouceno = [], 0, []
    for rel in soubory_repozitare():
        p = KOREN / rel
        if not p.is_file():
            continue
        if any(m in "/" + rel for m in MIMO) or SNIMEK.match(rel):
            continue
        if p.suffix.lower() in BINARNI:
            continue
        t = text(p)
        if t is None:
            continue
        souboru += 1
        # NEJDŘÍV CELÝ OBSAH, TEPRVE PŘI SHODĚ ŘÁDKY. Vzorek nad celým
        # textem je jedno hledání v C, kdežto po řádcích je to jedno
        # volání na řádek; shoda přitom nepadne skoro nikde, takže se
        # druhá smyčka spustí výjimečně.
        #
        # SPOJENÝ VZOREK SE ZKOUŠEL A JE POMALEJŠÍ. Sloučit všech jedenáct
        # do jednoho výrazu vypadá jako úspora, ale necitlivost na velikost
        # písmen se tím musí dát celku a běh povyrostl z 6,7 na 11,0
        # vteřiny (změřeno 26. srpna nad týmiž soubory). Proto tu není.
        for jmeno, vz in TAJEMSTVI:
            if not vz.search(t):
                continue
            for n, r in enumerate(t.splitlines(), 1):
                if not vz.search(r):
                    continue
                shoda = vz.search(r).group(0)
                duvod = TAJEMSTVI_VYJIMKY.get(rel, {}).get(shoda)
                if duvod:
                    vylouceno.append("%s:%d  [%s]  %s" % (rel, n, jmeno, duvod))
                    continue
                nalezy.append("%s:%d  [%s]" % (rel, n, jmeno))
    if not souboru:
        nalezy.append("git ls-files nevrátil žádný soubor; tajemství se "
                      "neprohledalo, to je nález, ne čistý běh")
    rekni(not nalezy,
          "v %d textových souborech, které git sleduje, není klíč, token "
          "ani Team ID (nálezů: %d, vyňato s důvodem: %d)"
          % (souboru, len(nalezy), len(vylouceno)),
          nalezy or ["prohledáno %d sledovaných souborů %d vzorky"
                     % (souboru, len(TAJEMSTVI))])
    for r in vylouceno:
        print("      vyňato: %s" % r)


def main():
    print("Odeslatelnost na App Store, deset pravidel z docs/29-appstore.md,"
          " oddílu 8.")
    s = text(PBX)
    plist = None
    t = text(PLIST)
    if t is None:
        print("\nInfo.plist")
        rekni(False, "Info.plist se nedá přečíst", ["čekán v %s" % kde(PLIST)])
    else:
        try:
            plist = plistlib.loads(t.encode("utf-8"))
        except Exception as e:
            print("\nInfo.plist")
            rekni(False, "Info.plist není platný plist", ["%s: %s" % (kde(PLIST), e)])

    obsah = katalog()
    ikona(obsah)
    platformy(s)
    podpis(s)
    sifrovani(plist)
    manifest(s)
    verze(plist, s)
    cela_obrazovka(plist)
    zasady()
    tajemstvi()

    print("")
    if potize:
        print("App Store: nálezů %d z %d ověření. Každý má výš soubor a řádek."
              % (len(potize), len(overeno)))
        return 1
    print("App Store: prošlo všech %d ověření. Že review projde, netvrdí"
          " tahle brána ani nikdo jiný: guideline 4.2 rozhoduje člověk."
          % len(overeno))
    return 0


if __name__ == "__main__":
    sys.exit(main())
