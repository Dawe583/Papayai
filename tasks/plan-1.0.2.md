# Papayai: další vývoj po 1.0.1, směr a pořadí

Zapsáno 27. září 2026 na `main` po měřené práci dne. Navazuje na `tasks/plan.md`
(1.0.1) a na ledger `tasks/todo.md`. **Tento plán nevznikl z brainstormu, ale ze
tří měřených zpráv**, které leží vedle a jsou na každé tvrzení dohledatelné:

| zpráva | co měřila |
| --- | --- |
| `scratchpad/plan-1.0.2/backlog-triage.md` | 108 úkolů, dvě kaskády závislostí, sedm rozporů ledgeru, kandidáti z backlogu, kteří v ledgeru nejsou |
| `scratchpad/plan-1.0.2/produkcni-audit.md` | 36 tabulek a 502 leadů v `bsjsrzrdryrltjoobqdv`, jen `select`, nic změněno |
| `scratchpad/plan-1.0.2/vnejsi-rizika.md` | LinkedIn UA 8.2.13, NVIDIA ToS 4.3, deprecated Supabase klíče, Edge limity, Apple 2.5.14 a 4.2 |

## 0. Co se změnilo proti plánu 1.0.1

`tasks/plan.md` §10.4 měl šest položek a všechny jsou hotové nebo zapsané.
Místo dalších šesti položek stejného druhu vychází z produkčního auditu jiný
pořad: **nejdřív peníze a data, pak mrtvé funkce, pak smlouva a vizuál, pak
přístup.** Důvod je v auditu, ne v preferenci.

## 1. Tři věci, které je potřeba vědět dřív, než se cokoli dalšího dělá

**1.1 Strop kreditů za vyhledávání v produkci neexistuje.** Měřeno
`scratchpad/plan-1.0.2/produkcni-audit.md:53`-`:67`: za 2026-09 spotřeba 181
kreditů (serper 172, places 9). Klíč `li_settings.linkedin_search_monthly` má
hodnotu 250 a **v repu je jen jako seed** (`supabase/migrations/0015_li_schema.sql:296`),
nikde se nečte. `lihunt/sber.js:47` má konstantu `SERPER_MESICNE = 500` a
`lihunt/kontrola.js:4` píše doslova „Papayai spotřebu neomezuje“. Úvaha „zbývá
69 z 250“ je bezúčelná, protože 250 nikdo nečte.

**1.2 David a Max si dnes vidí a přepisují cizí data.** Měřeno tamtéž §5: na
`li_leads`, `li_companies`, `li_jobs`, `li_actions`, `li_accounts`,
`li_targets`, `li_settings`, `klienti`, `zakazky` i `li_hunt_state` je politika
`cte_*`/`pis_*` = `public.je_nas()`, což je **„jsi v allowlistu“, ne „jsi to
ty“** (`supabase/migrations/0002_prihlaseni.sql:53`). Jediná skutečná izolace je
`zakazky_leady` (`owner_user_id = (select auth.uid())`), která má 0 řádků.
`owner_user_id` existuje jen v `li_accounts` (1 řádek) a `zakazky_leady` (0);
`li_leads` sloupec nemá. To je přesně ten problém, pro který vzniklo `LI-22`.

**1.3 Tlačítko „Make it a job“ je mrtvé pro každého a pro každý lead.**
`supabase/migrations/20260926200000_lead_na_zakazku.sql:206`-`:208` vyžaduje
`li_targets` řádek vlastněný volajícímu a navázaný na firmu přes
`li_companies.target`. Měřeno: **`li_companies.target is not null` = 0 z 515** a
`li_targets` má 0 řádků. UI (`preview/moduly/96-lautomation.js:2749`) tlačítko
kreslí bez jakékoli kontroly a `:3082` ukáže hlášku serveru doslova. A to
 nepomůže vytvoření cíle: `lihunt/beh.js:115` plní `target` jen při vložení
nové firmy, takže 515 dnešních firem ho mít nebude nikdy. Navíc v produkčním
režimu `hunt_config.mode = 'services'` se `li_targets` v `lihunt/beh.js:50`
zahazuje, takže je v tomto režimu tabulka mrtvá a `beh.js:186` (jediný `throw`)
nedosažitelný.

**K tomu nález, který plán 1.0.1 neobsahoval:** `li_leads` má 502 řádků, ale
**490 z nich nejsou lidé**. Jsou to `synx-lead-*` záznamy firem ve tvaru leadu:
481 bez jména, všech 490 s `account is null` a s `data->'synx'`. Jen 12 řádků
(`ll*`) jsou skuteční LinkedIn leady účtu `max`, a `invited_at` má v celé tabulce
**1 řádek**, zatímco `last_msg_at`, `replied_at`, `meeting_at` a `won_at` mají
**0**. Počet „378 leadů čeká na odeslání“ je tedy 366 falešných řádků a 12
skutečných. Otázka „komu patří 490 leadů bez účtu“ je špatně položená: nejsou
toprospecti.

## 2. Vlny v pořadí, s tím co v každé rozhoduje kdo

### Vlna 1 — jde teď, bez člověka

| # | práce | soubory | přijímací kritérium | brána |
| --- | --- | --- | --- | --- |
| 1.1 | **Strop kreditů musí platit v databázi, ne v klientovi** | nová migrace s RPC, `lihunt/sber.js`, `lihunt/kontrola.js`, `lihunt/zapis.js` | spotřeba nad `li_settings.linkedin_search_monthly` je odmítnutá **serverovou funkcí**, i když klient limit obejde | nová `supabase/tests/` + `migrace-pg` na skutečném PostgreSQL |
| 1.2 | Zmizet mrtvý klíč a mrtvá konstanta | `lihunt/sber.js`, `lihunt/kontrola.js` | v repu není `SERPER_MESICNE` a ani věta „neomezuje“, místo toho odkaz na nastavení | `lihunt`, `lihunt-testy` |
| 1.3 | Opravit faktickou chybu v backlogu | `docs/16-backlog.md:32`-`:34` | tvrzení o `20260922010000` odpovídá `pg_constraint` a 9 řádkům `places` | `fikce` |
| 1.4 | Zapsat, že `supabase_migrations.schema_migrations` není zdroj pravdy | `tasks/todo.md` | záznam s dotazem, který to vyvrací | grep |
| 1.5 | Srovnat `README.md` s fakty o vlastnictví | `README.md` | `README.md:100` neříká „RLS vlastnictví nezná“ | `fikce` |

Číslo stropu je **tvůj údaj**: hodnota 250 už v repu je a v `li_settings` ji
můžeš kdykoli změnit. Já nevolím, jestli má být 250 nebo 500; volím, že musí
věci něco platit.

### Vlna 2 — nejdřív tvoje rozhodnutí, pak práce

| # | rozhodnutí | proč je tvé | varianty |
| --- | --- | --- | --- |
| 2.1 | **LinkedIn UA 8.2.13** (účinné od 3. 11. 2025) zakazuje posílat zprávy自动化mi. `pomocnik/prohlizec.js:60`-`:82` a `:96`-`:119` přes přihlášenou relaci přesně to dělají a riziko nese Maxův osobní účet. `docs/09-agent.md:391`-`:392` to v repu zakazuje vlastním červeným pásmem, ale výjimka pro pomocníka není nikde zapsaná. | je to tvůj účet a tvá volba riskovat | (a) zastavit posílání a nechat pomocníka číst; (b) pokračovat vědomě a zapsat výjimku s důvodem; (c) nechat celou automatizaci stát |
| 2.2 | **NVIDIA API Trial ToS 4.3** zakazuje nahrávat osobní údaje identifikovatelné osoby. `lihunt/profile-research.js:38,68,110,118` posílá text cizího LinkedIn profilu do `integrate.api.nvidia.com`, totéž `li_nvidia_exchange` (`20260919260000:12,18`-`:20`). | smlouva je tvoje, ne kód | (a) vypnout výzkum profilu; (b) nechat a zapsat, že jsi to přijal; (c) posílat jen agregáty |
| 2.3 | **490 `synx` řádků v `li_leads`**: patří do `li_leads`, nebo do vlastní tabulky? | mění to, co UI ukazuje a kolik to váží | (a) vlastní tabulka, (b) nechat, (c) smazat |
| 2.4 | **`li_companies.target` a mrtvé tlačítko**: má se `target` vůbec plnit, nebo se má přepsat podmínka v `li_lead_to_job`? | u `services` lovu cíle neexistují, takže podmínka je v tomto režimu nedosažitelná | (a) plnit `target` i u starých firem; (b) zrušit třetí kontrolu v `li_lead_to_job`; (c) UI tlačítko schovat, když akce nemůže projít |
| 2.5 | **Oddělení dat (`LI-22`)**: nasazení `20260926180000` **schuje 490 leadů a 515 firem oběma, ostatní data přetrví**. `li_leads` se filtruje přes účet (`20260926180000:612-626`), takže **490 z 502 leadů zmizí oběma natrvalo**: `prirad_vlastnika` (`:497-531`) doplňuje `owner_user_id` jen tam, kde je prázdný, a `li_leads.account` vůbec nezapisuje. Zbývajících 12 leadů má `account = 'max'`, ten jediný účet má vlastníka vyplněného, takže zůstanou vidět jen jemu. `li_companies` se filtruje přes cíl (`:634-647`), všech 515 firem má `target = null` a `li_targets` je prázdná, takže **zmizí oběma natrvalo a `prirad_vlastnika` je neobnoví**, protože přiřazuje vlastníka jen řádkům `li_targets` (`:524-531`). Počty 502, 490, 12, 515 a 0 jsou zaznamenaný snímek `produkcni-audit.md`, ne živý dotaz. `service_role` nesmí do chatu ani do repa. | komu patří 462 klientů, 2 zakázky a 12 plateb, je lidské rozhodnutí, a stejně tak co s 490 leady bez účtu a 515 firmami bez cíle, protože RPC je neobnoví | (a) nejprve `prirad_vlastnika` pro oba, pak migrace; (b) před nasazením doplnit `li_leads.account` a navázat `li_companies.target` na cíl, jinak ty dva soubory zůstanou nevidět natrvalo; (c) 490 leadů a 515 firem záměrně karanténit, třeba mimo RLS nebo do vlastní tabulky, a vzdát se jich; (d) migraci odložit |
| 2.6 | **`li_settings` zapisuje kdokoli z allowlistu** (`96b-automation-management.js:243` píše `hunt_account` i `hunt_config` celé, `:68`-`:70` čtyři `autopilot_*` klíče). David může přepsat lov Maxovi. Migrace to vědomě nechává a volá to „vystavené řešení“ | dvě osoby, dvě konfigurace | (a) vlastník per účet; (b) zůstane sdílené a zapsané |
| 2.7 | `VIS-13` medailon v kůži Surface, záměr u obrazovky `ridic`, vizuální smlouva `PLN-02` pro 43 ploch | viz `backlog-triage.md` §Otázky 1–3 | viz tam |

### Vlna 3 — má termín

| # | práce | proč termín | soubory |
| --- | --- | --- | --- |
| 3.1 | **Supabase deprecated `anon` a `service_role` klíče do konce 2026.** Dnes se legacy cesta používá v `supabase/functions/li-discovery/index.ts:9`, `hunter/databaze.js:5,11` a `lihunt/zapis.js:68,70,86`; správná cesta je `JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS'))['default']` | do konce roku 2026 | `hunter/`, `lihunt/zapis.js`, `li-discovery/index.ts` |
| 3.2 | **Edge limity dnes 256 MB, Free 150 s, CPU 2 s** (`supabase.com/docs/guides/functions/limits`). `index.ts:119` má 145 s, což je správně a konzervativně, ale nové limity v repu nikdo necitoval | změna může přijít kdykoli | `supabase/functions/li-discovery/` |
| 3.3 | **Apple 2.5.14** (souhlas a viditelný signál při mikrofonu) je v repu hotový (`ios/Papayai/Info.plist:46`-`:47`, `PapayaiApp.swift:384`-`:393`), ale `docs/29-appstore.md` o mikrofonu neřívá vůbec (`grep` = 0) | plán App Storu tento požadavek nepokrývá | `docs/29-appstore.md` |
| 3.4 | **`hunter/mozek.js:12`-`:13` drží `nvidia/nemotron-3.5-lightning-30b-a3b` ve verzi `1.0-preview` s nulovým fallbackem** a NVIDIA může trial ukončit kdykoli; náhrada `deepseek-ai/deepseek-v4-flash-0731` už skončila HTTP 410 dne 2026-09-21 | bod 8 se už projevil | `hunter/mozek.js` |

### Vlna 4 — vizuální řetěz, visí na `PLN-02`

`VIS-01` až `VIS-09` → `VIS-10` → `UI-04/05/06/07/11` → `QAL-02` → `QAL-04/05/07` →
`REL-02/03` → `REL-04/06`. **`VIS-10` drží 5 ze 6 zbývajících `UI-*`**, takže
bez `PLN-02` stojí největší část vizuálního řetězu. Jediná `UI-*` položka,
kterou `VIS-10` nepotřebuje, je `UI-03`.

### Vlna 5 — přístup, ne práce

`OPS-01/02/03/07/08` (Pi scope, credentials, 72h okno), `NAT-01/02/06/07` (Apple
účet, podpis, zařízení), `QAL-06` (5 pilotů), `REL-04/05`, `LI-06` (otočení
secretu), `LI-07` (zapnutí plánovače), `SEC-05`, `LI-11`. Z `backlog-triage.md`
§Koš C: **18 položek, z převahy přístup, ne práce.**

## 3. Kandidáti z backlogu, které ledger nezná

Všichni mají oporu v `docs/16-backlog.md`, žádný není vymyšlený
(`backlog-triage.md` §Kandidáti): sloučení 33 obrazovek na 11 (bod 4,
OTEVŘENÉ), Nastavení má moc ploch, `0004_bez_sazby.sql` a `0005_tym_snimek.sql`,
vypnutí veřejné registrace, potvrzovací mail, 31 rolovacích výjimek z 33
obrazovek, pět podmínek bodu 8 okruhu 2, akordeonový detail člověka na GitHubu,
export dat před migracemi 9 a 10. **`tasks/todo.md:181` přitom píše „žádná
obrazovka nechybí“** — to je pravda o souborech a nepravda o tom, co backlog
žádá, a obojí je potřeba rozlišit.

## 4. Co už je rozhodnuto a nemá se znovu otevírat

- Migrace `20260926190000`, `20260926200000` a `20260927010000` jsou **v produkci**
  od 27. září 2026, ověřené dotazy i rollbackem.
- `20260926180000` se **neaplikuje**, dokud se nerozhodne komu patří 462
  klientů, 2 zakázky a 12 plateb, **a dokud se nerozhodne, co s 490 leady
  bez `account` a 515 firmami bez `target`**: po migraci je neuvidí nikdo
  a `prirad_vlastnika` je neobnoví. Důkaz: filtr `li_leads` je `exists`
  přes `li_accounts` (`20260926180000:612-626`) a 490 z 502 leadů má
  `account is null` (`produkcni-audit.md:20`), filtr `li_companies` je
  `exists` přes `li_targets` (`:634-647`) a všech 515 firem má
  `target = null`, když `li_targets` má 0 řádků (`produkcni-audit.md:22`,
  `:43`). Samotná funkce (`:497-531`) `li_leads.account` ani
  `li_companies.target` nezapisuje, vlastníka doplňuje jen 19 osobním
  tabulkám, `li_accounts` a `li_targets` (`:524-531`). Počty jsou zaznamenaný
  snímek auditu, ne živý dotaz. Viz Vlna 2 bod 2.5.
- Veřejný signup zůstává fail-closed.
- `VIS-11` je opravené podle smlouvy materiálu, `VIS-12` opravené včetně návratu
  čtyř obrazovek LinkedInu do nabídky a brány `projdi`, která teď čte
  `Etalon.data.MODULY` místo vlastního výčtu.
- `li_claim_hunt` má `execute` pro nikoho, `li_backend_hunt` jen pro
  `service_role`; měřeno na skutečném PostgreSQL.
