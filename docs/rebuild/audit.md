# Phase 0: audit pred Liquid Glass rebuildem, 7. zari 2026

Read-only audit. Zadne zmeny kodu, zadne migrace, zadny import, zadne mazani.
Zdroje: ctyri paralelni research audity ze skutecnych zdrojaku a dokumentace.

## 1. Aktualni architektura a graf zavislosti

Staticka vanilla HTML/CSS/JS PWA bez `package.json`, bez bundleru, bez npm
zavislosti. Jediny generator `preview/build.py` sklada `index.html` (app)
a `nahled/index.html` (galerie) z `preview/screens/*.html`,
`preview/moduly/*.js`, CSS a JS. Obe vystupni soubory se needituji rucne.

- Router: `preview/app.js`, `jdi(jmeno,id,zpet)` nad `.view[data-view]`,
  `DOMOV='prehled'`, kontrakt modulu
  `Etalon.obrazovky[jmeno]={sestav,kresli,tik}`, sheets pres `Etalon.plochy`.
- Datova vrstva: `preview/data.js`, `window.Etalon.data`, `VERZE=19`, prazdne
  osivo zamerne. Ciste funkce `penize/odtok/simulace/vyhled/pipeline/obrat*`.
- Sit: `preview/sklad.js` je jedina cesta ven pres PostgREST, davky 200,
  retry po 401. Auth `preview/ucet.js`, trezor `etalon-ucet` mimo export.
  GitHub `preview/gh.js`, token nikdy do `db`. `preview/sync.js` je jen UI
  stavu, ne druha synchronizace.
- Nemenne nazvoslovi: `window.Etalon`, `KLIC='etalon-data'`, `DB_JMENO='etalon'`,
  `etalon.css`, ceske `MODULY.kam`. Staticky `dock()` v `build.py` musi byt
  znak po znaku shodny se `slotyKresli()`.
- Provozni data jsou od vlny 13 vyhradne v Supabase. Bez site prazdna
  schranka, zadny navrat IndexedDB ani offline-first. `localStorage` jen
  vzhled, session, token a cetnost.
- Vetev a stav: prace probehla na `main`, commit `7cab91f`, strom cisty krome
  untracked `.agents/`, `.codex/`, `.freebuff/`, `AGENTS.md`, `preview/ikony.js`.
  Backlog pritom uklada praci na `version2`. Pred dalsi fazi je potreba
  rozhodnout, kde rebuild skutecne bydli.

## 2. Obrazovky, trasy a moduly ze zdrojaku

Sestaveni: 40 obrazovek, 2 vysunute plochy, 20 modulu v nabidce (pocet
skutecnych sourcu dnes, ne z 7. zari, kdy jich bylo 3 a 24). Plny soupis
viz audit architektury v historii teto session. Podstatne:

- Home `36-prehled`, menu `02-nabidka`, Jobs `04-zakazky` + detail `05-zakazka`
  + nova `06-nova-zakazka`, Runway `23-vyhled`, Cash `09-kasa`, capture
  `10-zapis`, Inbox `11-hromadka`, search `12-hledani`, klienti `17-klienti`,
  stary detail `18-klient` vs novy Client plus `46-klient`, nabidky `19-nabidky`,
  sliby `20-sliby`, terminy `24-terminy`, kalendar `37-kalendar`, Radar
  `26-radar`, outreach `27-outreach`, LAutomation `38/39/40/41/42-*`
  (read-only cizi projekt), board `29-board`, report `30-report`, ukony
  `31-ukony`, GitHub `32-github`, pripojeni `33-pripojeni`, prihlaseni
  `34-prihlaseni`, data `22-data`, nastaveni `13-nastaveni`, soukromi
  `43-soukromi`, cashflow `44-cashflow`, pipeline `45-pipeline`, provoz
  `47-provoz`, dokumenty `48-dokumenty`, ridic `49-ridic`, knihovna
  `35-knihovna`. Sheets: `14-kasa-rok`, `15-faktura`, `28-scenarios`.
- Znamé duplicity: dva klienti detaily, `kFakturaci` dvakrat, `odtokStrom`
  vs `odtok`, `runway` v Home vs `simulace`, `penizeReportu` vs `penize`.
- Demo obsah existuje jen ve fragmentech a `bez_ukazky()` ho pro appku maze.
  Produkce je prazdna zamerne. Straz fiktivnich dat: `build.py` + `fikce.py`.
- Hard-coded konstanty: danove limity, ceník `c1-c7`, `SLOTY` 4, `STUL 900px`,
  `TIK 3000/300000`, `DAVKA 200`, `LHUTA 20000`.

## 3. Synx: zdroj neni citelny, import je blokovany

`https://github.com/Dawe583/Synx` vraci 404, stejne API i hledani. Profil
Dawe583 existuje, zadny public Synx v nem neni. Zameny se `Synapse`
a `Synthetix` jsou vyloucene, jsou to staticke weby bez Supabase.

Dusledky:

- Tvar lead zaznamu nelze overit. Zadne pole se nevymysli.
- Chovani k portovani nelze posoudit ze zdroje. Obecne podezrele pro solo
  nastroj: tymova zatez, organizace, automatizace, chat, analytika.
- Hranice zustava pozadavkem, ne overenym faktem: pouze lead zaznamy, nikdy
  projekty, objednavky, faktury, ukoly, samostatne kontakty, organizace,
  analytika, automatizace, chat.
- K odblokovani je potreba: read pristup k repu, nebo `pg_dump --schema-only`
  plus 2 az 3 anonymizovane lead vzorky. Do te doby se faze 8 neplanuje.

## 4. Datove entity a vlastnictvi poli

Supabase migrace `0001` az `0013`, forward-only, zadna nema `down`. Pohledy
zadne. Tabulek zhruba 26.

- `klienti`: zaklad z `0001`, `web` z `0012`. `stav` a `zdroj` volny text bez
  ciselniku, hodnoty `lead/klient/ztraceny` jen v komentari a JS. Stitky jen
  v `data` jsonb, v DB bez sloupce a GIN, nelze filtrovat v SQL.
- `kontakty`: bez `kdo`, bez primarniho kontaktu, bez stavu a tagu.
- `aktivity` (denik, `0012`): jen `klient` je FK, `zakazka` a `kontakt` volne
  texty. Neni v `KOLEKCE_NAHORU`, takze zatim local-only.
- Follow-up nema stavovy stroj: `dalsikrok/dalsikdy`, `ukoly.odkaz`,
  kroky v `sekvence.data`. Assignee `kdo` je textova prezdivka bez FK.
- Audit a provenance: jen `zmeneno`, zadne `created_at/created_by`, zadna
  historie prechodu stavu. Jedina stopa puvodu je `zdrojUrl`.
- Importni infrastruktura chybi uplne: zadne `external_id unique`, zadny
  ledger, zadna rollback hranice. `id` generuje klient.
- Ciselne rady: faktury, zalohy, objednavky pres RPC sekvence. Offline
  fakturace zamerne nejde, cislo jen ze serveru.
- Znamé nesoulady JS vs DB: `firma.dphSazba/dphObdobi` sloupce existuji, ale
  sklad je posila do `data`; `platby.zaklad/sazba/dph` a `naklady.zakazka`
  chybi v prevodnich mapach; case-fold past
  (`zdrojUrl` vs `zdrojurl`); `aktivity`, `web`, `stitky`, `odkaz` cekaji na
  commit po migraci `0012`. Nove pole bez zaznamu v prevodni mape tise spadne
  do `data` jsonb.
- Destruktivni historie: `0004_bez_sazby.sql` mazala `firma.sazba` bez zalohy,
  nasazeni jen po nove appce. `smaz_ucet()` maze ucet v jedne transakci.

## 5. Grafy a jejich zdroje dat

Spolecne naradi: `05-graf.js` (jen pocita meritko a osu, nekresli),
`kresba.js` (svg), `kresby.js` (deklarativni `[data-kresba]`), `kokonut.js`,
`qr.js` (SPD 1.0). Kazdy graf kresli svuj modul z domenovych funkci:

- Runway forecast `60-vyhled.js` z `vyhled()`, Scenarios `85-scenarios.js`
  z `scenar()`, oboji nad jedinou `simulace()`.
- Cash a Cashflow `20-penize.js` z `penize()` a `odtok()`. Home historie
  a mrizka `08-prehled.js`. GitHub mrizka roku `72-github.js` s pevnou
  bunkou 11 bodu. Kalendar hustota `65-kalendar.js`. Report pas
  `75-report.js`. Radar `90-radar.js`. Terminovník, board, kanban obchodu,
  tyden LAutomation, provoz, scenare.
- Sloupec grafu je plna tus (`--ink-2`, zdurazneny `--ink`), vyska
  v procentech, stopa prazdne pozice je rytina. `.bars .bar` stale `flex: 1`,
  takze sirka sloupcu roste s plochou; volba mezi mene mesici a vnitrnim
  pasem ceka na Davida (zapsano v `docs/42-design-upgrade.md`).
- Nuly se nekresli jako hodnoty, chybejici udaj zustava chybejicim.

## 6. Supabase: tabulky, politiky, triggery, funkce

- RLS vsude krome implicitnich `auth.*`. Provozni data: `cte_*` SELECT plus
  `pis_*` ALL pres `je_nas()`. `tym`, `nalezy`, `tym_snimek` read-only zamerne.
- `povoleni`: cteci politika pro kazdeho prihlaseneho, ne jen cleny seznamu.
  Kazdy prihlaseny i mimo seznam cte cizi e-maily. Zapis bez politiky, jen
  dashboard a service. Zjisteno auditem, neopravovano v teto fazi.
- Vlastnictvi je sdilene: kdokoli v `je_nas()` cte a pise vse. `kdo` je jen
  filtr na displeji, ne bezpecnostni hranice. Multi-user tym by vyzadoval
  novy bezpecnostni model, ne jen nove obrazovky.
- Triggery `dotkni_*` na synchronizovanych tabulkach, vyjimky `povoleni`
  a `tym_snimek` zamerne. Funkce `je_nas`, `mail_pro_prezdivku`,
  `zaloz_profil`, ciselne rady, `smaz_ucet`.
- Indexy na `zmeneno`, FK a deadliny. Zadny GIN na `data` a stitky, zadny
  unique pro import. Edge funkce jen `hunter-hunt` (stateless, bez DB,
  klice jen jmeny, auth nekontroluje, vystup neprochazi schematem).
- Sekvence se posouvaji jen dopredu. Pristupove vzory pro indexy se nemeri,
  takze nove indexy jen podle namerene potreby.

## 7. Rizika, nezname a navrzena rozhodnuti

1. Synx neni citelny. Bez zdroje zadny import, zadne mapovani, zadna faze 8.
2. React migrace je v repu zakazana merenymi duvody (18 338 radku vanilla,
   otevreni z disku, `build.py`, Vercel bez build kroku, brany meri vanillu).
   Zmena vyzaduje Daviduv souhlas se ztratou single-file a prepsanim bran.
3. Jeden Liquid Glass a zruseni skeu je revers rozhodnuti ze 4. az 6. zari.
   Bez Davidova slova plati doktrina Surface a dve kuze vedle sebe.
4. Tym jako multi-user neni jen UI. Vyzaduje RLS vlastnictvi, role,
   audit a migrace. Dnes je appka solo nastroj a `kdo` neni hranice.
5. Slouceni na 11 vs realita 40 obrazovek. Ktere zaniknou, rozhoduje David.
   Rebuild bez toho vzdalenost k cili dale zvetsi.
6. Serverove odesilani mailu neexistuje a CRM zustava u sablon plus mailto.
   Zmena je architektonicka, ne vizualni.
7. Pohyb vsude a ignorovani `prefers-reduced-motion` je Davidovo rozhodnuti.
   Menit smi jen on.
8. Vetev: backlog chce `version2`, realita je `main`. Rozhodnout pred fazi 1.
9. `povoleni` cteci politika je nejtvrdsi bezpecnostni nalez auditu. Patri
   do samostatne opravy s Davidovym schvalenim, ne do vizualni vlny.
10. Mapovaci pasti (`data` jsonb, case-fold, local-only `aktivity`) znamenaji,
    ze kazda nova migrace musi jit ruku v ruce se skladem a prevodnimi
    mapami, jinak data tise stečou do jsonb.

## 8. Mapa: zachovat, predelat, sloucit, migrovat, vyradit, vyloucit

- Zachovat: generator `build.py` a brany, datovou vrstvu a jeji ciste funkce,
  auth a token flow, sync protokol (`smazano` nahrobky, last-write-wins),
  ciselne rady pres RPC, QR a SPD, zakaz fiktivnich dat, Etalon nazvoslovi.
- Predelat (az po Davidove posveceni smeru): vizualni jazyk na jeden system,
  navigaci a kompozici obrazovek, grafy pres sdilenou vrstvu.
- Sloucit (mapu schvaluje David): dva klienti detaily, dvojite vypocty
  (`kFakturaci`, `odtok`, `penize`), pohlcene obrazovky z vln 5 az 8.
- Migrovat (forward-only, se zalohou): ciselnik stavu leadu, tagy jako sloupec
  s GIN, stavovy stroj follow-upu, provenance a audit, importni ledger.
- Vyradit: mrtve nazvy (Panel, Cas, `ukazka.js`, `pisIDB`), stare komentare
  co lzou o migracich, duplicitni vypocty po slouceni.
- Vyloucit: Synx projekty, objednavky, faktury, ukoly, samostatne kontakty,
  organizace, analytika, automatizace, chat. Dale vyloucit do rozhodnuti:
  React migraci, serverove maily, multi-user RLS, navrat offline kopie.

## 9. Schvalovaci hranice pred dalsimi fazemi

Stop pred kazdym z techto kroku, vzdy ukazat presny rozsah a ocekavane pocty:

- smer designu (jeden Liquid Glass vs dve kuze), zmena doktriny Surface;
- React migrace a jakakoli nova zavislost nebo bundler;
- jakakoli migrace, zmena RLS, oprava `povoleni`, spusteni `0005` a klicu;
- jakykoli import cizich dat vcetne Synx leadu;
- zmena vetvove strategie `main` vs `version2`;
- serverove odesilani mailu, zapnuti rozvrhu sberu, verejna registrace.
