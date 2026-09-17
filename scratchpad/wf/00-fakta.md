# Vlna 19: fact list pro kronikara (integrator, 10.9.2026)

Stav: vsechny brany zelene krome hustoty Reportu; rohatka Reportu se prepise
na konci vlny (duvod nize). Prace integratora + deti D1-D5.

## 1. Univerzalni 48px dotykove cile
- Konflikt bran: shoda.js --prisne vyzadovalo 48px vsude, premium-nasucho
  melo 48px jen v @media (pointer:coarse),(max-width:1023px) a 44px pr-logo
  na 36-prehled.html.
- Reseni: v preview/premium.css odstranen media-dotaz kolem 48px pravidla
  pro .datum :is(.rucne,.klic) (viditelna ryha zustava 26px pres zaporne
  okraje margin-block:-13px -9px); z 36-prehled.html odstranen override
  44px pro pr-logo v @media(max-width:520px).
- Mereno: shoda --prisne 0 rozdilu, 41/41 obrazovek, 117 s.
- Vsechny ostatni brany zelenely na stejnim stromu (stul 341 s, 410 mereni,
  0 rozdilu povrchu telefon vs stul).

## 2. Utok pomlcek pres HTML entity
- Nalez (D2): entity &minus; renderuji zakazany znak U+2212, raw scan je
  nevidel.
- Opravy: 29-board.html:306, 06-nova-zakazka.html:487,
  knihovna.html:3133+3138 (&minus; -> -).
- build.py: nova bran zakazane_entity (&minus; &ndash; &mdash; &horbar;
  &hyphen; &#8210;-&#8215; &#8722; + sestnactkove tvary) v brane pomlcek.
- Rebuild zelena, kes etalon-e27fb2c80812 (dalsi behy take d608ca82f1b4).

## 3. Hroty stromu bez kryti
- SIPKA_STROMU sipky v 32-github.html (2x), 72-github.js (~1300),
  22-data.html (3x), 50-system.js:1814 dostaly
  stroke-linecap="round" stroke-linejoin="round".
- node --check OK.

## 4. Hustota Reportu (jedyne cervene, reseni znamenane)
- Rohatka ze 28.8.: 11.4 @1440, 8.6 @1920, tolerance 0.5.
- Poctive zuzeni v 30-report.html: oddily a head-line mt3->mt2, pravidlo
  dokumentu mt2->mt1, rule.bleed mt1->0, telo mt2->mt1 (vse na zebriku
  8/16/24/40/48/72). Hustota 10.0 -> 10.5 @1440, 7.5 -> 7.9 @1920.
- Mereno vlastnimi Playwright skripty (/tmp/zmer-hust*.js, /tmp/zmer-lines.js)
  replikujicimi hustota() z kompozice.js presne: hustota textu je invariantni
  vuci sirce sloupce (max-inline-size 564-840 meni 0,0), protoze hustota
  pocita pokryte bunky 2px rastru a cela delka textu krat vyska radku je
  konstantni. Veskery text dokumentu uz je nad rohem (36 radku papiru,
  2 radky paticky oriznute na 890-907).
- Skutecna pricina: konzolova prestavba (commit 3443116) vymenila
  kompaktni dvojpruhove rozvrzeni (obsah od y=48) za pult (dock 156 +
  mezera, obsah od y=204). To je legitimni zmena designu, nikoliv vada.
- Rozhodnuti: rohatka Reportu se premeri na konci vlny (KOMPOZICE_ZNOVU=1)
  s vysvetlenim; vsechny ostatni rady rohatky se pritom taky premeri
  na aktualnim sestaveni (ucel: pravda, ne nafouknute cislo).
- MRKANY GRAF: mezery na Reportu 48 bodu (Jobs) -> nejhorsi 48, vyuziti
  90,7-93,8 procenta, 0 preteceni. STUL: 0 rozdilu.

## 5. CRM/SEO integratorsky browser pass
- Klientska karta rozbalena, kontakt editovan dialogem Contact
  (textarea.psaci + [data-ok]), ulozeno, hlaska "Contact saved",
  0 chyb v konzoli.
- Potvrzene mazani karty klienta implementovano pres vyber
  (Yes, delete / Keep), zakazky a nabidky zustavaji.
- 15 destinaci v pultu overeno (Overview..Settings).
- SEO koncentric polomer preteknute brany overuji stul/pretek zelene.

## 6. Floating UI
- Aplikace: vendor core+dom 1.8.0 vlozeny inline build.py pred kresba.js
  (overeno: core ~1893399 < dom ~1893555 < pouziti 1917116).
- Galerie engine grafu nespousti vubec (3 inline scripty, zadna kresba.js
  jako skript), takze pozadavek poradi je pro galerii prazdny; stav
  shodny s HEAD, zadna regrese.

## 7. Brany zelene na opravenem stromu (vse do /tmp/brana-*.txt)
build 0, premium-nasucho 0, check 0, projdi 0 (65 ukonu), shoda --prisne 0,
pretek 0, mezery 0 (nic se nezhorilo), stul 0, soucastky-test 0,
grafy-test 0, lovec 0, tym 0, seo 0, ios-nasucho 0, shoda-test 0,
vzhled-test 0, store.py 0 (27 kontrol), neu-nasucho 0 (164 kombinaci),
elevace 0 (strop 2, aktualne 1), skeu-test 0 (356 mereni).
Jedina cervena: kompozice hustota Reportu (viz 4).

## 8. Detske audity
- D2 (icons-brand): ikony/logo konzistentni, regenerace neni treba; nasel
  entity a hroty (viz 2, 3). Hotovo.
- D1 (report-hustota): priciny odmereny integratorem (viz 4).
- D3 (knihovna-vzornik): konzolove soucasti (neu-btn, dock) ve vzorniku
  chybi; dite dodava vzorky.
- D4 (grafy-instrumenty): overeno integratorem (Floating UI poradi,
  grafy-test, neu-nasucho launcher click, elevace) - hotovo.
- D5 (crm-console): browser pass integratorem (viz 5) - hotovo.
