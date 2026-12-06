# Direction - Papayai unslop treatment (2026-12-03)

## Co Papayai je
Pracovni nastroj ceskeho freelancera: zakazky, faktury, danovy hub, cash flow, trhy.
Je to APP, ne site. Uzivatel tu travi hodiny denne. Data jsou hlavni, chrome tichy.

## Direction: "Calm Studio"
- Jedna vizualni rec: crisp ink-on-paper karty, cokevny titanium/cobalt.
  Skeuo (hmatatelny kov) je zamerna volba uzivatele - zachovat, ale SLECHTIT:
  stiny slabo na 40-50 % sily, focus stav zustava hmatatelny.
- Content nese barvu. Chrome je tichy: sidebar seda, akcent pouze na primary akci
  a na vyznamnou hodnotu.
- Typografie: sentence case vsude, tracked-caps pouze tam, kde je to skutecny
  navigacni katalog (sekce sidebaru). Nic jineho.
- Cisla tabularni. Meny konzistentne formatovane.
- Inputy: jeden system. Floating label sedi do notchu, ne pres border.
  Kontrast 4.5:1 v obou rezimech. Focus viditelny vsude (outline v palete).
- Iconky: lucide, jedna velikost, text barva. Zadne tinted squares jako dekorace
  (pouze tam, kde nese status).
- Zadne vymyslene staty, zadny gradient text, zadne dekorativni pulsy.

## Co se NECHYBEJNE necha
- Multi-theme system (palety, surfaces, corners, density, fonts) - je to feature.
- Skeuo surface jako default - ale zticha.
- ~~MUI komponenty~~ MUI bylo 5. 12. kompletne odstraneno (vlastni ui/ primitivy). Tato polozka je historicka.
- Radialni gradient pozadi (velmi jemny) - to je brand, ne slop blob.

## Pass poradi (podle treatment.md)
1. Spacing - odstranit prekryvy pri route transition (bug), konzistentni karty
2. Color - jeden accent system, color pouze vyznamove
3. Icons - cista sada, text barva, ubrat dekorace
4. Copy - tracked caps z tech, kde nepatri; errors s cause+next step
5. Type - sentence case, tabular numbers
6. Layout - jeden primary action per obrazovka
7. Details - states: focus, empty, error, pressed
8. Motion - dekorativni pulsy pryc, transition overlap fix
