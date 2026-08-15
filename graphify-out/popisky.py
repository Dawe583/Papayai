"""České názvy komunit, které přežijí přeshlukování.

Graphify po každém `graphify update` shlukuje znovu a čísla komunit se
přeskládají. Ruční mapa `{číslo: jméno}` se tím rozpadne: popisky sedí na
jiné hromádce, nebo je graphify zahodí a napíše tam Community 47.

Tenhle skript pojmenovává podle toho, co se nehýbe, tedy podle souboru,
ze kterého komunita převážně je. Kód má jména z mapy níž. Dokumenty,
obrazovky a obrázky žádné stálé jméno nemají, ty se pojmenují podle
svého nejpropojenějšího uzlu.

Zapisuje i .graphify_labels.json.sig, což je otisk členů každé komunity.
Podle něj `graphify update` pozná, které komunity se doopravdy změnily,
a jméno zahodí jen jim, ne všem.

Pouští se po každém `graphify update .` (dělá to hook v .claude/settings.json).
"""

import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

OUT = Path(__file__).resolve().parent

# Jméno podle souboru. Klíč je konec cesty, hledá se nejdelší shoda.
PODLE_SOUBORU = {
    "preview/app.js": "Jádro appky a router",
    "preview/data.js": "Datová vrstva a výpočty",
    "preview/pohyb.js": "Pohyb a gesta",
    "preview/gh.js": "GitHub API klient",
    "preview/qr.js": "QR platba (SPD)",
    "preview/sablony.js": "Šablony oslovení",
    "preview/zvuk.js": "Zvuk a haptika",
    "preview/build.py": "Build galerie náhledů",
    "preview/check.js": "Kontrola kontrastu",
    "preview/dev.js": "Vývojový server",
    "preview/icons.js": "Generátor ikon",
    "preview/projdi.js": "Projití appky (Playwright)",
    "preview/lenis/lenis.min.js": "Knihovna Lenis (scroll)",
    "preview/moduly/10-cas.js": "Modul Čas",
    "preview/moduly/20-penize.js": "Modul Peníze",
    "preview/moduly/30-zapis.js": "Modul Zápis a Inbox",
    "preview/moduly/40-obchod.js": "Modul Obchod",
    "preview/moduly/50-system.js": "Modul Systém",
    "preview/moduly/60-vyhled.js": "Modul Výhled (runway)",
    "preview/moduly/70-board.js": "Modul Board",
    "preview/moduly/70-terminy.js": "Modul Termíny",
    "preview/moduly/72-github.js": "Modul GitHub",
    "preview/moduly/73-pripojeni.js": "Modul Připojení",
    "preview/moduly/75-report.js": "Modul Report",
    "preview/moduly/78-ukony.js": "Modul Úkony",
    "preview/moduly/80-revize.js": "Modul Revize",
    "preview/moduly/85-scenarios.js": "Modul Scénáře",
    "preview/moduly/90-radar.js": "Modul Radar",
    "preview/moduly/95-outreach.js": "Modul Outreach",
    "sw.js": "Service worker (offline)",
    "vercel.json": "Nasazení na Vercel",
    "lovec/mozek.js": "Lovec: mozek (LLM)",
    "lovec/brief.js": "Lovec: brief",
    "lovec/pisar.js": "Lovec: pisař",
    "lovec/psani.js": "Lovec: psaní textu",
    "lovec/posud.js": "Lovec: posudek",
    "lovec/sber.js": "Lovec: sběr zdrojů",
    "lovec/mapa.js": "Lovec: mapa modelů",
    "lovec/overit.js": "Lovec: ověření schématu",
    "lovec/zapis.js": "Lovec: zápis nálezů",
    "lovec/nasucho.js": "Lovec: běh nasucho",
    "lovec/spolecne.js": "Lovec: společné",
    "lovec/schema.json": "Lovec: schéma nálezu",
    "lovec/zdroje/smlouvy.js": "Lovec: registr smluv",
    "lovec/zdroje/hlidac.js": "Lovec: Hlídač státu",
    "lovec/zdroje/rss.js": "Lovec: RSS",
    "lovec/zdroje/res.js": "Lovec: RES ČSÚ",
    "lovec/zdroje/recenze.js": "Lovec: recenze",
    "lovec/zdroje/naive.js": "Lovec: Naive",
    "lovec/zdroje/nastroje.js": "Lovec: nářadí zdrojů",
    "lovec/vzorek/odpovedi.js": "Lovec: vzorky odpovědí",
    "tym/sber.js": "Tým: sběr z GitHubu",
    "tym/github.js": "Tým: GitHub klient",
    "tym/overit.js": "Tým: ověření reportu",
    "tym/zapis.js": "Tým: zápis reportu",
    "tym/spolecne.js": "Tým: společné",
    "tym/nasucho.js": "Tým: běh nasucho",
    "tym/schema.json": "Tým: schéma reportu",
    "tym/vzorek/odpovedi.js": "Tým: vzorky odpovědí",
    "ios/EtalonUI/Package.swift": "iOS: manifest balíčku",
    "Typography.swift": "iOS: typografie",
    "Medallion.swift": "iOS: medailon",
    "Depth.swift": "iOS: hloubka a stíny",
    "Skin.swift": "iOS: skin a povrchy",
    "Dock.swift": "iOS: dok",
    "Tokens.swift": "iOS: tokeny a pohyb",
    "Rule.swift": "iOS: linky",
}

TEXT_PRIPONY = (".md", ".txt", ".yml", ".yaml", ".png", ".svg")


def jmeno_podle_souboru(cesta: str) -> str | None:
    """Nejdelší shoda konce cesty proti mapě, aby preview/moduly/… vyhrálo."""
    nejlepsi = None
    for klic, jmeno in PODLE_SOUBORU.items():
        if cesta == klic or cesta.endswith("/" + klic):
            if nejlepsi is None or len(klic) > len(nejlepsi[0]):
                nejlepsi = (klic, jmeno)
    return nejlepsi[1] if nejlepsi else None


def je_text(cesta: str) -> bool:
    return cesta.endswith(TEXT_PRIPONY) or "/screens/" in cesta


def oriznout(text: str, meze: int = 42) -> str:
    """Zkrátit na celém slově, ne uprostřed."""
    text = re.sub(r"\s+", " ", text).strip(" .;:,")
    if len(text) <= meze:
        return text
    rez = text[:meze].rsplit(" ", 1)[0]
    return (rez or text[:meze]).rstrip(" .;:,")


def main() -> int:
    from graphify.analyze import god_nodes, suggest_questions, surprising_connections
    import networkx as nx

    from graphify.cluster import community_member_sigs, score_all
    from graphify.export import to_json
    from graphify.report import generate

    detekce = json.loads((OUT / ".graphify_detect.json").read_text(encoding="utf-8"))
    graf = json.loads((OUT / "graph.json").read_text(encoding="utf-8"))

    # Graf i rozdělení se čtou z jednoho zdroje, z graph.json. Dřív se graf
    # stavěl z .graphify_extract.json a komunity braly z graph.json; jenže
    # extract.json píše jenom úplná stavba, kdežto `graphify update` přepisuje
    # rovnou graph.json. Po každém update tak šly dohromady dva různě staré
    # snímky a na uzlu, který přibyl, to spadlo.
    try:
        G = nx.node_link_graph(graf, edges="links")
    except TypeError:  # starší networkx nezná parametr edges
        G = nx.node_link_graph(graf)

    komunity: dict[int, list[str]] = {}
    for n in graf["nodes"]:
        cid = n.get("community")
        if cid is not None:
            komunity.setdefault(int(cid), []).append(n["id"])
    if not komunity:
        print("graph.json nenese rozdělení do komunit", file=sys.stderr)
        return 1

    soudrznost = score_all(G, komunity)

    popisek, zdroj = {}, {}
    for n in graf["nodes"]:
        popisek[n["id"]] = n.get("label") or n["id"]
        sf = (n.get("source_file") or "").replace("\\", "/")
        zdroj[n["id"]] = sf.lstrip("./")

    stupen = dict(G.degree())

    popisky, pouzita = {}, Counter()
    for cid, cleny in komunity.items():
        soubory = Counter(zdroj.get(m, "") for m in cleny if zdroj.get(m))
        hlavni = soubory.most_common(1)[0][0] if soubory else ""

        jmeno = None if je_text(hlavni) else jmeno_podle_souboru(hlavni)

        if jmeno is None:
            # Text nemá stálé jméno souboru, na které by se dalo ukázat.
            # Pojmenuje se podle svého nejpropojenějšího uzlu.
            stred = max(cleny, key=lambda m: (stupen.get(m, 0), popisek.get(m, "")))
            jmeno = oriznout(popisek.get(stred, hlavni or f"Komunita {cid}"))

        pouzita[jmeno] += 1
        if pouzita[jmeno] > 1:
            jmeno = f"{jmeno} ({pouzita[jmeno]})"
        popisky[cid] = jmeno

    otazky = suggest_questions(G, komunity, popisky)
    zprava = generate(
        G, komunity, soudrznost, popisky,
        god_nodes(G), surprising_connections(G, komunity),
        detekce, {"input": 0, "output": 0}, str(OUT.parent),
        suggested_questions=otazky,
    )
    (OUT / "GRAPH_REPORT.md").write_text(zprava, encoding="utf-8")
    (OUT / ".graphify_labels.json").write_text(
        json.dumps({str(k): v for k, v in sorted(popisky.items())},
                   ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    # Otisk členů. Bez něj graphify při přeshlukování zahodí všechna jména.
    (OUT / ".graphify_labels.json.sig").write_text(
        json.dumps({str(k): v for k, v in community_member_sigs(komunity).items()}),
        encoding="utf-8",
    )
    if not to_json(G, komunity, str(OUT / "graph.json"), community_labels=popisky):
        print("graf se nezapsal: graphify odmítl zmenšení (#479)", file=sys.stderr)
        return 1

    z_mapy = sum(1 for cid, cleny in komunity.items()
                 if not je_text(Counter(zdroj.get(m, "") for m in cleny
                                        if zdroj.get(m)).most_common(1)[0][0]
                                if any(zdroj.get(m) for m in cleny) else ""))
    print(f"pojmenováno {len(popisky)} komunit ({z_mapy} z mapy, "
          f"{len(popisky) - z_mapy} podle nejpropojenějšího uzlu)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
