# Oprava recenze migraci 20260926190000 a 20260926200000

## Nalezy, ktere se potvrdily

1. **Cislo, kteremu appka nerozumí — potvrzeno.** `parseInt('ZAK 2026/001',10)||0` dava
   `0` (`node -e`), takze `data.js:5784-5785` spadne na `001`.
2. **Rucni „spust Lov" nespusti to, co zadala databaze — potvrzeno.**
   `index.ts` bral `accounts.slice(0,1)` z dotazu bez `hunt_enabled`.
3. **Opakovany beh migrace zase zapne vypnuty Lov — potvrzeno.** Oba kroky
   `:130-133` a `:140-142` delaly `hunt_enabled=true` bez jakekoli pameti na to,
   ze nekdo vypnul; vedle toho i pojistka na prazdnou tabulku (bonus, viz Soubory).
4. **Test nehlidal `request_key` — potvrzeno.** Po nahradeni `if` slovem `if false`
   bez myho upraveni spadlo 98 kontrol, dnes spada na novem tvrzeni.
5. **Zastarale odkazy na `beh.js` v hlavicce — potvrzeno.** Dnes `:176`, `:184`, `:212`,
   throw na `:213`; v `HEAD` tyhle cteni jeste byla `?limit=1` bez filtru, takze
   veta „bylo" plati, citace rádku ne.

## Co se nepovdrilo

**Tvrzeni recenze, ze zadny test v repu necte `index.ts`, je nepravdivé.**
`supabase/functions/li-discovery/auth-test.cjs:7` ho cte a brana
`prime/brany.js` `li-discovery-auth` ho pousti. Chybelo pokryti **vyberu uctu**,
ne cteni souboru; to je ted pokryte dvakrat (viz Soubory). Zbytek recenze
(sloupce, podpisy, RLS, zamykani, `search_path`) jsem nemenil a neoveroval znovu.

## Soubory

| soubor | proc |
| --- | --- |
| `20260926200000_lead_na_zakazku.sql` | cislo bez predpony (`lpad`, tri cifry) + `setval` dopredu z `public.zakazky` podle precedentu 0009:32-49; hlavicka upravena (tvar, `drop policy`, citka na `plan.md` vyhozena, pridana polozka o posunu) |
| `20260926190000_li_hunt_po_uctatech.sql` | novy sloupec `hunt_decided`, oba zapinaci kroky a pojistka posuzují jen „nikdy nerozhodnuto", `li_set_outreach_mode` rozhodnuti zapise; hlavicka rika novou pravdu a citace `beh.js` odpovídaji dnešnímu souboru |
| `supabase/functions/li-discovery/index.ts` | ucet se bere z `li_hunt_state?hunt_enabled=eq.true`, stejne pravidlo a poradi jako `li_request_hunt`; bez zapnuteho uctu 409 misto tiseho uspechu |
| `supabase/functions/li-discovery/auth-test.cjs` | fixture nyni dva ucty a radek stavu jen pro druhy; mock odpovida na `li_hunt_state` (jinak stale `throw`); tvrzeni na spusteny ucet + 3 mutace |
| `supabase/tests/li-hunt-po-uctatech.cjs` | 93 statickych tvrzeni, scenar „bezel → vypnul → migrace znovu” nad podminkami z textu migrace, Edge test s 2 mutacemi, 19 zmutovanych kopii celkem |
| `supabase/tests/lead-na-zakazku.cjs` | chybějici `request_key` guard, tvar cisla, posun sekvence, `DAT-04`, zadny trigger; 10 novych mutaci |

## Brany

| prikaz | exit |
| --- | --- |
| `node supabase/tests/li-hunt-po-uctatech.cjs` | 0 (662 kontrol, 19 zmutovanych kopii) |
| `node supabase/tests/lead-na-zakazku.cjs` | 0 (121 kontrol, 25 zmutenych kopii) |
| `node supabase/functions/li-discovery/auth-test.cjs` | 0 (3 mutace) |
| `node prime/brany.js li-discovery-auth` | 0 |
| `node lihunt/nasucho.js` | 0 |
| `node lihunt/recurring-test.cjs` | 0 |
| `node lihunt/pipeline-test.cjs` | 0 |
| `node prime/testy.js lihunt` | 0 |
| `node prime/brany.js --list` | 0, 70 brán (grep -cE `^[a-z0-9-]+: `) |

## Mutace (kazda na kopii v /tmp, kratka rozhodujici radka)

| mutace | kratka rozhodujici radka |
| --- | --- |
| Lov, `and not h.hunt_decided` pryč | `oba zapinaci kroky vynechavaji ucet, ktery clovek jiz rozhodl` |
| Lov, vypinac nezapisuje `hunt_decided` | `stejny vypinac zapise povoleni lovu pro prave ten ucet a pamatuje, ze clovek rozhodl` |
| Zakazka, `ZAK 2026/001` zpet | `cislo ze serveru je bezpředponove, aby ho parseInt precetl` |
| Zakazka, `setval` pryč | `sekvence se posadi nad nejvyssi cislo, ktere zakazky uz maji, dopredu` |
| Zakazka, `if false` misto guardu klicu | `klic poctatosti je povinny, ne prazdny a ne neomezene dlouhy` |
| Edge, `accounts.slice(0,1)` misto `lovici.slice(0,1)` | `spustil se jiny ucet nez ten, ktery zadala databaze: ["ucet-a"]` |
| Edge, filtr na povoleni pryč | `2 !== 1` (planovac obehne i vypnuty ucet) |

## Co zustalo neoverene a proc

- **Zadne SQL nebehelo.** Neni tu `@electric-sql/pglite` ani Supabase, takze
  `setval`, `on conflict (account) where account is not null`, novy sloupec
  `hunt_decided` a `reverse(split_part(...))` jsou staticke cteni, ne pozorovane
  chovani. Prvni suchy beh v SQL editoru s rollbackem je povinny.
- **Neovereno, ze `split_part` vraci prazdny retezec pro cislo bez lomitka** —
  proto misto prevzeti tohoto predpokladu ctu cislo pres posledni lomitko jinak
  cele.
- **Edge funkce nebehala v Deno.** Test ji pusti ve `vm` po `stripTypeScriptTypes`
  (stejne jako `auth-test.cjs`), takze typova kontrola deno.json a nasazeni nejsou
  overene.
- **`beh.js:176/184/212` je dnes tak, ale repo se stale meni**; kdyz se rádky
  posunou, spadne `puvodniSmlouva` schvalne, protoze hlavicka by zase lhala.
- **Scenar opakovaneho behu neni SQL engine**, ale vyhodrocovac podminek, ktery se
  cetou z textu migrace; neznama podminka je chyba, ne ticho.
