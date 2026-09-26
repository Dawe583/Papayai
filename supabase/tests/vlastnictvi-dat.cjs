/* Statická kontrola migrace, která oddělí data podle přihlášeného
 * člověka. Bez PGlite a bez databáze: čte text migrace a ptá se,
 * zda vlastnictví opravdu vzniklo a zda nikde neuniká do
 * sdílené infrastruktury. node supabase/tests/vlastnictvi-dat.cjs */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const file = '20260926180000_vlastnictvi_dat.sql';
const sql = fs.readFileSync(path.join(__dirname, '..', 'migrations', file), 'utf8');

let checks = 0;
function check(name, value) { assert.ok(value, name); checks++; }

/* Devatenáct osobních tabulek. Seznam je stejný jako v migraci a
 * musí být v ní uvedený celý, jinak by kontrola prošla na
 * polovině oddělení. */
const OSOBNI = ['klienti', 'zakazky', 'platby', 'sliby', 'zapisy',
  'nabidky', 'naklady', 'rozhodnuti', 'checklisty', 'kontakty',
  'aktivity', 'smlouvy', 'majetek', 'ukoly', 'cesty', 'predplatne',
  'objednavky', 'schuzky', 'sekvence'];

/* Tabulky, kterým se vlastnictví nesmí dotknout. Buď je píše
 * Lov přes service_role, který RLS obchází, nebo je to sdílená
 * infrastruktura, nebo jsou to zjevně singletony. */
const NESMI = ['povoleni', 'firma', 'profily', 'tym', 'nalezy', 'tym_snimek',
  'seodata', 'automation_leads', 'automation_actions', 'automation_accounts',
  'li_settings', 'li_search_usage', 'li_hunt_state'];

/* Ucet pomocika a cile hledani: vlastnik je na radku, ale radek bez
 * vlastnika nevidi nikdo, takze je musi funkce pro prirazeni take
 * obsahnout. Jinak by po migraci tri prihlasene ucty LinkedIn zmizely
 * ze seznamu a nebylo by je jak znovu navazat, protoze by je nevidel
 * ani ten, kdo ma pravo je vazat. Kontroluje se to nizhe. */
const LI_VLASTNIK = ['li_accounts', 'li_targets'];

/* Tři tabulky, které se filtrují přes vlastníka účtu pomocníka,
 * ne přes vlastníka na sobě. Vlastník na řádku u nich být nesmí:
 * plní je Lov, který auth.uid() nemá. */
const LI_UCETEM = ['li_leads', 'li_jobs', 'li_actions'];

/* --- 1. Sloupec vlastníka ---------------------------------------- */

/* Migrace píše seznamy do foreach, takže se v textu objevují
 * několikrát. Osobní seznam musí být vždy celý a vždy stejný,
 * jinak by kontrola prošla na polovině oddělení. */
const bloky = (sql.match(/array\[[^\]]*\]/g) || []).map(b => b.match(/'([a-z_]+)'/g).map(s => s.slice(1, -1)));
const osobni = bloky.filter(b => b.length === OSOBNI.length);
const li = bloky.filter(b => b.length === LI_UCETEM.length);
check('osobní seznam je v migraci čtyřikrát (sloupec, spouštěč, zámky, přiřazení)',
  osobni.length === 4);
check('seznam tří li_* tabulek je v migraci jednou, v oddílu 6', li.length === 1);
check('každý osobní seznam obsahuje přesně těchto devatenáct tabulek',
  osobni.every(b => OSOBNI.every(t => b.indexOf(t) >= 0)));
check('v seznamu tabulek není tabulka, která nesmí být rozdělená',
  bloky.every(b => b.every(t => OSOBNI.concat(LI_UCETEM, LI_VLASTNIK).indexOf(t) >= 0)));
check('osobní ani li_* seznam neobsahuje li_targets, ten má vlastní sloupec',
  osobni.concat(li).every(b => b.indexOf('li_targets') < 0));


check('sloupec vlastníka je přesně ten dohodnutý tvar s kaskadou',
  sql.indexOf("'alter table public.%1$I add column if not exists owner_user_id uuid references auth.users(id) on delete cascade'") >= 0);
check('vlastník není NOT NULL, aby se daly staré řádky nechat bez něj',
  !/owner_user_id uuid[^']*not null/.test(sql));
check('na osobní sloupec je index, jinak by každé stáhnutí šlo sekvenčně',
  sql.indexOf("create index if not exists %1$s_vlastnik on public.%1$I (owner_user_id)") >= 0);

/* --- 2. Spouštěč před vložením ----------------------------------- */

check('funkce dopln_vlastnika existuje',
  /create or replace function public\.dopln_vlastnika\(\)\s*\nreturns trigger\s*\nlanguage plpgsql\s*\nset search_path = pg_catalog/.test(sql));
check('spouštěč doplní vlastníka jen když je sloupec prázdný',
  /if new\.owner_user_id is null then\s+new\.owner_user_id := auth\.uid\(\);\s+end if;/.test(sql));
check('spouštěč vlastníka nepřepisuje',
  !/new\.owner_user_id := auth\.uid\(\)/.test(sql.replace(/if new\.owner_user_id is null then\s+new\.owner_user_id := auth\.uid\(\);/, '')));
check('spouštěč je BEFORE INSERT na každé osobní tabulce',
  /create trigger vlastnik_%1\$s before insert on public\.%1\$I\s+for each row execute function public\.dopln_vlastnika\(\)/.test(sql));
check('spouštěč se před každým založením hází, aby šel soubor znovu spustit',
  /drop trigger if exists vlastnik_%1\$s on public\.%1\$I/.test(sql));
check('spouštěč nepřebírá dotkni_se, ten jen píše zmeneno',
  !/create trigger[^\n]*before insert or update/.test(sql)
    && !/execute function public\.dotkni_se\(\)/.test(sql));

/* --- 3. Zámky filtrují podle vlastníka -------------------------- */

const zamky = sql.slice(sql.indexOf('-- 4. ZAMKY'), sql.indexOf('-- 5. PRISLOUZENI'));
check('vlastní zámky jsou v samostatném oddílu, který jde vyříznout', zamky.length > 200);
check('každá osobní politika ptá na auth.uid()',
  /create policy cte_%1\$s on public\.%1\$I for select to authenticated\s+using \(\(select auth\.uid\(\)\) is not null\s+and owner_user_id = \(select auth\.uid\(\)\)\)/.test(zamky));
check('zápisová politika ptá na auth.uid() v using i with check',
  /create policy pis_%1\$s on public\.%1\$I for all to authenticated\s+using \(\(select auth\.uid\(\)\) is not null\s+and owner_user_id = \(select auth\.uid\(\)\)\)\s+with check \(\(select auth\.uid\(\)\) is not null\s+and owner_user_id = \(select auth\.uid\(\)\)\)/.test(zamky));
check('všech šest výrazů auth.uid() v zámkách je tam (jedna cte, dvě pis)',
  (zamky.replace(/--[^\n]*/g, '').match(/auth\.uid\(\)/g) || []).length === 6);
check('vlastní zámky nesmí spadnout zpět na allowlist je_nas()',
  zamky.replace(/--[^\n]*/g, '').indexOf('je_nas') < 0);
check('zámky nesmějí být bez klauzule to authenticated',
  !/create policy (cte|pis)_%1\$s on public\.%1\$I for (select|all)\s+using/.test(zamky));

/* --- 4. Nic cizího se nesmělo dotknout -------------------------- */

for (const t of NESMI) {
  check('žádný alter na ' + t, !new RegExp('alter\\s+table\\s+public\\.' + t + '\\b').test(sql));
  check('žádný drop policy na ' + t, !new RegExp('drop policy[^;]*on public\\.' + t + '\\b').test(sql));
  check('žádný create policy na ' + t, !new RegExp('create policy[^;]*on public\\.' + t + '\\b').test(sql));
}
const dropy = (sql.replace(/--[^\n]*/g, '').match(/drop policy if exists[^\n]*/g) || []);
const dropySablony = dropy.filter(d => /%1\$s/.test(d));
const dropyPlne = dropy.filter(d => !/%1\$s/.test(d));
check('čtyři drop policy jsou šablony přes %1$I, takže se trefí jen do tabulky z foreach',
  dropySablony.length === 4
    && dropySablony.every(d => /^drop policy if exists (cte|pis)_%1\$s on public\.%1\$I', t\);$/.test(d.trim())));
check('šest psanych drop policy patří jen třem tabulkám, co oddíl 6 spravuje',
  dropyPlne.length === 6
    && dropyPlne.every(d => /^drop policy if exists (cte|pis)_li_(accounts|targets|companies) on public\.li_(accounts|targets|companies);$/.test(d.trim())));
check('migrace nemaže žádnou tabulku ani sloupec',
  !/\bdrop\s+(table|column)\b/.test(sql));
check('tabulka povoleni se jen cte, jinak by nikdo nevstoupil',
  !/\b(insert into|update|delete from|truncate)\s+public\.povoleni\b/.test(sql)
    && /if not exists \(select 1 from public\.povoleni p where lower\(p\.mail\) = hledany\)/.test(sql));
check('žádný grant ani revoke mimo funkci pro přiřazení',
  (sql.match(/^\s*(grant|revoke)\b.*$/gm) || []).every(r => /prirad_vlastnika/.test(r)));

/* --- 5. Krok pro přiřazení stávajících dat ---------------------- */

const prirad = sql.slice(sql.indexOf('create or replace function public.prirad_vlastnika'));
check('funkce pro přiřazení vrací počet řádků', /returns bigint/.test(prirad) && /return celkem;/.test(prirad));
check('funkce pro přiřazení je security definer', /language plpgsql\s*\nsecurity definer/.test(prirad));
check('funkce pro přiřazení má search_path=pg_catalog', /security definer\s*\nset search_path = pg_catalog/.test(prirad));
check('funkce pro přiřazení jde spustit jen přes service_role',
  /coalesce\(auth\.role\(\)::text, ''\) <> 'service_role'[\s\S]*?raise insufficient_privilege/.test(prirad));
check('funkce pro přiřazení je odňatá anon, authenticated i public', [
  /^revoke all on function public\.prirad_vlastnika\(text\) from public;$/m,
  /^revoke all on function public\.prirad_vlastnika\(text\) from anon;$/m,
  /^revoke all on function public\.prirad_vlastnika\(text\) from authenticated;$/m,
  /^grant execute on function public\.prirad_vlastnika\(text\) to service_role;$/m
].every(re => re.test(sql)));
check('funkce pro přiřazení je idempotentní a vlastníka nepřepíše',
  /update public\.%1\$I set owner_user_id = \$1 where owner_user_id is null/.test(prirad));
check('funkce pro přiřazení hledá účet podle e-mailu v auth.users',
  /from auth\.users u\s+where lower\(u\.email\) = hledany/.test(prirad));
check('funkce pro přiřazení nechá spárovat jen adresu, která je v povoleni',
  /not exists \(select 1 from public\.povoleni/.test(prirad));
check('funkce pro přiřazení neuhne, když takový účet není',
  /raise exception 'V auth\.users neni ucet s timto e-mailem\.'/.test(prirad));

/* Účet pomocníka a cíle hledání musí funkce pro přiřazení obsáhnout.
 * Bez toho by po migraci zmizely ze seznamu: u nich je vlastník na
 * řádku a řádek bez vlastníka nevidí nikdo, takže by je neviděl ani
 * ten, kdo má právo je navázat, a nebylo by je čím znovu připojit.
 * Leady, firmy a fronta se za nimi dědí, takže by zmizela i celá
 * automatizace. Kontrola je schválně na textu, ne na chování, proto
 *že databázi tu nemáme. */
const priradBloky = (prirad.match(/array\[[^\]]*\]/g) || []).map(b => b.match(/'([a-z_]+)'/g).map(s => s.slice(1, -1)));
check('funkce pro přiřazení obsahuje účet pomocníka i cíle hledání',
  priradBloky.some(b => LI_VLASTNIK.every(t => b.indexOf(t) >= 0)));
check('účet pomocníka a cíle hledání nejsou mezi nepřidělenými',
  NESMI.every(t => !priradBloky.some(b => b.indexOf(t) >= 0)));

/* --- 6. Migrace jako taková ------------------------------------- */

check('migrace je v obalu, který ostatní mají',
  /^begin;$/m.test(sql) && /^commit;$/m.test(sql) && /notify pgrst, 'reload schema';\ncommit;/.test(sql));
check('hlavička říká, že je to doplněk, ne přepis',
  /TOTO JE DOPLINEK, NE PREPIS/.test(sql) && /NESMI SE MAZAT/.test(sql));
check('hlavička popisuje, co se stane s daty bez vlastníka',
  /CO SE STANE S DATY BEZ VLASTNIKA, DOKUD SE NEPRIRADI/.test(sql)
    && /NENI prazdna, jen bez vlastnika/.test(sql));
check('hlavička vysvětluje, proč cascade, a připomíná, že to mění smazání účtu',
  /CASCADE, NE SET NULL/.test(sql) && /po tehle migraci smazani uctu opravdu smaze/.test(sql));
check('hlavička odůvodňuje, proč spouštěč a ne pole z klienta',
  /SPOUSTEC, NE POLE Z KLIENTA/.test(sql) && /neobejiteln/.test(sql));

/* --- 6. Vlastnictví u Linkedinu, přes účet pomocníka ------------- */

const oddilLi = sql.slice(sql.indexOf('-- 6. VLASTNICTVI U LINKEDINU'));
check('oddíl 6 v migraci je, jinak by ta část neexistovala', oddilLi.length > 1500);

/* li_targets: nemá sloupec k účtu, proto si vlastníka nese sám. */
check('li_targets dostává owner_user_id s kaskadou',
  /alter table public\.li_targets\s*\n\s*add column if not exists owner_user_id uuid references auth\.users\(id\) on delete cascade;/.test(oddilLi));
check('li_targets má index na vlastníka',
  /create index if not exists li_targets_vlastnik on public\.li_targets \(owner_user_id\);/.test(oddilLi));
check('li_targets plní stejný spouštěč před vložením',
  /drop trigger if exists vlastnik_li_targets on public\.li_targets;\s*\ncreate trigger vlastnik_li_targets before insert on public\.li_targets\s*\n\s*for each row execute function public\.dopln_vlastnika\(\);/.test(oddilLi));
/* Počet výrazů se musí počítat na jeden úsek, jinak by se
 * sčítaly vlastníci dvou různých tabulek dohromady. */
const vlastnikV = /[^.\w]owner_user_id = \(select auth\.uid\(\)\)/g;
check('li_targets filtruje přímo na owner_user_id, ve třech výrazech (jedna cte, dvě pis)',
  /create policy cte_li_targets on public\.li_targets for select to authenticated/.test(oddilLi)
    && /create policy pis_li_targets on public\.li_targets for all to authenticated/.test(oddilLi)
    && (oddilLi.slice(oddilLi.indexOf('cte_li_targets on'), oddilLi.indexOf('cte_li_companies on')).match(vlastnikV) || []).length === 3);

/* li_accounts: sloupec už je, chyběla politika. */
check('li_accounts filtruje přímo na owner_user_id, ve třech výrazech (jedna cte, dvě pis)',
  /create policy cte_li_accounts on public\.li_accounts for select to authenticated/.test(oddilLi)
    && /create policy pis_li_accounts on public.li_accounts for all to authenticated/.test(oddilLi)
    && (oddilLi.slice(oddilLi.indexOf('cte_li_accounts on'), oddilLi.indexOf('cte_li_targets on')).match(vlastnikV) || []).length === 3);
check('li_accounts se nesmí dostat mezi tabulky, co dostávají vlastníka nový sloupec',
  !/alter table public\.li_accounts add column/.test(sql));

/* leady, fronta, audit: vlastník se odvozuje z účtu přes account. */
check('leady, fronta a audit filtrují přes li_accounts a auth.uid()',
  /create policy cte_%1\$s on public\.%1\$I for select to authenticated\s+using \(\(select auth\.uid\(\)\) is not null\s+and exists \(select 1 from public\.li_accounts a\s+where a\.id = %1\$I\.account\s+and a\.owner_user_id = \(select auth\.uid\(\)\)\)\)/.test(oddilLi));
check('zápisová politika u nich má exists v using i with check',
  /create policy pis_%1\$s on public\.%1\$I for all to authenticated\s+using \(\(select auth\.uid\(\)\) is not null\s+and exists \(select 1 from public\.li_accounts a\s+where a\.id = %1\$I\.account\s+and a\.owner_user_id = \(select auth\.uid\(\)\)\)\)\s+with check \(\(select auth\.uid\(\)\) is not null\s+and exists \(select 1 from public\.li_accounts a\s+where a\.id = %1\$I\.account\s+and a\.owner_user_id = \(select auth\.uid\(\)\)\)\)/.test(oddilLi));
const oddilLiKod = oddilLi.replace(/--[^\n]*/g, '');
check('v oddílu 6 jsou tři výskyty exists přes li_accounts, jedna cte a dvě pis',
  (oddilLiKod.match(/exists \(select 1 from public\.li_accounts a/g) || []).length === 3);

/* firmy: vlastník se odvozuje po cíli přes target. */
check('firmy filtrují přes li_targets a auth.uid(), tři výrazy',
  (oddilLiKod.match(/exists \(select 1 from public\.li_targets g/g) || []).length === 3
    && (oddilLiKod.match(/g\.id = li_companies\.target/g) || []).length === 3
    && (oddilLiKod.match(/g\.owner_user_id = \(select auth\.uid\(\)\)/g) || []).length === 3);
check('firmy mají with check, ne jen using',
  /create policy pis_li_companies on public\.li_companies for all to authenticated[\s\S]*?with check \(/.test(oddilLi));

/* stav serveru nesmí být sáhnutý. */
for (const t of ['li_hunt_state', 'li_search_usage']) {
  check('oddíl 6 nesmí měnit ' + t,
    !new RegExp('(alter|drop|create|grant|revoke)[^;]*' + t).test(oddilLi.replace(/--[^\n]*/g, '')));
}
check('oddíl 6 nepřidává žádný grant ani revoke',
  !/^\s*(grant|revoke)\b/m.test(oddilLi));

/* Žádná větev nesmí říct "prázdný sloupec uvidí každý". */
check('hlavička zakazuje variantu "je-li sloupec nulový, uvidí ho každý"',
  /Filtr neni "je-li sloupec prazdny, uvidi ho kdokoliv"/.test(sql)
    && /Prazdny\s*\n--   sloupec znamena "nevidi ho nikdo"/.test(sql));
check('hlavička přiznává, že li_settings zůstala otevřená, a proč',
  /JEDNA TABULKA ZBYLA A JE TO ROZHODNUTI PRO TEBA, NE PRO MNE/.test(sql)
    && /public\.li_settings/.test(sql));
check('hlavička rozlišuje zápis Lovu (služební klíč) od zápisu pomocníka (přihlášený člověk)',
  /ZAPIS Lovu \(lihunt\/\) jde sluzebnim klicem/.test(sql)
    && /ZAPIS pomocnika \(pomocnik\/\) naopak NENI sluzebni klic/.test(sql));

/* --- 7. Migrace jako taková ------------------------------------- */

check('migrace je v obalu, který ostatní mají',
  /^begin;$/m.test(sql) && /^commit;$/m.test(sql) && /notify pgrst, 'reload schema';\ncommit;/.test(sql));
check('hlavička říká, že je to doplněk, ne přepis',
  /TOTO JE DOPLINEK, NE PREPIS/.test(sql) && /NESMI SE MAZAT/.test(sql));
check('hlavička popisuje, co se stane s daty bez vlastníka',
  /CO SE STANE S DATY BEZ VLASTNIKA, DOKUD SE NEPRIRADI/.test(sql)
    && /NENI prazdna, jen bez vlastnika/.test(sql));
check('hlavička vysvětluje, proč cascade, a připomíná, že to mění smazání účtu',
  /CASCADE, NE SET NULL/.test(sql) && /po tehle migraci smazani uctu opravdu smaze/.test(sql));
check('hlavička odůvodňuje, proč spouštěč a ne pole z klienta',
  /SPOUSTEC, NE POLE Z KLIENTA/.test(sql) && /neobejiteln/.test(sql));
check('hlavička jmenuje infrastrukturu, kterou RLS filtrovat nesmí',
  /Tajemstvi Lovu/.test(sql) && /service_role ma BYPASSRLS/.test(sql));

console.log('Vlastnictvi dat: sloupec s kaskadou na ' + OSOBNI.length
  + ' tabulkách, spouštěč před vložením, šest záměrných výrazů auth.uid(),'
  + ' u Linkedinu ' + LI_UCETEM.length + ' tabulky přes účet, li_targets a li_companies'
  + ' přes vlastníka, povoleni i stav Lovu nedotčené, přiřazení jen pro'
  + ' service_role a s vráceným počtem. ' + checks + ' checks passed.');
