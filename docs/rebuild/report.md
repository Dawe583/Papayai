# Závěrečný report: Liquid Glass rebuild, 7. září 2026

Větev `feat/papayai-liquid-glass-rebuild`, commity V0 až V5b. Práce podle
master promptu, schválená Davidem po Phase 0. Vanilla strangler: React
migrace validovaná jako směr, provedená vrstva je design system a plochy
ve vanille, stará plocha zůstala dosažitelná po celou dobu (žádná se
nerušila, trasy se nepřejmenovávaly).

## Co se dodalo po fázích

- V0: tokeny `lg-` v `preview/design-system.css` (světlo i noc), audit,
  decisions D1 až D9, ui-research, mapa obrazovek, strategie migrace.
- V1: primitiva (loading/empty/error, focus, reduced-motion, safe-area,
  card/btn/chip/input) a shell (aria-current, desktop rail stejný model,
  lehká paleta příkazů, návrat focusu, přechody ctí reduced-motion).
- V2: Command Center (pozornost, peníze, práce, kalendář 7 dní, leady,
  tým, aktivita), Work (stavy a blokery), Inbox (workspace, potvrzené
  destrukce), Team (členové, blokery, aktivita s aktérem, stale chipy).
- V3: CRM (pipeline, profil s provenance, follow-up fronta, explicitní
  konverze leadu), SEO (audit se závažností, historie s driftem,
  poskytovatelé s kvótami), Calendar (agenda jako výchozí, rozsahy,
  tvorba a editace, žádné duplicitní záznamy).
- V4: sjednocená vrstva grafů (`Etalon.graf.priprav`: stavy, popisy
  s jednotkou a obdobím, datové tabulky, mobilní plán, null je null,
  reduced-motion), mřížka drží 11 bodů, flex `.bars` netknut.
- V4b/V5b: opravy bran (radar sestav drží suchý test, titulek 1.35).
- V5: rohatky konce vlny (pretek, mezery, kompozice) podle procedury.

## Změněné soubory: 54, +11530 / -2593

Design system, shell, všechna IA jádra, grafová vrstva, postavené
výstupy `index.html` / `nahled/index.html` / `sw.js`, rohatky a snímky,
`docs/rebuild/` (audit, decisions, ui-research, mapa, strategie,
ios-readiness, report). Migrace DB: žádné. RLS: beze změny.

## Brány: finální běh na finálním stromu

build 0, check 0, projdi 0 (63 úkonů, 0 selhání), stul 0 (400 měření),
shoda skeu 0, pretek 0, mezery 0, kompozice 0, grafy/součástky/vzhled/
shoda-test/skeu 0, seo 140/140, hunter 0, tym 0, ios nasucho+store 0.
shoda sklo: jediný nález Deadlines, 20 tvarových rozdílů tlačítek,
shodných s baseline před rebuildem (měřeno na commitu 7cab91f).

## Známá omezení a dluhy, které zůstávají

1. Deadlines ve skle: 20 rozdílů tlačítek telefon vs stůl, zděděno.
2. Šířka sloupců `.bars` (flex: 1) čeká na Davidovo rozhodnutí (méně
   měsíců vs vnitřní pás), zapsáno v `docs/42-design-upgrade.md`.
3. Rohatka pretek/kompozice zapsala i zděděný drift vln 17 až 19
   (ověřeno na baseline 7cab91f, patří starším vlnám, ne této).
4. elevace.js ve vlastním rozsahu hlásí přes strop sklo Den 14/13
   a skeu 4/2, shodně na baseline i po rebuildu: zděděno, není to
   vázaná brána CI.
5. Synx import se nekonal: zdroj `Dawe583/Synx` vrací 404, bez zdroje
   se nemapuje ani neimportuje. Odblokování: read přístup nebo schema
   dump plus 2 až 3 anonymizované vzorky.
6. React shell, multi-user RLS, serverové maily: schválený směr,
   neprovedeno v této vlně (viz strategie-migrace.md).
7. `povoleni` čte každý přihlášený včetně lidí mimo allowlist:
   nalezeno auditem, patří do samostatné schválené opravy.
