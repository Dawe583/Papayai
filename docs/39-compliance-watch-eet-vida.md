# 39. Compliance watch — EET 2.0 a EU ViDA (rozhodnutí: sledovat, ne stavět)

Rozhodnutí z 28. 11. 2026, zdokumentováno podle analýzy `docs/38-next-modules-analysis.md` (C4).

## Rozhodnutí

**EET 2.0 a e-invoicing compliance se nestaví.** Důvody:

1. **EET 2.0** (evidence tržeb) se IT freelance OSVČ týká jen okrajově — většina příjmů je bezhotovostní B2B, které EET nepodléhají. Tržby od fyzických osob v hotovosti jsou u tohoto profilu výjimka.
2. **EU ViDA** (VAT in the Digital Age) zavádí povinné e-invoicing pro přeshraniční B2B **až od 1. 7. 2030**; tuzemská povinnost v ČR zatím není legislativně ukotvena pro náš segment.
3. Papayai už má **ISDOC 6.0.2 export** (B4, implementováno 28. 11. 2026) — český de-facto standard, který je přirozeným základem pro jakýkoliv budoucí compliance formát. ViDA používá EN 16931 syntaxy (UBL/CII), ale struktura dat je obdobná: seller/buyer identita, DUZP, sazby, částky.

## Checklist sledování (revize 1× ročně, nejdřív 2027)

- [ ] Stav české transpozice ViDA — povinnost tuzemského e-invoicingu pro OSVČ?
- [ ] EET 2.0 novela — rozšiřuje se na bezhotovostní B2B?
- [ ] ISDOC 7.x nebo národní profil EN 16931 v ČR — je potřeba mapovat z našeho exportu?
- [ ] Nástroje účetních (Fakturoid/iDoklad) — implementovaly ViDA formát? Konkurenční tlak.

## Co dělat, když se podmínky změní

1. ISDOC export rozšířit o EN 16931 profil (syntax binding existuje pro UBL 2.1).
2. `vatPayer` rozpad (B2) už eviduje sazby/základy — struktura dat je kompatibilní.
3. Odesílání do široké sítě (Peppol) řešit až s konkrétní povinností; Peppol access point je externí služba, ne feature.

## Anti-scope

- **Žádná integrace EET** — nerelevantní pro bezhotovostní B2B freelancing.
- **Žádný Peppol access point** — infrastruktura, ne produktová funkce; řeší se nákupem služby.
