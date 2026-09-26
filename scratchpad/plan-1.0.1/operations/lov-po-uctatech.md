# Lov po uctatech (LI-08, B2)

Vlastni prace: nova migrace, `lihunt/beh.js`, `supabase/functions/li-discovery/index.ts`,
nova zkouska `supabase/tests/li-hunt-po-uctatech.cjs` a tenhle report. Jine soubory
se nemenily, nebyly potrebne zmeny v cizim souboru pro pruchodnost a zadny
`git` prikaz se nespustil.

## Soubory a proc

| Soubor | Proc jednou veta |
| --- | --- |
| `supabase/migrations/20260926190000_li_hunt_po_uctatech.sql` (novy, 330 radku) | Klicem stavu Lovu prestava byt `id boolean`, klicem je `account`; stav jednoho radku se presne jednou presune na ucet z `hunt_account` a per-ucet sprevneni `hunt_enabled` nahradi globalni branu jednoho uctu. |
| `lihunt/beh.js:172-176, 180-184, 196-213` | Tri cteni `li_hunt_state` nesou `account=eq.<ucet>`, kontrola lease cte `hunt_enabled` sveho uctu a `assertAllowed` prestala porovnavat globalni `hunt_account`. |
| `supabase/functions/li-discovery/index.ts:95-134` | Zadani vlastnika lovi jeho vlastni spustitelny ucet, planovac smi poprosit nekolik uctu a kazdy se rezervuje, bezi a ukoncuje samostatne; termin 145 s (`controller.abort()`) zustal a smycka ho respektuje. |
| `supabase/tests/li-hunt-po-uctatech.cjs` (novy) | 90 statickych tvrzeni nad textem migrace a starsi migrace, 15 behavioralnich nad `proved()` se tremy ucty, 13 zmutovanych kopii v docasnem adresari. |
| `scratchpad/plan-1.0.1/operations/lov-po-uctatech.md` (novy) | Tento report. |

## Prikazy a exit kody

| Prikaz | Exit | Co vyslo |
| --- | --- | --- |
| `node supabase/tests/li-hunt-po-uctatech.cjs` | 0 | `90 statickych tvrzeni ... 15 behavioralnich ... Klient precetl stav 4x, veskere cteni neslo ucet A, zapsal 1 radek spotreby a zadny radek cizi uctu. Celkem 516 kontrol, z toho 13 zmutovanych kopii` |
| `node supabase/tests/li-hunt-po-uctatech.cjs /tmp/.../mut1.sql` (filtr na ucet zmyvan) | 1 | `claim rika, ze bez vlastniho zapnuteho radku se nebezi` |
| `node supabase/tests/li-hunt-po-uctatech.cjs /tmp/.../mut2.sql` (revoke+grant smazany) | 1 | `kazda prepisana funkce ma vlastni radek revoke: 5` |
| `node supabase/tests/li-hunt-po-uctatech.cjs /tmp/.../mut3.sql` (vlastnictvi uctu smazano) | 1 | `claim si porad drzi vlastnictvi uctu pod zamkem` |
| `node supabase/functions/li-discovery/auth-test.cjs` | 0 | `Discovery backend authorization and dispatch tests passed` |
| `node lihunt/nasucho.js` | 0 | `NASUCHO 48 z 48 kontrol proslo.` |
| `node prime/testy.js lihunt` | 0 | `Lihunt sada: 13 z 13 souboru proslo.` |
| `grep -n "li_hunt_state" lihunt/beh.js supabase/migrations/20260926190000_li_hunt_po_uctatech.sql` | 0 | 32 nalezenu; viz niize |

Zmutovane kopie lezely v `mktemp -d`, ne v repu, a po testu se adresar smazal
(`li-hunt-po-uctatech.cjs:380-390`). V repu zadna mutace nezustala.

## Cisla pro akceptaci 1 az 4

### 1. Tri ucty, tri uzivatele, zadna sdilena rezervace

Pamatovy klient v zkouce drzi tri stavy (`li-hunt-po-uctatech.cjs:298-320`):
`ucet-b` ma zivou rezervaci `cizi-lease` na hodinu dopredu, `ucet-c` ma
`status='failed'` s `last_finished_at` pred minutou, `ucet-a` je `idle` s
`run_number=7`. Po `proved(client,'ucet-a')`:

* stav preceten **4x**, vsechny cteni nesly `account=eq.ucet-a`, **0** cteni bez uctu;
* `ucet-a` skoncil `done`, `run_number` 7 -> **8**;
* `ucet-b` si ponechal `run_token='cizi-lease'` a `run_number=1` (nesahl ho beh jineho uctu);
* `ucet-c` zustal `failed`, `run_number=1`;
* `li_search_usage`: **1 radek**, `account='ucet-a'`, `credits=10`; po pokusu o `ucet-b` a `ucet-c` porad **1 radek**.

Obracene: `proved(client,'ucet-b')` i `proved(client,'ucet-c')` vraci
`skipped` (vlastni rezervace, vlastni utlum po neuspechu) a nespali ani jeden kredit.
A utlum uctu A nededi `ucet-b`: ve scenari 4 (`li-hunt-po-uctatech.cjs:336-350`) A
preskoci, B dobehl a jediny radek spotreby ma `account='ucet-b'`.

Protivaha bez filtru (`li-hunt-po-uctatech.cjs:327-334`): klient, ktery filtr
zanedba, vrati behu A cizi rezervaci B a beh musi spadnout na
`Hunt lease expired; stopped before another request`. Filtr na ucet v dotazu
tedy nese prumerne rozhodnuti, ne je jen kosmetika.

Spolecny rozpoct: `li_search_usage` ma sloupec `account` (`0015_li_schema.sql:262-268`)
a Lov do nej pise jen `{account,source,month,credits}` (`lihunt/beh.js:216`), coz
zunchava. Mesicni strop se v databazi nevynucuje (klic `linkedin_search_monthly`
je jen seed v `0015_li_schema.sql:296` a nikde se necita; `lihunt/kontrola.js:2-5`
to pise doslova), takze neni co delit: delit by se dalo jen radky, a ty nesou
ucet. To je mereni, ne odhad.

### 2. Stary stav zustava na tom uctu, kterym ukazoval

`hunt_account` z `20260919120000:353` je jediny zdroj, ze ktereho migrace bere
ucet, a zapisuje ho do sloupce `account` (`migrace:125-128`). Zkoucka overuje,
ze migrace **nepise do zadneho sloupce stavu behu**: mimo tela funkci pise jen
`account` a `hunt_enabled`, vlozeny radek ma sloupce `id, account, hunt_enabled`
(`li-hunt-po-uctatech.cjs:120-131`). Tvrzeni `last_success_at`, `status`,
`last_finished_at`, `last_started_at`, `run_number`, `run_token`,
`lease_expires_at`, `detail` a `requested_at` se v migraci nevyskytuji v zadnem
`set` nad stavem. `run_number` tak zustava na stejnym radku, kde byl, takze
kursor davky nepocina znovu.

Zapnuty zustava ucet, ktery uz behal, i kdyby nastaveni ukazovalo jinam
(`migrace:140-142`, `hunt_enabled=false and account is not null and
(run_number>0 or last_started_at is not null)`), a nikdy jiny: default sloupce je
`false` (`migrace:103`) a zmutovana kopie s `default true` pada.

### 3. Zadne funkce pro public nebo anon

`migrace:319-328` ma **6** radku `revoke` (po jednom na kazdou prepsanou funkci)
a **4** `grant`; zadny grant neni pro `public` ani `anon`, zadny neni na tabulce.
`li_claim_hunt` a `li_finish_hunt` maji revoke od `public,anon,authenticated,
service_role` a **zadny grant**: jedina cesta je `li_backend_hunt`, ktery je
jen pro `service_role` (`20260919210000:43-45`) a bere vlastnika z
`li_accounts.owner_user_id` (`:19-21`). Vlastnictvi si drzi kazda zbyvajici
prepsana funkce (`auth.uid()` ve 4 z 6, `li_discovery_tick` zadnou identitu
nema, protoze bezi jen pro `service_role`). Zmutene kopie bez revoke/grantu
pada s `kazda prepisana funkce ma vlastni radek revoke: 5` a kopie s grantem pro
`authenticated` na `li_claim_hunt` pada take.

### 4. Kazde cteni a zapis stavu nese ucet

`grep -n "li_hunt_state"` na obou souborech: v `lihunt/beh.js` tri vsechny
dotazy (`beh.js:176, 184, 203`) maji `&account=eq.` vcetne pocatecniho
cteni, ktere rozhoduje o `skipped` (`:176-178`), cursoru behu (`:184`) a
kontroly lease (`:203`). V migraci jsou radky, ktere stav opravdu meni, vsem
s `account` ve filtru nebo v seznamu sloupcu: `125-128` (`h.account is null`),
`130-133` (`h.account=s.value`), `140-142` (`h.account is not null`),
`148-152` (`insert ... (id,account,hunt_enabled)` a `on conflict (account)`),
`169/178/184-185` (claim), `198/201-203` (finish), `221/225/229` (request),
`268-269` (prepinac), `284` (tajemstvi), `301-302` (planovac). Zbyvajici
zmeny jsou DDL (`drop constraint` na puvodnim booleanovem klici, `unique index`
na `account`, FK na `account`), `comment on column` a deklarace typu
`declare h public.li_hunt_state`, ty zadny radek nepiserou. Zkoucka to
vynucuje nad kazdym DML prikazem nad tabulkou (`li-hunt-po-uctatech.cjs:133-137`)
a zmutena kopie bez `where account=account_key for update` pada.

## Rozhodnuti, ktera stoji za zaznamem

* **Radek stavu je povoleni.** `hunt_enabled` zije na stejnem radku, ktery
  drzi rezervaci, takze neexistuje stav, ktery existuje, ale nelovit. Stejny
  vypinac v UI (`li_set_outreach_mode`, `96b-automation-management.js:66`) zapise
  `hunt_enabled` pro ten ucet, kterym se prepina. Bez toho by povysledni lov
  nejde zapnout z UI vubec.
* **`hunt_account` zustava, ale neni branou.** UI ho stale zobrazuje a zapisuje
  (`20260921143000:24`), takze se v `li_set_outreach_mode` dale zapisuje. Lov ho
  uz necte; misto nej je vlastnictvi + `hunt_enabled`. Migrace ho pouzije jen
  jednou, aby vedela, komu patri stav.
* **`on delete set null` -> `on delete cascade` na cizi sloupec** (`migrace:119-121`).
  Pri `set null` by po smazani uctu zustal radek bez uctu a po znovuvytvoreni
  stejneho id by se lov rozjel bez rozhodnuti cloveka.
* **`hunt_enabled` se v klientovi porovnava jen na `false`** (`beh.js:204`).
  V databazi je sloupec vzdy pritomny, takze je to `=== true`; ale dva stavajici
  rozpoctove testy (`lihunt/recurring-test.cjs:11`, `lihunt/pipeline-test.cjs:14`)
  stav vraci bez toho sloupce a strictni porovnani by je rozbilo. Soubory jsou
  cizi, takze je to pozadano nize, ne opraveno tady.
* **`li_discovery_config_status` se prepisuje, `li_configure_discovery` ne**
  (`migrace:274-291`). Tajemstva jsou jedna na cely Lov, takze sprava patri
  vlastnikovi libovolneho zapnuteho uctu. Volajici si novou kontrolu prebere
  bez zmeny, takze je prepisovana jedna funkce misto dvou.
* **Planovac se nezepta, kdyz neni co bezet** (`migrace:301-302`). Bezi po peti
  minutach; bez podminky by kazdych pet minut vzbudil Edge funkci, ktera ma
  prazdny seznam.
* **Cteni stavu z tabulky zostava na urovni allowlistu** a migrace zmenu
  zamerne nedela. Dnes takhle vidi vsechny povoleni cleny vsechny ucty
  (`cte_li_accounts`, `0017_li_rls.sql`), takze zuzeni by stav schovalo, ale
  nepribudlo by tim nic noveho; zapis je porad jen na strane serveru
  (`20260919120000:350-351`). Zmena RLS by byla skryta zmena, ktera neni v
  zadani.
* **Rezervace bez odkladu v peti uctech.** Vice uctu bezi postupne, ne
  soubehne: jeden Edge invocation ma 145 s a kazdy potrebuje vlastni
  rezervaci, jinak by se o sebe hadaly. Po vyprseni terminu smycka zastavi pred
  dalsim uctem, takze nerezerervovany ucet zustava `idle` a nezustane viset
  cizi lease (`index.ts:117-133`).
* **Radek bez uctu se nemaze.** Kdyz `hunt_account` ukazuje na prazdnou
  hodnotu (tak to je seeded, `20260919120000:353`), puvodni jediny radek zustane
  bez uctu a nikdo ho neprecte. To je stejne chovani jako dnes: prazdne
  `hunt_account` uz dnes neproslo v `li_claim_hunt`, takze se nestalo nic
  noveho. Mazat radek se nesmi, to by znicilo jeho `last_success_at`.

## Co zustalo neoverene a proc

* **Zadna databaze.** Migrace neni aplikovana. Vsechno o schematu je overene
  ctenim textu a pamatovym klientem v `lihunt/beh.js`, ne cistem PostgreSQL.
  Konkretne neovereno: `on conflict (account) where account is not null do
  nothing` s castocnym unikatnim indexem, `for update` na radku vybranem
  pustou `select ... into`, `not found` po `select * into h` a kazda z peti
  `security definer` funkce pri realnem pramu pravnici. Rucne spustit v izolovane
  databazi (PGlite nebo stalej Supabase) je jediny zpusob, jak to potvrdit bez
  produkce.
* **Zadna produkce, zadne provider volani.** Nic nebylo nasazeno, `li_discovery`
  ani Serper/Places/NVIDIA nebyly zavolany. `li_hunt_state` v produkci ma stale
  jeden radok a prvni spusteni migrace je az popiste.
* **PGlite zkousky z `LI-14` nespusteny** (`supabase/tests/li-worker-contract.cjs`,
  `li-backend-discovery.cjs`, `li-backend-secrets.cjs`); zavislost v repu neni.
  Tyhle tri maji fixni seznam souboru a **novou migraci v nem neni**, takze
  stale overuji puvodni jedno-uctovou smlouvu a nespadly. Po instalaci PGlite je
  potreba je rozsirit, jinak budou overovat jen historii.
* **Realny prusvit od `controller.abort()` pri vice uctech** overen jen ctenim
  kodu. Test nespousti Deno.
* **Zda UI ukaze stav spravneho uctu.** Viz nize.

## Zadani o soubory mimo vlastni seznam

1. `preview/moduly/96b-automation-management.js:145` a z toho generovany
   `index.html:67764` ctou `li_hunt_state?select=...&limit=1` bez filtru na
   ucet. Po migraci vrati tabulka vic radku a UI ukaze stav prvniho uctu, ktery
   prijde. Neni to chyba, ale neni to ani spravne zobrazeni. Prosba: doplnit
   `&account=eq.<vybrany ucet>` (nebo `&order=account.asc&limit=1`, coz alespon
   bude deterministicke). Soubory jsou vlastni Jine drahy, `preview/build.py`
   se nemenil.
2. `supabase/functions/li-discovery/README.md:73` a `:178` popisuji
   `li_hunt_state` jako jediny radek a davaji vypis
   `from public.li_hunt_state where id`. Po migraci to neplati. Prosba:
   prepisat na `where account='<ucet>'` a zminknout `hunt_enabled`.
3. `supabase/tests/README.md:43-49` rika "Shared hunting requires
   `li_settings.hunt_account`" a "The UI can read the singleton
   `li_hunt_state`". Po migraci neplati. Prosba: prepisat.
4. `docs/linkedin-discovery-verification.md:58-64` popisuje jedinou rezervaci
   a rika, ze delit by se nemela. Po migraci je deleni reseni. Prosba:
   aktualizovat a doplnit, ze klicem je `hunt_enabled` na radku uctu.
5. `lihunt/recurring-test.cjs:11` a `lihunt/pipeline-test.cjs:14` stav Lovu
   vraci bez sloupce `hunt_enabled`. `lihunt/beh.js:204` proto porovnava
   `hunt_enabled === false` misto `!== true`. Prosba: pridat
   `hunt_enabled:true` do obou stavovych objektu; pak lze zpresnit porovnani na
   `state[0]?.hunt_enabled!==true`.
6. `prime/brany.js`: novou zkousku `supabase/tests/li-hunt-po-uctatech.cjs`
   neregistruje. Nema zadnou vlastni radku, protoze bezi na Node bez PGlite a
   nepotrebuje server, ale `LI-14` ukazuje, ze vsechno v `supabase/tests/`
   musi byt v manifestu, jinak se nikdy nespusti. Prosba: pridat vedle
   `li-job-requeue` (`prime/brany.js:102`) radku
   `node supabase/tests/li-hunt-po-uctatech.cjs` pod klicem treba
   `li-hunt-uctech`.
7. `tasks/todo.md:1447` (`LI-08`) a `tasks/plan.md:602` (`B2`) tvrdi, ze Lov bezi
   pro jeden ucet ze tri. Po migraci to v produkci jeste neplati, protoze
   migrace neni aplikovana, ale zaznam o stavu ma odpovidat: zapsat, ze zdrojova
   oprava je hotova a neaplikovana. Tyhle dokumenty jsou vlastni Jine drahy.
