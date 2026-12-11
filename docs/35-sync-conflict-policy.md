# Sync conflict policy — produktové rozhodnutí (SYNC-CONFLICT-POLICY-01)

Datum: 2026-11-26. Stav: **ratifikováno delegací produktového vlastníka** (explicitní instrukce pokračovat autonomně); vlastník může kdykoliv vetovat a dokument se přepíše.

## 1. Rozsah spolupráce: single-owner, multi-device

**Rozhodnutí: týmový režim (více vlastníků/editors nad sdílenými business řádky) je mimo scope.**

Důvody:
- Žádný ověřený poptávkový signál — P3 Client Portal sám čeká na validační rozhovory; multi-user editing je ještě o řád dražší validace.
- Data ownership zůstává jednoduchá: každý business řádek má jednoho vlastníka (`owner_user_id`); workspace membership z D108b/RLS-MEMBERSHIP-REPAIR-01 slouží k izolaci a lifecycle, ne ke kolaborativnímu editování.
- Podporovaný scénář souběžné práce: **jeden vlastník, více zařízení/prohlížečů** (typicky desktop + mobil). Tam konflikty reálně vznikají a pro ně platí semantika níže.

Pokud se někdy schválí týmový režim, je to nový projekt s vlastní branou — viz §5.

## 2. Ratifikovaný konfliktní model pro podporovaný rozsah

Současné chování se **ratifikuje jako cílové**, s explicitně zdokumentovanými hranicemi:

### 2.1 Granularita: celý řádek (record-level LWW)

- Konflikt se řeší na úrovni celého záznamu podle `id`; vítězí řádek s novějším `zmeneno`, při shodě serverová verze (`mergeCollection` v `src/data/records.js`).
- **Přijaté omezení:** editační střet dvou různých polí téhož záznamu na dvou zařízeních se neslijí — pozdější řádek přepíše celý ranější řádek včetně druhého pole. Pravděpodobnost je pro jednoho vlastníka nízká (stejný záznam se typicky needituje na dvou zařízeních ve stejné offline minutě) a cena field-level merge je vysoká. Toto omezení je vědomě přijato, ne přehlédnuto.

### 2.2 Hodinová osa: klientem generované `zmeneno`, server jako tie-breaker

- `zmeneno` vytváří zařízení v okamžiku zápisu; synchronizace tuto hodnotu nepřepočítává.
- **Přijaté riziko:** skew hodin mezi zařízeními může v ojedinělém případě zvítězit starší obsah. Pro jednoho vlastníka s typicky minutovými offline okny je dopad malý a reverzibilní (data nejsou ztracena, jen přepsána novější verzí — žádná verze se nemaže fyzicky).
- Žádné version vectory ani server-revision ordering se nezavádějí; tie při shodě timestampu vyhrává server, čímž je výsledek deterministický.
- **Implementační stav (2026-11-29):** trigger `dotkni_se` původně tuto osu rozbíjel — při každém upsertu přepisoval `zmeneno` serverovým `now()` (časem příchozího zápisu, ne editace), takže pozdě flushnutá offline editace vypadala čerstvější než skutečně novější editace a LWW jí nechal vyhrát. Migrace `20261129140000_zmeneno_client_causality.sql` funkci opravila: klientem nesené `zmeneno` se zachová, serverový čas se doplní jen při chybějící hodnotě (server-side mutace, legacy importy). Kontrakt hlídá `supabase/tests/zmeneno-lww-causality.cjs` včetně reprodukce původního bugu. High nález `records.js:114` z review 27. 11. je tím uzavřen.

### 2.3 Tombstoned řádky (smazano)

- Soft delete je plnohodnotná verze řádku s vlastním `zmeneno`; novější tombstone vítězí nad starší editací a obráceně. Tombstoned řádek se merge nikdy fyzicky nemaže — undo/záchranu řeší aplikační vrstva, ne sync.
- Import undo (E6) a membership lifecycle (RLS-REPAIR) tento model už respektují.

### 2.4 Idempotence zápisů

- Outbox coalescuje pending zápisy per `collection`+`id`: poslední lokální stav vyhrává ještě před odesláním, duplicitní flush nevytváří nové verze.
- Server upsert je přirozeně idempotentní vůči opakovanému odeslání téhož řádku.

### 2.4 Serverová arbitrace při flushi (2026-12-11, core review critical #1)

- Klientem stampované `zmeneno` samo o sobě nestačilo: flush posílal upsert/remove bez podmínky, takže zpožděný starší zápis přepsal novější serverový stav a příští pull rozšířil ztrátu i na původně vítězné zařízení.
- Oprava v `supabaseSync.js`: updates i tombstones jedou přes podmíněný `UPDATE ... WHERE id AND zmeneno < náše` — atomická arbitrace přímo v Postgres. 0 řádků znamená neexistenci (insert cesta) nebo novější server (LWW drop, korektní ack).
- **Finalizace 2026-12-11 (review H1/H2/M3/M4/M7, commit 74ead6fd48):**
  - Retried creates (`attempts > 0`) NEdou dávkovým upsertem: nejednoznačný commit (network error při/na commitu) znamená, že řádek už na serveru může být — a mezitím ho jiné zařízení mohlo editovat. Retry proto jde CAS cestou jako update; čerstvý create (attempts=0) zůstává dávkový, protože UUID kolize je vyloučená a žádná serverová verze neexistuje.
  - Probe→write race uzavřen atomicky: po probe čtení se nikdy nepíše unconditional. Finální zápis je podmíněný re-write se stejným predikátem; při miss se celá arbitrace re-probeuje (loop max 3 iterace, potom zůstane ve frontě k retry). Souběžná novější editace přistálá mezi probe a zápisem tak přežije.
  - Probe error je neznámý stav — položka zůstává ve frontě (retry), nikdy silent ack. Dřív se tombstone po probe erroru zahodil a delete se nikdy nezapsal.
  - Legacy fronta bez `zmeneno` (před-migrační reziduum): konzervativní drop pro existující serverové řádky (kausalita neznámá), insert pro absent. Dokumentovaný kompromis pro téměř mrtvý stav — moderní mutace `zmeneno` nesou vždy (`records.js`).
  - Backfill optimalizace: `planBackfillEntries` zná z pull snapshotu absent řádky a nese `expectAbsent` hint — insert-first 1 roundtrip místo cond-miss→conflict→probe (3 roundtrips). Zastaralý hint bezpečně padne do CAS arbitrace.
- **Finalizace 2026-12-11 noc (final review round-2 R7b/R3b, commit `6ff3479588`):**
  - Flush pinnuje `workspace_id` z membership do každého zápisu — check-then-act
    mezera mezi identity verify a fetch je zacelená serverově: RLS `with check`
    požaduje `workspace_role(workspace_id)` pro aktuální token, zápis pod
    rotovanou session (odhlášení A + přihlášení B v jiném tabu) se hlasitě
    odmítne a položka zůstane ve frontě. Trigger `dopln_workspace()` plní jen
    NULL, takže klientské pinned id přežije.
  - Per-row `verifyActiveUser` v remove i write loop — rotace uprostřed kolekce
    zastaví flush, zbytek zůstává neackovaný ve frontě. Per-collection verify
    zrušen jako redundantní.
  - `faktury.stav` default sjednocen na `unpaid` (migrace 20261211120000) —
    předtím `open` odporoval enum checku a durable tombstone insert faktur by
    skončil check_violation. Scan: žádná další broken dvojice default vs check
    v sync tabulkách.

- **Finalizace 2026-12-11 večer (final review R1-R7, commit f2654347):**
  - Dávková upsert cesta pro creates zrušena ÚPLNĚ: `attempts` se zvyšuje až po zjištěném selhání, takže create commitnutý před pádem procesu měl pořád `attempts=0` a `retryDeadLetter` ho dokonce vracel na 0 — H1 ochrana byla děravá. Všechny zápisy (create i update) jedou per-row CAS arbitrací; create má insert-first fast path (opravdu nový řádek = 1 roundtrip, konflikt 23505 padne do arbitrace).
  - Restore tombstony nesou čerstvé `zmeneno` z okamžiku restore (`buildRestoreOutboxPlan` + `now`): bez něj je sync považoval za legacy bez kauzality, probe je na živém řádku konzervativně dropoval a přitom ackoval — smazaný řádek se po pullu vzkřísil.
  - Absent tombstone se zapisuje trvale insertem `{id, smazano, zmeneno}` (schema defaulty pokryjí doménové sloupce, ověřeno proti migracím): pozdě doručený create/backfill téhož id — typicky restore stejné zálohy na druhém zařízení — prohraje CAS arbitraci a resurrection je zabráněno.
  - Dead-letter-only flush hlásí chybu (`reason: dead_letters`), ne prázdný úspěch — sync error zůstává viditelný; `retryDeadLetter` maže i `nextAttemptAt`, jinak byl manuální retry fakticky no-op pod backoff branou.
  - Rejected lazy import supabase-js se invaliduje (identity guard), cross-tab sign-out (smazaný auth token) přepíná do guest scope.
- Shodné `zmeneno` = retry téhož zápisu nebo tie — drop ve prospěch serveru, konzistentní s §2.2.
- Reziduum: clock skew mezi zařízeními zůstává ratifikované omezení (§2.2). Probe-write race je atomicky uzavřený; zbývající neatomické okno neexistuje, protože každý pokus o zápis nese predikát.
- Regresní matrix: `supabaseSync.test.js` pokrývá H1 (retry create vs novější editace), H1b (idempotentní retry), H2 (probe→write race se souběžnou 10.12 editací), M3 (probe error zůstává ve frontě), M4 (legacy konzervativní drop + absent insert), M7 (expectAbsent 1 roundtrip) proti stateful LWW mock serveru.

- Push subscriptions (D108b) a attachments jsou mimo tento model: registrace zařízení se deduplikuje per endpoint, binární přílohy jsou append-only s vlastním vault cyklem.

## 3. Validační hranice (povinná před změnou modelu)

1. Deterministická merge matrix v unit testech: všechny kombinace {edit, delete} × {local, server} × {newer, older, tie} — existující testy v `records.test.js` rozšířit při každé změně merge logiky, ne při rutinní práci.
2. Browser multi-device simulace (dva taby, sdílený server stub) před jakýmkoliv vypnutím offline-first chování.
3. Autorizované staging ověření RLS a membership (uzel RLS-STAGING) před rozšířením scope na cokoliv multi-user.

## 4. Co rozhodnutí výslovně nepovoluje

- Žádné automatické slučování obsahu polí (field-level merge, CRDT) — zatím zbytečná komplexita bez poptávky.
- Žádné „poslední zařízení vyhrává" globálně — konflikt je per-řádek, ne per-session.
- Žádné tiché zahození lokálních offline změn při detekci serverové novější verze bez merge pravidel výše.
- Žádná kolaborativní presence, live cursors, shared editing sessions.

## 5. Podmínky pro otevření týmového režimu (kdyby se schválil)

Před jakýmkoliv kódem či schématem:
1. Explicitní produktové rozhodnutí o scope (kdo je editor, jaká data jsou sdílená, revokace).
2. Zdokumentovaná field-level konfliktní semantika včetně textových polí (ne nutně CRDT, ale explicitní per-field pravidla).
3. Version/idempotency model: server-assigned revision nebo monotonní counter per řádek; klientem generované timestampy nesmějí nést ordering napříč uživateli.
4. RLS-STAGING ověření membership lifecycle na autorizovaném stagingu.
5. Test matrix implementovaná před zapnutím feature flagu.
