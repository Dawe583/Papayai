# Lead na zakázku, atomicky a deduplikovaně (DAT-04, B1)

## Soubory změněné

| Soubor | Proč |
| --- | --- |
| `supabase/migrations/20260926200000_lead_na_zakazku.sql` (nový, 212 řádků) | Jedna funkce `public.li_lead_to_job(lead_key text, request_key text)`, tabulka vazby `public.zakazky_leady` se dvěma unikatními podmínkami a sekvence `public.cislo_zakazky`. Zakázka a vazba vzniknou v jedné transakci. |
| `preview/moduly/96-lautomation.js` (+84/−1) | Tlačítko `Make it a job` na místním leadu, cesta `leadToJob()`/`udelejZakazku()`: klíč po kliknutí, `sklad.srovnej` → RPC → `sklad.stahni`, serverova hláška na obrazovku, žádný zápis do dat před odpovědí. |
| `supabase/tests/lead-na-zakazku.cjs` (nový, 522 řádků) | 98 kontrol: struktura migrace, tvar cesty v UI, chování cesty ve VM, 16 zmutovaných kopií v tmp, které musejí spadnout. |
| `scratchpad/plan-1.0.1/operations/lead-na-zakazku.md` (nový) | Tento report. |

`preview/moduly/40-obchod.js` **nebyl změněn**, viz `ZADALO O TO` níže.

## Příkazy a návratové kódy

| Příkaz | Výstup |
| --- | --- |
| `node supabase/tests/lead-na-zakazku.cjs` | `Lead na zakazku: 48 kontrol v migraci, 21 v UI a obchodu, 29 v behu cesty a 16 zmenenych kopii, ktere musely spadnout. 98 checks passed.` exit 0 |
| `node preview/lautomation-nasucho.js` | `tests 29 / pass 29 / fail 0` exit 0 |
| `node preview/automation-ui-test.cjs` | `automation UI regressions passed` exit 0 |
| `node preview/automation-profile-ui-test.cjs` (sousední, čte tentýž soubor) | exit 0 |
| `grep -n "zakazka" preview/moduly/96-lautomation.js` | `3083: if (!body.zakazka_id) throw new Error('The server did not confirm the job. …')`, `3095: var cislo = r.cislo \|\| r.zakazka_id;` |
| `grep -n "request_key\|/rpc/li_lead_to_job" preview/moduly/96-lautomation.js` | `3072: window.fetch(auth.adresa() + '/rest/v1/rpc/li_lead_to_job', {`, `3074: body:JSON.stringify({lead_key:lead.id,request_key:key})` |

Volitelné dotazy byly bez zásahu: `git diff --numstat -- preview/moduly/96-lautomation.js` → `84 1`.

## Čísla, která dokazují přijetí

### 1. Stejný klíč, dvě volání, jedna zakázka

- Databázová polovina, z textu migrace: `where kluc = request_key` (`:164`) je před oběma INSERTy, obě rané větve vrací `jsonb_build_object('zakazka_id', z.id, …, 'already', true)` (dvakrat, počet kontrolovaný), a `insert into public.zakazky(` je v těle **jednou**.
- Unikátnost je v databázi, ne v UI: `lead_id text primary key` + `constraint zakazky_leady_kluc_uniq unique (kluc)`.
- Klientská polovina, spuštěná ve VM nad skutečným modulem: dva kliky v jednom okamžiku vracejí **tentýž objekt Promise** (`p1 === p2`), ven odešel **1 požadavek**, dvojnasobina serveru vytvořila **1 zakázku**; `delete jobKeys[lead.id]` nastane až po `if (!body.zakazka_id) throw`, takže potvrzený klíc zmizí.
- Zmutovaná kopie s injektovaným `D.zmen(function (db) { db.zakazky.push(…) })` padá na `cesta nezapisuje do dat pred odpovedi serveru`, exit 1 (ověřeno ručně v `/tmp`, viz níže).

### 2. Dva různé klíče, jeden lead, žádná duplicitní vazba

- `where lead_id = l.id` (`:177`) je před zápisem a vrací existující zakázku; `lead_id` je primary key, takže databáze duplicitní vazbu odmítne i při souběhu.
- UI si žádný záznam o vytvořených zakázkách nenechává: kontrola `!/D\.db\.zakazky/ && !/=\s*body\.zakazka_id/`; zmutovaná kopie, která si ho nechává, padá na `deduplikace neli v UI, jen v databazi`.
- Zámk na leadu (`for update`, `:144`) je před oběma hledáními, takže dva souběhy se nesminou ve větvi mezi kontrolou a zápisem; kontrola `lead se zamyka pred obema hledanimi`.

### 3. Chyba uvnitř transakce nechá prázdnou databázi

- Všech 8 `raise exception` je před prvním `insert into public.zakazky(`, oba INSERTy jsou v těle funkce (jedna implicitní transakce), uvnitř těla není žádné vlastní `begin`/`commit`/`rollback`.
- Předchozí tvar (parciální zápis) je v testu spuštěný a padá. Ruční důkaz, mimo repo:
  ```
  PAPAYAI_TEST_KOREN=$TMP/repo PAPAYAI_TEST_BEZ_KONTROL=1 node supabase/tests/lead-na-zakazku.cjs
  AssertionError [ERR_ASSERTION]: cesta nezapisuje do dat pred odpovedi serveru
  exit=1
  ```
- Ve VM má `D.zmen` zakázaný zápis a vrací `OPTIMISTICKY ZAPIS`; po odmítnutí serveru je `db.zakazky.length === 0` a `zmen === 0`, což je kontrolované dvakrát (odmítnutí i 200 bez id).

### 4. Cizí volající, `anon`

- `auth.uid()` + `public.je_nas()` na začátku; tři vlastnické kontroly jako **nepřetržený blok** `select … if not found then raise exception … end if;` (schránka přes `li_accounts.owner_user_id = auth.uid()`, firma musí existovat, cíl přes `li_targets.owner_user_id = auth.uid()`), všechny před zápisem.
- `revoke all … from public;` i `from anon;`, `grant execute … to authenticated;`, sekvence odnáta `public`, `anon` i `authenticated`.
- `public.zakazky_leady` má RLS zapnuté, jedinou `select` politiku na `owner_user_id = (select auth.uid())` a žádnou zápisovou: jediný zapis je funkce, která RLS obchází. Vlastníka řádku zakázky neplníme podruhé (spouštěč `public.dopln_vlastnika()` z `20260926180000`), což je kontrolované.
- Negativní kontroly proti kopii: smazání kontroly schránky spadne na `kontrola vlastnictvi schranky je kontrola, ne jen dotaz` (dotaz bez `raise` by prokazoval nic), smazání `revoke … from anon` spadne na `funkce je odnata public i anon`, zrušení `search_path=pg_catalog` spadne na kontrolu signatury funkce, zrušení `primary key` na `jeden lead ma jednu zakazku`.

### 5. UI mluví pravdu

- `!response.ok` → `throw new Error(body.message.slice(0,300))`, tedy hláška serveru jde na obrazovku; ve VM se na `rekni` objevilo `Only the owner of the sending account of this lead can turn it into a job.`
- 200 bez `zakazka_id` není úspěch: hláška `The server did not confirm the job. Refresh before trying again.` a žádné `stahni`.
- První `rekni(` v `udelejZakazku` je až za `leadToJob(lead)`; mutace, která hlásí úspěch před odpovědí, padá právě na tuto kontrolu.
- V té cestě není ani jedno `D.zmen(`, ani `db.zakazky`, ani uložené id zakázky.

## Co zůstává neověřené a proč

- **Migrace není spuštěná.** Není zde žádná databáze a `@electric-sql/pglite` je blokovaný (`LI-14`), takže je ověřen text a DDL, ne běh. Konkrétně neověřeno: že `gen_random_uuid()` a `to_char` jsou vidět při `search_path=pg_catalog`, že trigger `dopln_vlastnika` na `zakazky` skutečně doplní `owner_user_id` v bezpečnostní funkci, a že `'"web"'::jsonb` projde (kontrola textu tuto past hlídá, ale běh ne).
- **Souběh dvou transakcí.** Zámek na leadu řeší souběh v READ COMMITTED, ale PGlite i reálná databáze to tady nespustí; multi-connection test na staging databázi zůstává otevřený, stejně jako u `supabase/tests/README.md:20-22`.
- **Žádný skutečný LAutomation/Supabase call.** Dvojnasobina serveru ve VM zná jen tu jednu vlastnost, kterou migrace slibuje (klík, který už odpověděl, vrátí tutéž zakázku). Zbytek serverové poloviny dokazuje text migrace.
- **`ui02-ack` a `ui02-vazby` jsou buildované brány.** Běží proti `index.html`, který se přebudovává až po všech krocích; spouští je root po rebuildu. Nové tlačítko v seznamu místních leadů v nich zatím není.
- **Zapadnutí nového tlačítka do řádku.** Řádek leadu v `mujSeznam` dostává jedno další tlačítko vedle štítku stavu. Změřeno to nemohu bez prohlížečové brány a `.css` není v mém zápisovém listu; `preview/build.py` ani `preview/kompozice.js` jsem nespouštěl (zámek buildu je u roota).
- **Úspěšná migrace v reálném projektu** a přidání `zakazky_leady` do `KOLEKCE_NAHORU` v `preview/data.js:1570-1585`. Záměrně nepočítám s tím: vazba je dnes write-only z pohledu UI, čte se jen přes RLS politiku, a přidání do synchronizace by znamenalo, že klient posílá cizí serverem vytvořený záznam zpět, což by deduplikaci oslabilo. Pokud root chce vazbu na obrazovce, je to samostatné rozhodnutí.

## ZADALO O TO

`preview/moduly/40-obchod.js` jsem nechal být, protože v zadaní stojí „40-obchod.js už má ack vzor pro běžnou zakázku, znovu použij ho“. Ack vzor tam **není** a nebyl tam nikdy: `grep -n "Promise\|\.then(\|async \|await "` v `40-obchod.js` dává jen `priPrichodu` (`:161-167`) a `P.sled(kroky).then(zapis)` u odškrtávání slibu (`:3151`). Běžná zakázka se tam nezapisuje vůbec — `mistniUkonKarty('mistniNova', …)` (`:1431-1438`) a `zakazkaZNabidky()` (`:2369-2382`) otevírají `Etalon.formular.novaZakazka`, tedy formulář. Skutečný ack vzor pro serverový zápis je `approveAndQueue()` v `96-lautomation.js:2991-3018` (srovnej → RPC → stahni, sdílený požadavek při dvojkliku, chyba jde do `rekni`) a ten jsem znovu použil místo vymýšlení druhého. Toto je doloženo kontrolami v testu: `obchod nema vlastni serverovou cestu, aby nebyly dve` a `obchod startuje zakazku jen formularem, ne zapisem do dat`.

Žádosti o soubory mimo můj seznam:

1. `prime/brany.js:105` — zaregistrovat bránu, jinak nová zkouška neběží v souboru:
   `{ klic: "lead-na-zakazku", prikaz: "node", argumenty: ["supabase/tests/lead-na-zakazku.cjs"], co: "source: text migrace lead na zakazku a cesta v 96-lautomation.js; padne, kdyz chybi klic poctatosti, unikatnost vazby, kontrola vlastnictvi pred zapisem, odneti anon, nebo kdyz UI zapise radek pred odpovedi serveru" },`
2. `index.html` a `nahled/index.html` — rebuild až po všech krocích; bez něj `ui02-ack` a `ui02-vazby` nové tlačítko nevidí. `preview/build.py` spouští root, já ne.
3. `supabase/migrations/20260926200000_lead_na_zakazku.sql` — nasadit na Supabase (dřív než klikne kdokoliv na `Make it a job`; bez migrace tlačítko vrátí `404` a UI to ukáže jako chybu, ne jako prázdné právo).
4. `tasks/todo.md:269` (DAT-04) — doplnit stav a odkaz na `20260926200000_lead_na_zakazku.sql` a `supabase/tests/lead-na-zakazku.cjs`; DAT-04 tím není hotový, hotová je jen větev lead → zakázka (inventář ostatních konverzí z §4.3 zůstává).
5. `docs/**` — volitelně zmínit `public.zakazky_leady` a `public.li_lead_to_job` v přehledu schématu, ať se o nich ví z jednoho místa; není to blokující.
