# Papayai: dokonceni console rebuild (vlna 19)

## Kdo jsi a co drzis
Jsi jeden z clenu tymu, ktery dokoncuje designovou prestavbu appky Papayai.
Pracujes v repozitari /Users/dawe/Developer/Claude-Projects/Papayai na vetvi main.
Hlavni agent (ja) integruje, commituje a pushuje. Ty nedelas git commit nikdy.

## Nedotykatelna pravidla (docs/CLAUDE.md, AGENTS.md)
1. ZADNE vymyslena data. Zadne jmeno klienta, cislo faktury, mail, telefon, ICO.
   Hlidac v preview/build.py tvrde pada na tvarech zaznamu. Prazdny stav je spravna odpoved.
2. ZAKAZ pomlcek U+2010 az U+2015 a U+2212 vsude (kod, komentar, dokument, commit).
   Pise se obycejna spojovnik U+002D nebo veta prepsana. python3 preview/_pomlcky.py <soubory>.
3. Sestavene soubory index.html, nahled/index.html, sw.js se NIKDY needituji rucne.
   Meni se zdroje v preview/screens, preview/moduly, preview/*.css, pak python3 preview/build.py.
4. Do jednoho souboru pise jeden agent. Zmeny v cizim souboru se zapisuji jako zadost
   do tveho hliseni ve scratchpad/, ne do kodu.
5. Brany se pousteji do souboru: `node preview/projdi.js > /tmp/brana-X.txt 2>&1; echo $?`
   a cte se echo $? po bezim, nikdy roura do tail/head/grep.
6. PLAYWRIGHT_PATH=/Users/dawe/.local/lib/node_modules/playwright je potreba nastavit pro vsechny
   brany ktere pouzivaji Playwright (check.js, projdi.js, stul.js, shoda.js, mezery.js, kompozice.js,
   pretek.js, grafy-test.js, soucastky-test.js, vzhled-test.js, shoda-test.js, skeu-test.js,
   premium-nasucho.js, neu-nasucho.js, elevace.js).
7. Rohatky se neprepisuji uprostrede vlny: MEZERY_ZNOVU, KOMPOZICE_ZNOVU, PRETEK_ZNOVU pousti jen
   hlavni agent na konci vlny.
8. Build a brany nad nim jdou pod zamkem: flock /tmp/papayai.lock sh -c '...'
9. Design doktrina: cernobily skeuomorfni pracovni nastroj, stribrny a grafitovy 3D material
   (preview/neu.css), vzduch misto nahromadenych karet, jedno svetlo shora zleva, komentar vysvetluje proc.
10. Provozni data jsou vyhradne v Supabase. Nepridavas zadnou lokalni persistenci, zadny IndexedDB.
11. Nepouzivam React ani npm baliky. Vanilla JS/CSS, build bez bundleru.
12. Anglictina v UI, cestina v komentarich a dokumentaci.

## Stav prace (10. zari 2026)
- Console rebuild (docs/rebuild/console-design.md) je hlavni smer: plna sirka, 15 destinaci,
  stribrny+grafitovy material, keyboard focus, deskop toolbar nahoru, mobilni dock.
- Rozpracovano od predchoziho agenta v pracovním stromu (NEcommitnuto): premium.js zjednodusen
  na fx-wave, premium-nasucho.js posilen, 36-prehled.html hover do media queries.
- Brany prave ted: build 0, premium-nasucho 0, check 0, projdi 0, stul 0, mezery 0,
  kompozice 1 (jen Report hust 11.4->10.0 na 1440, 8.6->7.5 na 1920; zdchedeny drift).
- Sestaveni: 41 obrazovek, 3 plochy, 15 modulu, KES etalon-5b86b6168504.

## Kam psat vysledky
Svuj vysledek zapis do scratchpad/wf/<tvoje-draha>.md: seznam zmenenych souboru, cisla bran,
co zbylo neoverene a proc. Zadosti o zmenu v cizim souboru tamtez jmenovite s cislem radku.


# Oprava zamku (10. 9. vecer)

`flock` na tomto macOS neni k dispozici (command not found, exit 127). Zamky se ted delaji takto:

Build (vzdy sam, zadne soubezne brany):
    python3 preview/build.py > /tmp/brana-build.txt 2>&1

Brany bez zamku po sobe (ctou sestavene index.html, nemeni ho):
    PLAYWRIGHT_PATH=/Users/dawe/.local/lib/node_modules/playwright node preview/<brana>.js > /tmp/brana-X.txt 2>&1; echo $? >> /tmp/brana-X.txt

Hlavni agent serializuje build a brany sam. Ty pred buildem overis `git status` a po nem
`tail -5 /tmp/brana-build.txt`. Nikdy needituj cizi soubory.
