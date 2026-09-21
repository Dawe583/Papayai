# Vlna 5B: Kalendar a Lovce na OpenRouteru s web search

Zadání od Davida z 23. srpna, funkční polovina:

1. **Kalendar**: prehled o vsem, co v nasledujici dobe mame v planu
   nebo co se bude dit.
2. **Agent na hledani zakazek** ma hledat **minimalne na 5 portalech**
   pres web search nebo jine nastroje.
3. Model ma bezet pres **OpenRouter API key s modelem 0x alpha**.

Skeleton kalendare (fragment `37-kalendar.html`, modul
`65-kalendar.js`, registrace v build.py i data.js MODULY) uz stoji;
agent F1 ho dovybavi. Pravidla vln plati: vlastnictvi souboru,
brany, pomlcky, cestina komentaru, anglictina textu.

---

## F1: Kalendar

Vlastni: `preview/screens/37-kalendar.html`, `preview/moduly/65-kalendar.js`,
`preview/data.js` (jen pridani vrstvy udalosti).

### Data: jedna funkce, jeden tvar

Do data.js pribyde `D.udalosti()` - vrati pole udalosti pro mesic:

| Druh | Odkud | Znaceni |
| --- | --- | --- |
| Faze zakazky | db.zakazky (faze + termin) | tecka, klik vede na Job detail |
| Lhuta faktury | hori()/db.platby (splatne) | vykricnik, klik na Invoice draft |
| Slib | db.sliby (do kdy) | ruka, klik na Promises |
| Nalez Radaru | nalezy.json pole `do` | radar, klik na Radar |

Tvar: `{ den, druh, nadpis, pod, kam, id }`. Zadna nova data se
nevyrabi; kalendar je JEDEN POHLED na stavajici. Klize k druhum
zostavaji ceske (datove klice), zobrazuje se mapa jako vsude.

### Obrazovka

- Mesicni mrizka: hlavicka dni T6 verzalkami (Mon az Sun), pole dni,
  dnes oznaceny, dny mimo mesic tlumene. Pole je ctverec, na telefonu
  se mrizka vejde (7 x ~48 bodu).
- Den s udalostmi: tecky podle druhu (max tri + pocet). Tapnuti na den
  otevre seznam udalosti dne pod mrizkou (ne dialog: den je cast
  stranky).
- Prepinace predchozi/dalsi/today maji cile 44 bodu.
- Export **.ics**: tlacitko Download .ics slozi iCal soubor (Blob,
  download) ze vsech udalosi viditelneho mesice. VEVENT s UID
  deterministickym (druh+id), DTSTART celodenni. Bez knihovny.
- Boky na 1920: Upcoming (nejblizsich 5), This week (pocet podle
  druhu), Legend (vysvetleni znaceni) - strojackske popisky SEKCE.
- Prazdny mesic: ASCII kresba + veta "Nothing planned this month."

Hotovo kdyz: build, check, projdi, stul zelené; kalendar ukaze fazi
zakazky s terminem, lhutu, slib a nalez (podstrcit data v testu),
.ics se stahne a zacina BEGIN:VCALENDAR.

## F2: Lovce na 5+ portalu

Vlastni: `hunter/zdroje/portaly.js` (novy), `hunter/schema.json`
(pokud pribyde pole), `hunter/nasucho.js` (testy noveho zdroje).

Dnes Lovce cte Hlidac statu (jediný zdroj plynuci do appky) a tri
zdroje jen do surovych dat. Novy citac `portaly.js` pridej hledani
na soukromych trzich pres SERPER API (klic jiz Hunter ma, brief.js ho
pouziva stejnym zpusobem):

| Portal | Dotaz | Poznamka |
| --- | --- | --- |
| Jobs.cz | site:jobs.cz IT freelance projekt | RSS/API neni verejne, proto search |
| Freelance.cz | site:freelance.cz zakazka | |
| Welcome to the Jungle CZ | site:welcometothejungle.com Czech Republic developer | |
| We Work Remotely | site:weworkremotely.com contract Europe | |
| Remote OK | site:remoteok.com contract europe | ma i RSS, pokud potece, preferovat |
| Upwork | site:upwork.com job fixed-price web automation | jen verejne nabidky |

Pravidla zdroje (taz sama jako Hlidac):

- ETag/Last-Modified pamet do `hunter/data/zdroje-stav.json`.
- Surova odpoved do artefaktu, do retezce jde jen to, co overi posudek.
- Kazdy vysledek: titulek, URL, shrnuti, datum; dedupe pres hash URL
  i normalizovane titulky (ten samy inzerat na dvou portalech je
  jeden nalez).
- Prah: vysoky. Prazdny tyden je uspech, stejne jako dnes.
- Schema nalezu se nemeni ve tvaru, jen pribyde `zdroj` hodnota
  "portaly:<nazev>". Appka ji zobrazi beze zmeny (pole uz existuje).
- nasucho.js: fixture odpovedi SERPERU (bez siti), testy dedupe,
  ETagu a prahu.

Hotovo kdyz: `node hunter/nasucho.js` probehne s novymi kontrolami
zeleně (site bez site nejsou soucast behu), schema.json overeni
prochazi.

## F3: Mozek na OpenRouteru s modelem 0x alpha

Vlastni: `hunter/mozek.js`, `hunter/README.md`,
`.github/workflows/hunter.yml`.

Mozek uz umi PRIME_PROVIDER=openrouter + OPENROUTER_API_KEY +
PRIME_MODEL (preklad jmen pres models.json, neznama jmena projdou
beze zmeny). Uprava je tedy zapojeni a dokumentace:

- **Vychozi model pro tento setup**: `PRIME_MODEL=0x-alpha`
  (Davidovo zadani "model 0x alpha"). V dobe planu neni na OpenRouteru
  verejny slug "0x alpha" overen; proto jmeno zustava konfiguraci,
  projde prekladem beze zmeny, a README popisuje, jak David zmeni
  jeden radek, kdyz OpenRouter slug potvrzi (napr. openrouter/owl-alpha
  jako fallback volba). Chyba neznameho modelu z OpenRouteru se musi
  vypsat citelne s nazvem modelu, ne spadnout na syrovem JSON.
- hunter.yml: promenne OPENROUTER_API_KEY a PRIME_* do sekce env
  jobs, kde je dnes ANTHROPIC_API_KEY; komentar proc jeden beh jeden
  klic (mozek.js prostredi() to jiz vynucuje).
- README: oddil "Beh na OpenRouteru" - co nastavit, jak vyzkouset
  nasucho s podstrcenou binarkou, jak precist chybu modelu.
- nasucho: kontrola, ze prostredi() pusti OPENROUTER_API_KEY jen pri
  provider=openrouter a ze prelozModel() necha "0x-alpha" byt.

Hotovo kdyz: node hunter/nasucho.js zelené, yml obsahuje env vazby,
README popisuje postup po kroku.

---

## Pořadí

Tri agenti soubězne s vlnou 5A (soubory se neprekryvaji; data.js patri
F1, build.py patri D2 - F1 build.py nepotrebuje, skeleton je
zaregistrovaný). Závěrečná vlna C: všechny brány nad celkem, snimky,
review proti tomuto zadání, push na main.
