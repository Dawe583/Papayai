# iOS readiness audit pro SwiftUI klienta, 7. zari 2026

Read-only audit ze zdrojaku. Zadne nove API ani data se nevymysleji. Nize je jen to, co stoji v kodu. Zamerne se meni jen tento soubor.

Vetev: feat/papayai-liquid-glass-rebuild. Provozni data jsou od vlny 13 vyhradne v Supabase, bez site se zobrazi prazdna schranka. Sestavene `index.html` a `nahled/index.html` se needituji rucne, zdroje jsou v `preview/`.

## 1. Stabilni kontrakty

### 1.1 Trasy routeru

- Router je `jdi(jmeno, id, zpet)` v `preview/app.js:1041`. Cil se hleda v `.view[data-view]`, neexistujici cil pada na domov nebo hlasi `No such screen` (`preview/app.js:1044-1051`).
- Adresa je hash tvaru `jmeno[:arg]`. Zapis `preview/app.js:1126`, cteni pri startu `preview/app.js:3666`. Hloubka pro smer prechodu `preview/app.js:1010-1014`, historie push pri `!zpet` `preview/app.js:1080`.
- Domov je konstanta `DOMOV='prehled'` (`preview/app.js:108`). Pocet mist, ktera o nem vi, je vypsany u konstanty.
- Vysunute plochy maji prednost pred obrazovkou: `window.Etalon.plochy[jmeno]` (`preview/app.js:1042-1043`). Sloucene obrazovky `faktura` a `scenarios` jsou plochy, ne pohledy (`preview/app.js:1025-1035`).
- Moduly a jejich `kam` drzi `MODULY` v `preview/data.js:2208-2354`. Poradi a vycty (Home `prehled`, Cash `kasa`, Runway `vyhled`, Jobs `zakazky`, Inbox `hromadka`, Search `hledani`, Clients `klienti`, Pending `sliby`, Radar `radar`, Calendar `kalendar`, Driver overview `ridic`, Cashflow `cashflow`, Pipeline `pipeline`, Client plus `klient-plus`, Operations `provoz`, Documents `dokumenty`, GitHub `github`, Report `report`, Leads `automation-leads`, Sends `automation-sends`, Accounts `automation-accounts`, Replies `automation-replies`, Automation `automation`, Settings `nastaveni`). Zvlastni cile mimo listu: `nabidka`, `ukony`, `prihlaseni`, `uvod`.
- Kontrakt obrazovky: `Etalon.obrazovky[jmeno]={sestav,kresli,tik}` (`preview/app.js:13-20`). Kresleni musi byt opakovatelne a nesmi polozit appku, chyba da tridu `rozbite` (`preview/app.js:1158-1184`).
- Moduly ctou hash primo delenim `#` a `:` (`preview/moduly/40-obchod.js:390`, `preview/moduly/41-seo.js:69`, `preview/moduly/10-cas.js:243`). Settings sleduje `hashchange` (`preview/moduly/50-system.js:420-427`, `preview/sync.js:487`).

### 1.2 Tvary datovych kolekci

- Verze modelu `VERZE=17` (`preview/data.js:82`). Klice uloziste se neprejmenovavaji: `KLIC='etalon-data'` (`preview/data.js:43`), `DB_JMENO='etalon'` (`preview/data.js:587`).
- Prazdne osivo `osivo()` (`preview/data.js:181-342`): `verze`, `zalozeno`, `odlozeneNalezy`, `radar`, `github:null`, `nastaveni`, `klienti`, `zakazky`, `platby`, `nabidky`, `zapisy`, `sliby`, `rozhodnuti`, `checklisty`, `cenik`, `naklady`, `kontakty`, `majetek`, `smlouvy`, `ukoly`, `cesty`, `predplatne`, `objednavky`, `aktivity`. Korenovy `cenik` je pole polozek, `nastaveni.cenik` je mapa (`preview/data.js:208`, `preview/data.js:292-305`).
- Faze zakazky jsou poradove cislo do `FAZE` (`preview/data.js:131-135`), hranice fakturace `FAZE_PREDANO` na `handover`.
- Nastaveni se deli na firemni a pristrojove. Firemni klice `FIREMNI` (`preview/data.js:1805-1807`): zustatek, zustatekKdy, osobniOdber, danovyRezim, pausalniDan, rezerva, limitDPH, limitDPHihned, dphPlatce, dphSazba, dphObdobi. Pristrojove klice nahoru nesmi (`preview/sklad.js:85-89`, `preview/data.js:1787-1792`). Na disku smi zustat jen `skin`, `plochy`, `uvidel` (`preview/data.js:696-699`).
- Nahoru jde `KOLEKCE_NAHORU` (`preview/data.js:1683-1694`): klienti, zakazky, platby, sliby, zapisy, nabidky, naklady, rozhodnuti, checklisty, kontakty, smlouvy, majetek, ukoly, cesty, predplatne, objednavky, schuzky, sekvence. Poradi drzi cizi klice (`preview/data.js:1674-1677`). `aktivity` zamerne chybi do spusteni migrace 0012 (`preview/data.js:1695-1701`). `seoData` neni kolekce zaznamu a jede zvlast jako radek `seodata` s id `hlavni` (`preview/data.js:1680-1682`, `preview/sklad.js:776-796`).
- Sloupce sedmi business kolekci plus `aktivity` drzi `SLOUPCE_NAHORU` (`preview/data.js:1725-1785`) s typy `text`, `cislo`, `den`, `odkaz`, `ano`. Co v seznamu neni, jde do `data` jsonb.
- Tvary radku pro PostgREST drzi `PREVOD` a `K_*` (`preview/sklad.js:341-353`, `preview/sklad.js:355-632`). Strojovy prevod pro business kolekce si bere `SLOUPCE_NAHORU` (`preview/sklad.js:634-707`).
- Id vyrabi `novaId(prefix)` jako prefix plus `Date.now().toString(36)` plus tri cislice (`preview/data.js:5853-5855`). Presna id osiva (`pa1` az `pa11`, `z008` az `z018`, `p1` az `p4` a dalsi) proto nemohou vzniknout z provozu (`preview/data.js:780-798`, `preview/data.js:951-972`).
- Datum v datech je `YYYY-MM-DD` (`preview/data.js:100-106`), cas zapisu je milisekunda (`preview/data.js:5916-5924`, prevod na timestamptz `preview/sklad.js:502-535`). Prazdne datum a prazdny cizi klic jdou nahoru jako NULL (`preview/sklad.js:277-294`).
- Priklady poli: zakazka `id,cislo,klient,nazev,typ,faze,cena,zaloha,termin,odhad,dalsiKrok,odkazy,checklist,historie,kdo` (`preview/sklad.js:343-345`, zalozeni `preview/data.js:5860-5885`); platba `id,zakazka,cislo,castka,druh,vystaveno,splatnost,zaplaceno` plus od vlny 16 `zaklad,sazba,dph` (`preview/sklad.js:346-347`, `preview/data.js:6054-6066`); slib boolean `splneno` plus `splnenoKdy`, sloupec je datum (`preview/sklad.js:126-134`, `preview/sklad.js:472-500`).
- Zapis je jedinou cestou `zmen(fn,tise)` (`preview/data.js:1610-1623`). Frontu plni porovnani proti stinu (`preview/data.js:1952-2045`), uklizeni `frontaUber` (`preview/data.js:1930-1950`), cteni `fronta` (`preview/data.js:1883-1885`), stav `skladStav` (`preview/data.js:2069-2078`), zapis znacek `skladZapis` (`preview/data.js:2101-2112`). Posluchaci `pri` (`preview/data.js:1625`). Ulozeni na disk pise jen zarizeni (`preview/data.js:1587-1602`). Export a import `export_` a `import_` (`preview/data.js:6333-6337` a dale). `usazeno()` rika, zda dobehl `pripoj()` (`preview/data.js:6503`).
- Cislo zakazky v prohlizeci je lokalni max plus jedna (`preview/data.js:5860-5864`). Cislo faktury pro neprihlasene je citac `fakturaDalsi` (`preview/data.js:6014-6031`), pro prihlasene jen RPC a bez signalu faktura nevznikne (`preview/data.js:6037-6049`).

### 1.3 RPC

- `dalsi_cislo_faktury()` (`supabase/migrations/0003_doplnky.sql:185-216`): poradi ze sekvence `cislo_faktury`, spusteni jen `authenticated`, `anon` ma `permission denied`. Volani z klienta je `POST /rest/v1/rpc/dalsi_cislo_faktury` (`preview/sklad.js:1640-1651`), obalka `cisloFaktury(hotovo)` (`preview/sklad.js:1632-1652`).
- `dalsi_cislo_zalohy()` a `dalsi_cislo_objednavky()` (`supabase/migrations/0009_business_cisla.sql:54-106`): stejny model prav, jen `authenticated`.
- `mail_pro_prezdivku(prezdivka)` (`supabase/migrations/0002_prihlaseni.sql:91-110`): preklad prezdivky na adresu, pristupny i `anon`, nerozlisuje neznama prezdivka od spatneho hesla (`preview/ucet.js:45-69`).
- `zaloz_profil()` jako trigger na nove uzivatele (`supabase/migrations/0002_prihlaseni.sql:120-155`). Radky v `profily` nezaklada appka (`preview/sklad.js:156-160`).
- `smaz_ucet()` (`supabase/migrations/0006_smazani_uctu.sql:77-140`): jen `authenticated`.
- Overeni z kodu: RLS drzi a zapis bez prihlaseni vraci 401, RPC bez prihlaseni 401 (`preview/sklad.js:103-114`).

### 1.4 PostgREST pristupovy vzor

- Jedina cesta ven je `preview/sklad.js`. `preview/sync.js` je jen stav a rucni kolo, zadna druha synchronizace (`preview/sync.js:1-10`).
- Podpis: `apikey` plus `Authorization: Bearer token` (`preview/sklad.js:888-920`), obnova tokenu po 401 (`preview/sklad.js:925-935`). Token a relace drzi trezor `etalon-ucet` mimo export (`preview/ucet.js:81-99`).
- Zapis je upsert `POST` s `Prefer: resolution=merge-duplicates,return=minimal` (`preview/sklad.js:1010-1018`, firma `preview/sklad.js:1100-1108`, seo `preview/sklad.js:1111-1120`, profily `preview/sklad.js:1134-1141`). Davky po `DAVKA=200` (`preview/sklad.js:240`, `preview/sklad.js:949-953`), sekvencne kvuli cizim klicum (`preview/sklad.js:937-947`).
- Mazani je mekke `PATCH {smazano:true}` s filtrem `id=in.(...)` (`preview/sklad.js:1021-1044`). Dolu se mekke smazane maze tvrde (`preview/sklad.js:1206-1268`).
- Cteni je `GET /rest/v1/<tabulka>?select=*&order=zmeneno.asc` plus `zmeneno=gte.<znacka>` (`preview/sklad.js:1192-1199`). Presne `gte`, ne `gt`, duvod je v komentari (`preview/sklad.js:1184-1191`).
- Pocet bez stahovani je `Prefer: count=exact` plus `Range: 0-0` a `content-range` (`preview/sklad.js:1404-1415`).
- Poradi je `profily`, `firma`, `seoData`, pak `KOLEKCE_NAHORU` (`preview/sklad.js:1092`, `preview/sklad.js:1340`, `preview/sklad.js:1468`, `preview/sklad.js:1562`). Srovnani je odeslat a pak stahnout (`preview/sklad.js:1365-1390`). Po odmítnuti odeslani se stahovani vynecha.
- Casovani: `TIK=3000`, `STAHOVAT_PO=300000`, `LHUTA=20000` (`preview/sklad.js:234-256`). Tik pri startu za 600 ms, pak interval, plus `online` (`preview/sklad.js:1690-1722`). Prvni beh po startu je stazeni do prazdna (`preview/sklad.js:1670-1688`).
- Prvni srovnani je rucni a jednosmerne: bez volby neodejde ani radek (`preview/sklad.js:1392-1402`, zavora `preview/sklad.js:1075-1085`, nabidka `preview/sklad.js:1430-1456`, odeslat vse `preview/sklad.js:1462-1531`, stahnout vse `preview/sklad.js:1541-1600`). Prazdny pristroj se stahne rovnou (`preview/sklad.js:1447-1449`).
- Sloupec `zmeneno` plni serverovy trigger `dotkni_se()` (`supabase/migrations/0001_zaklad.sql:59-64`, triggery `supabase/migrations/0001_zaklad.sql:267`). Znacka pro priste se bere ze serveru, ne z telefonu (`preview/sklad.js:1313-1325`).
- Past velkych pismen: nezauvozovkovane sloupce Postgres sklopi na mala, klient posila mala (`zdrojurl`, `dalsikrok`, `zustatekkdy` a dalsi) (`preview/sklad.js:94-101`, mereni `preview/sklad.js:103-109`).

### 1.5 Notifikacni a udalostni semantika

- Zmeny dat jdou pres `zmen()`, ktera po zapisu vola vsechny `pri()` posluchace (`preview/data.js:1610-1625`). Sklad i obrazovky se na to vesí, zadna jina sbernice v kodu neni.
- Hlasky jsou in-app vety, ne systemove notifikace. Ramova `rekni(text)` (`preview/app.js:1254-1270`), prikazova `rekni(text,volby)` se stohy `role=status` a `aria-live=polite` (`preview/povel.js:1173-1202`). Priklady vet: `No such screen`, `This screen failed to draw`, `Back online`, `No signal, changes wait for the database` (`preview/app.js:1049`, `preview/app.js:1182`, `preview/app.js:2476-2477`).
- V kodu neni volani systemoveho `Notification`, neni `PushManager`, neni Supabase channel ani `subscribe`. Shoda: retezec `Notifications` je jen `aria-label` regionu a stohu (`preview/knihovna.html:3608`, `preview/povel.js:1017`).
- Zvuk je volitelny a defaultne vypnuty, haptika bezi vzdy (`preview/zvuk.js:1-17`). Zvuk se sklada z oscilatoru, nic se nestahuje. Vibrace je `navigator.vibrate` za strazi (`preview/zvuk.js:204-205`).
- Sitove udalosti: `online` a `offline` prepisuji stav a hlasi vetu (`preview/app.js:2474-2477`), sklad ma vlastni `online` tik (`preview/sklad.js:1708`). Vterinova smycka obrazovky je `tik(el)` z kontraktu modulu.
- Stav sync pro Settings pocita `preview/sync.js:118-135`, rucni kolo `ted()` (`preview/sync.js:240-319`), prekresleni po 5 s jen pri zmene (`preview/sync.js:336-348`).
- Cizi snímky `tym` a `nalezy` se jen ctou (`preview/sklad.js:90-91`). GitHub token nikdy do `db` (`preview/sklad.js:85-89`, `preview/data.js:196-201`). Relace uctu je jedna na pristroj (`preview/ucet.js:90-94`).

### 1.6 Offline a chybove hranice

- Od vlny 13 obsah na disk nesmi. Cte se naposledy stara kopie a maze se, dale drzi data jen pamet okna (`preview/data.js:654-690`). `uloz()` pise jen zarizeni (`preview/data.js:1587-1602`).
- Bez site plati: fronta se plni, nic se neposila, nic se nehlasi jako chyba u neprihlaseneho (`preview/sklad.js:192-196`, zavory `preview/sklad.js:1083`, `preview/sklad.js:1336`, `preview/sklad.js:1697`). Neprihlaseny pristroj je legitimni stav.
- Rozlisuje se `nedosahl jsem` proti `server me odmitl` (`preview/ucet.js:45-51`, `preview/sklad.js:883-887`). Sitova chyba nese `.sit=true` (`preview/sklad.js:875-881`), serverova veta vznikne z `vetaZeStavu` (`preview/sklad.js:958-965`). Serverova hlaska se neopisuje, do konzole jde cela (`preview/sklad.js:1166-1175`, pravidlo `preview/ucet.js:52-64`).
- Sit jen pres `http` a `https` (`preview/sklad.js:853-858`). Ze `file:` a z vlastniho schematu se na Supabase nesaha. V iOS obalu proto chybi fetch dvou JSON a Team zustane prazdny (`ios/Papayai/README.md:178-188`). Mail odkaz na vlastni schema nedosahne (`preview/ucet.js:26-32`, `ios/Papayai/README.md:266-276`).
- Brana prihlaseni je `BRANA=false` (`preview/app.js:3613`). Dokud se neprepne, prvni pohled nevnucuje login (`preview/app.js:3617-3622`). Prepnuti ceka na jeden prihlaseny zapis na ostrém serveru (`preview/sklad.js:215-221`, `preview/app.js:3590-3604`).
- Chyba modulu polozi jen obrazovku, ne appku (`preview/app.js:1158-1184`). Lhuta dotazu je 20 s, pak abort (`preview/sklad.js:898-920`).
- Zamek a zakryt: zamek je brana, ne bezpecnost (`preview/app.js:3653-3663`), zakryt ceka nejvys 2,2 s jen pri relaci a signálu (`preview/app.js:3697-3705`).

## 2. Co je platformne neutralni a co je uveznené v UI

### 2.1 Neutralni jadro, ktere muze nativni klient prevzit beze zmen logiky

- Datove funkce v `preview/data.js`: dotazy a vypocty (`penize` `preview/data.js:2645`, `kFakturaci` `preview/data.js:2625`, `obratRok` `preview/data.js:2704`, `odtok` `preview/data.js:3578`), formaty (`cislo` `preview/data.js:2400`, `datum` `preview/data.js:2426`, `datumKratce` `preview/data.js:2435`, `kusy` `preview/data.js:2451`), migrace, osivo, `FIREMNI`, `KOLEKCE_NAHORU`, `SLOUPCE_NAHORU`.
- Pravidlo z kodu: cisla se pocitaji v `data.js`, obrazovka je jen kresli. Priklad normalizace profilu klienta zustava v datech prave proto (`preview/data.js:2508-2534`).
- Prevod a sit v `preview/sklad.js`: `PREVOD`, `firmaNahoru` (`preview/sklad.js:711-742`), `firmaDolu` (`preview/sklad.js:747-774`), `profilNahoru` (`preview/sklad.js:808-822`), `profilyDolu` (`preview/sklad.js:828-847`), poradi a konflikty.
- Auth v `preview/ucet.js`: trezor, prihlaseni mailem a heslem, obnova relace, preklad prezdivky, cteni tokenu z fragmentu. Verejny klic v souboru je zamer (`preview/ucet.js:34-39`).

### 2.2 Uveznené v UI, nativni klient to musi znovu oddelit

- Duplicitni vypocty v modulech: `kFakturaci` v `preview/moduly/97-pravidla.js:307` proti `preview/data.js:2625`; `odtokStrom` v `preview/moduly/98-bydleni.js:301` proti `odtok` v `preview/data.js:3578`; `runway` v `preview/moduly/08-prehled.js:119` proti `runwaySlovem` v `preview/moduly/85-scenarios.js:840`; `penizeReportu` v `preview/moduly/75-report.js:799` proti `penize` v `preview/data.js:2645`; `runwayPodHranou` v `preview/moduly/97-pravidla.js:419`.
- Formatovani v kresleni: lokalni `kc()` obalky v modulech (`preview/moduly/90-radar.js:211`, `preview/moduly/60-vyhled.js:223`, `preview/moduly/20-penize.js:222`, `preview/moduly/40-obchod.js:330`, `preview/moduly/80-revize.js:217`, `preview/moduly/08-prehled.js:166`). Nativni klient potrebuje jeden format men, datumu a mnozneho cisla, ne opis v kazdem view.
- Cteni trasy z DOM a retezce: moduly parsuji `location.hash`, ram prepisuje vety o gestech pro stul (`preview/app.js:590-635`). To je webova navigace, ne datovy kontrakt.
- Stav filtru `ja` proti `vsichni` je jen v pameti okna (`preview/data.js:526-543`). Po restartu se neobnovi.
- Zavislost na CSS a DOM pro logiku: mereni preteceni, masky hran, Lenis jen nad 900 body (`preview/app.js:140-216`). Pro iOS je to irelevantni, ale rozlisit se musi obsah proti efektu.

## 3. Mezery: co backend neumi a nativni klient by potreboval

Jen vyctene z kodu, bez navrhu novych API.

- Konflikty jsou posledni zapis vyhrava po celem radku, ne po polich (`preview/sklad.js:162-183`). Dva pristroje a dve pole v jednom zaznamu ztrati jednu zmenu. `firma` je jeden radek, takze pozdejsi zapis prepise i nedotcene klice. Slouceni po polich v kodu neni.
- Stara fronta po tydnu bez signalu vyhraje, protoze `zmeneno` dava server az pri zapisu (`preview/sklad.js:171-173`). Casova znacka neznamena stari editace.
- Fakturovat bez signalu prihlaseny pristroj neumi (`preview/sklad.js:185-189`, `preview/sklad.js:1632-1652`, `preview/data.js:6037-6049`). Cislo zalezi na RPC a sekvenci.
- `aktivity` jsou do spusteni migrace 0012 jen lokalne a v zaloze (`preview/data.js:1695-1701`). Pole `web` a `stitky` u klienta jdou do te doby jen pres `data` jsonb (`preview/sklad.js:332-340`).
- Tri kolekce nemaji sloupce: `nabidky`, `naklady`, `rozhodnuti` nesou jen `id` plus `data` jsonb (`preview/sklad.js:537-563`). `schuzky` a `sekvence` maji sloupce jen pro dotazovane (`preview/sklad.js:584-631`).
- Tvarove dluhy: `zakazky.checklist` je retezec proti jsonb vychozimu (`preview/sklad.js:410-413`); `nastaveni.cenik` proti sloupci `cenik` (`preview/sklad.js:66-70`); `limitDPHihned` je castka, sloupec je boolean, hodnota jde do `firma.data` (`preview/sklad.js:116-124`); ukol ma v appce boolean a sloupec `hotovo` je datum, boolean zije ve `splneno` (`preview/data.js:1720-1724`).
- Tabulky `tym` a `nalezy` appka jen cte, nikdy nepise (`preview/sklad.js:90-91`). Zapis maji jine klice a RLS to vynucuje.
- Profil jde nahoru jen prihlaseny radek a jen pri shode `ja` s databazi, jinak mlci (`preview/sklad.js:143-160`, `preview/sklad.js:808-822`). Bez stazeneho profilu fronta ceka (`preview/sklad.js:1122-1128`).
- Neni realtime. Zmeny chodi pulsem 3 s pro odeslani a 5 min pro stazeni (`preview/sklad.js:240-256`). Zadny kanal ani subscription v kodu neni.
- Neni push. Jsou jen in-app hlasky a zvuk. Zadny systemovy kanal pro terminy, sliby a follow up v kodu neni.
- Nejsou prilohy. Zadna tabulka ani storage cesta pro soubory v migracich a skladu neni. Vyvoz je jen blob download na 3 mistech a `window.open` na 7 mistech, coz v obalu resi delegati (`ios/Papayai/README.md:121-154`). Tisk pres `window.print` v obalu nejspis nic neudela a overen neni.
- Offline od vlny 13 neni plny. Zmena v nezavrene karte zije, po zavreni bez signalu je pryc (`preview/data.js:654-690`). Fronta a `_sklad` ziji v datech v pameti, trvala kopie po restartu neni, proto kazdy start zacina stazenim (`preview/sklad.js:1670-1688`).
- Jedna relace na pristroj, ne na cloveka (`preview/ucet.js:90-94`). `nastaveni.ja` je kdo u pristroje sedi, ne kdo je prihlaseny (`preview/sklad.js:143-154`). Prepnuti medailonu bez odhlaseni nese riziko spatneho profilu.
- LAutomation je jen cteni cizich tabulek pres SELECT (`preview/data.js:2330-2349`). Pripojeni stoji v Settings a do dat appky nepatri. CORS pro puvod `papayai://` **prosel, změřeno 25. září 2026 na simulátoru** (`ios/Papayai/README.md:259-267`); CORS cizích projektů je jejich nastavení a zůstává otevřený bod.
- V obalu zustane Team prazdny, protoze ctecka mimo `http` a `https` nic nepozada (`ios/Papayai/README.md:178-189`); to je jediné čtení mimo http/https, které zůstalo záměrně zavřené, protože soubor v balíčku není. Potvrzeni uctu a obnova hesla odkazem se do obalu nedostanou (`ios/Papayai/README.md:281-291`).
- Nativni design balicek `EtalonUI` je jen vzhled bez datove vrstvy, cile iOS 18, bez buildu na Linuxu (`ios/README.md:1-31`). Chybi pisma, logo, shadery, panel, zbytek katalogu, haptika a testy (`ios/README.md:33-49`).
- ~~Chybi jedno mereni prihlasenym zapisem na ostrem serveru, proto je `BRANA` stale `false`.~~ **`BRANA = true` a závora sítě opravena a změřena 25. září 2026**: auth server odpověděl z `papayai://local` na simulátoru. Zápis přihlášeným účtem na ostrový server zůstává neověřený, to je bod pro Davida.

## 4. Konkretni odkazy soubor:radek

- Router: `preview/app.js:1041`, `preview/app.js:1126`, `preview/app.js:3666`, `preview/app.js:1010`, `preview/app.js:108`, `preview/app.js:1042`, `preview/app.js:1158`
- Moduly: `preview/data.js:2208`, `preview/app.js:13`
- Data: `preview/data.js:82`, `preview/data.js:43`, `preview/data.js:181`, `preview/data.js:131`, `preview/data.js:203`, `preview/data.js:1805`, `preview/data.js:696`
- Sync tvar: `preview/data.js:1683`, `preview/data.js:1695`, `preview/data.js:1725`, `preview/data.js:1610`, `preview/data.js:1625`, `preview/data.js:1883`, `preview/data.js:1930`, `preview/data.js:2069`, `preview/data.js:2101`
- Tvary radku: `preview/sklad.js:341`, `preview/sklad.js:355`, `preview/sklad.js:634`, `preview/sklad.js:711`, `preview/sklad.js:747`, `preview/sklad.js:808`, `preview/sklad.js:828`
- Id a cisla: `preview/data.js:5853`, `preview/data.js:5860`, `preview/data.js:6014`, `preview/data.js:6042`
- RPC: `supabase/migrations/0003_doplnky.sql:185`, `supabase/migrations/0009_business_cisla.sql:54`, `supabase/migrations/0009_business_cisla.sql:77`, `supabase/migrations/0002_prihlaseni.sql:91`, `supabase/migrations/0002_prihlaseni.sql:120`, `supabase/migrations/0006_smazani_uctu.sql:77`, `preview/sklad.js:1632`, `preview/sklad.js:1640`
- PostgREST: `preview/sklad.js:888`, `preview/sklad.js:925`, `preview/sklad.js:1010`, `preview/sklad.js:1021`, `preview/sklad.js:1192`, `preview/sklad.js:1404`, `preview/sklad.js:1092`, `preview/sklad.js:1365`, `preview/sklad.js:1392`, `preview/sklad.js:1430`
- Server: `supabase/migrations/0001_zaklad.sql:59`, `supabase/migrations/0001_zaklad.sql:86`, `supabase/migrations/0001_zaklad.sql:104`, `supabase/migrations/0001_zaklad.sql:124`, `supabase/migrations/0001_zaklad.sql:141`, `supabase/migrations/0001_zaklad.sql:167`, `supabase/migrations/0001_zaklad.sql:165`
- Udalosti: `preview/data.js:1610`, `preview/povel.js:1173`, `preview/app.js:1254`, `preview/zvuk.js:1`, `preview/zvuk.js:204`, `preview/app.js:2474`, `preview/sync.js:118`
- Offline a chyby: `preview/data.js:654`, `preview/data.js:1587`, `preview/sklad.js:192`, `preview/sklad.js:875`, `preview/sklad.js:958`, `preview/app.js:3613`, `preview/sklad.js:853`
- UI dluh: `preview/moduly/97-pravidla.js:307`, `preview/moduly/98-bydleni.js:301`, `preview/moduly/08-prehled.js:119`, `preview/moduly/85-scenarios.js:840`, `preview/moduly/75-report.js:799`, `preview/moduly/20-penize.js:222`
- iOS obal: `ios/README.md:1`, `ios/Papayai/README.md:3`, `ios/Papayai/README.md:121`, `ios/Papayai/README.md:178`, `ios/Papayai/README.md:266`, `ios/Papayai/README.md:278`
