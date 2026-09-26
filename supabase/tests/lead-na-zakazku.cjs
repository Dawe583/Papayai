/* Lead na zakazku: jedna databazova transakce, klic poctatosti
 * a UI, ktera nehlasi uspech drive, nez server odpovedi.
 *
 * BEZ DATABAZE A BEZ PGLITE (LI-14): migrace se cte jako text a
 * zkouma se jeji struktura, modul 96-lautomation.js se spusti ve
 * VM nad dvojnasobou serveru. Co tim kazda kontrola dokazuje, je
 * napsane u ni: kazda dvojice tvrzeni "co tvrdi" a "proc by
 * bez nej kontrola prosla naprazdno".
 *
 * KONTROLA PROTI ZMĚNĚNÉ KOPII. Na konci jsou negativni kontroly:
 * kazda bere soubory do tmp, jeden z nich zmutuje tak, aby to byla
 * prave chyba, kterou kontrola ma chytit, a pusti na to kopii
 * tohoto testu. Kopie musi spadnout. V repu se pri tom nemeni
 * ani jeden bajt; je-li kontrola slepa, test tohoto testu spadne.
 * node supabase/tests/lead-na-zakazku.cjs */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const vm = require('node:vm');

/* Repl se da prepnout, aby kontrola proti zmenene kopii spustila
 * tentyz test nad zmutovanym adresarem misto nad repem. */
const KOREN = process.env.PAPAYAI_TEST_KOREN || path.join(__dirname, '..', '..');
const BEZ_KONTROL = !!process.env.PAPAYAI_TEST_BEZ_KONTROL;

const MIGRACE = 'supabase/migrations/20260926200000_lead_na_zakazku.sql';
const LAU = 'preview/moduly/96-lautomation.js';
const OBCHOD = 'preview/moduly/40-obchod.js';

function cti(rel) { return fs.readFileSync(path.join(KOREN, rel), 'utf8'); }

let kontrol = 0;
function kdo(name, podminka) {
  assert.ok(podminka, name);
  kontrol++;
}

/* ------------------------------------------------------------------
 * 1. MIGRACE: CO DATABAZE ZABLOKUJE
 * ---------------------------------------------------------------- */

function zkousejMigraci(sql) {
  /* Funkce musi existovat v takovem tvaru, jak je volana z UI:
   * dva textove parametry, jsonb navrat, security definer a pevne
   * search_path. Kdyby search_path chybelo, funkce by hledala
   * ve schematu toho, kdo ji vytvoril, ne v pg_catalog. */
  const fn = /create or replace function public\.li_lead_to_job\(lead_key text, request_key text\)\nreturns jsonb language plpgsql security definer set search_path=pg_catalog as \$\$\n([\s\S]*?)\n\$\$;/.exec(sql);
  kdo('funkce existuje se stejnou signaturou, jsonb, security definer a search_path=pg_catalog', !!fn);
  const telo = fn[1];

  /* Vazba ma byt tabulka, ne sloupec v data blobu zakazky: sloupec
   * by si umela prepisat kazda dalsi synchronizace prohlizece a
   * unikatnost by tim zmizela spolu s vazbou. */
  const ddl = /create table if not exists public\.zakazky_leady \(\n([\s\S]*?)\n\);/.exec(sql);
  kdo('vazba je tabulka, ne sloupec v jsonb', !!ddl);
  const sloupce = ddl[1];

  /* DVE UNIKATNOSTI, JENŽ DATABAZE VYNUCUJE.
   * lead_id primary key: jeden lead, jedna zakazka. Bez toho by
   * kontrolu drzela UI, coz DAT-04 vyslovne zakazuje. */
  kdo('jeden lead ma jednu zakazku, primary key na lead_id',
    /lead_id\s+text primary key references public\.li_leads\(id\) on delete cascade/.test(sloupce));
  /* unique na kluc: jeden klic poctatosti, jedna zakazka. Bez toho
   * by se dva soubehy s timz klicem mohly minout. */
  kdo('jeden klic poctatosti ma jednu zakazku, unique na kluc',
    /constraint zakazky_leady_kluc_uniq unique \(kluc\)/.test(sloupce));
  kdo('vazka drzi odkaz na zakazku a mizi s ni', /zakazka_id\s+text not null references public\.zakazky\(id\) on delete cascade/.test(sloupce));
  kdo('vlastnik vazby je povinny sloupec, ne pole posilane klientem',
    /owner_user_id uuid not null/.test(sloupce));

  /* RLS: tabulka nenecha pryc nikoho a nema zadnou pisovku. Kdyby
   * tu byla pisovka, byla by druha cesta ke stejne veci vedle
   * funkce, coz je prave to, co se tu ma odstranit. */
  kdo('RLS je na tabulce zapnute', /alter table public\.zakazky_leady enable row level security;/.test(sql));
  const politiky = sql.match(/create policy \w+ on public\.zakazky_leady[\s\S]*?;/g) || [];
  kdo('je jedna politika, jen cteci, s podminkou na auth.uid()',
    politiky.length === 1
      && /for select to authenticated/.test(politiky[0])
      && /owner_user_id = \(select auth\.uid\(\)\)/.test(politiky[0]));
  kdo('zapis do vazby nejde z klienta, jen z funkce', !/for insert on public\.zakazky_leady/.test(sql)
    && !/for (all|update) on public\.zakazky_leady/.test(sql));

  /* Cislo zakazky dela databaze, ne prohlizec (data.js:5784 pocita
   * maximum plus jedna, coz davaji dvema lidem stejne cislo). */
  kdo('cislo zakazky ma vlastni sekvenci, odjatou klientum',
    /create sequence if not exists public\.cislo_zakazky start 1;/.test(sql)
    && /revoke all on sequence public\.cislo_zakazky from public;/.test(sql)
    && /revoke all on sequence public\.cislo_zakazky from anon;/.test(sql));
  kdo('cislo se vraci z transakce, ne z klienta',
    /nextval\('public\.cislo_zakazky'\)/.test(telo));

  /* TVAR CISLA MUSI BYT STEJNY, JAKY CTE KLIENT. Klient pocita
   * dalsi cislo jako parseInt(cislo,10) || 0, plus jedna, padStart
   * na tri cifry (data.js:5784-5785). parseInt('ZAK 2026/001',10) je
   * NaN, takze cislo s predponou by vsechna stara cisla zahodilo,
   * maximum by spadlo na nulu a dalsi klientska zakazka by dostala
   * zase 001, tedy presne tu duplicitu, kterou migrace ma odstranit. */
  const klient = cti('preview/data.js');
  kdo('klient porad pocita cislo jako parseInt plus jedna a padne na tri cifry',
    /parseInt\(z\.cislo, 10\) \|\| 0/.test(klient) && /padStart\(3, '0'\)/.test(klient));
  const tvarCisla = (/job_cislo :=\s*([^;]+);/.exec(telo) || [,''])[1].trim();
  kdo('cislo ze serveru je bezpředponove, aby ho parseInt precetl: ' + tvarCisla,
    /^lpad\(poradi, greatest\(3, char_length\(poradi\)\), '0'\)$/.test(tvarCisla));
  kdo('cislo ze serveru nema rok ani vlastni predponu, kterou by parseInt zahodil',
    !/dnes/.test(tvarCisla) && !/'[A-Za-z]{3} /.test(tvarCisla));

  /* SEKVENCE SE POSADI NAD CISLO, KTERE ZAKAZKY UZ MAJI. Bez toho
   * by cislo z funkce mohlo byt stejne, jake ma zakazka zalozena
   * drive v prohlizeci. Predchudce je 0009:32-49, ktery takhle
   * dela to same s objednavkami, a 0003:181 s fakturami. */
  const posun = /do \$\$[\s\S]*?end \$\$;/.exec(sql);
  kdo('sekvence se posadi nad nejvyssi cislo, ktere zakazky uz maji, dopredu',
    !!posun && /setval\('public\.cislo_zakazky', nejvyssi, true\)/.test(posun[0]) && /if nejvyssi > vydane then/.test(posun[0]));
  kdo('posun bere cislo ze zakazky a bere, kolik uz sekvence vydala',
    !!posun && /from public\.zakazky z/.test(posun[0]) && /is_called then s\.last_value else s\.last_value - 1 end/.test(posun[0]));
  kdo('cteni cisla umi i tvar bez lomitka, ktery dava klient',
    !!posun && /reverse\(split_part\(reverse\(z\.cislo\), '\/', 1\)\)/.test(posun[0]));
  kdo('posun neni v tele funkce, aby ho nevolal kazdy kdo ma pokyn',
    posun ? posun.index < sql.indexOf('create or replace function public.li_lead_to_job') : false);

  /* --- Poradi kroku v tele funkce ----------------------------------
   * Poradi je cela deduplikace. Kdyby se kontrola vlastnictvi
   * pohnula za zapis, vznikla by zakazka cizi, kdoz ji umazal
   * az pri kontrole, a kontrola by neplatila pro vetsinu
   * pripadu. */
  const vlozZakazky = telo.indexOf('insert into public.zakazky(');
  const vlozVazby = telo.indexOf('insert into public.zakazky_leady(');
  const kdoj = telo.indexOf("if auth.uid() is null or public.je_nas() is not true then");
  const zamk = telo.indexOf('for update');
  const hledaniKlice = telo.indexOf('where kluc = request_key');
  const hledaniLeadu = telo.indexOf('where lead_id = l.id');
  kdo('zapis existuje a je v tele funkce, tedy v jedne transakci',
    vlozZakazky > -1 && vlozVazby > -1);
  kdo('vnitr funkce nema vlastni transakci, coz by rozdelilo atomovost',
    !/\b(begin|commit|rollback)\b/i.test(telo.replace(/^\s*begin\s*$/m, '')));

  const chyby = telo.match(/raise exception/g) || [];
  const posledniChyba = telo.lastIndexOf('raise exception');
  kdo('chyba v kazdem kroku pred zapisem necha prazdnou databazi, tedy ani zakazku, ani vazbu',
    chyby.length >= 5 && posledniChyba < vlozZakazky);

  /* KLIC POCATOSTI JE VYHODNOCEN, NE JEN PREVZAT. Bez kontroly by
   * null, prazdny retezec i libovolne dlouhy klic proseli az k
   * unique (kluc), kde by prazdny klic spojil vsechny pokusy
   * o nekolika leadech do jedne zakazky. Proto je poradi take
   * zkontrolovane: pred zamenem a zapisem. Poradi pred hledanim
   * klice drzi uz kontrola kdoje, ktera je pred zamenem. */
  const platnyKlic = /if request_key is null or btrim\(request_key\) = '' or char_length\(request_key\) > 200 then\s+raise exception 'A request key is required to turn a lead into a job\.' using errcode='22023';\s+end if;/.test(telo);
  kdo('klic poctatosti je povinny, ne prazdny a ne neomezene dlouhy', platnyKlic);
  kdo('neplatny klic pada drive, nez se cokoli zamkne nebo pise', platnyKlic && telo.indexOf('if request_key is null') < zamk);
  kdo('neplatny klic ma vlastni chybovy kod, ne obecne selhani', /errcode='22023'/.test(telo));
  kdo('chyba o neplatnem klici se nespousteje az za zapisem', platnyKlic && telo.indexOf('raise exception \'A request key is required') < vlozZakazky);
  kdo('kdoj je auth.uid() plus public.je_nas(), jako u ostatnich li_ funkci',
    kdoj > -1 && kdoj < zamk);
  kdo('lead se zamyka pred obema hledanimi, takze dva soubehy se nesminou',
    zamk > -1 && zamk < hledaniKlice && zamk < hledaniLeadu);
  kdo('klic poctatosti se hleda pred zapisem', hledaniKlice > -1 && hledaniKlice < vlozZakazky);
  kdo('lead bez zakazky se hleda taky pred zapisem', hledaniLeadu > -1 && hledaniLeadu < vlozZakazky);
  kdo('klic se hleda drive nez lead: opakovany pokus stejneho klice musi vybrat zakazku bez pristi',
    hledaniKlice < hledaniLeadu);
  kdo('oba INSERTy jsou po obou hledanich, tedy za vsemi kontrolami',
    vlozZakazky > hledaniLeadu && vlozVazby > vlozZakazky);
  kdo('vazba se plne az po zakazce, aby ukazovala na radok, ktery uz existuje',
    vlozVazby > vlozZakazky);

  /* PRIDAVA SE JEDNOU. Dvakrat 'insert into public.zakazky' by
   * vytvorilo dve zakazky pri jednom kliku, coz je chyba, ktery
   * tahle migrace opravuje. */
  kdo('zakazka se vklada jen jednou a vazba taky jen jednou',
    (telo.match(/insert into public\.zakazky\(/g) || []).length === 1
    && (telo.match(/insert into public\.zakazky_leady\(/g) || []).length === 1);
  /* Radek musi byt takovy, aby ho databaze prijala. Sloupec
   * checklist je jsonb (0001:155), takze holy text 'web' by byl
   * chyba a cela migrace by spadla pri prvnim kliknuti. */
  kdo('checklist se zapisuje jako jsonb hodnota, ne jako text',
    /'"web"'::jsonb/.test(telo) && !/'web',/.test(telo));
  kdo('odkazy a historie jsou jsonb, stejne jako v zakazce jine',
    /'\[\]'::jsonb/.test(telo) && /jsonb_build_array\(jsonb_build_object\('faze', 0, 'kdy', dnes\)\)/.test(telo));
  /* Promenna nesmi mit jmeno sloupce, do ktereho se zapisuje: v
   * INSERT VALUES se `nazev` vylozilo jako sloupec noveho radku,
   * ktery je jeste prazdny, a nazev prace by se ztratilo. */
  kdo('promenna nazev se nejmenuje, protoze nazev je sloupec zakazky',
    !/values \([^)]*, nazev,/.test(telo) && /nazev_radku/.test(telo));
  /* ASCII-only komentare v migraci: jinak se o nich neda rict, ze
   * jsou psane bez diakritiky, a v repu se to vetsi jednou splelo. */
  kdo('komentare migrace jsou bez diakritiky',
    !(sql.match(/--[^\n]*/g) || []).some(r => /[^\x00-\x7F]/.test(r)));

  /* VRACENO JE TO, CO SERVER MA. Dve rane vraci stejne
   * zakazku, kterou uz vytvoril, a ne nic noveho. */
  const rani = telo.match(/return jsonb_build_object\('zakazka_id', z\.id, 'cislo', z\.cislo, 'lead_id', l\.id, 'already', true\);/g) || [];
  kdo('oba drive uspesne cesty vracaji existujici zakazku, ne novou', rani.length === 2);
  kdo('nova zakazka se vraci s already=false, tedy server to rikal poprv',
    /return jsonb_build_object\('zakazka_id', job_key, 'cislo', job_cislo, 'lead_id', l\.id, 'already', false\);/.test(telo));
  kdo('klic jinyho uctu se neprijme', /v\.owner_user_id is distinct from auth\.uid\(\) then/.test(telo));
  kdo('klic, ktery uz odpovedel jinemu leadu, se taky neprijme',
    /v\.lead_id is distinct from l\.id then/.test(telo));

  /* VLASTNICTVI, PRESNE PO SCHEMATU Z 20260926180000. */
  kdo('schranka leadu musi patrit prave tomuhle clovekovi',
    /from public\.li_accounts\s+where id = l\.account and owner_user_id = auth\.uid\(\) and active and not smazano/.test(telo));
  kdo('firma leadu musi existovat a nesmi byt smazana',
    /from public\.li_companies where id = l\.company_id and not smazano/.test(telo));
  kdo('cil firmy musi patrit prave tomuhle clovekovi',
    /from public\.li_targets where id = f\.target and owner_user_id = auth\.uid\(\) and not smazano/.test(telo));
  /* DOTAZ BEZ VYJIMKY NENI KONTROLA. Kdyby za timhle selectem
   * chybelo "if not found then raise exception", cizi lead by
   * projel a zakazka by vznikla jemu. Proto se kazde tri
   * vlastnictvi kontroluje jako jeden nepretrzeny blok. */
  const mezi = '(?:(?!select \\* into)[\\s\\S])*?';
  const maKontrolu = kdo2 => new RegExp('select \\* into ' + kdo2 + ' from ' + mezi + 'if not found then\\s+raise exception' + mezi + 'end if;').test(telo);
  kdo('kontrola vlastnictvi schranky je kontrola, ne jen dotaz', maKontrolu('a'));
  kdo('kontrola vlastnictvi firmy je kontrola, ne jen dotaz', maKontrolu('f'));
  kdo('kontrola vlastnictvi cil hledani je kontrola, ne jen dotaz', maKontrolu('g'));
  kdo('lead, ktery v fronta neni, taky pada',
    /select \* into l from public\.li_leads where id = lead_key for update;[\s\S]*?if not found or l\.smazano then\s+raise exception/.test(telo));
  kdo('klic cizi uctu pada, jeste nez se cokoli vrati',
    /if v\.owner_user_id is distinct from auth\.uid\(\) then\s+raise exception/.test(telo));
  kdo('vlastnictvi se nekontroluje pres RLS, ale uvnitr transakce',
    telo.indexOf('owner_user_id = auth.uid()') < vlozZakazky);
  /* Vlastnika radku zakazky plni spoustec public.dopln_vlastnika()
   * (20260926180000). Kdyby ho psala jeste funkce, byly by dva
   * zpusoby, jak urcit vlastnika, a vedely by si pro sebe. */
  kdo('funkce neurcuje vlastnika zakazky podruhe, spoustec to ma',
    !/owner_user_id/.test(telo.slice(vlozZakazky, vlozVazby)));
  kdo('vlastnika vazby plni az po overeni, primo z auth.uid()',
    /insert into public\.zakazky_leady\(lead_id,\s*zakazka_id,\s*kluc,\s*owner_user_id\)\s*\n\s*values \(\s*l\.id,\s*job_key,\s*request_key,\s*auth\.uid\(\)\s*\)/.test(telo));

  /* --- Otevreni funkce pro prihlaseneho, ne pro kohokoli --------- */
  kdo('funkce je odnata public i anon',
    /revoke all on function public\.li_lead_to_job\(text,\s*text\) from public;/.test(sql)
    && /revoke all on function public\.li_lead_to_job\(text,\s*text\) from anon;/.test(sql));
  kdo('funkce je povolena jen prihlasenemu',
    /grant execute on function public\.li_lead_to_job\(text,\s*text\) to authenticated;/.test(sql));
  kdo('grant a revoke se tykaji jen teto funkce a jeji sekvence',
    (sql.match(/^\s*(grant|revoke)\b.*$/gm) || [])
      .every(r => /li_lead_to_job|cislo_zakazky/.test(r)));

  /* --- Migrace jako takova ---------------------------------------- */
  kdo('migrace nema drop table ani drop column',
    !/\bdrop\s+(table|column)\b/.test(sql));
  kdo('nad vazbou neni zadny trigger, ktery by psal vedle funkce', !/create trigger/i.test(sql));
  /* Hlavicka cituje backlog, ne jen sve vlastni slib, takze se
   * overi, ze zdroj, na ktery se odvolava, ten zakaz jeste ma. */
  const todo = cti('tasks/todo.md');
  const dat04 = (/### DAT-04 \|[^\n]*\n([\s\S]*?)\n### /.exec(todo) || ['', ''])[1];
  kdo('hlavicka cituje DAT-04 a ten stale rika, ze retry a dvojklik nesmi zdvojit',
    /DAT-04/.test(sql) && /retry|Retry/.test(dat04) && /dvojklik/.test(dat04));
  kdo('hlavicka rika, proc to neni v UI, a nema druhou vetu bez opory',
    /PROCO TO NELZE NECHAT V UI/.test(sql) && !/tasks\/plan\.md:\d+/.test(sql));
  kdo('jediny drop je politika, kterou ta tabulka jeste nemela',
    (sql.match(/drop policy if exists \w+ on public\.\w+/g) || []).length === 1);
  kdo('migrace je v obalu, ktery ostatni maji',
    /^begin;$/m.test(sql) && /^commit;$/m.test(sql) && /notify pgrst, 'reload schema';\ncommit;/.test(sql));
  kdo('hlavicka rika, proc to neni v UI, a odkazuje na DAT-04',
    /PROCO TO NELZE NECHAT V UI/.test(sql) && /DAT-04/.test(sql) && /20260926180000/.test(sql));
  return kontrol;
}

/* ------------------------------------------------------------------
 * 2. UI: KLIC OD KLIKU A PRAVDA Z ODPOVEDI
 * ---------------------------------------------------------------- */

function zkousejUi(lau) {
  const zacatek = lau.indexOf('var jobKeys = {}');
  /* Konec kusu je komentar, ktery puvodni obsahoval, takze se do
   * nej nezapocita: kontrola se tyka jen noveho kodu. */
  const konec = lau.indexOf('\n  /* Jedna obsluha');
  kdo('modul ma vlastni cestu lead na zakazku', zacatek > -1 && konec > zacatek);
  const cesta = lau.slice(zacatek, konec);
  const radek = /function radekMistniho\(x, dnu\) \{([\s\S]*?)\n  \}/.exec(lau);
  kdo('tlacitko je na mistnim leadu, ne na cizi fronte', !!radek
    && /cipAkce\('mujZakazka', x\.id, 'Make it a job', false\)/.test(radek[1]));
  kdo('akce je zapojena do jedne obsluhy mistnich akci',
    /if \(akce === 'mujZakazka'\) \{/.test(lau) && /udelejZakazku\(lZakazka\)/.test(lau));

  /* Server, ne UI, rozhoduje. Bez rpc by cesta nemohla byt
   * idempotentni, protoze klice i vlastnictvi zna jen databaze. */
  kdo('cesta jde na rpc/li_lead_to_job', /'\/rest\/v1\/rpc\/li_lead_to_job'/.test(cesta));
  kdo('server dostava lead i klic, ne jen lead',
    /body:JSON\.stringify\(\{lead_key:lead\.id,request_key:key\}\)/.test(cesta));
  kdo('klic se vytvori jen jednou na lead a zustava, dokud server nepotvrdi',
    /function klicZakazky\(lead\) \{\s+if \(!jobKeys\[lead\.id\]\) jobKeys\[lead\.id\] = liId\('lk'\);\s+return jobKeys\[lead\.id\];/.test(cesta));
  kdo('klic se rusi az po potvrzeni, ne pred zapisem',
    cesta.indexOf('delete jobKeys[lead.id]') > cesta.indexOf('if (!body.zakazka_id) throw'));
  kdo('dvojklik v jednom okamziku sdili jeden pozadavek',
    /if \(creatingJobs\[lead\.id\]\) return creatingJobs\[lead\.id\];/.test(cesta)
    && /creatingJobs\[lead\.id\] = request;/.test(cesta));
  kdo('server bez potvrzeni neni uspech',
    /if \(!body\.zakazka_id\) throw new Error\('The server did not confirm the job/.test(cesta));

  /* ZADNA OPTIMISTICKA RADKA. D.zmen by pridal radek, ktery server
   * treba nikdy nevytvori, a uzivatel by ho videl taky po reloadu
   * jen do dalsi synchronizace. */
  kdo('cesta nezapisuje do dat pred odpovedi serveru',
    !/D\.zmen\(/.test(cesta) && !/db\.zakazky/.test(cesta));
  /* Klient si nenechava zaznam o vytvorenych zakazkach. Takovy
   * zaznam by byl deduplikace v UI, ktera zavisi od toho, ktery
   * prohlizec se ptal driv, a ne od databaze. */
  kdo('deduplikace neni v UI, jen v databazi',
    !/D\.db\.zakazky/.test(cesta) && !/=\s*body\.zakazka_id/.test(cesta));
  /* Novy kod v modulu se pise bez diakritiky, jako je to v
   * zadani. Kontrola se tyka jen noveho kusu, ne celyho souboru,
   * ktery ma star sve vlastni konvence. */
  kdo('nove komentarze v modulu jsou bez diakritiky',
    !/[^\x00-\x7F]/.test(cesta + radek[1]));

  /* PRAVDA Z HLAŠKY. Serverova hlaska jde na obrazovku, jinak by
   * UI vymyslelo duvod, ktery server nezadal. */
  kdo('serverova hlaska se ukazuje, nez se cokoli jineho',
    /if \(!response\.ok\) throw new Error\(typeof body\.message === 'string' \? body\.message\.slice\(0,300\)/.test(cesta));
  const hlaska = /function udelejZakazku\(lead\) \{([\s\S]*?)\n  \}/.exec(lau);
  kdo('uspech se oznamuje az po odpovedi serveru, ne pred ni',
    !!hlaska && hlaska[1].indexOf('rekni(') > hlaska[1].indexOf('leadToJob(lead)'));
  kdo('dvojity klik nedela druhou hlasku, uz mame jednu odpoved',
    /r\.already \? 'This lead already had job '/.test(lau));

  /* Poradi: odeslat, transakce, stahnout. Stejne jako u
   * approveAndQueue, ktery je v tomhle modulu uz. */
  kdo('poradi je odeslat, rpc, stahnout',
    cesta.indexOf('sklad.srovnej()') < cesta.indexOf('/rest/v1/rpc/li_lead_to_job')
    && cesta.indexOf('/rest/v1/rpc/li_lead_to_job') < cena(cesta, 'sklad.stahni(false)'));
  kdo('dokud bezi synchronizace, cesta jde zpet s vysvetlenim',
    /Synchronization is running\. Wait for it to finish, then create the job\./.test(cesta));
  return kontrol;
}
function cena(text, co) { const i = text.indexOf(co); return i < 0 ? 1e9 : i; }

/* CRM si sve cesty drzi: obchod startuje zakazku vzdy jen
 * formularem, ktery pise clovek, a vlastnih RPC si tam nedela. */
function zkousejObchod(obchod) {
  kdo('obchod nema vlastni serverovou cestu, aby nebyly dve',
    !/\/rest\/v1\/rpc\//.test(obchod) && !/li_lead_to_job/.test(obchod));
  const starty = obchod.match(/formular\.novaZakazka|Etalon\.formular/g) || [];
  kdo('obchod startuje zakazku jen formularem, ne zapisem do dat',
    starty.length >= 2 && !/D\.novaZakazka\(/.test(obchod));
  const radar = /function prevedLeadUi\(id, stav\) \{([\s\S]*?)\n  \}/.exec(obchod);
  kdo('prevod leadu v obchode zustava prevod stavu, ne nova zakazka',
    !!radar && /D\.prevedLeada\(id, stav, duvod\)/.test(radar[1]) && !/novaZakazka/.test(radar[1]));
  kdo('prevod leadu bez duvodu porad nepusti', /if \(!duvod\) \{ rekni\('Write why/.test(obchod));
  return kontrol;
}

/* ------------------------------------------------------------------
 * 3. VM: CHOVANI CESTY, NE JEJI TEXT
 *
 * Dvojnasobina serveru zna jen to, co zna databaze: klic, ktery
 * neco vytvoril, vrati tu samou zakazku. Tvrzeni, ktera z toho
 * vychazeji, se tykaji CLIENTSKI poloviny: ktery klic jde ven,
 * kolikrat, a co udela odmítnutí. Serverovou polovinu (unikatnost
 * na lead_id a na kluc, jedna transakce) overuje cast 1 primo z
 * migrace, protoze tady databaze neni.
 * ---------------------------------------------------------------- */

function prostredi(fetchImpl, odpovedi) {
  const stav = { volani: [], fronta: 0, hlasky: [], stahni: 0, srovnej: 0, zmen: 0 };
  const D = {
    db: { nastaveni: {}, zakazky: [], li_leads: [{ id: 'lead-1', full_name: 'Person', stage: 'NEW' }], li_companies: [], li_jobs: [], li_accounts: [] },
    pri() {},
    fronta() { return stav.fronta; },
    /* Predchozi tvar psal radek sem a teprve potom se ptal servere.
     * Tady je kazdy zapis zakazany, takze by takova cesta spadla
     * hned a nealusila nechat v datech zakazku bez vazby. */
    zmen() { stav.zmen++; throw new Error('OPTIMISTICKY ZAPIS'); },
    den: d => d.toISOString().slice(0, 10), dnes: () => new Date('2026-09-26T00:00:00Z'),
    cislo: String, kusy: (n, s) => n + ' ' + s, datumKratce: String, DNY_2: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
  };
  const u = { kdo: () => ({ uid: 'u-1' }), epoch: () => 1, mam: () => true, token: () => 'token-1',
    adresa: () => 'https://papayai.invalid', klic: () => 'anon-key', priRelaci() {} };
  const sklad = { stav: () => ({ bezi: false }), srovnej: async () => { stav.srovnej++; return {}; },
    stahni: async () => { stav.stahni++; return {}; } };
  const window = {
    Etalon: { data: D, ucet: u, sklad: sklad, app: { rekni: s => stav.hlasky.push(s) } },
    fetch(url, options) {
      stav.volani.push({ url: url, body: JSON.parse(options.body) });
      return fetchImpl(url, options, odpovedi);
    },
    setTimeout() {}, clearTimeout() {}, AbortController
  };
  const expose = 'window.review = { leadToJob: leadToJob, udelejZakazku: udelejZakazku, klicZakazky: klicZakazky };';
  const zdroj = cti(LAU);
  const index = zdroj.lastIndexOf('})();');
  const ctx = vm.createContext(Object.assign({ window, document: { createElement: () => ({}) } },
    { URL, Date, Promise, AbortController, setTimeout: window.setTimeout, clearTimeout: window.clearTimeout, console }));
  vm.runInContext(zdroj.slice(0, index) + expose + zdroj.slice(index), ctx);
  return { api: window.review, stav, D };
}

function odpoved(telo, ok) {
  return { ok: ok !== false, status: ok === false ? 400 : 200, json: async () => telo };
}

/* Dvojnasobina serveru: klic, ktery uz odpovedel, vrati stejnou
 * zakazku. To je jedina vlastnost, kterou migrace slibuje na
 * rozdil od nasich dveri. */
function dvojnasobina(url, options) {
  const pocet = (dvojnasobina.vytvoreno = dvojnasobina.vytvoreno || []);
  const t = JSON.parse(options.body);
  if (pocet.some(v => v.klic === t.request_key)) {
    const existujici = pocet.find(v => v.klic === t.request_key);
    return Promise.resolve(odpoved({ zakazka_id: existujici.id, cislo: existujici.cislo, lead_id: t.lead_key, already: true }));
  }
  const id = 'z-server-' + (pocet.length + 1);
  pocet.push({ klic: t.request_key, id: id, cislo: 'ZAK 2026/00' + (pocet.length + 1) });
  return Promise.resolve(odpoved({ zakazka_id: id, cislo: 'ZAK 2026/00' + pocet.length, lead_id: t.lead_key, already: false }));
}

async function zkousejChovani() {
  /* DVA POKUSY O STEJNY KLIC. Dvakrat se mimo server jde
   * DVAKRAT, ale s TYMZ KLICEM, takze zakazka vznikne jedna a
   * druhy pokus dostane tu samou. */
  dvojnasobina.vytvoreno = [];
  const a = prostredi(dvojnasobina);
  const lead = a.D.db.li_leads[0];
  const p1 = a.api.leadToJob(lead);
  const p2 = a.api.leadToJob(lead);
  kdo('dva kliky v jednom okamziku sdili jeden pozadavek', p1 === p2);
  const r1 = await p1;
  kdo('server potvrdil zakazku s cislem a uz ji nevytvarel podruhe', !!r1.zakazka_id && !!r1.cislo);
  kdo('ven odešel jen jeden pozadavek', a.stav.volani.length === 1);
  kdo('ven šel klic, ne jen id leadu', !!a.stav.volani[0].body.request_key && a.stav.volani[0].body.lead_key === 'lead-1');
  kdo('serverova zakazka se dotahla a klic zmizel az po potvrzeni',
    a.stav.stahni === 1 && a.api.klicZakazky(lead) !== a.stav.volani[0].body.request_key);

  /* DVA POKUSY PO ZTRACENEM SÍTI. Prvni odpoved neprijde, druhy
   * nese STEJNY klic, takze nejde o druhou zakazku. */
  let pokusu = 0;
  const b = prostredi((url, options) => {
    pokusu++;
    if (pokusu === 1) return Promise.reject(new Error('sit spadla'));
    return dvojnasobina(url, options);
  });
  dvojnasobina.vytvoreno = [];
  await assert.rejects(b.api.leadToJob(b.D.db.li_leads[0]), /sit spadla/);
  kdo('prvni pokus bez odpovedi nenezal ani radka do dat', b.stav.zmen === 0);
  const r2 = await b.api.leadToJob(b.D.db.li_leads[0]);
  kdo('retry po ztracenem siti nesl stejny klic', b.stav.volani.length === 2
    && b.stav.volani[0].body.request_key === b.stav.volani[1].body.request_key);
  kdo('retry skoncil jednou zakazkou, ne dvema', !!r2.zakazka_id && dvojnasobina.vytvoreno.length === 1);
  kdo('zadna cesta nezapsala do dat ruku', b.stav.zmen === 0);

  /* ODMÍTNUTÍ. Server rekne sve slovo, obrazovka ho ukaze a data
   * se nemeni. Tady by stara cesta pridala radek, ktery server
   * nikdy nevytvoril. */
  const c = prostredi(() => Promise.resolve(odpoved({ message: 'Only the owner of the sending account of this lead can turn it into a job.' }, false)));
  c.api.udelejZakazku(c.D.db.li_leads[0]);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  kdo('serverova hlaska dosahl na obrazovku',
    c.stav.hlasky.some(h => /Only the owner of the sending account/.test(h)));
  kdo('odmitnuty pokus nechal data tak, jak byla, tedy bez zakazky a bez vazby',
    c.stav.zmen === 0 && c.stav.stahni === 0 && c.D.db.zakazky.length === 0);
  let zakazany = false;
  try { c.D.zmen(() => {}); } catch (e) { zakazany = /OPTIMISTICKY ZAPIS/.test(e.message) && c.stav.zmen === 1; }
  kdo('zapis do dat je v tomhle pripade zakazany, takze predchozi tvar by spadl', zakazany);

  /* 200 BEZ ID JE NEZNÁMÝ VÝSLEDEK, NE ÚSPĚCH. Server, ktery
   * nepotvrdil, nesmi dostat hlasku o vytvorene zakazce. */
  const d = prostredi(() => Promise.resolve(odpoved({})));
  d.api.udelejZakazku(d.D.db.li_leads[0]);
  await new Promise(resolve => setImmediate(resolve));
  await new Promise(resolve => setImmediate(resolve));
  kdo('potvrzeni bez id se neprevede na uspech',
    d.stav.hlasky.some(h => /did not confirm the job/.test(h)) && d.stav.stahni === 0
    && d.D.db.zakazky.length === 0);
  return kontrol;
}

/* ------------------------------------------------------------------
 * 4. NEGATIVNI KONTROLY: KAZDA CHYBA MUSI PADNOUT
 *
 * KAZDA MUTACE JE JEDNO CHYBNE CHOVANI, NE KOSTLIVEK. Repl se
 * kopiruje do tmp, soubor se tam zmutuje a spusti se nad tim.
 * Spadnout musi prave ten assert, ktery chybu ma chytit, ne
 * nejaky nahodny parser, proto se ve vypisu hleda jeho jmeno.
 * ---------------------------------------------------------------- */

const MUTACE = [
  { jmeno: 'optimisticky zapis dat misto odpovedi serveru', soubor: LAU, nahradit: /function udelejZakazku\(lead\) \{/,
    na: "function udelejZakazku(lead) {\n    D.zmen(function (db) { db.zakazky.push({ id: 'z-mistni', nazev: 'Job' }); });" , kdo: 'cesta nezapisuje do dat pred odpovedi serveru' },
  { jmeno: 'uspech ohlaseny pred odpovedi serveru', soubor: LAU, nahradit: /function udelejZakazku\(lead\) \{/,
    na: "function udelejZakazku(lead) {\n    rekni('Job created.');", kdo: 'uspech se oznamuje az po odpovedi serveru, ne pred ni' },
  { jmeno: 'klic k serveru nejde', soubor: LAU, nahradit: 'body:JSON.stringify({lead_key:lead.id,request_key:key})',
    na: 'body:JSON.stringify({lead_key:lead.id})', kdo: 'server dostava lead i klic, ne jen lead' },
  { jmeno: 'kazdy pokus ma novy klic, takze deduplikace neni', soubor: LAU, nahradit: /if \(!jobKeys\[lead\.id\]\) jobKeys\[lead\.id\] = liId\('lk'\);/, na: "jobKeys[lead.id] = liId('lk');",
    kdo: 'klic se vytvori jen jednou na lead a zustava, dokud server nepotvrdi' },
  { jmeno: 'server bez potvrzeni se bere jako uspech', soubor: LAU, nahradit: "if (!body.zakazka_id) throw new Error('The server did not confirm the job. Refresh before trying again.');", na: '/* potvrzeni se nekontroluje */',
    kdo: 'server bez potvrzeni neni uspech' },
  { jmeno: 'deduplikace se presunula do UI', soubor: LAU, nahradit: 'delete jobKeys[lead.id];',
    na: 'delete jobKeys[lead.id];\n        hotovovZakazky[lead.id] = body.zakazka_id;',
    kdo: 'deduplikace neni v UI, jen v databazi' },
  { jmeno: 'dva kliky nezdili jeden pozadavek', soubor: LAU, nahradit: 'if (creatingJobs[lead.id]) return creatingJobs[lead.id];',
    na: '/* sdileni pozadovku zmizelo */',
    kdo: 'dvojklik v jednom okamziku sdili jeden pozadavek' },
  { jmeno: 'vazba se do tabulky nezapise', soubor: MIGRACE, nahradit: /insert into public\.zakazky_leady\(lead_id,\s*zakazka_id,\s*kluc,\s*owner_user_id\)/,
    na: 'insert into public.zakazky_leady_nepouzito(lead_id)',
    kdo: 'zapis existuje a je v tele funkce, tedy v jedne transakci' },
  { jmeno: 'zakazka se vlozi dvakrat, takze dvojklik udela dve', soubor: MIGRACE, nahradit: /^  insert into public\.zakazky\(id, cislo,.*$/m,
    na: r => r + '\n' + r, kdo: 'zakazka se vklada jen jednou a vazba taky jen jednou' },
  { jmeno: 'kontrola vlastnictvi schranky zmizi, takze cizi lead projde', soubor: MIGRACE, nahradit: /  if not found then\r?\n    raise exception 'Only the owner of the sending account of this lead can turn it into a job\.' using errcode='42501';\r?\n  end if;\r?\n/,
    na: '', kdo: 'kontrola vlastnictvi schranky je kontrola, ne jen dotaz' },
  { jmeno: 'klic poctatosti se nehleda', soubor: MIGRACE, nahradit: /  select \* into v from public\.zakazky_leady where kluc = request_key;\n/, na: '',
    kdo: 'lead se zamyka pred obema hledanimi, takze dva soubehy se nesminou' },
  { jmeno: 'unikatnost na lead_id zmizi', soubor: MIGRACE, nahradit: 'lead_id       text primary key references public.li_leads(id) on delete cascade', na: 'lead_id       text references public.li_leads(id) on delete cascade',
    kdo: 'jeden lead ma jednu zakazku, primary key na lead_id' },
  { jmeno: 'checklist jako text misto jsonb, takze migrace spadne na prvnim kliku', soubor: MIGRACE, nahradit: '\'"web"\'::jsonb', na: "'web'",
    kdo: 'checklist se zapisuje jako jsonb hodnota, ne jako text' },
  { jmeno: 'funkce je spustitelna z anon', soubor: MIGRACE, nahradit: 'revoke all on function public.li_lead_to_job(text, text) from anon;', na: '',
    kdo: 'funkce je odnata public i anon' },
  { jmeno: 'funkce bezi s cizim search_path', soubor: MIGRACE, nahradit: 'returns jsonb language plpgsql security definer set search_path=pg_catalog as $$', na: 'returns jsonb language plpgsql security definer as $$',
    kdo: 'funkce existuje se stejnou signaturou, jsonb, security definer a search_path=pg_catalog' },
  { jmeno: 'v CRM pribyla druha serverova cesta', soubor: OBCHOD, nahradit: 'function prevedLeadUi(id, stav) {', na: "function prevedLeadUi(id, stav) {\n  var u = window.Etalon.ucet;\n  window.fetch(u.adresa() + '/rest/v1/rpc/li_lead_to_job', { method: 'POST' });",
    kdo: 'obchod nema vlastni serverovou cestu, aby nebyly dve' },
  { jmeno: 'klic poctatosti se nekontroluje', soubor: MIGRACE,
    nahradit: /  if request_key is null or btrim\(request_key\) = '' or char_length\(request_key\) > 200 then\n    raise exception 'A request key is required to turn a lead into a job\.' using errcode='22023';\n  end if;\n/,
    na: '  if false then\n  end if;\n', kdo: 'klic poctatosti je povinny, ne prazdny a ne neomezene dlouhy' },
  { jmeno: 'kontrola platnosti klicu je az za zapisem', soubor: MIGRACE,
    nahradit: "  if request_key is null or btrim(request_key) = '' or char_length(request_key) > 200 then",
    na: '  if false then', kdo: 'klic poctatosti je povinny, ne prazdny a ne neomezene dlouhy' },
  { jmeno: 'cislo ma predponu, kterou klient neprecete', soubor: MIGRACE,
    nahradit: "  job_cislo := lpad(poradi, greatest(3, char_length(poradi)), '0');",
    na: "  job_cislo := 'ZAK ' || left(dnes, 4) || '/' || lpad(poradi, greatest(3, char_length(poradi)), '0');",
    kdo: 'cislo ze serveru je bezpředponove, aby ho parseInt precetl' },
  { jmeno: 'cislo neni padnute na tri cifry jako u klienta', soubor: MIGRACE,
    nahradit: "  job_cislo := lpad(poradi, greatest(3, char_length(poradi)), '0');", na: '  job_cislo := poradi;',
    kdo: 'cislo ze serveru je bezpředponove, aby ho parseInt precetl' },
  { jmeno: 'sekvence se neposadi nad existujici cisla', soubor: MIGRACE,
    nahradit: "    perform setval('public.cislo_zakazky', nejvyssi, true);", na: '    null;',
    kdo: 'sekvence se posadi nad nejvyssi cislo, ktere zakazky uz maji, dopredu' },
  { jmeno: 'posun sekvence jde zpet, takze cislo znovu vyda', soubor: MIGRACE,
    nahradit: '  if nejvyssi > vydane then', na: '  if nejvyssi >= vydane then', kdo: 'sekvence se posadi nad nejvyssi cislo, ktere zakazky uz maji, dopredu' },
  { jmeno: 'posun nebere, kolik cisel uz sekvence vydala', soubor: MIGRACE,
    nahradit: '  select case when s.is_called then s.last_value else s.last_value - 1 end', na: '  select s.last_value',
    kdo: 'posun bere cislo ze zakazky a bere, kolik uz sekvence vydala' },
  { jmeno: 'cteni cisla nebere tvar bez lomitka, ktery dava klient', soubor: MIGRACE,
    nahradit: "reverse(split_part(reverse(z.cislo), '/', 1))", na: "split_part(z.cislo, '/', 2)",
    kdo: 'cteni cisla umi i tvar bez lomitka, ktery dava klient' },
  { jmeno: 'hlavicka cituje plan, ktery jine drahy prepisuji', soubor: MIGRACE,
    nahradit: '-- tasks/todo.md DAT-04', na: '-- tasks/plan.md:614 a tasks/todo.md DAT-04', kdo: 'hlavicka rika, proc to neni v UI, a nema druhou vetu bez opory' }
];

function zkousejKontroly() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'papayai-lead-na-zakazku-'));
  try {
    for (const rel of [MIGRACE, LAU, OBCHOD, 'preview/data.js', 'tasks/todo.md']) {
      fs.mkdirSync(path.join(tmp, 'repo', path.dirname(rel)), { recursive: true });
      fs.copyFileSync(path.join(KOREN, rel), path.join(tmp, 'repo', rel));
    }
    fs.copyFileSync(__filename, path.join(tmp, 'lead-na-zakazku.cjs'));
    for (const m of MUTACE) {
      const rel = path.join(tmp, 'repo', m.soubor);
      const puvodni = fs.readFileSync(rel, 'utf8');
      const zmutovany = puvodni.replace(m.nahradit, m.na);
      assert.notEqual(zmutovany, puvodni, 'mutace ' + m.jmeno + ' v repu nic nemeni');
      fs.writeFileSync(rel, zmutovany);
      const vysledek = spawnSync(process.execPath, [path.join(tmp, 'lead-na-zakazku.cjs')], {
        env: Object.assign({}, process.env, { PAPAYAI_TEST_KOREN: path.join(tmp, 'repo'), PAPAYAI_TEST_BEZ_KONTROL: '1' }),
        encoding: 'utf8'
      });
      fs.writeFileSync(rel, puvodni);
      const vypis = (vysledek.stdout || '') + (vysledek.stderr || '');
      assert.notEqual(vysledek.status, 0, 'zmenena kopie bez chyby spadla byt: ' + m.jmeno);
      assert.ok(vypis.includes(m.kdo), 'spadla jinak nez ma: ' + m.jmeno + '\n' +
        vypis.split('\n').filter(l => l.includes('AssertionError')).slice(0, 1).join('\n'));
      kontrol++;
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
  return kontrol;
}

/* ------------------------------------------------------------------ */

async function hlavni() {
  kontrol = 0;
  const pred = kontrol;
  zkousejMigraci(cti(MIGRACE));
  const poMigraci = kontrol;
  zkousejUi(cti(LAU));
  zkousejObchod(cti(OBCHOD));
  const poZmenach = kontrol;
  await zkousejChovani();
  if (!BEZ_KONTROL) zkousejKontroly();
  console.log('Lead na zakazku: ' + (poMigraci - pred)
    + ' kontrol v migraci, ' + (poZmenach - poMigraci)
    + ' v UI a obchodu, ' + (kontrol - poZmenach)
    + ' v behu cesty a ' + MUTACE.length + ' zmenenych kopii, ktere musely spadnout. '
    + kontrol + ' checks passed.');
}

if (require.main === module) {
  hlavni().catch(e => { console.error(e); process.exitCode = 1; });
}
module.exports = { zkousejMigraci: zkousejMigraci, zkousejUi: zkousejUi, zkousejObchod: zkousejObchod, zkousejChovani: zkousejChovani, zkousejKontroly: zkousejKontroly };
