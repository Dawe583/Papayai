/* Dve kontroly migrace, ktera da Lovu vlastni stav na kazdy
 * ucet, a jejiho klienta.
 *
 * 1. Staticka: cte text migrace i text starsi migrace, kterou ta
 *    nova nahrazuje, a pta se, jestli ucet opravdu vstoupil do
 *    klice, do stavu, do rezervace a do opravneni.
 * 2. Behavioralni: pusti lihunt/beh.js pres proved() nad
 *    pametovou databazi se tremi ucty a tremi stavy a sleduje,
 *    ktery ucet byl cten, ktery byl rezervovan a kam se zapsala
 *    spotreba.
 *
 * Bez PGlite, bez databaze, bez site a bez poskytovatele.
 * Negativni kontroly se pusti na zmutovane kopii v docasnem
 * adresari, v repu se nic neprepisuje.
 * node supabase/tests/li-hunt-po-uctatech.cjs
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { proved } = require('../../lihunt/beh');

const MIGRACE = '20260926190000_li_hunt_po_uctatech.sql';
const PREDCHOZI = '20260919120000_li_worker_contract.sql';
const migrations = path.join(__dirname, '..', 'migrations');
const cte = f => fs.readFileSync(path.join(migrations, f), 'utf8');
const cteZ = (adresar, f) => fs.readFileSync(path.join(adresar, f), 'utf8');
const beh = fs.readFileSync(path.join(__dirname, '..', '..', 'lihunt', 'beh.js'), 'utf8');

/* Telo funkce od jeji hlavicky po koncove $$; Revize maji
 * hlavicku na jednom radku i na ctyrech, proto se nehleda
 * format, ale jen zacatek a konec. */
function telo(text, jmeno) {
  const zac = text.indexOf('create or replace function public.' + jmeno + '(');
  if (zac < 0) return null;
  const konec = text.indexOf('\n$$;', zac);
  return konec < 0 ? null : text.slice(zac, konec);
}
/* Bez radek s pomlckami: hlavicka migrace popisuje prave to, co
 * se nesmi zmenit, takze by kazda kontrola nad textem chytila
 * i vysvetleni. */
function kod(text) {
  return text.replace(/^--.*$/gm, '');
}
/* Tela se na rozdil od prikazu nad tabulkou nepocitaji jako
 * prikazy: jsou to funkce, ne DML. */
function prikazy(text) {
  return kod(text).replace(/\$\$[\s\S]*?\$\$/g, blok => blok.replace(/[^\n]/g, ' ')).split(';').map(p => p.trim()).filter(Boolean);
}
function radek(text, jmeno) {
  return text.split('\n').filter(r => new RegExp('^\\s*' + jmeno + '\\b', 'i').test(r)).map(r => r.trim());
}

let kontrol = 0;
function ok(podminka, jmeno) { assert.ok(podminka, jmeno); kontrol++; }

/* --- 1. Co tvrdi starsi migrace, to musi byt pravda ---------- *
 *
 * Nova migrace ve sve hlavicce cituje radky starsi. Kdyby ty
 * citaty byly jen odhad, kontrola by hlidala vlastni vymyslenou
 * smlouvu, takze se cte original. */
function puvodniSmlouva() {
  const p = cte(PREDCHOZI);
  ok(/id boolean primary key default true check\(id\)/.test(p), 'puvodni tabulka mela jediny boolean klic');
  ok(/insert into public\.li_hunt_state\(id\) values\(true\)/.test(p), 'puvodni tabulka mela jediny vlozeny radek');
  ok(/insert into public\.li_settings\(key,value,note\) values\('hunt_account'/.test(p), 'puvodni Lov bral ucet z jedineho nastaveni');
  const staraClaim = telo(p, 'li_claim_hunt');
  ok(staraClaim.includes("key='hunt_account' and value=to_jsonb(account_key)"), 'puvodni claim odmital ucet mimo hunt_account');
  ok(/from public\.li_hunt_state where id for update/.test(staraClaim), 'puvodni claim bral lease na jedinem radku');
  ok(/from public\.li_hunt_state where id for update/.test(telo(p, 'li_finish_hunt')), 'puvodni finish bral lease na jedinem radku');
  const cteni = beh.split('\n').filter(r => r.includes("cti('li_hunt_state'"));
  ok(cteni.length === 3, 'klient cte stav Lovu na trech mistech');
  ok(cteni.every(r => r.includes('account=eq.')), 'vsechna tri cteni v klientovi nesou ucet');
  ok(!/key=in\.\(autopilot_stop,autopilot_hunt,hunt_account\)/.test(beh), 'klient uz neporovnava globalni hunt_account');
  ok(/hunt_enabled/.test(beh), 'klient cte i prepinac lovu sveho uctu');
}

/* --- 2. Staticka kontrola nove migrace ----------------------- */
function staticke(text) {
  const n0 = kontrol;
  const k = kod(text);

  /* Klic: ucet misto pravdy. */
  ok(/alter table public\.li_hunt_state add column if not exists hunt_enabled boolean not null default false/.test(k),
    'prepinac lovu je sloupec na stavu uctu a default je false');
  ok(!/hunt_enabled boolean not null default true/.test(k),
    'default true by rozjel ucet, ktery nikdy nebehal');
  /* "Vypnuto" a "nikdy nerozhodnuto" musi byt dva ruzne stavy,
   * jinak opakovany beh migrace zase zapne to, co clovek vypnul. */
  ok(/alter table public\.li_hunt_state add column if not exists hunt_decided boolean not null default false/.test(k),
    'pamet rozhodnuti cloveka je vlastni sloupec, ne odvozeny stav');
  ok((k.match(/alter table public\.li_hunt_state drop constraint if exists li_hunt_state_pkey/g) || []).length === 1,
    'booleanovy primarni klic pada prave jednou');
  ok(!/drop\s+(table|column|policy|schema|database)\b/i.test(k),
    'migrace nemaze tabulku, sloupec ani politiku');
  ok(/create unique index if not exists li_hunt_state_ucet_key\s*\n\s*on public\.li_hunt_state \(account\) where account is not null/.test(k),
    'klicem je ucet, ne pravda');
  ok(/foreign key \(account\) references public\.li_accounts\(id\) on delete cascade/.test(k),
    'smazany ucet si nenecha viset zapnuty stav');
  ok(!/on delete set null/.test(k), 'cizi sloupec nezustava na set null');

  /* Prenos stavu. Ctyri kontroly: presun, zapnuti podle
   * nastaveni, zapnuti podle historie a pojistka na prazdnou
   * tabulku. Kazda musi byt na jeden beh a nesmi se opakovat. */
  const presun = prikazy(text).filter(p => /update public\.li_hunt_state h set account=/.test(p));
  ok(presun.length === 1, 'stav se presuje jednim prikazem');
  ok(/key='hunt_account'/.test(presun[0]) && /h\.account is null/.test(presun[0]),
    'presun bere ucet z nastaveni a jen z radku, ktery jeste zadny ucet nema');
  const podleNastaveni = prikazy(text).filter(p => /set hunt_enabled=true/.test(p) && /h\.account=s\.value/.test(p));
  ok(podleNastaveni.length === 1, 'ucet z nastaveni se zapne jednim prikazem');
  const podleHistorie = prikazy(text).filter(p => /set hunt_enabled=true/.test(p) && /run_number>0 or h\.last_started_at is not null/.test(p));
  ok(podleHistorie.length === 1, 'ucet, ktery uz behal, zustane zapnuty i kdyz nastaveni ukaze jinam');
  /* Oba zapinaci kroky smi sahat jen na radek, o kterem clovek
   * jeste nerozhodl. Bez toho podminka hunt_enabled=false neni
   * poznamka, ale pusteni migrace zase prepsalo vypnuti. */
  ok([podleNastaveni[0], podleHistorie[0]].every(p => /not h\.hunt_decided/.test(p)),
    'oba zapinaci kroky vynechavaji ucet, ktery clovek jiz rozhodl');
  /* Pojistka na prazdnou tabulku taky nesmi vytvorit radek tam,
   * kde clovek lov globalne vypnul. */
  const pojistka = prikazy(text).filter(p => /insert into public\.li_hunt_state/.test(p));
  ok(pojistka.length === 1, 'pojistka na prazdnou tabulku je jediny vlozeny radek');
  ok(/on conflict \(account\) where account is not null do nothing/.test(pojistka[0]) && /not exists\(select 1 from public\.li_hunt_state\)/.test(pojistka[0]),
    'pojistka se na opakovany beh neopakuje');
  ok(pojistka[0].includes("not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='false'::jsonb)"),
    'pojistka nevytvori radek tam, kde clovek lov globalne vypnul');
  /* Kazdy zapis do stavu mimo tela funkci je podmineny a saha
   * jen na radek uctu. last_success_at, status, run_number ani
   * casy se nesmi prepisat, jinak by stav behu zahynul. */
  const stavZapis = prikazy(text).filter(p => /^(insert into|update) public\.li_hunt_state/.test(p));
  ok(stavZapis.length === 4, 'nad stavem jsou ctyri prikazy, ne jeden: ' + stavZapis.length);
  ok(stavZapis.every(p => /\bwhere\b/.test(p)), 'kazdy zapis do stavu ma podminku');
  const sloupce = stavZapis.map(p => {
    const set = /update public\.li_hunt_state h set ([^\n]+)/.exec(p);
    if (set) return set[1].split(',').map(s => s.trim().split(/\s*=/)[0].trim());
    return /insert into public\.li_hunt_state \(([^)]*)\)/.exec(p)[1].split(',').map(s => s.trim());
  }).flat();
  const vkladane = sloupce.filter(s => s === 'id');
  ok(sloupce.filter(s => s !== 'id').every(s => s === 'account' || s === 'hunt_enabled'),
    'presun stavu nepise do statusu, casu ani cisla behu: ' + JSON.stringify(sloupce));
  ok(vkladane.length === 1, 'novy radek doplnuje jen puvodni boolean id, jinak by se rozrostl o dalsi sloupec');
  const setovani = stavZapis.map(p => (/update public\.li_hunt_state h set ([^\n]*)/.exec(p) || [, ''])[1]);
  ok(setovani.every(v => !/(last_success_at|last_finished_at|last_started_at|status|run_number|run_token|lease_expires_at|detail|requested_at)/.test(v)),
    'stav behu se v migraci vubec neprepise, jen se prida sloupec povoleni: ' + JSON.stringify(setovani));

  /* Kazdy prikaz nad tabulkou mimo tela funkci nese ucet. */
  const dml = prikazy(text).filter(p => /public\.li_hunt_state/.test(p) && /^(insert|update|select|delete)/i.test(p));
  ok(dml.length === 4, 'nad stavem jsou ctyri DML prikazy: ' + dml.length);
  dml.forEach((p, i) => ok(/\baccount\b/.test(p), 'prikaz ' + (i + 1) + ' nad stavem nese ucet'));

  /* Rezervace a ukonceni. */
  const claim = telo(text, 'li_claim_hunt');
  ok(!!claim, 'li_claim_hunt je v migraci znovu');
  ok(!/hunt_account/.test(claim), 'claim uz nehleda ucet v jedinem nastaveni');
  ok(/security definer set search_path\s*=\s*pg_catalog/.test(claim), 'claim ma search_path=pg_catalog');
  ok(/from public\.li_accounts where id=account_key and owner_user_id=auth\.uid\(\) and active and not smazano for update/.test(claim),
    'claim si porad drzi vlastnictvi uctu pod zamkem');
  ok(/where account=account_key and hunt_enabled/.test(claim), 'claim rika, ze bez vlastniho zapnuteho radku se n behi'.replace('n behi', 'nebezi'));
  ok(/from public\.li_hunt_state where account=account_key for update/.test(claim), 'lease se bere na radku loveneho uctu');
  ok(/update public\.li_hunt_state set run_token=token[\s\S]*?where account=account_key;/.test(claim), 'claim zapisuje jen na radek loveneho uctu');
  ok(/run_number=run_number\+1/.test(claim), 'cislo behu roste na tomhle uctu');
  ok(/h\.lease_expires_at>now\(\)/.test(claim) && /h\.last_success_at>now\(\)-make_interval\(hours=>hours\)/.test(claim)
     && /h\.status='failed' and h\.last_finished_at>now\(\)-interval '15 minutes'/.test(claim) && /not pending_model/.test(claim),
    'claim si drzi interval, utlum po neuspechu i cekani na nezpracovany model');
  ok(!/li_hunt_state[^;\n]*\bwhere id\b/.test(claim), 'v claimu neni ani jedno misto, kde by se cetl jediny sdileny radek');

  const finish = telo(text, 'li_finish_hunt');
  ok(!!finish, 'li_finish_hunt je v migraci znovu');
  ok(/security definer set search_path\s*=\s*pg_catalog/.test(finish), 'finish ma search_path=pg_catalog');
  ok(/from public\.li_hunt_state where account=account_key for update/.test(finish), 'finish si bere stav sveho uctu');
  ok(/h\.run_token is distinct from run_token/.test(finish), 'finish jeste hlida vlastni token rezervace');
  ok(/update public\.li_hunt_state set lease_expires_at=null[\s\S]*?where account=account_key;/.test(finish), 'finish ukoncuje jen vlastni rezervaci');
  ok(!/li_hunt_state[^;\n]*\bwhere id\b/.test(finish), 'v finishu neni ani jedno misto, kde by se cetl jediny sdileny radek');

  const request = telo(text, 'li_request_hunt');
  ok(!!request, 'li_request_hunt je v migraci znovu');
  ok(!/hunt_account/.test(request), 'zadani behu uz nehleda ucet v jedinem nastaveni');
  ok(/security definer set search_path\s*=\s*pg_catalog/.test(request), 'zadani behu ma search_path=pg_catalog');
  ok(/join public\.li_hunt_state s on s\.account=a\.id and s\.hunt_enabled/.test(request)
     && /a\.owner_user_id=auth\.uid\(\)/.test(request) && /order by a\.id limit 1/.test(request),
    'zadani behu si vybere ucet, ktery vlastni prihlaseny clovek');
  ok(/update public\.li_hunt_state set requested_at=now\(\) where account=chosen;/.test(request), 'zadani behu zapisuje jen na radek vybraneho uctu');
  ok(/create or replace function public\.li_request_hunt\(\)/.test(k), 'zadani behu ma nadale bezargumentovou podobu, jakou vola Edge funkce');

  /* Prepinac v UI zapina lov pro ten ucet, kterym se prepina. */
  const prepinac = telo(text, 'li_set_outreach_mode');
  ok(!!prepinac, 'li_set_outreach_mode je v migraci znovu');
  ok(/security definer\s+set search_path\s*=\s*pg_catalog/.test(prepinac), 'prepinac ma search_path=pg_catalog');
  ok(/insert into public\.li_hunt_state \(id,account,hunt_enabled,hunt_decided\) values \(true,account_key,enabled,true\)\s*\n\s*on conflict \(account\) where account is not null do update set hunt_enabled=excluded\.hunt_enabled,hunt_decided=true;/.test(prepinac),
    'stejny vypinac zapise povoleni lovu pro prave ten ucet a pamatuje, ze clovek rozhodl');
  ok(/where id=account_key and owner_user_id=owner_id/.test(prepinac), 'vypinac porad chce vlastnictvi uctu');
  ok(/'hunt_account',to_jsonb\(account_key\)/.test(prepinac), 'vypinac porad zapisuje i vybrany ucet, ktery UI cte');

  /* Tajemstvi jsou jedna na cely Lov, takze je spravuje vlastnik
   * libovolneho zapnuteho uctu, ne jednoho vybraneho. */
  const status = telo(text, 'li_discovery_config_status');
  ok(!!status, 'li_discovery_config_status je v migraci znovu');
  ok(/a\.owner_user_id=auth\.uid\(\)/.test(status) && /exists\(select 1 from public\.li_hunt_state s where s\.account=a\.id and s\.hunt_enabled\)/.test(status),
    'stav tajemstvi vyzaduje vlastnictvi zapnuteho uctu');
  ok(!/hunt_account/.test(status), 'stav tajemstvi uz nehleda jediny vybrany ucet');
  ok(/raise exception 'Discovery account owner required\.' using errcode='42501';/.test(status), 'chybova veta tajemstvi zostava stejna');
  ok(!/create or replace function public\.li_configure_discovery/.test(k), 'funkce, ktera vola jen status, se neprepise');

  /* Planovac se nepta Edge funkce, kdyz neni co bezet. */
  const tick = telo(text, 'li_discovery_tick');
  ok(!!tick, 'li_discovery_tick je v migraci znovu');
  ok(/security definer set search_path\s*=\s*pg_catalog/.test(tick), 'planovac ma search_path=pg_catalog');
  ok(/from public\.li_hunt_state s join public\.li_accounts a on a\.id=s\.account\s*\n\s*where s\.hunt_enabled and a\.active and not a\.smazano and a\.owner_user_id is not null/.test(tick),
    'planovac se zepta jen na zapnuty a svazany ucet');
  ok(/body:='\{"action":"run"\}'::jsonb/.test(tick), 'planovac porad posila stejny pozadavek');
  ok(!/create or replace function public\.li_backend_hunt/.test(k), 'obal rezervacemi zustava beze zmeny');

  /* Bezpecnostni obalka vsech prepisanych funkci. */
  const prepsane = ['li_claim_hunt', 'li_finish_hunt', 'li_request_hunt', 'li_set_outreach_mode', 'li_discovery_config_status', 'li_discovery_tick'];
  prepsane.forEach(jmeno => ok(/security definer\s+set search_path\s*=\s*pg_catalog/.test(telo(text, jmeno)), jmeno + ' ma search_path=pg_catalog'));
  ok(!/security definer/i.test(k.replace(/security definer\s+set search_path\s*=\s*pg_catalog/g, '')), 'zadna jina funkce neni security definer');
  ['li_request_hunt', 'li_set_outreach_mode', 'li_discovery_config_status'].forEach(jmeno =>
    ok(/auth\.uid\(\)/.test(telo(text, jmeno)), jmeno + ' pta na prihlaseneho cloveka'));
  ['li_claim_hunt', 'li_finish_hunt'].forEach(jmeno =>
    ok(/auth\.uid\(\)/.test(telo(text, jmeno)), jmeno + ' si bere vlastnika uctu od prihlaseneho cloveka'));
  ok(!/auth\.uid\(\)/.test(tick), 'planovac si zadnou identitu nebere, bezi jen pro service_role');
  ok(!/create policy/i.test(k) && !/enable row level security/i.test(k), 'opravneni ke cteni stavu se v teto migraci nemeni');
  ok(!/^\s*(create|alter|drop)\s+role\b/im.test(k), 'migrace nevytvari ani nemeni role');

  /* Prava. Rezervace zustavaji odnate vsem, vcetne service_role,
   * protoze jedina cesta je li_backend_hunt. */
  const revokes = radek(k, 'revoke'), grants = radek(k, 'grant');
  ok(revokes.length === prepsane.length, 'kazda prepisana funkce ma vlastni radek revoke: ' + revokes.length);
  ok(grants.length === 4, 'grantu jsou ctyri: ' + grants.length);
  ok(grants.every(g => /to (authenticated|service_role);?$/.test(g)), 'zadny grant nesmi byt pro public nebo anon');
  ok(grants.every(g => /^grant execute on function/.test(g)), 'granty jsou jen na funkce');
  ok(!grants.some(g => /on (public\.)?li_hunt_state|on table/i.test(g)), 'tabulka stavu si nepridava zadny grant');
  ok(!grants.some(g => /li_claim_hunt|li_finish_hunt/.test(g)), 'rezervace nemaji zadny grant');
  ok(/revoke all on function public\.li_claim_hunt\(text\) from public,anon,authenticated,service_role;/.test(k), 'claim je odnaty i service_role');
  ok(/revoke all on function public\.li_finish_hunt\(text,uuid,boolean,text\) from public,anon,authenticated,service_role;/.test(k), 'finish je odnaty i service_role');
  ['li_request_hunt()', 'li_set_outreach_mode(text,boolean)', 'li_discovery_config_status()'].forEach(sig => {
    ok(revokes.some(r => r.includes(sig) && /from public,anon/.test(r)), sig + ' je odnaty public a anon');
    ok(grants.some(g => g.includes(sig) && /to authenticated;?$/.test(g)), sig + ' je udeleny jen prihlasenym');
  });
  ok(/revoke all on function public\.li_discovery_tick\(\) from public,anon,authenticated;/.test(k)
     && /grant execute on function public\.li_discovery_tick\(\) to service_role;/.test(k),
    'planovac zustava jen pro service_role');
  return kontrol - n0;
}

/* --- 3. Behavioralni kontrola klienta ----------------------- *
 *
 * Tri ucty, tri vlastnici, tri stavy. Pametovy klient umi
 * filtrovat stejne jako PostgREST, a umi i leaky rezim, ktery
 * filtr zignoruje: to je protivaha pro stav, kdyby klient
 * ucet ve filtru netahal. */
const minuta = 60000, hodina = 3600000;
function stav(ucet, extra) {
  return Object.assign({ account: ucet, status: 'idle', run_number: 1, run_token: null, lease_expires_at: null, hunt_enabled: true, last_finished_at: null, last_success_at: null }, extra);
}
function pamet(stavy, { leaky = false } = {}) {
  const cteJsem = [];
  const db = { li_companies: [], li_leads: [], li_search_usage: [], li_targets: [{ id: 'target', active: true, segment: 'admin', countries: ['CZ'], keywords: ['evidence'], data: { places: { dotazy: ['fixture services'] } } }] };
  const ucty = ['ucet-a', 'ucet-b', 'ucet-c'].map((id, i) => ({ id, active: true, smazano: false, owner_user_id: 'clovek-' + (i + 1), segments: [], data: { podpis: 'Fixture sender' } }));
  const client = {
    async cti(table, query = '') {
      cteJsem.push([table, query]);
      if (table === 'li_hunt_state') {
        const hledane = /account=eq\.([^&]*)/.exec(query);
        const radky = (!leaky && hledane) ? stavy.filter(s => s.account === decodeURIComponent(hledane[1])) : stavy;
        return structuredClone(radky);
      }
      if (table === 'li_settings') return query.includes('key=eq.hunt_config') ? [{ key: 'hunt_config', value: {} }] : [{ key: 'autopilot_stop', value: false }, { key: 'autopilot_hunt', value: true }];
      if (table === 'li_targets') return structuredClone(db.li_targets);
      if (table === 'li_accounts') {
        const hledane = /id=eq\.([^&]*)/.exec(query);
        return structuredClone(hledane ? ucty.filter(a => a.id === decodeURIComponent(hledane[1])) : ucty);
      }
      if (table === 'li_companies' || table === 'li_leads') return structuredClone(db[table]);
      return [];
    },
    async rpc(name, args) {
      if (name === 'li_claim_hunt') {
        /* Stejna pravidla jako v li_claim_hunt, aby pametovy
         * klient neradil jinak nez databaze. */
        const radek = stavy.find(s => s.account === args.account_key);
        if (!radek || !radek.hunt_enabled) return null;
        if (radek.lease_expires_at && Date.parse(radek.lease_expires_at) > Date.now()) return null;
        if (radek.last_success_at && Date.parse(radek.last_success_at) > Date.now() - 168 * hodina) return null;
        if (radek.status === 'failed' && Date.parse(radek.last_finished_at) > Date.now() - 15 * minuta) return null;
        radek.run_token = 'lease-' + args.account_key;
        radek.status = 'running';
        radek.lease_expires_at = new Date(Date.now() + hodina).toISOString();
        radek.last_finished_at = null;
        radek.run_number = (radek.run_number || 0) + 1;
        return radek.run_token;
      }
      if (name === 'li_record_search_usage') {
        /* Od 20260927020000 beh nepsie do li_search_usage primo,
         * ale skrz serverovou funkci, ktera sama hlida strop.
         * Fixture zapisuje radek, aby se dalo rict, co doslo do
         * tabulky, a kontroluje rozsah, ktery ma radek nest. */
        assert.ok(args.usage_credits >= 1 && args.usage_credits <= 100, 'one usage row carries 1 to 100 credits');
        assert.ok(/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(args.usage_month), 'usage month is YYYY-MM');
        db.li_search_usage.push({ account: args.usage_account, source: args.usage_source, month: args.usage_month, credits: args.usage_credits });
        return 0;
      }
      assert.equal(name, 'li_finish_hunt');
      const radek = stavy.find(s => s.account === args.account_key);
      if (!radek || radek.run_token !== args.run_token) return false;
      Object.assign(radek, { status: args.success ? 'done' : 'failed', lease_expires_at: null, last_finished_at: new Date().toISOString(), last_success_at: args.success ? new Date().toISOString() : radek.last_success_at, detail: args.result_detail });
      return true;
    },
    async vloz(table, rows) { db[table].push(...structuredClone(rows)); },
    async oprav(table, query, patch) { const radek = db[table].find(r => query === '?id=eq.' + encodeURIComponent(r.id)); assert.ok(radek); Object.assign(radek, patch); },
    async pozadavek() { return []; },
  };
  return { client, stavy, ucty, cteJsem, db };
}
async function behovani() {
  const n0 = kontrol;
  const mereni = {};
  const puvodniFetch = global.fetch;
  global.fetch = () => { throw new Error('External requests forbidden in the per account hunt test'); };
  try {
    const cil = { collect: async options => { await options.onUsage('serper', 10); return { davka: [] }; }, audit: async () => {}, research: async () => ({}) };

    /* 1. Lov uctu A nesmi narazit na stav uctu B a C. B drzi
     *    zivou rezervaci, C skoncil neuspechem pred minutou. */
    const stavy = [
      stav('ucet-b', { status: 'running', run_token: 'cizi-lease', lease_expires_at: new Date(Date.now() + hodina).toISOString() }),
      stav('ucet-c', { status: 'failed', last_finished_at: new Date(Date.now() - minuta).toISOString() }),
      stav('ucet-a', { status: 'idle', run_number: 7 }),
    ];
    const m = pamet(stavy);
    const vysledek = await proved(m.client, 'ucet-a', cil);
    const cteni = m.cteJsem.filter(([t]) => t === 'li_hunt_state');
    mereni.cteni = cteni.length;
    ok(cteni.length >= 3, 'klient si precetl stav ' + cteni.length + 'x');
    ok(cteni.every(([, q]) => q.includes('account=eq.ucet-a')), 'vsech ' + cteni.length + ' cteni stavu nese ucet A, cizi ani jedno');
    ok(vysledek.skipped === undefined, 'ucet A se nespustil preskocenim');
    ok(stavy.find(s => s.account === 'ucet-a').status === 'done', 'ucet A dobehl a svuj stav ma dobry');
    ok(stavy.find(s => s.account === 'ucet-a').run_number === 8, 'cislo behu vzrostlo jen uctu A');
    ok(stavy.find(s => s.account === 'ucet-b').run_token === 'cizi-lease' && stavy.find(s => s.account === 'ucet-b').run_number === 1,
      'ucet B si svou rezervaci i cislo behu ponechal');
    ok(stavy.find(s => s.account === 'ucet-c').status === 'failed' && stavy.find(s => s.account === 'ucet-c').run_number === 1,
      'ucet C zustal po svem neuspechu beze zmeny');
    mereni.spotreba = m.db.li_search_usage.length;
    ok(m.db.li_search_usage.length === 1 && m.db.li_search_usage[0].account === 'ucet-a' && m.db.li_search_usage[0].credits === 10,
      'spotreba se zapsala jen na ucet A');

    /* 2. Cizi stav nesmi beh zastavit ani naopak. */
    const b = await proved(m.client, 'ucet-b', cil);
    ok(b.skipped === true, 'ucet B ma vlastni zivou rezervaci a preskoci se');
    const c = await proved(m.client, 'ucet-c', cil);
    ok(c.skipped === true && !!c.retryAt, 'ucet C ma vlastni utlum po neuspechu');
    ok(m.db.li_search_usage.length === 1, 'preskocene ucty nespalily ani jeden kredit');

    /* 3. Protivaha: kdyby filtr na ucet v dotazu chybel, beh A by
     *    si prectel cizi rezervaci B a musel by se zastavit. */
    const leaky = pamet([
      stav('ucet-b', { status: 'running', run_token: 'cizi-lease', lease_expires_at: new Date(Date.now() + hodina).toISOString() }),
      stav('ucet-a', { status: 'idle' }),
    ], { leaky: true });
    await assert.rejects(() => proved(leaky.client, 'ucet-a', cil), /Hunt lease expired/);
    ok(true, 'bez filtru na ucet se beh A zastavi na cizi rezervaci');

    /* 4. Vlastni utlum uctu A nesmi potlacit ucet B. */
    const dva = pamet([
      stav('ucet-a', { status: 'failed', last_finished_at: new Date().toISOString() }),
      stav('ucet-b', { status: 'idle' }),
    ]);
    const vlastniU = await proved(dva.client, 'ucet-a', cil);
    ok(vlastniU.skipped === true && !!vlastniU.retryAt, 'ucet A preskoci vlastni utlum po neuspechu');
    const cizi = await proved(dva.client, 'ucet-b', cil);
    ok(cizi.skipped === undefined && dva.stavy.find(s => s.account === 'ucet-b').status === 'done',
      'ucet B utlum uctu A nezdedil a dobehl');
    ok(dva.db.li_search_usage.every(r => r.account === 'ucet-b'), 'spotreba patri jen uctu B');
  } finally { global.fetch = puvodniFetch; }
  return { mereni, kontrol: kontrol - n0 };
}

/* --- 4. OPAKOVANY BEH MIGRACE A TO, CO CLovek VYPNUL ----- *
 *
 * Migrace se podle hlavicky smi pustit znovu. Podminky jejich
 * tri prikazu, ktere sahaji na hunt_enabled, se neopisuji rucne:
 * berou se z textu migrace, takze scenar padne, kdyz z nej
 * zmizi `not h.hunt_decided` nebo podminka globalniho vypinace.
 * Podminka, kterou vyhodrocovac nezna, je chyba, ne ticho —
 * jinak by kontrola mlcela nad cizim tvarem. */
const PRAVIDLA = [
  [/^h\.account is null$/, db => db.stavy[0].account === null],
  [/^h\.account is not null$/, db => db.stavy[0].account !== null],
  [/^h\.hunt_enabled=false$/, db => db.stavy[0].hunt_enabled === false],
  [/^not h\.hunt_decided$/, db => !db.stavy[0].hunt_decided],
  [/^h\.run_number>0$/, db => db.stavy[0].run_number > 0],
  [/^h\.last_started_at is not null$/, db => db.stavy[0].last_started_at !== null],
  [/^h\.account=s\.value #>> '\{\}'$/, db => db.stavy[0].account === db.nastaveni.hunt_account],
  [/^s\.key='hunt_account'$/, db => db.nastaveni.hunt_account !== undefined],
  [/^jsonb_typeof\(s\.value\)='string'$/, db => typeof db.nastaveni.hunt_account === 'string'],
  [/^s\.value #>> '\{\}'<>''$/, db => typeof db.nastaveni.hunt_account === 'string' && db.nastaveni.hunt_account !== ''],
  [/^not exists\(select 1 from public\.li_hunt_state\)$/, db => db.stavy.length === 0],
  [/^not exists\(select 1 from public\.li_settings where key='autopilot_hunt' and value='false'::jsonb\)$/, db => db.nastaveni.autopilot_hunt !== false],
];
/* A rozdeli retezec na and jen tam, kde zadna zavorka neni otevrena,
 * jinak by se rozpadl i `not exists(... and ...)` uvnitr zavorky. */
function rozdelAnd(podm) {
  const casti = [];
  let hlubka = 0, zac = 0, m;
  const and = /\s+and\s+/gi;
  while ((m = and.exec(podm))) {
    const usek = podm.slice(zac, m.index);
    hlubka += ((usek.match(/\(/g) || []).length) - ((usek.match(/\)/g) || []).length);
    /* usek je v tomhle bode vrovnany, takze hloubka zacina znova. */
    if (hlubka === 0) { casti.push(usek); zac = m.index + m[0].length; }
  }
  casti.push(podm.slice(zac));
  return casti.map(c => c.trim());
}
function plati(podm, db) {
  const p = podm.trim();
  if (/^\(.*\)$/.test(p)) return rozdelAnd(p.slice(1, -1).replace(/\s+or\s+/gi, ' and ')).every(x => plati(x, db));
  /* Podminka o radku, ktery v tabulce neni, neshodna, tak jak
   * v SQL: prazdna tabulka znamena, ze UPDATE nema na cim sednout. */
  if (/^h\./.test(p) && db.stavy.length === 0) return false;
  const pravidlo = PRAVIDLA.find(([re]) => re.test(p));
  if (!pravidlo) throw new Error('vyhodrocovac nezna podminku migrace: ' + p);
  return pravidlo[1](db);
}
function prikazyStavu(text) {
  return kod(text).replace(/\$\$[\s\S]*?\$\$/g, b => b.replace(/[^\n]/g, ' ')).split(';')
    .map(p => p.trim())
    .filter(p => /set hunt_enabled=true/.test(p) || /insert into public\.li_hunt_state/.test(p));
}
/* Podminka za prvnim where na vrcholu zavorky: where uvnitr
 * not exists(...) neni zacatek podminky, ale jeji cast. */
function zaWhere(p) {
  let hlubka = 0, od = 0, m;
  const slovo = /\bwhere\b/g;
  while ((m = slovo.exec(p))) {
    const usek = p.slice(od, m.index);
    hlubka += ((usek.match(/\(/g) || []).length) - ((usek.match(/\)/g) || []).length);
    if (hlubka === 0) return p.slice(m.index + 6);
    od = m.index + 6;
  }
  return null;
}
function prejde(text, db) {
  return prikazyStavu(text).filter(p => {
    /* on conflict uz neni podminka, ale zbytek prikazu. */
    const kde = (zaWhere(p) || '').split(/\s+on conflict\s/)[0].trim();
    if (!kde) throw new Error('prikaz nad stavem nema podminku: ' + p.slice(0, 60));
    return rozdelAnd(kde).every(x => plati(x, db));
  });
}
function opakovanyBeh(text) {
  const n0 = kontrol;
  const radek = extra => Object.assign({ account: 'ucet-b', hunt_enabled: false, hunt_decided: false, run_number: 0, last_started_at: null }, extra);

  /* Lov bezel, clovek ho vypnul, nekdo pustil migraci znovu. */
  const vypnuty = { stavy: [radek({ hunt_decided: true, run_number: 4, last_started_at: '2026-09-26 08:00:00+02' })], nastaveni: { hunt_account: 'ucet-b', autopilot_hunt: false } };
  ok(prejde(text, vypnuty).length === 0, 'zadny prikaz nad stavem nesahl na radek, ktery clovek vypnul');
  ok(!/set hunt_enabled=true/.test(prejde(text, vypnuty).join(' ')), 'migrace po sobe nenechala zapnuty Lov, ktery clovek vypnul');
  /* Stejny radek, ale nikdo o nem jeste nerozhodl: hlavicka slibuje,
   * ze zustane zapnuty, protoze bez nej by jeho stav visel. */
  const nerozhodnuty = { stavy: [radek({ hunt_decided: false, run_number: 4, last_started_at: '2026-09-26 08:00:00+02' })], nastaveni: { hunt_account: 'ucet-b', autopilot_hunt: false } };
  ok(prejde(text, nerozhodnuty).length >= 1, 'ucet, ktery bezel a nikdo o nem nerozhodl, zustane zapnuty: ' + prejde(text, nerozhodnuty).length + ' prikazu jeho radek zapnulo');
  /* Stejny radek, ale nikdy nebehal a nastaveni ukazuje jinam:
   * hlavicka slibuje, ze takovy ucet po migraci nespusti. */
  const nabehl = { stavy: [radek({ hunt_decided: false })], nastaveni: { hunt_account: 'ucet-a', autopilot_hunt: false } };
  ok(prejde(text, nabehl).length === 0, 'ucet, ktery nikdy nebehal a nikdo o nem nerozhodl, se pusti ne: ' + prejde(text, nabehl).length);
  /* Prazdna tabulka a clovek lov globalne vypnul: radek nevznikne. */
  const prazdna = { stavy: [], nastaveni: { hunt_account: 'ucet-b', autopilot_hunt: false } };
  ok(prejde(text, prazdna).length === 0, 'pojistka nevytvori radek, kdyz clovek lov globalne vypnul');
  const prazdnaBezRozhodu = { stavy: [], nastaveni: { hunt_account: 'ucet-b' } };
  ok(prejde(text, prazdnaBezRozhodu).length === 1, 'pojistka popusti ucet z nastaveni, kdyz nikdo lov nevypnul');
  return kontrol - n0;
}

/* --- 5. EDGE FUNKCE: RUCNI "SPUST LOV" MUSI BEDI UCET, KTERY
 * ZADALA DATABAZE ------------------------------------------ *
 *
 * Bez databaze jde pustit prave ta vrstva, ktera chybu dela:
 * handler v supabase/functions/li-discovery/index.ts se spusti
 * ve vm s fetchem, ktery vraci dva ucty jednoho cloveka a radek
 * stavu jen pro druhy. li_request_hunt v takovem stavu oznací
 * druhy, takže spustit se ma druhy. Stejne jako
 * supabase/functions/li-discovery/auth-test.cjs, jen s vetsim
 * padem: vypnuty ucet se nesmi objevit ani v jednom rezimu. */
const EDGE = path.join(__dirname, '..', 'functions', 'li-discovery', 'index.ts');
function edgeZdroj(zdroj) {
  /* Cely radek s importem, ne presny retezec, viz auth-test.cjs: kdyby
     index.ts nactel o nejaky dalsi symbol z worker.js, tahle brana by
     padla na SyntaxError misto toho, aby rikala, co se zmenilo. */
  return (zdroj === undefined ? fs.readFileSync(EDGE, 'utf8') : zdroj)
    .replace(/^import\s*\{[^}]*\}\s*from\s*'\.\/worker\.js';\s*$/m, '');
}
async function edge(zdroj, { stavy, hlavicka } = {}) {
  const { stripTypeScriptTypes } = require('node:module');
  const { webcrypto } = require('node:crypto');
  let handler, spustene = [];
  const pozadavky = [], cekajici = [];
  const env = { SUPABASE_URL: 'https://project.invalid', SUPABASE_SERVICE_ROLE_KEY: 'server-fixture', SERPER_KEY: 'fixture', PLACES_KEY: 'fixture', PAPAYAI_NVIDIA_KEY: 'fixture', LI_DISCOVERY_SCHEDULER_SECRET: 'scheduler-fixture' };
  const ucty = [
    { id: 'ucet-a', active: true, smazano: false, owner_user_id: 'clovek-1' },
    { id: 'ucet-b', active: true, smazano: false, owner_user_id: 'clovek-1' },
  ];
  const radkyStavu = stavy === undefined ? [{ account: 'ucet-b', hunt_enabled: true }] : stavy;
  const ctx = vm.createContext({
    Deno: { env: { toObject: () => env }, serve: fn => { handler = fn; } },
    EdgeRuntime: { waitUntil: p => cekajici.push(p) },
    crypto: webcrypto, TextEncoder, TextDecoder, Response, Request, AbortController, AbortSignal, setTimeout, clearTimeout, console,
    /* Cteni klicu bezi jako skutecny kod lihunt/klic.js, ne jako fixture,
       aby brana videla, ktera hlavicka se posila pri novem sb_secret_. */
    klic: require('../../lihunt/klic.js').klic,
    hlavicky: require('../../lihunt/klic.js').hlavicky,
    proved: async (_db, ucet) => { spustene.push(ucet); return {}; },
    researchPerson: () => {},
    fetch: async (url, options) => {
      pozadavky.push({ url, options });
      if (url.endsWith('/rpc/li_discovery_server_config')) return Response.json({});
      if (url.endsWith('/auth/v1/user')) return Response.json({ id: 'clovek-1' });
      if (url.endsWith('/rpc/je_nas')) return Response.json(true);
      if (url.includes('/li_accounts?')) return Response.json(ucty);
      if (url.includes('/li_hunt_state?')) return Response.json(radkyStavu);
      if (url.endsWith('/rpc/li_request_hunt')) return Response.json(true);
      throw new Error('Unexpected request ' + url);
    },
  });
  vm.runInContext(stripTypeScriptTypes(edgeZdroj(zdroj)), ctx);
  const odpoved = await handler(new Request('https://function.invalid', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(hlavicka || { Authorization: 'Bearer own-fixture' }) },
    body: JSON.stringify({ action: 'run' }),
  }));
  await Promise.all(cekajici);
  return { stav: odpoved.status, telo: await odpoved.json(), spustene, pozadavky };
}
async function lovniUcet(zdroj) {
  const n0 = kontrol;
  const rucni = await edge(zdroj);
  ok(rucni.stav === 202, 'rucni spusteni priijato: ' + rucni.stav + ' ' + JSON.stringify(rucni.telo));
  ok(JSON.stringify(rucni.spustene) === JSON.stringify(['ucet-b']),
    'spustil se ucet, ktery zadala databaze, ne prvni vlastneny: ' + JSON.stringify(rucni.spustene));
  ok(rucni.pozadavky.some(p => p.url.includes('hunt_enabled=eq.true')),
    'funkce si povoleni lovu cetla z radku stavu, ne hadala');
  const planovac = await edge(zdroj, { hlavicka: { 'x-discovery-secret': 'scheduler-fixture' } });
  ok(planovac.stav === 202, 'planovac priijat: ' + planovac.stav);
  ok(JSON.stringify(planovac.spustene) === JSON.stringify(['ucet-b']),
    'planovac obehlo jen ucet, ktery ma lov zapnuty: ' + JSON.stringify(planovac.spustene));
  const vsechnyVypnute = await edge(zdroj, { stavy: [] });
  ok(vsechnyVypnute.stav === 409 && vsechnyVypnute.spustene.length === 0,
    'nikdo nema zapnuty Lov, backend to rika a nic nespusti: ' + vsechnyVypnute.stav);
  return kontrol - n0;
}

/* --- 6. Negativni kontroly na zmutovane kopii --------------- */
const MUTACE = [
  ['claim bere rezervaci bez uctu', t => t.replace('from public.li_hunt_state where account=account_key for update;', 'from public.li_hunt_state for update;')],
  ['finish ukoncuje cizi rezervaci', t => t.replace(/update public\.li_hunt_state set lease_expires_at=null[\s\S]*?where account=account_key;/, 'update public.li_hunt_state set lease_expires_at=null,last_finished_at=now() where id;')],
  ['claim nechce vlastnika uctu', t => t.replace('where id=account_key and owner_user_id=auth.uid() and active and not smazano for update', 'where id=account_key and active and not smazano for update')],
  ['zadani behu nechce vlastnika', t => t.replace('where a.active and not a.smazano and a.owner_user_id=auth.uid()\n   order by a.id limit 1', 'where a.active and not a.smazano\n   order by a.id limit 1')],
  ['chybi revoke a grant uctu', t => t.replace('revoke all on function public.li_request_hunt() from public,anon;\ngrant execute on function public.li_request_hunt() to authenticated;\n', '')],
  ['rezervace ma grant pro prihlasene', t => t.replace('revoke all on function public.li_claim_hunt(text) from public,anon,authenticated,service_role;', 'grant execute on function public.li_claim_hunt(text) to authenticated;')],
  ['default prepinace je true', t => t.replace('hunt_enabled boolean not null default false', 'hunt_enabled boolean not null default true')],
  ['presun stavu neni idempotentni', t => t.replace('and h.account is null;', ';')],
  ['puvodni jediny radek zustava', t => t.replace('alter table public.li_hunt_state drop constraint if exists li_hunt_state_pkey;\n', '')],
  ['claim si vrati globalni hunt_account', t => t.replace('if not exists(select 1 from public.li_hunt_state where account=account_key and hunt_enabled) then return null; end if;', "if not exists(select 1 from public.li_settings where key='hunt_account' and value=to_jsonb(account_key)) then return null; end if;")],
  ['funkce jede s defaultnim search_path', t => t.replace('security definer set search_path=pg_catalog', 'security definer')],
  ['stav tajemstvi si vraceji jediny vybrany ucet', t => t.replace(/a\.owner_user_id=auth\.uid\(\)[\s\S]*?s\.hunt_enabled\)/, "a.id=(select value #>> '{}' from public.li_settings where key='hunt_account')")],
  ['smazany ucet nechava stav viset', t => t.replace('references public.li_accounts(id) on delete cascade', 'references public.li_accounts(id) on delete set null')],
  ['opakovany beh zapne ucet, ktery clovek vypnul', t => t.replace(' and not h.hunt_decided;', ';')],
  ['opakovany beh bere i ucet z nastaveni, ktery clovek vypnul', t => t.replace("h.account=s.value #>> '{}' and not h.hunt_decided;", "h.account=s.value #>> '{}';")],
  ['pojistka si nevsima globalniho vypinace', t => t.replace(" and not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='false'::jsonb)\n", '\n')],
  ['vypinac si nepamatuje rozhodnuti cloveka', t => t.replace(',hunt_decided) values (true,account_key,enabled,true)', ') values (true,account_key,enabled)').replace('do update set hunt_enabled=excluded.hunt_enabled,hunt_decided=true;', 'do update set hunt_enabled=excluded.hunt_enabled;')],
];

(async () => {
  puvodniSmlouva();
  /* Z mutovane kopie se da pustit kontrola primo, aby se dalo
   * videt, ze na ni pada, ne jen v cyklu nizde:
   * node supabase/tests/li-hunt-po-uctatech.cjs /tmp/kopie.sql */
  if (process.argv[2]) {
    staticke(fs.readFileSync(process.argv[2], 'utf8'));
    assert.fail('kontrola propustila zmutovanou kopii: ' + process.argv[2]);
  }
  const sql = cte(MIGRACE);
  const pocet = staticke(sql);
  ok(pocet > 60, 'staticka kontrola ma pres ' + pocet + ' tvrzeni');

  const behovaniVysledek = await behovani();
  const opakovani = opakovanyBeh(sql);
  const lovici = await lovniUcet();

  const docasny = fs.mkdtempSync(path.join(os.tmpdir(), 'li-hunt-uctech-'));
  let proseloMutaci = 0;
  try {
    fs.writeFileSync(path.join(docasny, MIGRACE), sql);
    MUTACE.forEach(([jmeno, zmutuj]) => {
      const zmuteno = zmutuj(sql);
      assert.notEqual(zmuteno, sql, 'mutace ' + jmeno + ' text vubec nezmenila');
      fs.writeFileSync(path.join(docasny, MIGRACE), zmuteno);
      assert.throws(() => staticke(cteZ(docasny, MIGRACE)), undefined, 'kontrola propustila mutaci: ' + jmeno);
      /* Scenar opakovaneho behu se da zmutovat jen tam, kde mutace
       * sahla na prikazy, ktere zapinaji lov; u ostatnich neni
       * co hadat. */
      if (prikazyStavu(zmuteno).join('\n') !== prikazyStavu(sql).join('\n')) {
        assert.throws(() => opakovanyBeh(cteZ(docasny, MIGRACE)), undefined, 'scenar opakovaneho behu propustil mutaci: ' + jmeno);
      }
      kontrol++;
      proseloMutaci++;
    });
  } finally { fs.rmSync(docasny, { recursive: true, force: true }); }

  /* Edge funkce se da zmutovat taky, bez databaze: text jejiho
   * zdroje jde do stejneho vm, jen s beznim fetchem. */
  const zmutovanaEdge = [
    ['edge si nestrihne vypnute ucty', zdroj => zdroj.replace('accounts.filter((a) => povolene.has(a.id))', 'accounts.filter((a) => a.id)')],
    ['edge bere ucty bez stavu vubec', zdroj => zdroj.replace('accounts.filter((a) => povolene.has(a.id))', 'accounts.filter((a) => true)')],
  ];
  const zdrojEdge = edgeZdroj();
  for (const [jmeno, zmutuj] of zmutovanaEdge) {
    const zmuteny = zmutuj(zdrojEdge);
    assert.notEqual(zmuteny, zdrojEdge, 'mutace ' + jmeno + ' zdroj vubec nezmenila');
    let spadlo = false;
    try { await lovniUcetPro(zmuteny); } catch { spadlo = true; }
    assert.ok(spadlo, 'kontrola propustila mutaci: ' + jmeno);
    kontrol++;
    proseloMutaci++;
  }

  console.log('Hunt po uctatech: ' + pocet + ' statickych tvrzeni nad migraci, ' + behovaniVysledek.kontrol + ' behavioralnich nad ' +
    'lihunt/beh.js se tremy ucty, ' + opakovani + ' nad opakovanym behem migrace a ' + lovici + ' nad Edge funkci; klicem je ucet, stav se ' +
    'presne jednou presune na ucet z nastaveni, rezervace, ukonceni i zadani behu ctou a prepisuji radek sveho uctu, prihlaseny musi byt ' +
    'vlastnikem, zadna funkce neni pro public nebo anon a rezervace nemaji zadny grant. Lov, ktery clovek vypnul, po opakovanem behu ' +
    'migrace zustava vypnuty, rucni spusteni bezi na uctu, ktery zadala databaze, a planovac obehne jen zapnute ucty. Klient precetl stav ' +
    behovaniVysledek.mereni.cteni + 'x, veskere cteni neslo ucet A, zapsal ' + behovaniVysledek.mereni.spotreba + ' radek spotreby a zadny ' +
    'radek cizi uctu. Celkem ' + kontrol + ' kontrol, z toho ' + proseloMutaci + ' zmutovanych kopii, ktere kontrola nesmela pustit.');
})().catch(e => { console.error(e); process.exitCode = 1; });
