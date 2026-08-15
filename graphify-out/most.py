"""Most mezi dokumentovou a kódovou vrstvou grafu.

Sémantický průchod si pro symboly zmiňované v dokumentech vyrobil vlastní
uzly místo toho, aby ukázal na uzly z AST. Výsledkem byly dvě oddělené
vrstvy bez jediné hrany mezi sebou. Tenhle krok je spojí: v popisku
sémantického uzlu najde jméno symbolu (`foo()`) nebo souboru (`data.js`)
a natáhne hranu na odpovídající uzel z AST.

Hrany jsou INFERRED, ne EXTRACTED. Shoda jména není důkaz, že dokument
mluví právě o tomhle symbolu; je to silná domněnka. Jednoznačnost se
vynucuje: na dvojznačné jméno se hrana netáhne vůbec.

Není to součást graphify, je to náplast na jeho chování. Pouští se po
sémantickém průchodu a před stavbou grafu, tedy nad rozdělanými soubory
.graphify_ast.json a .graphify_semantic.json, které do repozitáře
nejdou. Bez argumentu jenom vypíše, co by udělal; s --zapsat to udělá.
"""

import collections
import json
import re
import sys
from pathlib import Path

OUT = Path("graphify-out")
ast = json.loads((OUT / ".graphify_ast.json").read_text(encoding="utf-8"))
sem = json.loads((OUT / ".graphify_semantic.json").read_text(encoding="utf-8"))

PRIPONY = (".js", ".py", ".swift", ".json", ".css", ".html", ".yml")

ast_by_label = collections.defaultdict(list)
for n in ast["nodes"]:
    ast_by_label[n["label"]].append(n["id"])

# Jednoznačné cíle: jméno, které v AST nese právě jeden uzel.
symbol_cil = {
    lab: ids[0]
    for lab, ids in ast_by_label.items()
    if len(ids) == 1 and lab.endswith("()")
}
soubor_cil = {
    lab: ids[0]
    for lab, ids in ast_by_label.items()
    if len(ids) == 1 and lab.endswith(PRIPONY)
}

SYMBOL = re.compile(r"\b([A-Za-z_][A-Za-z0-9_]*)\(\)")
SOUBOR = re.compile(r"\b([A-Za-z0-9_.\-]+\.(?:js|py|swift|json|css|html|yml))\b")

sem_ids = {n["id"] for n in sem["nodes"]}
mosty, nejednoznacne = [], collections.Counter()

for n in sem["nodes"]:
    text = n.get("label") or ""
    cile = set()

    for jmeno in SYMBOL.findall(text):
        lab = f"{jmeno}()"
        if lab in symbol_cil:
            cile.add(symbol_cil[lab])
        elif lab in ast_by_label:
            nejednoznacne[lab] += 1

    for cesta in SOUBOR.findall(text):
        zaklad = cesta.split("/")[-1]
        if zaklad in soubor_cil:
            cile.add(soubor_cil[zaklad])
        elif zaklad in ast_by_label:
            nejednoznacne[zaklad] += 1

    for cil in cile:
        if cil == n["id"] or cil in sem_ids:
            continue
        mosty.append(
            {
                "source": n["id"],
                "target": cil,
                "relation": "references",
                "confidence": "INFERRED",
                "confidence_score": 0.85,
                "source_file": n.get("source_file"),
                "source_location": n.get("source_location"),
                "weight": 1.0,
            }
        )

# Odstranit opakování téže dvojice.
videno, unikatni = set(), []
for e in mosty:
    k = (e["source"], e["target"])
    if k not in videno:
        videno.add(k)
        unikatni.append(e)

print(f"mostů: {len(unikatni)}")
print(f"dotčených dokumentových uzlů: {len({e['source'] for e in unikatni})}")
print(f"dotčených uzlů z kódu:        {len({e['target'] for e in unikatni})}")
if nejednoznacne:
    print(f"vynecháno pro dvojznačnost jména: {len(nejednoznacne)} jmen")
    for lab, kolik in nejednoznacne.most_common(8):
        print(f"    {lab} ({len(ast_by_label[lab])} uzlů v AST, {kolik}x zmíněno)")

print("\nukázka:")
popisky = {n["id"]: n["label"] for n in sem["nodes"]}
popisky.update({n["id"]: n["label"] for n in ast["nodes"]})
for e in unikatni[:20]:
    print(f"  {popisky[e['source']][:44]:46s} -> {popisky[e['target']]}")

if "--zapsat" in sys.argv:
    sem["edges"] = sem["edges"] + unikatni
    (OUT / ".graphify_semantic.json").write_text(
        json.dumps(sem, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print(f"\nzapsáno do .graphify_semantic.json ({len(sem['edges'])} hran celkem)")
