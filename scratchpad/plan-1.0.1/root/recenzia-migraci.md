# Recenze migrací 20260926190000 a 20260926200000

Nezávislá kontrola textu, klientů a testů. Žádná databáze zde není
(`@electric-sql/pglite` chybí, LI-14), takže **každé tvrzení o chodu SQL je
statické čtení proti starším migracím, ne pozorované chování**.

## Nález 1 — chyba: `li_lead_to_job` dává číslo, kterému appka nerozumí

`20260926200000_lead_na_zakazku.sql:99,183`

Sekvence začíná na 1 a číslo má tvar `ZAK 2026/001`, ale `zakazky.cislo` dnes
vydává klient — `preview/data.js:5784` (`parseInt(cislo)+1`, tedy `001`…) — a
hlavička migrace sama (`:93-97`) cituje 0009, která to prohlásila za důvod,
proč čísla dělá databáze. Tři rozjezdy. `parseInt('ZAK 2026/001',10)` je
`NaN`, takže `novaZakazka()` přestane číst existující čísla, `max` spadne na 0
a další klientská zakázka dostane znovu `001` — přesně duplicita, kterou
migrace slibuje odstranit; testy to nevidí, protože `96-lautomation.js` v VM
čísla nepočítá. Řazení v `data.js:2492`, `data.js:4857` a `40-obchod.js:1627`
je `cislo.localeCompare(...)`, kde `ZAK…` padne lexikograficky za všechna
čísla, takže nové zakázky skončí na konci seznamu. A chybí `setval` nad
poslední vydané číslo, který 0009 má (`:32-49`), takže `ZAK 2026/001` se může
vydat i po existující `001`. Nejmenší oprava: v `:183` vracet tvar, jaký dnes
vydává klient (`lpad(poradi,3,'0')`), nebo doplnit `setval` a řadit na číselnou
část jako `data.js:1220` (`split('/')[1]`) — precedent v repu je.

## Nález 2 — chyba: manuální „spusť Lov" tiše neudělá nic

`20260926190000:220-223` vs `supabase/functions/li-discovery/index.ts:100-111`

`li_request_hunt` vybere **první vlastněný účet, který má `hunt_enabled`**
(join na `li_hunt_state`, `order by a.id limit 1`). Edge funkce si pro
neschedulera bere `accounts.slice(0,1)` — **první vlastněný aktivní účet, bez
ohledu na `hunt_enabled`** (`index.ts:102` filtruje jen `owner_user_id`,
`active`, `smazano`). Dvě různá pravidla výběru: vlastní-li člověk dva účty a
zapnutý je až druhý, `li_request_hunt` označí `requested_at` na druhém, Edge
spustí `proved()` na prvním, `li_claim_hunt` vrátí `null` (nemá zapnutý řádek)
a Lov neudělá nic — zatímco UI hlásí „Papayai accepted discovery"
(`96b-automation-management.js:171`). Komentář `index.ts:109-110` („the same
one `li_request_hunt` marked") není pravdivý a nikdo to nehlídá: **grep ukazuje,
že žádný test v repu nečte `index.ts`.** Nejmenší oprava: filtrovat `accounts`
v `index.ts` stejným pravidlem jako databáze (dotaz na `li_hunt_state` pro
`hunt_enabled`), nebo nechat `li_request_hunt` vracet zvolené id.

## Nález 3 — chyba: opakování migrace Lovu znovu zapne, co člověk vypnul

`20260926190000:130-142`

Soubor se označuje za opakovatelný (`:9-10`), ale kroky 2 a 3 nejsou
podmíněné stavem, který „zhasne": krok 2 nemá žádnou podmínku na současnou
hodnotu a krok 3 má `hunt_enabled=false` — tedy přesně ten stav, do kterého se
dostanete, když Lov v UI vypnete. Scénář: Lov běží → člověk ho vypne
(`li_set_outreach_mode(ucet,false)`) → někdo migraci pustí znovu, protože „je
to doplněk, dá se pustit znovu" → Lov se sám zase zapne proti vůli člověka.
Hlavička to popírá dvakrát (`:9-10` a `:139`). Dopad je bezprostřední:
`beh.js:213` hází „Hunt lease expired", když `hunt_enabled!==true`, takže
obrácená situace Lov zastaví uprostřed běhu. Nejmenší oprava: oba kroky
omezit na stav „nikdy nebyl rozhodnut", který se od „člověk vypnul" liší —
tedy sloupec zásadně odlišný od `hunt_enabled`. Bez nového sloupce
opakovatelnost opravdu není.

## Nález 4 — drobnost: test nehlídá `request_key` a hlavička cituje špatně

`supabase/tests/lead-na-zakazku.cjs` (celý soubor) vs `20260926200000:137-139`

Kontrola validity `request_key` (null, prázdný, > 200 znaků, `22023`) nemá
**žádné** tvrzení — grep po `request_key is required`, `char_length` a `22023` v
testu vrací nulu. Nahradil jsem celý `if` slovem `if false` a test prošel se 98
kontrolami. Zbytek je poctivý: 5 mých mutantů na této migraci (zrušený
`unique (kluc)`, politika na `anon`, vložená `insert` politika, zrušený `revoke`
sekvence, chybějící `search_path`) spadlo vždy; u Lovu spadlo všech 11 mých
mutantů včetně pěti, které v seznamu `MUTACE` nejsou. Chybí jen tento krok —
nejmenší oprava je tvrzení na `char_length(request_key) > 200` a jeho mutace.

Sousední drobnost: `20260926190000:33-35` tvrdí, že `beh.js:172` a `:180`
čtou `?limit=1`; dnes ty řádky čtou s filtrem `account=eq.…`
(`beh.js:176,184,212`). Výrok o chybě je správný, odkaz na řádky ne.

## Co je v pořádku a jak jsem to ověřil

- **Podpisy** — všech šest shodno se staršími (`li_finish_hunt` proti
  `20260919120000:374`, `li_claim_hunt` `:355`, `li_request_hunt`
  `20260919190000:4`, `li_set_outreach_mode` `20260921143000:3`,
  `li_discovery_config_status`/`_tick` `20260919220000:15,59`): `create or
  replace` nahradí, nevytvoří přetížení. **Sloupce** — `requested_at`
  (`20260919190000:2`) a `run_number` (`20260919180000:3`) existují,
  `checklist`/`odkazy`/`historie` jsou v `zakazky` jsonb (`0001:154-156`), takže
  `'"web"'::jsonb` je správně a `'web'` by spadlo. **`search_path=pg_catalog`**
  mají všech šest a nic volaného není mimo něj; oba soubory jsou v jednom
  `begin;` … `commit;` bloku.
- **Zámky** — `li_claim_hunt:166`, `li_finish_hunt:195` a
  `li_set_outreach_mode:249` berou `li_accounts` `for update` před
  `li_hunt_state`, stejně jako starší `li_` funkce; deadlock nevzniká.
  `li_lead_to_job` zamyká lead (`:144`) před oběma hledáními, takže dva souběhy
  s jedním klíčem na různých leadech padnou na `unique (kluc)` a oba se
  odrolí; klíč jiného člověka je odmítnut před zápisem.
- **RLS Lovu** — `li_hunt_state` má RLS a jedinou `select` politiku `je_nas()`
  z `20260919120000:347-351`, migrace nepřidá grant ani politiku. `li_claim_hunt`
  i `li_finish_hunt` odňaty `public`, `anon`, `authenticated` **i `service_role`**,
  takže je nedostane ani Lov; jediná cesta je `li_backend_hunt`
  (`20260919210000:44-45`), `_tick` jen `service_role`.
  **RLS zakázky** — `zakazky_leady` má RLS, jedinou `select` politiku na
  `owner_user_id = (select auth.uid())`, žádnou zapisovací (`:85-88`); vlastníka
  vazby plní až po ověření a klient ho v INSERTu neuvádí, takže ho nemůže
  podvrhnout.
- **Mazání stavu** — `hunt_account` zůstává a UI ho čte i zapisuje
  (`96b:243,324`). Migrace mimo těla funkcí píše jen `account` a `hunt_enabled`;
  `last_success_at`, `status`, `run_number`, `run_token`, časy ani `detail` se
  nepřepisují (kontrola testu `:117-131`, potvrzena i mými mutanty). Účet, který
  dnes loví, loví dál: krok 2 (`:130-133`) zapne účet z `hunt_account`, krok 3
  (`:140-142`) účet s `run_number>0` i když nastavení ukazuje jinam. Žádný cizí
  `DROP`. **Klienti** — `beh.js` čte stav třikrát, vždy s `account=eq.…`
  (`:176,184,212`) a porovnává `hunt_enabled` svého účtu (`:213`); fixture
  testy `lihunt/recurring-test.cjs` a `pipeline-test.cjs` procházejí.

## Co jsem neověřil a proč

Bez databáze nejde ověřit, zda `on conflict (account) where account is not null`
sadne na ten parciální index, zda FK `li_hunt_state_account_fkey` jde dropnout a
znovu přidat v jedné transakci, zda `auth.uid()` funguje uvnitř
`security definer` přes vlastníka řádku a zda `li_lead_to_job` projde
vlastníkem `dopln_vlastnika()`. **První suchý běh v Supabase SQL editoru
s rollbackem je nutný** a je to jediné, co tyto kategorie uzavře.

## 7. Změřeno nad sestaveným `index.html` v Chromiu

Stav artefaktu: `stat -f %m index.html` = **1790447321** před měřením,
mezi běhy i po nich. Druhá větev manifestu během těchto šesti běhů
`index.html` nepřepsala, takže čísla platí pro tentýž artefakt. Skripty:
`/tmp/mereni.cjs` (první pokus, chybný) a `/tmp/mereni2.cjs` (použitý
výsledek). Pohon: fixture `vyrobData()` z `preview/projdi.js` přes
`addInitScript`, navigace `Etalon.app.jdi('prehled')` — stejný průchod jako
`preview/pipeline-design-test.cjs:202-217`. Kopie skriptu ležela chvíli
v kořeni repa, mazána před koncem; `git status` ukazuje jen cizí změny.

### 7.1 Medailon doku — selektor

`.view.on .dock .medallion` na `view.on=prehled` vrací **1** na 402 a **0**
na 1440 i 1920 (dok neexistuje, `.medallion` tam dává jen 2 kusy
`.medallion.static` u spouštěče hlasu). Ve sestaveném DOM sedí
`.view.on > .screen > .dock .medallion`; skutečná cesta je
`div.view.on.zpet > div.screen.s-prehled > div.dock.neu-card > button.medallion.menu-spoustec.neu-btn`
(`.view.on .medallion` bez `.dock` je chybná úzká varianta, což byl původní
pokus). Měřeno tedy **jen na 402**, kde je viditelný (box 171/750, 60×60
ve skle, 175/756, 52×52 v Surface — uvidíš, že už tu běží `console.css:76`).

| 402 | `transition-property` | `transition-duration` | `transform` (klid) |
|---|---|---|---|
| sklo | `box-shadow, transform, scale` | `0.2s, 0.2s, 0.23s` | `matrix(1,0,0,1,-30,-30)` |
| Surface | `scale` | `0.18s` | `none` |

`:hover` potvrzen (`el.matches(':hover')=true`) před každým čtením; hodnoty
v klidu a po najetí jsou shodné, protože `.medallion:hover` v repu mění jen
`box-shadow`. **Zkrácený zápis tedy pružinu skutečně přebíjí.** Vyhrává
`body.plochy .dock .medallion` (`console.css:76`) proti `.medallion`
(built:1353) a `.medallion:is(.stisk,:active)` (built:1394). Specificita
`(0,3,1)` proti `(0,0,1)` a `(0,2,0)`; `transition` jako zkratka nastavuje
celý seznam, takže v Surface zmizí jak přechod stínu (0,2 s), tak pružina
`transform`/`scale` (0,2 s a 0,23 s) a zbude jen `scale 0,18s`. Vrstevní
posun: `console.css` leží o 13 755 řádků za `.medallion` ve stejném
nevrstveném `<style>` (built 15108 proti 1353), takže vyhrává i bez
rovnosti specificity. **Jediné, co přežilo, je stisk 0,08 s** — v obou kůžích
`transition-duration: 0.08s`, protože to je dlouhá vlastnost
(`--t-stisk`) na samostatném pravidle, které zkratka nepřepsala. Padá tedy
pružný návrat, ne stisk.

### 7.2 Šipka `.pr-values summary::before`

Šipka je `::before` na `summary`, ne na `.pr-values` — první pokus to četl
ze špatného hosta a vyšlo `none/0s`. Správně: `getComputedStyle(summary,'::before')`.
`.pr-values` je v obou kůžích ve všech třech šířkách.

| | `transform` (klid) | `transform` (otevřeno) | `transition-property` | `transition-duration` |
|---|---|---|---|---|
| 402 sklo | `matrix(0.707,-0.707,0.707,0.707,0,0)` = −45° | `matrix(0.707,0.707,-0.707,0.707,0,0)` = +45° | `transform` | `0.15s` |
| 402 Surface | `none` (prvek nerozkliknut, klik nesažen) | — | `transform` | `0.15s` |
| 1440 obě kůže | −45° | +45° | `transform` | `0.15s` |
| 1920 obě kůže | −45° | +45° | `transform` | `0.15s` |

Easing naměřen `cubic-bezier(0.22, 1, 0.36, 1)` ve všech šesti bězích.

**Rodina: stavová, ne plochová.** `--t-stav: 0.15s` (`preview/etalon.css:152`,
"MUI shortest: pozadí a najetí") je přesně 0,15 s, zatímco plochová rodina je
`--t-plocha-in: 0.225s` a `--t-plocha-out: 0.195s` (`etalon.css:155-156`) —
ani jedna neodpovídá. Číslo tedy sedí do správné rodiny, ale je vepsané
litery `150ms` místo `var(--t-stav)`, takže se token nezvedne, až se změní.
Šipka se navíc nechová jako stavový přechod v tom smyslu, že její
`transform` se mění jen podle `[open]` (`console.css:132`), ne podle
`:hover` — hover potvrzen, ale hodnota se nezměnila v žádné kůži.
