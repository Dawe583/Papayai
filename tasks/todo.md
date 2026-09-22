# Papayai 1.0.1: implementační seznam

Tento seznam provádí [hlavní plán](plan.md) a jeho tři auditní přílohy. Uživatel následně povolil po plánu rovnou začít a požádal dokončení i push na GitHub main. Použijí se stejní tři subagenti, bez dalších potomků. Obecné čekání na schválení plánu skončilo; chybějící přístupy, data isolation, signing a bezpečnost produkčních zásahů tím nejsou automaticky splněné.

## Pravidla provádění

- 83 konkrétních úkolů. ID jsou stabilní. Závislosti tvoří ověřený acyklický graf, ne pouze pořadí v dokumentu.
- Stav se zapisuje jako **planned / in-progress / implemented / verified / blocked / activated**. Jediné checkbox `done` nesmí skrýt neověřenou produkční aktivaci.
- Každý úkol má změnu, akceptaci, ověření, soubory a návrat/omezení dopadu. Uvedené soubory jsou existující zdroje nebo adresáře pro nový test/migraci; finální jméno nového souboru určí jeho jediný vlastník.
- P0 blokuje dotčený kanál, ne všechny nezávislé opravy. `lane` je oblast, nikoli oprávnění vytvořit dalšího subagenta.
- Všechny akceptace jsou cíle. Na začátku nic z těchto 83 bodů nemá automaticky převzatý PASS z předchozí varianty.
- TDD: nejdřív relevantní RED, potom malý GREEN, kontrola regresí. Source-injected browser je průběžný důkaz, finální test běží nad neměnným built hashem.
- Jediný vlastník souboru. `40-obchod.js` sdílí několik CRM ploch; předání celého souboru je explicitní. Totéž CSS, data/sklad/auth/app a build výstupy.
- Nový DB capability kontrakt je fail-closed. Bez ověřeného cílového schématu nezapnout CAS/tenant cestu a nespadnout na nechráněný upsert. Veřejná registrace zůstává vypnutá do izolace.
- Žádné placené fallbacky, autonomní rozesílání, skutečný host reboot ani zásah do ScalpFX. Produkční credentials se nevypisují. Data/fixture nikdy do distribuovaného zdroje.
- Generované indexy a cache KES píše pouze build. Ratchets se nesnižují. Každá brána má vlastní log a skutečný exit code.

## První vlna: výhradní vlastnictví

| Dráha | První malý balík | Výhradní zdroje | Omezení |
| --- | --- | --- | --- |
| Design/Pipeline | PIP-02 geometrický pilot, nikoli celý finální redesign | `preview/screens/45-pipeline.html`, `preview/crm-console.css` jen Pipeline scope, nový cílený test | Bez data/app/build/40-obchod; materiálová globální změna až další předání |
| Funkce/data | DAT-01/DAT-02 reprodukce a schema-free opravy včetně epoch | `preview/data.js`, `preview/sklad.js`, `preview/ucet.js`, `preview/sklad-nasucho.js`, `preview/app.js` pro lifecycle | Bez SQL migrace a public signup; app.js později vrátit integrátorovi |
| Provoz/QA | QAL-01 runner fail-closed | `prime/brany.js`, nový `prime/brany-test.js` | Bez skutečného buildu, SSH/DB/deploy; Node installer až druhý balík |
| Integrátor | Plan/evidence, public SEO schema a read model | `tasks/`, review dokument, `seo/` a `preview/moduly/41-seo.js` po oznámení | Jediný build/git/release vlastník; nesahá do agentem drženého souboru |

Pilot PIP-02 může mít geometrickou RED/GREEN před dokončením všech závislostí, ale nebude označen jako dokončený celý PIP-02 nebo finanční redesign. Stejně může být DAT implementované, ale ne production-enabled. Referenční soupis stavů a důkazů se aktualizuje níže.

## Úkoly
### PLN-01 | Potvrdit produktový rozsah a oprávnění

- **Stav:** verified. **Priorita:** P0. **Oblast:** integrace. **Plán/nález:** §3.
- **Závisí na:** nic.
- **Zdroje:** `tasks/plan.md`, `tasks/todo.md`.
- **Změna:** Zapsat následné uživatelské oprávnění realizovat plán a pushnout main. Volit doporučené varianty D1 až D4, vymezit nevratné produkční operace a chybějící přístupy.
- **Hotovo, když:** Oprávnění a implementační volby jsou výslovné; web/main push není zaměněn za existující signing, platný provider klíč nebo schválení zásahů do cizích Pi služeb.
- **Ověření:** Ruční schválení Davidem; porovnání se zadáním a všemi otevřenými otázkami.
- **Návrat/omezení dopadu:** Při novém scope konfliktu aktualizovat plán; běžná realizace nečeká na další obecné potvrzení.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PLN-02 | Schválit vizuální a přístupnostní smlouvu

- **Stav:** in-progress. **Priorita:** P0. **Oblast:** design. **Plán/nález:** §7.
- **Závisí na:** PLN-01.
- **Zdroje:** `docs/03-design.md`, `docs/20-upgrade.md`, `docs/rebuild/1.0.1-design-audit.md`.
- **Změna:** Vyjasnit hluboký neumorphism proti historickému MUI, jeden zdroj materiálu, mobilní stage režim, zoom a reduced-motion. Zachovat měřené toleranční brány.
- **Hotovo, když:** Písemná pravidla role povrchů, anglického UI, komponentové shody a 44px cílů; schválené řešení historických konfliktů.
- **Ověření:** Review smlouvy proti existujícím bránám a návrhům 43 ploch.
- **Návrat/omezení dopadu:** Neschválený design nejde do celé aplikace; pilot zůstává izolovaný.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PLN-03 | Zafixovat zdrojovou a ověřovací baseline

- **Stav:** verified. **Priorita:** P0. **Oblast:** integrace. **Plán/nález:** §2, §13.
- **Závisí na:** PLN-01.
- **Zdroje:** `docs/rebuild/1.0.1-review.md`, `docs/16-backlog.md`, `preview/build.py`.
- **Změna:** Zkontrolovat drift větví, pracovní stromy, skutečný release hash, source coverage, testovací prostředí, dostupné native nástroje a přístupové blokace.
- **Hotovo, když:** Neměnný výchozí SHA, seznam současných výjimek, vlastníci souborů a logů. Staré testy nejsou vydávány za nové.
- **Ověření:** Read-only git diff/status, manifest routes a evidence nástrojů; žádná automatická migrace ani merge.
- **Návrat/omezení dopadu:** Při driftu zastavit a aktualizovat plán bez přepsání cizí práce.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### DAT-01 | Ukládání až po potvrzení serveru

- **Stav:** in-progress. **Priorita:** P0. **Oblast:** data. **Plán/nález:** §4.3, F02.
- **Závisí na:** PLN-03.
- **Zdroje:** `preview/data.js`, `preview/sklad.js`, `preview/app.js`, `preview/sklad-nasucho.js`, `preview/ucet.js`.
- **Změna:** Sjednotit kontrakt saving/saved/error/read-only, auth gating a idempotenci dvojkliku. Zachovat rozepsaný vstup a rozlišit timeout před/po commit. P0 epoch barrier v data/sklad/auth/app: žádný A response/payload/refresh nesmí přejít do B identity, včetně storage event a pozdního auth refresh.
- **Hotovo, když:** Žádný úspěšný toast ani trvalý stav před ack. Opakovaný create nevytvoří duplicitní záznam; 401 nezanechá falešný uložený výsledek. HTTP2xx nestačí: potvrdit affected identity/count; 204/zero rows není saved. Unknown commit zachovat jako unknown bez blind upsert.
- **Ověření:** Nejprve RED reprodukce F02; řízené fetch odpovědi, reload a druhá session v izolaci. A pending -> logout/login B -> late response/401/refresh success/failure; stejné identity refresh práci zbytečně nemaže.
- **Návrat/omezení dopadu:** Vrátit UI část, ale nepřepsat potvrzené serverové změny; čekající operace bezpečně zneplatnit.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### DAT-02 | Opravit watermark a úplnost synchronizace

- **Stav:** in-progress. **Priorita:** P0. **Oblast:** data. **Plán/nález:** §4.3, F03.
- **Závisí na:** DAT-01.
- **Zdroje:** `preview/sklad.js`, `preview/sklad-nasucho.js`.
- **Změna:** Opravit fake REST filtry/order a prokázat cross-table i late-commit ztrátu. Nejmenší schema-free cesta: periodický full read s immutable-PK keysetem, tombstones, staged apply a ochranou pending změn; není to atomický snapshot.
- **Hotovo, když:** Souběžná změna již přečtené tabulky není přeskočená; cursor se posune pouze po úplném úspěchu.
- **Ověření:** RED/GREEN přesného F03 race A/B, shodné timestampy, reconnect a opakované stránky; serverová integrace v izolaci. Server page cap137 vs request200, řádek mění čas během scan, nepostupující PK a failure další stránky; mock neignoruje použitý query tvar.
- **Návrat/omezení dopadu:** Při nekompatibilním cursoru jednorázově bezpečný resync, ne ignorování nových dat.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### DAT-03 | Verzování a konflikty více zařízení

- **Stav:** planned. **Priorita:** P0. **Oblast:** data. **Plán/nález:** §4.3, F04.
- **Závisí na:** DAT-01, SEC-01.
- **Zdroje:** `preview/data.js`, `preview/sklad.js`, `supabase/migrations/`.
- **Změna:** Definovat serverovou verzi/CAS, konflikt a retry pro editaci/smazání. Databázovou změnu koordinovat s návrhem workspace.
- **Hotovo, když:** Druhá zastaralá editace dostane konflikt; neexistuje tichý last-write-wins přes novější práci.
- **Ověření:** Dvě session mění stejný a různý atribut; edit/delete race; rollback kompatibility starého klienta.
- **Návrat/omezení dopadu:** Expand-only schéma ponechat, při incidentu zastavit konfliktující zápisy a nabídnout reload.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### DAT-04 | Atomické konverze a vícekrokové příkazy

- **Stav:** planned. **Priorita:** P0. **Oblast:** data. **Plán/nález:** §4.3, F04.
- **Závisí na:** DAT-03.
- **Zdroje:** `preview/data.js`, `preview/moduly/40-obchod.js`, `preview/moduly/30-zapis.js`, `supabase/migrations/`.
- **Změna:** Inventarizovat nabídka->zakázka, Inbox->objekt, lead->CRM a související faktury. Použít transakční/idempotentní příkaz místo několika optimistických zápisů.
- **Hotovo, když:** Jeden úkon buď vytvoří všechny platné vazby, nebo nic. Retry ani dvojklik nezdvojí objekt.
- **Ověření:** Fault injection po každém podkroku, duplicitní request ID a ztracená odpověď; rollback transakce.
- **Návrat/omezení dopadu:** Ponechat nové sloupce/RPC kompatibilní; zakázat vadnou akci, ne opravovat data plošným smazáním.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### DAT-05 | Srovnat finanční populace a kalendář

- **Stav:** planned. **Priorita:** P1. **Oblast:** data. **Plán/nález:** §4.3, §6.6.
- **Závisí na:** DAT-04.
- **Zdroje:** `preview/data.js`, `preview/moduly/20-penize.js`, `preview/moduly/60-vyhled.js`, `preview/moduly/85-scenarios.js`.
- **Změna:** Oddělit actual/expected/weighted, zabránit dvojímu počítání a nahradit 30denní care aproximaci schválenou kalendářní smlouvou.
- **Hotovo, když:** Seznam, graf a export dávají stejnou částku; konec měsíce a DPH nemění definici bez popisu; unknown není nula.
- **Ověření:** Tabulkové regresní případy leden/únor, leap year, zóny/DST, částečná fakturace a zaplacení.
- **Návrat/omezení dopadu:** Při změně prognózy zachovat původní vstupy; přepnout výpočet zpět bez datové migrace.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### DAT-06 | Prokazatelný export, import a obnova

- **Stav:** planned. **Priorita:** P0. **Oblast:** data. **Plán/nález:** §4.3, F10.
- **Závisí na:** DAT-02, DAT-04, SEC-02.
- **Zdroje:** `preview/data.js`, `preview/sklad.js`, `preview/moduly/50-system.js`, `preview/screens/22-data.html`.
- **Změna:** Verzovat formát, zapsat coverage včetně workspace vztahů, dry-run importu, validaci a bezpečný restore. GitHub token nikdy neexportovat.
- **Hotovo, když:** Izolovaný round trip zachová počty, vazby a hodnoty; vadný archiv nepřepíše stávající data; secrets v exportu nejsou.
- **Ověření:** Obnova do prázdného i existujícího testovacího prostoru, duplicitní/poškozený/starší export a retention scénář.
- **Návrat/omezení dopadu:** Před aplikací preview a záloha; nepoužívat produkční restore jako test.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### DAT-07 | Opravit scope importů Search Console

- **Stav:** planned. **Priorita:** P0. **Oblast:** data. **Plán/nález:** §5.1, F07.
- **Závisí na:** DAT-03, SEC-03.
- **Zdroje:** `preview/moduly/90-radar.js`, `preview/moduly/41-seo.js`.
- **Změna:** Změnit identity GSC importů z query-only na property/period/type/query podle schváleného kontraktu. Staré záznamy nemapovat odhadem na jiné období.
- **Hotovo, když:** Stejný dotaz dvou webů/období se neslije; soukromá data zůstanou ve správném workspace a property.
- **Ověření:** RED/GREEN F07, dva importy stejného dotazu, opakovaný import, chybějící period a vadný CSV.
- **Návrat/omezení dopadu:** Zachovat původní import/provenienci; konflikt nabídnout k rozhodnutí, ne destruktivní merge.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEC-01 | Navrhnout úplnou hranici workspace

- **Stav:** planned. **Priorita:** P0. **Oblast:** security. **Plán/nález:** §4.4, F01.
- **Závisí na:** PLN-01, PLN-03.
- **Zdroje:** `supabase/migrations/`, `preview/sklad.js`, `hunter/databaze.js`.
- **Změna:** Inventář tabulek/RPC/views/realtime/storage/producerů a aktuálního allowlistu. Navrhnout legacy shared prostor, nové solo prostory, FK a ownership mazání.
- **Hotovo, když:** Každá datová entita má workspace pravidlo a roli; žádné backfill odhadem podle zobrazeného jména. Schválený expand/contract plán.
- **Ověření:** Schema review v izolaci a read-only porovnání s kanonickým produkčním schématem po získání oprávnění.
- **Návrat/omezení dopadu:** Bez ověřeného schématu se migrace nepouští; veřejný signup zůstává vypnutý.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEC-02 | Expand-only workspace migrace a backfill

- **Stav:** planned. **Priorita:** P0. **Oblast:** security. **Plán/nález:** §4.4.
- **Závisí na:** SEC-01, DAT-03, DAT-04.
- **Zdroje:** `supabase/migrations/`, `preview/sklad.js`, `preview/data.js`.
- **Změna:** Přidat workspace, membership a potřebné vazby. Backfill legacy dat bez změny IDs, zachovat kompatibilní období a inventory writerů.
- **Hotovo, když:** Počty/checksumy a vztahy před/po souhlasí; žádný řádek bez známé příslušnosti; nový klient nečte legacy data. Explicitní schema/capability gate drží veřejné registrace/nové write cesty vypnuté do skutečného cílového ověření.
- **Ověření:** Migrace a restore na izolované kopii s povolenými testovacími daty, schéma starého/nového klienta. Produkce jen zvlášť schváleně.
- **Návrat/omezení dopadu:** Rollback aplikace bez DROP workspace sloupců; zachovat nové uživatelské zápisy.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEC-03 | RLS a izolace všech datových cest

- **Stav:** planned. **Priorita:** P0. **Oblast:** security. **Plán/nález:** §4.4.
- **Závisí na:** SEC-02.
- **Zdroje:** `supabase/migrations/`, `preview/sklad.js`.
- **Změna:** Omezit všechny CRUD/RPC/realtime/storage cesty členstvím. Ověřit podvržené FK a UUID i SECURITY DEFINER/search_path/grants.
- **Hotovo, když:** Anon a účet B nevidí ani nemění data A; autorizovaný legacy člen má přesně zachovaný rozsah. Service role má oddělený model důvěry.
- **Ověření:** Negativní SQL/API testy alespoň dvou workspace a rolí; websocket/realtime a deep-link test; žádné reálné cizí řádky.
- **Návrat/omezení dopadu:** Fail closed a signup off; nesnížit RLS, aby UI přestalo vracet chybu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEC-04 | Omezit producenty a legacy Edge Function

- **Stav:** planned. **Priorita:** P0. **Oblast:** security. **Plán/nález:** §4.4, F09.
- **Závisí na:** SEC-03.
- **Zdroje:** `hunter/databaze.js`, `supabase/migrations/0022_hunter_outreach.sql`, `supabase/functions/lovec-hunt/index.ts`, `lihunt/`.
- **Změna:** Scope writerů na schválený workspace, RPC grants a minimální pravomoci. Read-only ověřit, zda stará paid Edge Function vůbec běží; vyřazení schválit.
- **Hotovo, když:** Žádný runtime si nevybere cizí workspace vstupem; pevný model bez paid fallback; legacy endpoint není nekontrolovaný veřejný writer.
- **Ověření:** Unauthorized/foreign-workspace request, překročení allowlistu, draft conflict a opt-out race; deployment inventory bez activation.
- **Návrat/omezení dopadu:** Revoke/disable pouze dotčenou cestu se souhlasem; zachovat current data a nepřesměrovat na paid službu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEC-05 | Bezpečný nový účet a prázdný první start

- **Stav:** planned. **Priorita:** P0. **Oblast:** security. **Plán/nález:** §3 D1, §4.4.
- **Závisí na:** SEC-04, SEO-04, VIS-05.
- **Zdroje:** `preview/ucet.js`, `preview/moduly/74-ucet.js`, `preview/screens/21-uvod.html`, `preview/screens/34-prihlaseni.html`.
- **Změna:** Idempotentně vytvořit nový solo workspace a rozlišit legacy člena, nepovolený účet, nové založení a přerušenou registraci.
- **Hotovo, když:** Nový uživatel má jen svůj prázdný prostor a veřejné SEO. Neobjeví se Davidova data ani automaticky povolený Hunter.
- **Ověření:** Dva nové účty v izolaci, repeat callback, přerušené založení, expiry/reset password a logout/login.
- **Návrat/omezení dopadu:** Public signup zůstává vypnutý do release souhlasu; při chybě nevracet uživatele do legacy prostoru.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEC-06 | Smazání účtu a životní cyklus dat

- **Stav:** planned. **Priorita:** P0. **Oblast:** security. **Plán/nález:** §4.4, F11.
- **Závisí na:** SEC-03, DAT-06.
- **Zdroje:** `supabase/migrations/0006_smazani_uctu.sql`, `supabase/migrations/`, `preview/ucet.js`, `preview/moduly/74-ucet.js`.
- **Změna:** Sjednotit auth deletion, provozní data, členství, soubory a retention. Nová migrace rozšíří historickou logiku; rozlišit owner solo a člena legacy prostoru.
- **Hotovo, když:** Odebraný účet nemá aktivní session a data podléhají zveřejněné retention. Odchod člena nesmaže ostatním sdílené údaje.
- **Ověření:** Izolovaný deletion test přes API i UI, existující sessions, zálohy/restore policy a poslední owner.
- **Návrat/omezení dopadu:** Před destrukcí jasné potvrzení a důsledky; nevracet smazaný účet obnovou celé produkční DB.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEC-07 | Vstupy, DOM a cache po změně uživatele

- **Stav:** planned. **Priorita:** P0. **Oblast:** security. **Plán/nález:** §4, §12.3.
- **Závisí na:** SEC-03, DAT-01.
- **Zdroje:** `preview/app.js`, `preview/povel.js`, `sw.js`, `preview/moduly/50-system.js`.
- **Změna:** Prověřit HTML/URL importy, sanitaci, clipboard a export, session cache a logout. Generované soubory měnit jen přes jejich zjištěný zdroj. Session/workspace epoch je povinná před veřejným routováním; test pozdní refresh nesmí oživit A ani smazat B.
- **Hotovo, když:** Untrusted text nespustí JS; cizí URL neotevře privileged bridge; účet B po logout nevidí DOM/cache dat A. Veřejné SEO je bezpečná výjimka.
- **Ověření:** XSS payloady v paměti testu, škodlivé URL, přepnutí účtů, více tabů a SW upgrade. Zkontrolovat skutečnou existenci zdroje SW.
- **Návrat/omezení dopadu:** Fail closed pro neznámý vstup; neřešit chybu vypnutím sanitace/CSP.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-01 | Definovat public-only SEO schema

- **Stav:** in-progress. **Priorita:** P0. **Oblast:** seo. **Plán/nález:** §5.2, F05.
- **Závisí na:** PLN-01, PLN-03.
- **Zdroje:** `seo/schema.json`, `seo/overit.js`, `seo/zapis.js`.
- **Změna:** Oddělit verzovaný veřejný kontrakt od privátního seodata. Schválit allowlist polí, cest a případných GSC agregátů.
- **Hotovo, když:** Nové neznámé či citlivé pole není automaticky publikované; source/method/coverage mají popis; žádné client UUID.
- **Ověření:** Schema valid/invalid, otrávený vstup, unknown version a allowlist snapshot test; žádný live publish.
- **Návrat/omezení dopadu:** Ponechat poslední validní public formát a kompatibilní reader.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-02 | Sjednotit dsak.tech a www identitu

- **Stav:** planned. **Priorita:** P0. **Oblast:** seo. **Plán/nález:** §5.1, §5.2.
- **Závisí na:** SEO-01.
- **Zdroje:** `seo/spolecne.js`, `preview/moduly/41-seo.js`, `preview/moduly/90-radar.js`.
- **Změna:** Zavést site_id dsak-tech a explicitní mapu apex/www s provenance redirectu. Rozlišit starší hashed snapshot bez ztráty identity.
- **Hotovo, když:** Současný www snapshot se správně přiřadí, cizí host se nepřijme; canonicalizace neodstraní www libovolnému klientovi.
- **Ověření:** RED/GREEN apex vs www, trailing slash/port/credentials, cizí host, legacy hash a finální redirect.
- **Návrat/omezení dopadu:** Číst starý validní snapshot s explicitní identitou; neodhadovat neznámý host.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-03 | Freshness a atomická publikace bez app deploye

- **Stav:** planned. **Priorita:** P0. **Oblast:** seo. **Plán/nález:** §5.5.
- **Závisí na:** SEO-01, SEO-02.
- **Zdroje:** `seo/zapis.js`, `seo/sber.js`, `.github/workflows/seo.yml`, `seo/nasucho.js`.
- **Změna:** Oddělit last_attempt/last_success/last_changed, naměřený čas a coverage. Vybrat existující statický delivery kanál s atomickou výměnou/ETag a last-known-good.
- **Hotovo, když:** Nezměněný úspěšný crawl má nový doložený heartbeat, ne falešný obsahový drift. Failed run neomladí stará data; legacy measured_at může být null. Současný git=>deploy není vydávaný za nezávislé publikování; cílový kanál musí existovat a mít ověřená práva.
- **Ověření:** Dva stejné úspěchy, failed/partial run, rozbitý JSON, publish conflict a starší artefakt v izolovaném cíli.
- **Návrat/omezení dopadu:** Nevalidní verzi nevystavit; obnovit předchozí validní snapshot s jeho skutečným datem.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-04 | Veřejné SEO v prvním renderu

- **Stav:** planned. **Priorita:** P0. **Oblast:** seo. **Plán/nález:** §5.3, F05.
- **Závisí na:** SEO-03, VIS-09, DAT-01.
- **Zdroje:** `preview/build.py`, `preview/app.js`, `preview/screens/34-prihlaseni.html`, `preview/screens/36-prehled.html`.
- **Změna:** Zavést validovaný public-only bootstrap a nezávislý refresh, viditelný anonymům i přihlášeným před CRM/auth výsledkem. Nezavést business cache.
- **Hotovo, když:** První viewport ukáže identitu, stav a datum nebo pravdivý unavailable. Chyba session ani soukromé DB blok nezakryje.
- **Ověření:** Čistý profil, pomalý auth/CRM, offline feed, expired session, 401, malformed snapshot a anonymní network trace. HTTP304 ponechá validní obsah; bootstrap/feed/share mají stejný sanitizer; redirect cíle zůstává v allowlistu.
- **Návrat/omezení dopadu:** Veřejný blok může přejít na poslední bezpečný snapshot/unavailable; nikdy na anonymní private query.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-05 | SEO Studio bez CRM závislosti a pending hash chyby

- **Stav:** planned. **Priorita:** P0. **Oblast:** seo. **Plán/nález:** §5.3, F06/F07.
- **Závisí na:** SEO-04, DAT-07.
- **Zdroje:** `preview/moduly/41-seo.js`, `preview/screens/50-seo.html`.
- **Změna:** Oddělit public audit od privátních záložek. Opravit async rerender po hash resolution také pro route seo; klient je volitelný soukromý filtr.
- **Hotovo, když:** Anonymní report funguje bez D.db.klienti; Studio nezůstane viset na Matching saved audit; property/period zůstane správně scoped.
- **Ověření:** RED/GREEN F06, delayed hash, route změna během čekání, prázdný CRM a návrat z jiné záložky.
- **Návrat/omezení dopadu:** Zachovat kompatibilní deep links a nezveřejnit soukromý tab při fallbacku.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-06 | Grafický veřejný report a poctivá historie

- **Stav:** planned. **Priorita:** P1. **Oblast:** seo. **Plán/nález:** §5.4.
- **Závisí na:** SEO-05, VIS-07.
- **Zdroje:** `preview/screens/50-seo.html`, `preview/moduly/41-seo.js`, `preview/chart-design.css`.
- **Změna:** Jeden hlavní přístroj, srovnatelné kategorie, tři hlavní nálezy, coverage a metoda. Trend jen ze skutečných měření.
- **Hotovo, když:** Score/zdroj/čas mají textovou alternativu; stale/partial/unknown nejsou zelené. Copy/share link neobsahuje privátní data.
- **Ověření:** 0/1/více historických bodů, změna metody, 320px, screen reader a shoda grafu/tabulky.
- **Návrat/omezení dopadu:** Ponechat textový report, pokud graf chybí; nevyplnit historii interpolovanou fikcí.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-07 | Bezpečný producent a skutečné měření cíle

- **Stav:** planned. **Priorita:** P1. **Oblast:** seo. **Plán/nález:** §5.1, §5.5.
- **Závisí na:** SEO-03, PLN-01.
- **Zdroje:** `seo/sber.js`, `seo/extrakt.js`, `seo/nasucho.js`, `.github/workflows/seo.yml`.
- **Změna:** Ověřit explicitní cílový host, robots/redirect/time/body limity, schedule default branch a provenance. Připravit jeden schválený model-free crawl dsak.tech.
- **Hotovo, když:** Crawl cíle je nezávislý na app deployi; last success je doložen run ID a coverage. Login shell Papayai se neměří jako dsak.tech.
- **Ověření:** Mocky redirect/SSRF/private IP/robots/5xx/limitů a owner-approved omezené veřejné měření; číst skutečný exit.
- **Návrat/omezení dopadu:** Zastavit producenta při špatném hostu/obsahu; starý validní report ponechat stale.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### SEO-08 | E2E veřejného reportu a soukromých hranic

- **Stav:** planned. **Priorita:** P0. **Oblast:** qa. **Plán/nález:** §5, §12.
- **Závisí na:** SEO-06, SEO-07, SEC-07.
- **Zdroje:** `seo/ui-nasucho.js`, `preview/projdi.js`, `preview/sit.js`.
- **Změna:** Přidat deterministické first-paint, anon/auth parity, cache/logout a public-field leakage testy nad konečným buildem.
- **Hotovo, když:** Žádný request na private tabulku anonymně, žádná AI volání při otevření; obě role vidí stejný public snapshot.
- **Ověření:** Browser network assertions, delayed auth, malformed/new/old feed, two-user switch a production read-only smoke po release.
- **Návrat/omezení dopadu:** Při leakage blokovat public release a odvolat chybný artefakt; nestačí skrýt widget.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-01 | Vizuální pilot hlavních typů ploch

- **Stav:** planned. **Priorita:** P0. **Oblast:** design. **Plán/nález:** §7.1, §7.2.
- **Závisí na:** PLN-02, PLN-03.
- **Zdroje:** `preview/knihovna.html`, `preview/screens/45-pipeline.html`, `preview/screens/50-seo.html`, `docs/rebuild/`.
- **Změna:** Připravit malé izolované koncepty Pipeline, SEO, finance, seznamu, formu a sheetu ze skutečných komponent. Zachovat žádná smyšlená business data v distribuci.
- **Hotovo, když:** Schválené Den/Noc mobile/desktop referenční snímky, role materiálů a jasná hierarchie. Je vidět změna kompozice, ne jen silnější shadow.
- **Ověření:** Browser render, geometrie, první kontrast/focus a vizuální review Davidem.
- **Návrat/omezení dopadu:** Bez schválení nepřenášet styl na všech 43 ploch.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-02 | Konsolidovat materiálové tokeny a CSS vrstvy

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §7.2.
- **Závisí na:** VIS-01.
- **Zdroje:** `preview/design-system.css`, `preview/surface.css`, `preview/neu.css`, `preview/console.css`, `preview/crm-console.css`, `preview/premium.css`.
- **Změna:** Mapovat poslední definice a odstranit duplicity u zdroje; sjednotit světlo, fazetu, tělo, stín, rádius a skin. Nevytvářet novou overrides vrstvu.
- **Hotovo, když:** Každá role používá jeden schválený tokenový kontrakt; Den/Noc neztrácí hrany; bez zbytečných !important.
- **Ověření:** Komponentové screenshoty, skeu a shoda testy na pilotu; porovnání kaskády a CSS size.
- **Návrat/omezení dopadu:** Malé reverzibilní commity po rolích; nevracet datové opravy při vracení skinu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-03 | Typografie, grid a čitelná hustota

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §7.3.
- **Závisí na:** VIS-02.
- **Zdroje:** `preview/design-system.css`, `preview/console.css`, `preview/app.css`, `docs/21-slovnik.md`.
- **Změna:** Sjednotit textové role, tabulární čísla, částka/jednotka, mezery a primární hlavy. Zmenšit nadbytečné souhrny, nikoli text. Zachovat existující 8px tokenovou mřížku; žádná nová nahodilá 4px vrstva.
- **Hotovo, když:** Běžný obsah nejméně 14px, názvy čitelné, jednotná slova v UI, žádný transform scale pro skrývání overflow.
- **Ověření:** Dlouhé názvy/částky, zoom/text enlargement, 320 až 1920px a měření první pracovní oblasti.
- **Návrat/omezení dopadu:** Vrátit jednotlivé typografické tokeny; zachovat viditelnou práci a focus.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-04 | Ikonová sada a sémantika akcí

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §7.5.
- **Závisí na:** VIS-02.
- **Zdroje:** `preview/ikony.js`, `preview/ikony-nasucho.js`, `preview/knihovna.html`.
- **Změna:** Rozšířit stávající ikony pouze o potřebné typy/stavy/akce, sjednotit geometrii a dostupné názvy. Business akce mají sloveso.
- **Hotovo, když:** Stejná akce má stejný symbol; dekorace není čtena dvakrát; icon-only control má accessible name a target.
- **Ověření:** Ikonový unit test, screen reader strom a vizuální tah ve všech skinech.
- **Návrat/omezení dopadu:** Použít textové tlačítko místo chybějící ikony; bez nové externí icon CDN.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-05 | Kompletní formuláře a stavy ovladačů

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §7.4.
- **Závisí na:** VIS-03, VIS-04, DAT-01.
- **Zdroje:** `preview/neu.css`, `preview/app.js`, `preview/control-states-test.js`, `preview/ux-states-test.js`.
- **Změna:** Jednotný focus/pressed/selected/disabled/loading/error/success, labely a zachování vstupu. Hover jen na odpovídajícím zařízení.
- **Hotovo, když:** Disabled ani aria-disabled neprovede akci; pending blokuje duplicitu; chyba je dostupná i bez toastu.
- **Ověření:** Keyboard/touch/IME, double submit, forced-colors, screen reader a built UX test.
- **Návrat/omezení dopadu:** Vrátit vzhled komponenty bez odstranění auth/save guardu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-06 | Dialogy a oba sheets bez kolizí

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §7.4, plochy 42/43.
- **Závisí na:** VIS-05.
- **Zdroje:** `preview/app.js`, `preview/surface.css`, `preview/screens/14-kasa-rok.html`, `preview/screens/28-scenarios.html`.
- **Změna:** Focus trap, inert pozadí, Escape, Close, return focus, keyboard/safe area. Sjednotit header/body/footer bez vnořené těžké hmoty.
- **Hotovo, když:** Poslední ovladač je dostupný nad dockem/klávesnicí; sheet neprovede skrytou akci v pozadí.
- **Ověření:** Oba sheets 320/390/1440, dlouhý obsah, keyboard open, Escape a více sekvenčních otevření.
- **Návrat/omezení dopadu:** Při problému zablokovat druhé modal patro, ne focus trap.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-07 | Společný chart kontrakt a interakce

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §7.5.
- **Závisí na:** VIS-03, VIS-04, DAT-05.
- **Zdroje:** `preview/moduly/05-graf.js`, `preview/chart-design.css`, `preview/grafy-test.js`, `preview/kresba.js`, `preview/kresby.js`, `preview/grafy.css`.
- **Změna:** Zdroj/populace/období/jednotka pro každý graf; společné tooltipy, tabulka, empty/unknown a bounded SVG kresba.
- **Hotovo, když:** Graf a tabulka sedí; inkoust nepřetéká viewBox/rohy; touch a keyboard mají stejné informace.
- **Ověření:** 0/unknown/negative/velké hodnoty, text extents, 320 až 1920, Den/Noc a existující grafové regrese.
- **Návrat/omezení dopadu:** Zachovat textovou tabulku; vypnout jen neplatnou vizualizaci místo falšování osy.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-08 | Zoom, reduced motion, kontrast a focus

- **Stav:** planned. **Priorita:** P0. **Oblast:** design. **Plán/nález:** §3 D3, §7.6.
- **Závisí na:** PLN-02, VIS-05.
- **Zdroje:** `preview/build.py`, `preview/pohyb.css`, `preview/neu.css`, `preview/motion-nasucho.js`.
- **Změna:** Provést pouze schválenou změnu historické zoom/motion smlouvy. Forced-colors drží affordance i bez stínů; focus není animací skryt.
- **Hotovo, když:** 200% zoom/text, reduced motion a high contrast mají funkční stejný obsah; 44px cíl je měřený, ne odhad.
- **Ověření:** Chrome/WebKit, prefers-reduced-motion, forced-colors, kontrastní měření a keyboard průchod.
- **Návrat/omezení dopadu:** Při neodsouhlasení zapsat skutečné a11y omezení; netvrdit plnou přístupnost.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-09 | Shell, navigace a první viewport

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §5.3, §7.7.
- **Závisí na:** VIS-05, VIS-06, VIS-08.
- **Zdroje:** `preview/app.js`, `preview/console.css`, `preview/povel.js`, `preview/console-design-test.js`.
- **Změna:** Jedna navigační hierarchie, správné sidebar/dock rezervy, focus scroll a deep links. Připravit public blok bez auth přesměrování přes obsah.
- **Hotovo, když:** Aktivní route a dostupné akce jsou jasné; nic pod dockem; ovládání beze změny dat po resize.
- **Ověření:** Viewport matice, keyboard, safe area, history/back, command palette IME a source/built navigace.
- **Návrat/omezení dopadu:** Zachovat staré route aliasy; při regresi vrátit navigační CSS bez vypnutí public boundary.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### VIS-10 | Živá knihovna, galerie a odstranění starých pravidel

- **Stav:** planned. **Priorita:** P1. **Oblast:** design. **Plán/nález:** §7.2, plocha 41.
- **Závisí na:** VIS-02, VIS-03, VIS-04, VIS-05, VIS-06, VIS-07, VIS-08, VIS-09.
- **Zdroje:** `preview/knihovna.html`, `preview/screens/35-knihovna.html`, `preview/build.py`, `docs/03-design.md`.
- **Změna:** Srovnat vzorník se skutečnými komponentami, doplnit stavy a odstranit odporující historické popisy. Galerie se generuje ze stejných zdrojů.
- **Hotovo, když:** Knihovna nepředvádí nepoužitý paralelní skin; pro každý material/control/chart je dohledatelná schválená role.
- **Ověření:** Build galerie a shoda komponent s aplikací, source refs a zákaz fiction.
- **Návrat/omezení dopadu:** Staré historické rozhodnutí archivovat s datem, nepřepsat důvod změny bez stopy.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PIP-01 | Sémantika Pipeline a scope každé metriky

- **Stav:** planned. **Priorita:** P0. **Oblast:** pipeline. **Plán/nález:** §6.1.
- **Závisí na:** DAT-05, VIS-01.
- **Zdroje:** `preview/data.js`, `preview/moduly/40-obchod.js`, `preview/screens/45-pipeline.html`.
- **Změna:** Zapsat All/Sales/Delivery view kontrakt, populace jobs/invoices/proposals, období a mapping. Zachovat číselné indexy z.faze0..7 a existující historii; All aktivní board0..5, paid/care pouze návazné odkazy.
- **Hotovo, když:** Každé číslo má zdroj a scope; lead není job; neexistuje přejmenovaná migrace starých fází bez specifikace.
- **Ověření:** Regresní assertion stejných vstupů a různých populací, no double count a prázdné scopes.
- **Návrat/omezení dopadu:** UI view lze vrátit bez změny historických fází a ID.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PIP-02 | Action-first board a mobilní stage/list

- **Stav:** in-progress. **Priorita:** P1. **Oblast:** pipeline. **Plán/nález:** §6.2, §6.3.
- **Závisí na:** PIP-01, VIS-09.
- **Zdroje:** `preview/screens/45-pipeline.html`, `preview/moduly/40-obchod.js`, `preview/crm-console.css`.
- **Změna:** Nahradit vysokou KPI stěnu kompaktní hlavou, Sales/Delivery, board/list a pracovní oblastí. Mobilní jedna etapa s plnými řádky.
- **Hotovo, když:** Na baseline390x844/100% první pracovní obsah do y420 a první celá běžná karta nad viditelným dockem, na1440 y320; žádné page overflow. Zoom/klávesnice mají dostupnost a reflow, ne dvě současně vměstnané karty.
- **Ověření:** Geometry a screenshot RED/GREEN z audit baseline, empty/loaded/long content, 320 až 1920.
- **Návrat/omezení dopadu:** Vrátit strukturu obrazovky bez změny dat; nepřidávat toleranci overflow.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PIP-03 | Pracovní položka a další kontakt

- **Stav:** planned. **Priorita:** P1. **Oblast:** pipeline. **Plán/nález:** §6.4, §6.5.
- **Závisí na:** PIP-02, DAT-01, VIS-05.
- **Zdroje:** `preview/moduly/40-obchod.js`, `preview/screens/45-pipeline.html`.
- **Změna:** Identita, částka s významem, další skutečný krok, datum, aktivita a jasné menu. Chybějící akci lze doplnit, ne vymyslet. Next contacts zachovat: manuální followup, jinak sent+7dnů. Last activity se nezaměňuje s In stage.
- **Hotovo, když:** Uživatel uloží kontakt a další krok bez obcházení obrazovek; text nezmizí při serverové chybě; známá/neznámá cena se liší.
- **Ověření:** Keyboard/touch, dlouhé hodnoty, read-only, saving/error a druhá session po ack.
- **Návrat/omezení dopadu:** Zachovat potvrzené kontakty, při chybě přesunu focusu nabídnout standardní detail.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PIP-04 | Přístupné přesuny, potvrzení a bezpečné undo

- **Stav:** planned. **Priorita:** P0. **Oblast:** pipeline. **Plán/nález:** §6.5.
- **Závisí na:** PIP-03, DAT-03, DAT-04.
- **Zdroje:** `preview/moduly/40-obchod.js`, `preview/data.js`.
- **Změna:** Menu/keyboard jsou hlavní garantovaná cesta, pointer drag navíc. Stage změna a undo jsou verzované příkazy s konfliktem.
- **Hotovo, když:** Dotykový scroll funguje, změna čeká na ack a undo nepřepíše novější cizí úpravu.
- **Ověření:** Drag cancel, menu move, keyboard, stale version, timeout po commit a undo race.
- **Návrat/omezení dopadu:** Při regresi vypnout pouze drag; zachovat přístupný verzovaný přesun.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PIP-05 | Filtry, list a bezpečné hromadné akce

- **Stav:** planned. **Priorita:** P1. **Oblast:** pipeline. **Plán/nález:** §6.5.
- **Závisí na:** PIP-04.
- **Zdroje:** `preview/moduly/40-obchod.js`, `preview/screens/45-pipeline.html`, `preview/povel.js`.
- **Změna:** Viditelný scope filtrů a Clear, list parity, omezený explicitní výběr. Hromadný termín/archivace má preview a per-item výsledek.
- **Hotovo, když:** Filtry i součty se shodují; empty filter není prázdná databáze. Bulk neobsahuje autonomní messaging.
- **Ověření:** Kombinace filtrů, refresh/deep link, zero matches, více vybraných verzí a částečný konflikt.
- **Návrat/omezení dopadu:** Vrátit bulk na jednotlivé akce, nikdy ne zahodit informace o neúspěchu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PIP-06 | Využít existující stage historii a vysvětlit Insights

- **Stav:** planned. **Priorita:** P1. **Oblast:** pipeline. **Plán/nález:** §6.6.
- **Závisí na:** PIP-05, VIS-07, SEC-03.
- **Zdroje:** `preview/moduly/40-obchod.js`, `preview/data.js`.
- **Změna:** Použít již zapisované z.historie z novaZakazka/posunFazi, ověřit úplnost a poslední platný vstup do fáze. Žádná duplicitní event tabulka ani fiktivní backfill. Grafy oddělí finanční a proposal populace.
- **Hotovo, když:** In-stage čas z existujícího platného dne, unknown zůstává unknown; žádná falešná hodinová přesnost. Win/loss má výslovně populaci nabídek.
- **Ověření:** Existující historie s opakovaným vstupem, chybné/chybějící datum, denní granularita, CAS append při souběhu, 0/1 event a sum parity.
- **Návrat/omezení dopadu:** Historii zachovat jako data; nepoužít updated_at jako skrytý náhradní čas fáze.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### PIP-07 | End-to-end akceptace Pipeline

- **Stav:** planned. **Priorita:** P0. **Oblast:** qa. **Plán/nález:** §6.7.
- **Závisí na:** PIP-06.
- **Zdroje:** `preview/projdi.js`, `preview/pretek.js`, `preview/console-design-test.js`.
- **Změna:** Přidat plný pracovní scénář, dvě session, responsive/a11y stavy a srovnání počtu kroků před/po.
- **Hotovo, když:** Kontakt, next step, stage, reload a druhé zařízení souhlasí; cílová geometrie a žádná nechtěná kolize; správný empty/error.
- **Ověření:** Built artefakt, staging auth, viewport matrix, bez myši/drag a všechny relevantní stavy z §12.
- **Návrat/omezení dopadu:** Při P0 nepředat Pipeline jako hotovou; zachovat evidence neúspěchu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-01 | Overview, Menu a Driver

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 02/03/40.
- **Závisí na:** VIS-10, SEO-04.
- **Zdroje:** `preview/screens/36-prehled.html`, `preview/screens/02-nabidka.html`, `preview/screens/49-ridic.html`, `preview/moduly/08-prehled.js`.
- **Změna:** Plochy 02/03/40: další práce nahoře, veřejné SEO, stručné počty a navigace podle úkolu. Odlišit Overview od Driver účelem.
- **Hotovo, když:** Na prvním viewportu je skutečná další akce a SEO. Každý modul má pravdivý stav, žádná prázdná proklamace Active.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-02 | Jobs, detail a založení zakázky

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 04/05/06.
- **Závisí na:** PIP-07, VIS-10.
- **Zdroje:** `preview/screens/04-zakazky.html`, `preview/screens/05-zakazka.html`, `preview/screens/06-nova-zakazka.html`, `preview/moduly/40-obchod.js`.
- **Změna:** Plochy 04/05/06: jeden pracovní seznam, detail s kontextem a rychlé validované založení. Sjednotit hodnoty s Pipeline.
- **Hotovo, když:** Create/edit/archive prochází ack a reload, dlouhý název nekolabuje, vazby na klienta a finance jsou dohledatelné.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-03 | Clients a obě varianty detailu

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 12/13/37.
- **Závisí na:** UI-02.
- **Zdroje:** `preview/screens/17-klienti.html`, `preview/screens/18-klient.html`, `preview/screens/46-klient.html`, `preview/moduly/40-obchod.js`.
- **Změna:** Plochy 12/13/37: kontakt, vztahy a next action; odstranit soutěžení dvou detailů pomocí jasné role nebo kompatibilního sjednocení.
- **Hotovo, když:** Každý odkaz otevře správného klienta ve workspace; společné údaje jsou jednou, historii a práci lze dohledat.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-04 | Cash, Cashflow a roční sheet

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 08/35/42.
- **Závisí na:** VIS-10, DAT-05.
- **Zdroje:** `preview/screens/09-kasa.html`, `preview/screens/44-cashflow.html`, `preview/screens/14-kasa-rok.html`, `preview/moduly/20-penize.js`.
- **Změna:** Plochy 08/35/42: skutečnost vs očekávání, jedna hlavní finanční otázka, dohledatelné položky a roční souvislosti.
- **Hotovo, když:** Částky a období grafu/tabulky souhlasí; unknown/negative a DPH nejsou schované; sheet má funkční focus/safe area.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-05 | Runway a scénáře

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 07/43.
- **Závisí na:** UI-04.
- **Zdroje:** `preview/screens/23-vyhled.html`, `preview/screens/28-scenarios.html`, `preview/moduly/60-vyhled.js`, `preview/moduly/85-scenarios.js`.
- **Změna:** Plochy 07/43: předpoklady, scénářové srovnání a reset bez změny skutečných dat; graf má poctivou nejistotu.
- **Hotovo, když:** Úprava scénáře neúčtuje příjem ani nepřepisuje zakázku; reset je předvídatelný a runway navazuje na stejné zdroje.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-06 | Capture, Inbox a Search

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 09/10/11.
- **Závisí na:** VIS-10, DAT-04.
- **Zdroje:** `preview/screens/10-zapis.html`, `preview/screens/11-hromadka.html`, `preview/screens/12-hledani.html`, `preview/moduly/30-zapis.js`, `preview/povel.js`.
- **Změna:** Plochy 09/10/11: rychlý text nebo povolený mikrofon, jednotné zpracování inboxu a keyboard/IME search.
- **Hotovo, když:** Odmítnutý mikrofon nezablokuje text; konverze je atomická; IME/Escape a no matches mají správný focus/status.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-07 | Proposals, Promises, Deadlines a Calendar

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 14/15/16/17.
- **Závisí na:** UI-03, VIS-10, DAT-04.
- **Zdroje:** `preview/screens/19-nabidky.html`, `preview/screens/20-sliby.html`, `preview/screens/24-terminy.html`, `preview/screens/37-kalendar.html`, `preview/moduly/40-obchod.js`, `preview/moduly/65-kalendar.js`, `preview/moduly/70-terminy.js`.
- **Změna:** Plochy 14/15/16/17: práce před KPI, jeden pravdivý stav závazku/termínu, agenda pro malé displeje a skutečné proposal rozhodnutí.
- **Hotovo, když:** Převod nabídky neduplikuje job; splnění slibu/změna data sedí po reloadu; kalendář zvládne DST a dlouhou událost.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok. Navíc end-of-month, overdue a posun termínu.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-08 | Outreach, Leads a Replies

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, F08.
- **Závisí na:** VIS-10, SEC-04.
- **Zdroje:** `preview/screens/27-outreach.html`, `preview/screens/38-automation-leads.html`, `preview/screens/41-automation-replies.html`, `preview/moduly/95-outreach.js`, `preview/moduly/96-lautomation.js`.
- **Změna:** Plochy 20/21/24: zdroj, opt-out, stav draftu a lidská návazná práce. Reálné odpovědi nebo poctivý unavailable.
- **Hotovo, když:** Draft není sent; excluded lead se nezpracuje; chyba 401/500 není zero queue. Uživatel ví, zda má připojený zdroj.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok. Backend error vs empty a duplicate/opt-out.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-09 | Radar, Sends, Accounts a Automation

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, §10.3.
- **Závisí na:** UI-08, DAT-07, SEO-05.
- **Zdroje:** `preview/screens/26-radar.html`, `preview/screens/39-automation-sends.html`, `preview/screens/40-automation-accounts.html`, `preview/screens/42-automation.html`, `preview/moduly/90-radar.js`, `preview/moduly/96-lautomation.js`.
- **Změna:** Plochy 19/22/23/25: zdroje/čas/limity, propojení účtů, autorizace vs health a skutečný transport stav. Zachovat široké čitelné Radar sekce.
- **Hotovo, když:** Mrtvá integrace není označená running; connected/enabled/healthy mají odlišný důkaz. Žádné placené nebo outbound aktivace přes UI redesign.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok. 401/500/timeout source, stale a missing credentials bez jejich výpisu.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-10 | Board, Report, Actions a GitHub

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 26 až 30.
- **Závisí na:** VIS-10, DAT-01, SEC-07.
- **Zdroje:** `preview/screens/29-board.html`, `preview/screens/30-report.html`, `preview/screens/31-ukony.html`, `preview/screens/32-github.html`, `preview/screens/33-pripojeni.html`, `preview/moduly/70-board.js`, `preview/moduly/75-report.js`, `preview/moduly/78-ukony.js`, `preview/moduly/72-github.js`, `preview/moduly/73-pripojeni.js`.
- **Změna:** Plochy 26 až 30: osobní pracovní přehled, report s definovanou populací a bezpečné skutečné GitHub operace. Token pouze lokálně.
- **Hotovo, když:** Report nevydává počet úkolů za kapacitu. GitHub write ukáže skutečný výsledek a token není v exportu/logu.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok. Expired/revoked token a write denied; skutečný write jen explicitně schválený.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-11 | Operations a Documents

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 38/39.
- **Závisí na:** VIS-10.
- **Zdroje:** `preview/screens/47-provoz.html`, `preview/screens/48-dokumenty.html`, `preview/moduly/99-provoz.js`, `preview/moduly/98-bydleni.js`.
- **Změna:** Plochy38/39: zachovat a dokončit skutečné Operations registry smluv/majetku/cest/úkolů a dokumentové akce s původem/oprávněním. Runtime health patří do Automation/Settings, ne místo těchto registrů.
- **Hotovo, když:** Uživatel najde a bezpečně upraví vlastní provozní registry; dokument je dohledatelný a chráněný. Neexistující data nedostanou falešný obsah.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok. Vazby smluv/majetku/cest a nepřístupný soubor.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### UI-12 | First run, Auth, Data, Settings a Privacy

- **Stav:** planned. **Priorita:** P1. **Oblast:** web. **Plán/nález:** §8, plochy 01/31/32/33/34.
- **Závisí na:** VIS-10, SEC-05, SEC-06, DAT-06.
- **Zdroje:** `preview/screens/21-uvod.html`, `preview/screens/34-prihlaseni.html`, `preview/screens/22-data.html`, `preview/screens/13-nastaveni.html`, `preview/screens/43-soukromi.html`, `preview/moduly/50-system.js`, `preview/moduly/74-ucet.js`.
- **Změna:** Plochy 01/31/32/33/34: skutečný onboarding, přístupové chyby, export/import, account lifecycle a pravdivé policy. SEO zůstává veřejné.
- **Hotovo, když:** Začínající uživatel provede první vlastní práci bez demo dat; nastavení má skutečný účinek a mazání odpovídá schématu.
- **Ověření:** Jednotlivé route v built browseru: empty/loaded/error/read-only/saving podle relevance, 320/390/768/1440/1920 Den/Noc; konzole, keyboard, inkoust/kolize a potvrzený serverový tok. Reset hesla, změna session, deletion a restore flow v izolaci.
- **Návrat/omezení dopadu:** Vrátit jen tento screen balík; zachovat datové opravy, ID a deep-link aliasy. Neskrýt chybu za prázdná data.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-01 | Bezpečný provozní přístup a schválený rozsah

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.1.
- **Závisí na:** PLN-01, PLN-03.
- **Zdroje:** `hunter/README.md`, `hunter/systemd/`, `README.md`.
- **Změna:** Potvrdit vlastníka, draft-only, alert, canary limit, nulový paid budget a údržbové okno. Read-only inventář pouze Papayai; tajemství doplnit mimo chat.
- **Hotovo, když:** Známé přístupy/kvóty, rollback a vymezení ScalpFX noninterference; žádné host reboot ani cizí služby bez zvláštního souhlasu.
- **Ověření:** Read-only SHA/units/perms/OS inventory a bezpečný checklist přístupů bez hodnot klíčů.
- **Návrat/omezení dopadu:** Při nejasném oprávnění zachovat services/timery neaktivní; nedohledávat klíče v cizích projektech.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-02 | Autentizovaná readiness pevného modelu a DB

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.1.
- **Závisí na:** OPS-01.
- **Zdroje:** `hunter/mapa.js`, `hunter/mozek.js`, `hunter/databaze.js`, `hunter/mozek-nasucho.js`.
- **Změna:** Jedna rozpočtově omezená sada sond NVIDIA/kanonické DB/Hlídače. Rozlišit connect/read timeout, auth, quota a model contract; bez provider fallback.
- **Hotovo, když:** Skutečný validní inference výstup a DB/schema read; catalog 200 se nepočítá. Token Hlídače má doložené oprávnění, Serper zůstává volitelný.
- **Ověření:** Mock klasifikace chyb a explicitně schválené live sondy s redigovaným výsledkem a deadlinem.
- **Návrat/omezení dopadu:** Po limitu pokusů stop, auth0; neobnovit placenou cestu kvůli timeoutu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-03 | Ověřit RPC, workspace a oprávnění v cíli

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.1, §4.4.
- **Závisí na:** OPS-02, SEC-04.
- **Zdroje:** `supabase/migrations/0022_hunter_outreach.sql`, `hunter/databaze.js`, `hunter/outreach.js`.
- **Změna:** Porovnat read-only skutečné schéma, grants/verze RPC a tenant workspace kontrakt, nejen přítomnost 0022. Migraci až zvlášť schváleně.
- **Hotovo, když:** Writer nemůže cizí workspace; RPC odmítne změněný lead/company a opt-out. Readiness nemá domněnku o prod migraci.
- **Ověření:** Izolované negativní role testy a read-only introspekce cíle; jakýkoliv canary až po úspěchu.
- **Návrat/omezení dopadu:** Nepouštět canary, pokud existuje schema drift; neudělovat široká práva jako rychlou opravu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-04 | Izolovaný Node LTS a bezpečný installer

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.1, OPS-06 z auditu.
- **Závisí na:** OPS-01.
- **Zdroje:** `hunter/systemd/install.sh`, `hunter/systemd/install-nasucho.js`, `hunter/systemd/`, `hunter/beh.js`.
- **Změna:** Pinned Node24 ARM64 prefix/checksum, explicit ExecStart/process.execPath, žádný globální PATH. Posílit preflight o inactive+disabled timers, prázdnou cgroup a atomickou promotion pod zámkem.
- **Hotovo, když:** ScalpFX a systémový Node beze změny; active/transitional/racy unit stav zastaví před prvním zápisem. Podporovaný runtime projde stávající suite.
- **Ověření:** RED/GREEN installer state matrix včetně failed+live cgroup/timer race; checksum mismatch; nasucho na přesném LTS, systemd verify.
- **Návrat/omezení dopadu:** Zastavit vlastní jednotky před návratem binárky; starý root-only archiv, authorization0.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-05 | Ohraničený idempotentní runner pro canary

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.1.
- **Závisí na:** OPS-03, OPS-04.
- **Zdroje:** `hunter/beh.js`, `hunter/outreach.js`, `hunter/nasucho.js`, `hunter/outreach-nasucho.js`.
- **Změna:** Definovat stabilní limit worksetu, resume/idempotenci, maximum calls/tokens/deadline a stop při conflict/opt-out. Canary nesmí skenovat neomezenou DB.
- **Hotovo, když:** Canary zpracuje jen povolené položky a nikdy neodesílá; restart nevytvoří duplicate draft ani znovu nespotřebuje celou pipeline bez důvodu.
- **Ověření:** Bounded selection, restart po jednotlivých krocích, token/call budget, model mismatch a race opt-out.
- **Návrat/omezení dopadu:** Zastavit službu/cgroup a deaktivovat timery; auth0 samotné není kill switch běžícího procesu.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-06 | Run summary, inference souběh a alerty

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.2.
- **Závisí na:** OPS-05.
- **Zdroje:** `hunter/beh.js`, `hunter/outreach.js`, `hunter/mozek.js`, `hunter/systemd/`.
- **Změna:** Bezpečné outcome/phase/count metriky, denní stropy a koordinace inference obou oddělených service identit. Vnější stale alert bez nového placeného monitoringu.
- **Hotovo, když:** Žádná PII/secrets v logu; running/authorized/last_success se liší; 401/429/deadline mají konkrétní stav a deduplikovaný alert.
- **Ověření:** Paralelní služby, permission zámku, quota race, empty vs failed, redakce logu a test doručení alertu.
- **Návrat/omezení dopadu:** Při nespolehlivém budget guardu auth0 a stop služeb; ne pouze schovat alarm.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-07 | Jediný schválený canary do kanonické DB

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.1.
- **Závisí na:** OPS-06.
- **Zdroje:** `hunter/README.md`, `docs/rebuild/`, `docs/16-backlog.md`.
- **Změna:** Po explicitním potvrzení provozního okna spustit omezený skutečný tok, zkontrolovat provenienci/draft/verzi/workspace a poté opět deaktivovat.
- **Hotovo, když:** Doložený inference->RPC->uložený draft bez cizích dat a bez outbound messaging. Přesný počet volání a výsledek známý.
- **Ověření:** Read-before/write/read-after vybraného scope se schválením; žádné plošné či testovací business záznamy v produkci.
- **Návrat/omezení dopadu:** Disable/stop timers, stop service/cgroup, poté auth0; lidské editace v DB nevracet backupem.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-08 | Postupná aktivace a 72h provozní důkaz

- **Stav:** planned. **Priorita:** P0. **Oblast:** ops. **Plán/nález:** §10.2, §13.3.
- **Závisí na:** OPS-07.
- **Zdroje:** `hunter/systemd/`, `docs/rebuild/`, `docs/16-backlog.md`.
- **Změna:** Samostatně schválit timery a sledovat 48h minimum/72h cíl. Service-only restart a izolovaný outage test; host reboot jen v dalším výslovném maintenance okně.
- **Hotovo, když:** Kompletní interval outcomes, žádná tichá chyba/duplicitní draft, fungující alert a bounded recovery; ScalpFX beze změny.
- **Ověření:** Journal/run summaries, model/DB freshness, bezpečný restart vlastních jednotek, quota incident a rollback drill.
- **Návrat/omezení dopadu:** Stop/disable timers, stop celých service cgroups, authorization0; ověřit žádné pokračující zápisy.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### OPS-09 | Zamezit nechtěné aktivaci legacy runtime

- **Stav:** planned. **Priorita:** P1. **Oblast:** ops. **Plán/nález:** §10.3.
- **Závisí na:** PLN-03, SEC-04.
- **Zdroje:** `pomocnik/prohlizec.js`, `pomocnik/klient.js`, `pomocnik/nasucho.js`, `zpravy/opener.js`, `lihunt/`, `linetapp/sw.js`.
- **Změna:** Opravit testovatelný lazy loader/token permissions bez live activation. Zmapovat nepoužívaný generátor a LINET pravý zdroj; izolovat cache origin a historické scheduled větve.
- **Hotovo, když:** LiveHotovo/stubs nejsou obcházené; žádný paid fallback, scraping nebo messaging aktivovaný; cizí CacheStorage se nemaže.
- **Ověření:** Mock lazy load a 0600 perms, import call graph, dva SW/cache namespace scénář a read-only source provenance.
- **Návrat/omezení dopadu:** Legacy ponechat vypnuté; generated bundle neopravovat ručně bez autoritativního zdroje.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### NAT-01 | Potvrdit distribuční identitu a toolchain

- **Stav:** planned. **Priorita:** P0. **Oblast:** native. **Plán/nález:** §11.
- **Závisí na:** PLN-01, PLN-03.
- **Zdroje:** `ios/Papayai/README.md`, `ios/Papayai/Papayai.xcodeproj/project.pbxproj`, `ios/Papayai/Papayai/Info.plist`.
- **Změna:** Zvolit web vs samostatný App Store track, Apple team/bundle ID, podporované zařízení a dostupnost Xcode26+/SDK. Žádný podpis cizím certifikátem.
- **Hotovo, když:** Známý správný projekt/scheme a autorizovaný signing owner; chybějící toolchain není maskovaný statickým testem.
- **Ověření:** Xcode MCP/CLI discovery, xcodebuild version/list bez build claimu; read-only signing readiness.
- **Návrat/omezení dopadu:** Bez přístupu pokračovat webem a evidovat přesný nativní blocker, ne uploadovat unsigned IPA.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### NAT-02 | Opravit native origin a auth callback

- **Stav:** planned. **Priorita:** P0. **Oblast:** native. **Plán/nález:** §11.2, IOS-01.
- **Závisí na:** NAT-01, DAT-01, SEC-05.
- **Zdroje:** `ios/Papayai/Papayai/PapayaiApp.swift`, `preview/ucet.js`, `preview/sklad.js`.
- **Změna:** Specifikovat papayai scheme/trusted origin, síťový capability kontrakt a bezpečný návrat auth. Ne povolit všechna schema obcházením guardu.
- **Hotovo, když:** Skutečný native login/refresh/logout/reset funguje a nepovolí request z cizího originu; session epoch se zachová.
- **Ověření:** HTTP/PWA/native/file a cizí scheme matice, callback replay, background/foreground a fyzické zařízení.
- **Návrat/omezení dopadu:** Neznámé originy fail closed; vrátit native distribuci, ne otevřít web storage všem.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### NAT-03 | Native bridge a jednotná bezpečná session

- **Stav:** planned. **Priorita:** P0. **Oblast:** native. **Plán/nález:** §11.2.
- **Závisí na:** NAT-02, SEC-07.
- **Zdroje:** `ios/Papayai/Papayai/PapayaiApp.swift`, `preview/ucet.js`.
- **Změna:** Allowlist operací/argumentů/top-frame origin, koordinovaný Keychain/session lifecycle a odstranění kopií při logout/delete.
- **Hotovo, když:** Iframe/external URL nemůže číst secret ani spouštět export/privileged akci; žádný service key v bundle.
- **Ověření:** Untrusted message/origin, stale callback, logout in flight, Keychain failure a app restart.
- **Návrat/omezení dopadu:** Vypnout dotčenou bridge capability; nezachovat fallback token v nechráněném logu/storage.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### NAT-04 | Reálný nativní přínos bez druhé aplikace

- **Stav:** planned. **Priorita:** P1. **Oblast:** native. **Plán/nález:** §11.1.
- **Závisí na:** NAT-03, UI-06, DAT-06.
- **Zdroje:** `ios/Papayai/Papayai/PapayaiApp.swift`, `ios/Papayai/Papayai.xcodeproj/project.pbxproj`, `ios/Papayai/Papayai/Info.plist`.
- **Změna:** Vybrat a dokončit quick capture/deep link, systémový export/import a sdílení veřejného reportu. Inbound Share Extension je nový samostatný target se specifikací, ne již existující vlastnost.
- **Hotovo, když:** Alespoň schválené nativní toky skutečně šetří kroky, mají app lifecycle a cancellation. Pokud se inbound extension zvolí, má svůj app-group/privacy/test kontrakt.
- **Ověření:** Fyzické zařízení, share cancel/file permissions, valid/invalid import a veřejný link bez soukromých údajů.
- **Návrat/omezení dopadu:** Vypnout nehotový target/entitlement a neuvádět jej v metadatech; web core zůstane funkční.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### NAT-05 | Privacy, deletion a App Store obsah

- **Stav:** planned. **Priorita:** P0. **Oblast:** native. **Plán/nález:** §11.3.
- **Závisí na:** SEC-06, UI-12, NAT-04.
- **Zdroje:** `ios/Papayai/Papayai/PrivacyInfo.xcprivacy`, `preview/screens/43-soukromi.html`, `ios/Papayai/README.md`.
- **Změna:** Mapa skutečných datových toků, permission usage, retention, support/privacy URLs a App Store labels. Smazání účtu provázat s reálným backendem.
- **Hotovo, když:** Manifest/policy/ASC copy si neodporují; žádné local-only business tvrzení, neověřené offline/sending funkce nebo falešná data.
- **Ověření:** Review proti síťovým requestům, mikrofon denied, deletion v izolaci a checklist required-reason APIs.
- **Návrat/omezení dopadu:** Neschválené právní/retention tvrzení zůstává blocker, nikoli automaticky doplněný slib.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### NAT-06 | Podepsaný archive a interní TestFlight

- **Stav:** planned. **Priorita:** P0. **Oblast:** native. **Plán/nález:** §11.2.
- **Závisí na:** NAT-05, QAL-07.
- **Zdroje:** `ios/Papayai/Papayai.xcodeproj/project.pbxproj`, `ios/Papayai/pripravit.sh`, `.github/workflows/`.
- **Změna:** Reprodukovatelný signed archive, entitlements/version kontrola, schválený upload a skutečné App Store Connect processing.
- **Hotovo, když:** Instalovatelný TestFlight build odpovídá SHA a public/private smlouvě. Unsigned output se nepočítá.
- **Ověření:** Xcode build/archive/export log s redakcí, ASC processing a čistá instalace na zařízení.
- **Návrat/omezení dopadu:** Stop rollout nebo nový opravný build; backend musí zůstat kompatibilní s již instalovanou verzí.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### NAT-07 | Fyzická zařízení a reviewer readiness

- **Stav:** planned. **Priorita:** P0. **Oblast:** native. **Plán/nález:** §11.3.
- **Závisí na:** NAT-06.
- **Zdroje:** `ios/Papayai/README.md`, `docs/rebuild/`.
- **Změna:** VoiceOver, text enlargement, menší/běžný iPhone, iPad dle scope, rotace, memory pressure, auth/offline/deletion/share a omezený review přístup.
- **Hotovo, když:** Všechny deklarované native toky mají důkaz na zařízení; review účet neukazuje Davidova data a cleanup/retention je známá.
- **Ověření:** Podepsaný device checklist a screen recordings bez tajemství; interní/external TestFlight dle souhlasu.
- **Návrat/omezení dopadu:** Submission držet zablokovaný při P0; nepředstírat garantované Apple schválení.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### QAL-01 | Opravit centrální runner a CI manifest bran

- **Stav:** in-progress. **Priorita:** P0. **Oblast:** qa. **Plán/nález:** §12.2.
- **Závisí na:** PLN-03.
- **Zdroje:** `prime/brany.js`, `.github/workflows/`, `docs/16-backlog.md`.
- **Změna:** Nahradit chybějící lovec cestu skutečným Hunterem, doplnit strict shoda a udržované regrese. Preflight cest, skutečný exit a fail-closed missing/spawn/signal.
- **Hotovo, když:** Úmyslně vadný child test dává nenulu; subset se netváří jako full pass; runner nemaže chyby logu a nikdy nezvedá ZNOVU ratchets.
- **Ověření:** Nový unit test runneru přes minimální seam/VM: exit7, ENOENT, signal, unknown gate, env ratchets, log failure a manifest existence. Bez buildu v unit testu.
- **Návrat/omezení dopadu:** Při chybě runneru spouštět známé přímé brány s logy; neoznačit vynechaný test PASS.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### QAL-02 | Coverage ledger a kompletní funkční scénáře

- **Stav:** planned. **Priorita:** P0. **Oblast:** qa. **Plán/nález:** §12.1, §12.3.
- **Závisí na:** UI-01, UI-02, UI-03, UI-04, UI-05, UI-06, UI-07, UI-08, UI-09, UI-10, UI-11, UI-12, SEO-08, PIP-07.
- **Zdroje:** `preview/projdi.js`, `preview/sit.js`, `docs/rebuild/`.
- **Změna:** Pro všech 43 ploch tabulka relevantních stavů, auth rolí a hlavních akcí. Rozlišit zachycený, zkontrolovaný a schválený screenshot.
- **Hotovo, když:** Každá vydaná funkce má real input->ack->reload scénář; N/A je zdůvodněno. Žádný zelený checkbox jen za existenci tlačítka.
- **Ověření:** Built browser a staging dvě session, síťové výpadky a dlouhé obsahy; produkční data se neukládají do logů.
- **Návrat/omezení dopadu:** Při nenaplněné větvi neprohlásit modul za dokončený; scope změnu zapsat.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### QAL-03 | Responzivita a skutečná přístupnost

- **Stav:** planned. **Priorita:** P0. **Oblast:** qa. **Plán/nález:** §7.7, §12.3.
- **Závisí na:** QAL-02, VIS-08.
- **Zdroje:** `preview/check.js`, `preview/stul.js`, `preview/shoda.js`, `preview/skeu-test.js`, `preview/pretek.js`.
- **Změna:** Dokončit viewport/skin/stress matici, keyboard/VoiceOver a skutečný zoom. Baseline viewport cíle neplést s reflow pod klávesnicí.
- **Hotovo, když:** Nula nechtěných kolizí, dostupné poslední ovladače, všechny stage scopes dosažitelné a měřený kontrast/targets.
- **Ověření:** Plné přísné brány, browser i fyzická touch/a11y matice; zaznamenat povolené historické výjimky, ne je rozšířit.
- **Návrat/omezení dopadu:** Opravit zdroj problému; žádné zmenšování textu, tolerance nebo nahrazení testu slabší assertion.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### QAL-04 | Výkon podle stejného profilu

- **Stav:** planned. **Priorita:** P1. **Oblast:** qa. **Plán/nález:** §12.4.
- **Závisí na:** QAL-02.
- **Zdroje:** `preview/build.py`, `preview/app.js`, `preview/grafy.css`, `docs/rebuild/`.
- **Změna:** Měřit bundle/request/main-thread a skutečné problematické rendery. Odstranit prokázané duplicity před lazy loadingem či virtualizací.
- **Hotovo, když:** Bez nevysvětlené regrese baseline; cíle LCP/CLS/lab interaction mají profil a více běhů. Field INP/p75 nejsou vymyšlené z localhost.
- **Ověření:** Chrome performance trace a opakovaný mobilní profil, velikost přenosu a dostupnost během práce; field telemetry jen privacy-safe.
- **Návrat/omezení dopadu:** Vrátit konkrétní optimalizaci, pokud mění pravdu/ovládání; nezměnit kvalitu grafu jen pro skóre.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### QAL-05 | Bezpečnost, obnova a migrační kompatibilita

- **Stav:** planned. **Priorita:** P0. **Oblast:** qa. **Plán/nález:** §4, §12.3.
- **Závisí na:** SEC-03, SEC-04, SEC-06, SEC-07, DAT-06, SEO-08.
- **Zdroje:** `supabase/migrations/`, `preview/sklad-nasucho.js`, `docs/rebuild/`.
- **Změna:** Spustit negativní workspace/RPC tests, epoch A->B race, affected-row ack, export/deletion/restore a old/new klient proti expand schématu.
- **Hotovo, když:** Žádný přenos soukromých dat mezi účty ani stálý zápis staré queue pod novým tokenem. Restore drill neztrácí vazby.
- **Ověření:** Izolovaná DB/API a dvě identity; read-only kontrola prod capabilities před povolením nové write cesty.
- **Návrat/omezení dopadu:** Veřejná registrace/nové write capabilities fail closed do ověření; nevypnout RLS pro test.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### QAL-06 | Pilot skutečných časově úsporných toků

- **Stav:** planned. **Priorita:** P1. **Oblast:** qa. **Plán/nález:** §9.
- **Závisí na:** QAL-02, QAL-03.
- **Zdroje:** `docs/rebuild/`.
- **Změna:** Ověřit s dobrovolníky stejný scénář před/po: najít práci, next contact, capture konverze, peníze, veřejné SEO a account lifecycle.
- **Hotovo, když:** Nejméně 4 z 5 pilotů zvládnou hlavní toky bez navigační pomoci, žádná ztráta dat; problémy mají prioritu a navazující fix.
- **Ověření:** Počet kroků, čas, chybovost a kvalitativní poznámky s minimem osobních dat; nevyvozovat viralitu.
- **Návrat/omezení dopadu:** Při nesplnění opravit workflow, ne jen vysvětlit uživateli, že ho má používat jinak.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### QAL-07 | Konečný neměnný web release candidate

- **Stav:** planned. **Priorita:** P0. **Oblast:** qa. **Plán/nález:** §12.
- **Závisí na:** QAL-01, QAL-03, QAL-04, QAL-05, QAL-06, OPS-09.
- **Zdroje:** `preview/build.py`, `prime/brany.js`, `docs/rebuild/`.
- **Změna:** Jediný build pod zámkem, hash, všechny povinné brány i nové regrese, model/SEO/runtime nasucho a nativní statické kontroly.
- **Hotovo, když:** Všechny výsledky ze stejného konečného artefaktu; actual exit0, nula nových P0, soupis výjimek a neprovedených platformních kontrol.
- **Ověření:** Plná sada §12.2 plus nové testy; oddělit source-injected/built, mock/staging/prod. Bez rebuild během měření.
- **Návrat/omezení dopadu:** Při jediné P0 chybě kandidát není release-ready; starší green nepoužít jako zástupný výsledek.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### REL-01 | Verze, copy a provozní dokumentace

- **Stav:** planned. **Priorita:** P1. **Oblast:** integrace. **Plán/nález:** §14.
- **Závisí na:** QAL-02.
- **Zdroje:** `README.md`, `docs/16-backlog.md`, `docs/03-design.md`, `docs/20-upgrade.md`, `ios/Papayai/README.md`, `hunter/README.md`.
- **Změna:** Verze1.0.1, pravdivý soupis změn, podporované kanály, data/retention/model a runbooky. Odstranit zastaralé sliby, ne historii rozhodnutí.
- **Hotovo, když:** UI/docs/privacy/app metadata popisují stejný skutečný produkt; žádné fake údaje, forbidden pomlčky ani secret.
- **Ověření:** Source citation/path check, codepoint scan, diff check a kontrola dohodnutého scope.
- **Návrat/omezení dopadu:** Vrátit chybný text bez přepisování historických důkazů nebo zakrytí blockeru.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### REL-02 | Integrační review a bezpečné main začlenění

- **Stav:** planned. **Priorita:** P0. **Oblast:** integrace. **Plán/nález:** §13.2.
- **Závisí na:** QAL-07, REL-01.
- **Zdroje:** `tasks/plan.md`, `tasks/todo.md`, `docs/rebuild/`.
- **Změna:** Získat adversarial review stejnými třemi dráhami, porovnat main/Hermes drift, ověřit autorství a připravit non-force integraci. Uživatel již požádal push main.
- **Hotovo, když:** Každý nález má vypořádání, všechny sdílené soubory bez ztráty cizí práce. GitHub main bude obsahovat ověřený kandidát, ne neprověřený merge.
- **Ověření:** Git diff/log/status, review závěry a nutný rerun nad finálním merge tree; žádný git reset cizího stromu.
- **Návrat/omezení dopadu:** Při konfliktu zastavit dotčený merge a vyřešit s vlastníkem; nikdy force push přes novější práci.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### REL-03 | Webové vydání a public-only smoke

- **Stav:** planned. **Priorita:** P0. **Oblast:** release. **Plán/nález:** §13.3.
- **Závisí na:** REL-02, SEO-08.
- **Zdroje:** `docs/rebuild/`, `README.md`.
- **Změna:** Push ověřeného kandidáta na main podle uživatele, ověřit remote SHA a skutečný deployment. Public signup/capabilities aktivovat jen po ověřeném DB schématu.
- **Hotovo, když:** Anonymní SEO, login, správný workspace a základní akce běží na skutečném cíli. Vercel READY není jediný důkaz.
- **Ověření:** Remote ls-remote, Vercel metadata/logy a browser/network smoke; produkční write jen schválený omezený úkon bez fiction.
- **Návrat/omezení dopadu:** Předchozí deployment připraven; schema expand ponechat a zachovat nová data. Neprovádět force rollback main.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### REL-04 | Pozorování produkce a uzavření web větve

- **Stav:** planned. **Priorita:** P0. **Oblast:** release. **Plán/nález:** §13.3.
- **Závisí na:** REL-03.
- **Zdroje:** `docs/rebuild/`, `docs/16-backlog.md`.
- **Změna:** Kontrolovat chyby, auth, SEO freshness/cache a datový sync po24 až48h, provést bezpečný rollback drill v izolaci.
- **Hotovo, když:** Žádná nevysvětlená nová P0, dostupný incident postup a pravdivé kanálové statusy. Runtime soak se vykazuje zvlášť.
- **Ověření:** Read-only provozní evidence, reporty pilotu a delší časové okno, bez vyzrazování provozních dat.
- **Návrat/omezení dopadu:** Při incidentu vrátit web a zastavit dotčené write schopnosti; reportovat skutečný rozsah.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### REL-05 | App Store submission až po native důkazu

- **Stav:** planned. **Priorita:** P0. **Oblast:** release. **Plán/nález:** §11.3.
- **Závisí na:** NAT-07, REL-03.
- **Zdroje:** `ios/Papayai/README.md`, `docs/rebuild/`.
- **Změna:** Po výslovném submission souhlasu vlastníka Apple účtu předat kandidáta, metadata a review notes, sledovat výsledek a opravit nálezy.
- **Hotovo, když:** Doklad odeslaného správného buildu; accepted/needs changes jsou reálné stavy. Žádná garance approval ani univerzálního vkusu.
- **Ověření:** ASC submission/processing a device smoke stejného build number; omezený reviewer přístup bez soukromých dat.
- **Návrat/omezení dopadu:** Stop phased rollout a opravný build; nelze slibovat okamžitý nativní rollback.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.


### REL-06 | Finální evidence, graf a předání

- **Stav:** planned. **Priorita:** P0. **Oblast:** integrace. **Plán/nález:** §14.
- **Závisí na:** REL-04, OPS-08, REL-05.
- **Zdroje:** `tasks/todo.md`, `docs/rebuild/`, `README.md`, `graphify-out/`.
- **Změna:** Zapsat skutečné dokončení po kanálech, výsledky/omezení/kvóty a vlastníka. Aktualizovat AST graf a zvolit potřebný sémantický průchod dokumentů.
- **Hotovo, když:** Všechna odškrtnutí mají aktuální důkaz, main SHA je ověřené na GitHubu. Pokud je některý vnější kanál blokován, celkový status není hotovo.
- **Ověření:** Task DAG/status/evidence scan, git diff/status, final remote SHA a tool/secret audit.
- **Návrat/omezení dopadu:** Nezakrývat blokaci změnou definice done; předat přesné zbývající kroky.
- **Důkaz a zbývající blokace:** zatím žádný implementační důkaz; doplnit konkrétní log/SHA a odlišit aktivaci.
