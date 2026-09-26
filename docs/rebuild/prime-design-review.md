# Prime design variant, 22. zari 2026

## Hranice varianty

Samostatna vetev `prime/design-ux-nemotron` vychazi z main `5b828dd`. Hermesovy rozpracovane
vetve ani puvodni checkout se nemenily. Tato vlna doladuje existujici
neumorphism, nikoli novou identitu nebo backend. Push do nove vetve je
vyslovne zadani teto session, vyjimka ze starsiho pravidla `version2`.
Nasazeni na Vercel zustava na Davidovi.

## Co se zmenilo a proc

- Navigace zachovava viditelny focus i na aktivni polozce. Vysoka
  navigace ma skutecnou vysku obsahu a 8px scroll inset, takze End
  neztrati posledni cil ani jeho focus ring.
- Na oknech 900 az 1279px odpovida rezerva obsahu 240px sirokemu railu.
  Drive byla 264px. Navigacni radek uz neklesa na 40px a pismo na 12px;
  sdili 46px cil a typografii 13/20px s vetsim desktopem.
- Mobilni plocha i Menu ctou vsechny ctyri safe-area tokeny. Menu
  dedi spolecne odsazeni plochy; mrtve specialni pravidlo bylo odstraneno,
  aby oprava safe-area nemenila jeho dosavadni vyuziti sirky.
- Sekundarni tiche akce netvori dalsi vystouple karty. Zachovavaji
  44px cil, odezvu hover/focus a stisk. Hover se nekresli na dotykovem
  vstupu. Disabled ovladace nemaji animaci stisku ani kurzor pointer.
- Povelova paleta neprovadi Enter ani pohyb vyberu behem IME kompozice.
  Prazdny vysledek oznamuje staly role=status mimo listbox. Sdilena
  textova plachta pojmenovava pole existujicim viditelnym titulkem.
- Webovy Radar ma pres celou drahu prehled i trendy. Konzolovy obal
  rozbil stare selektory primeho potomka stage; Impressions melo na
  1440px jen 54px pro 69px text. Oprava obnovuje puvodni zamyslene
  rozpeti sekci, nezmensuje pismo ani neskryva text.
- Kruhove grafy jsou bez dalsiho ramecku take v galerii. Puvodni
  pravidlo vyzadovalo body.app, ktere galerie nema; existujici
  grafy-test.js tuto vadu zachytil. Prahy ani test se neoslabily.

Zadne nove zavislosti, provozni zaznamy, demo prihlaseni, migrace,
backendove sluzby ani zmeny rohatky.

## Dukazy a omezeni

Nove testy:

```
node preview/control-states-test.js
node preview/console-design-test.js
node preview/ux-states-test.js --built
```

Vsechny bezi v izolovanem browseru se zablokovanou siti. PLAYWRIGHT_PATH
musi ukazovat na mistni instalaci Playwrightu; historicka vychozi cesta
/opt/node22/lib/node_modules/playwright na tomto Macu neexistuje.

Navigacni test overil 24 mereni bez nalezu na 320 az 1920px v Den/Noc,
vcetne nizkeho okna, celeho focus ringu, klavesnice, Menu a forced colors.
Safe-area jsou simulovane hodnoty CSS, nikoli test fyzickeho iPhonu.
Pri portrait top59/bottom34 ma Jobs padding83/154px; landscape inset59
ma bocni padding79px. Posledni cil Menu zustava nad dockem.

Namere hodnoty prevzate z rucne psaneho zaznamu integrace
`scratchpad/prime-design-nav/RESULT.md` z 23. zari 2026 (commit `453ae29`),
po jehoz uklidu ten adresar zmizel; jde o posledni zapis, ne o nove mereni:

- vybrany obrys navigace 0 px -> 2 px,
- kompaktni desktopovy radek 40 px -> 46 px, popisek 12/18 px -> 13/20 px,
- `rail240/stage264` -> `rail240/stage240` na 900 az 1279 px,
- bezpecna plocha na uctu Jobs pri portrait `top59/bottom34` 24/120 px ->
  83/154 px, na sirku s insetem 59 px 20 px -> 79 px,
- finalni test 24 mereni, 0 selhani a 0 chyb konzole.

Ovladece prosly ve ctyrech kombinacich Den/Noc a pointer/touch. UX test
nad skutecnym buildem ma 3/3 uspesne pripady. Automaticky test live
regionu overuje DOM semantiku, nikoli skutecny hlas odečitace.

Lighthouse nad lokalnim neprihlasenym mobilem: Accessibility93,
Best Practices100, Agentic Browsing100. SEO60 je omezene zamerem noindex
u osobni aplikace. Znamy accessibility nalez je zakaz zoomu. Ten zustava
podle Davidova starsiho zadani, ktere dokladaji app.css a app.js;
tato varianta nezveda skore pouhou zmenou metadat proti chovani gest.

Zdrojove rozhodnuti o hover a focus bylo overeno proti MDN pres Context7:
https://developer.mozilla.org/en-US/docs/Web/CSS/@media/hover
https://developer.mozilla.org/en-US/docs/Web/CSS/:focus-visible

Lokalni snimky a podrobna mereni: scratchpad/prime-design/gates/nav,
scratchpad/prime-design-nav a scratchpad/prime-design-ux. Neobsahuji
produkci; vyplnene pruchody pouzivaji jen existujici docasne vyrobData().
Logy integratora: /tmp/papayai-prime-*.log.

## Konecne sestaveni webu

Build `d59811ca4520` obsahuje 41 obrazovek, 2 povrchy a 19 modulu Menu.
Nad timto artefaktem prosly check (42 polozek galerie), skeu (356 mereni,
0 selhani a 0 console errors), mezery a kompozice bez zmen rohatky,
store, 24 navigacnich mereni, stavy ovladacu a 3 UX pripady s --built.
Konecny Radar prosel prisnou shodou i pretek (0 nalezu). Menu samostatne
proslo mezerami i kompozici. Nad konecnym artefaktem byly znovu spusteny
i plne projdi (65 akci, 0 selhani), stul (410 mereni, 274300 porovnani
povrchu, 0 problemu a rozdilu), prisna shoda (3016 vzorku, 0 rozdilu)
a pretek (32 pohledu, 0 potizi). Pretek eviduje 12 vyskytu pod existujici
vyjimkou; nula potizi neznamena zruseni teto vyjimky.

Skeu vykazuje take existujici male ovladace: 304 pod 44px a 56 pod 24px
v souctu napric merenimi. Nula selhani neni tvrzeni, ze vsechny cile appky
maji 44px. Tato vlna neopisovala limity ani referencni snimky.

## Hunter a Outreach: Nemotron na RPi

Na vyslovne zadani byl pevny model zmenen na
`nvidia/nemotron-3.5-lightning-30b-a3b`. Je sdileny mezi tridicim krokem,
posudkem, briefingem a pisarem vcetne Outreach. Neni fallback na DeepSeek,
OpenRouter ani jineho poskytovatele. Request pouziva dokumentovany
`chat_template_kwargs.enable_thinking`, nikoli `reasoning_effort`.
NVIDIA model uvadi jako free API endpoint, nikoli bezlimitni sluzbu:
https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b

Novych 8 regresnich testu ma dolozeny RED (stary model, nasledne parametry)
a GREEN. Cela brana Hunteru i Outreach prosla lokalne a take na RPi s
Node 20.19.2 bez npm instalace nebo upgradu globalniho Node.
Instalacni guard ma 32 testu: RED 8/32, GREEN 32/32. Pred prvnim zapisem
kontroluje oba services i oba timery a odmita neznamy nebo prechodovy stav.

Runtime je aktualizovany v /opt/papayai-runtime. Otisky mozek.js, beh.js
a databaze.js se shoduji s variantou. Stare soubory, jednotky i konfigurace
maji root-only zalohu /var/backups/papayai-runtime-20260922-2205/before.tar.gz.
Instalace a systemd-analyze verify vratily 0. Upozorneni na zastarale syslog
nastaveni patri existujici trading-skener.service, ktera se nemenila.
Services jsou inactive/static, timery inactive/disabled. Autorizace zustava 0.

Katalog NVIDIA odpovedel 200 a model obsahuje. Autentizovany readiness dotaz
skoncil timeoutem po 120 s. Nasledna 30s diagnostika take nedostala HTTP
odpoved. NVIDIA klic ma ocekavany format, to ale nedoklada jeho platnost.
Dalsi model se nezkousel, plny obchodni beh ani kanonicky zapis neprobehl.

Supabase schema probe skoncil HTTP401, proto nelze potvrdit migraci/RPC.
Hlídac nema na Pi token. Serper take nema klic, ale briefing je volitelny.
Vercel ma projektovou Supabase konfiguraci; citlivou hodnotu service key
API nevratilo. Zadny klic nebyl vlozen do gitu, argumentu ani logu.
Provoz 24/7 neni aktivovany a nesmi se zamenit za uspesnou instalaci.

Znalostni graf byl aktualizovan AST pruchodem. Semanticky pruchod
zmenenych dokumentu nebyl znovu spusten; aktualni rozhodnuti dokladaji
zdrojove dokumenty a ulozeny graphify save-result, nikoli historicke uzly.
