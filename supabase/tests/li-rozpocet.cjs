/* Mesicni strop kreditu za vyhledavani, ktery do dneska neplatil.
 *
 * Klic li_settings.linkedin_search_monthly mel v produkci hodnotu
 * 250 a v repu byl jen seed (0015_li_schema.sql:296): grep po
 * repu nenasel zadny ctici radek. Zmereno za 2026-09 v
 * bsjsrzrdryrltjoobqdv: 181 kreditu v li_search_usage (serper
 * 172, places 9), tedy 72 procent stropu, ktery nikdo necetl.
 *
 * Tahle zkouska neni textova kontrola za kazdou vetu, ale pet
 * veci, ktere musi platit soucasne:
 *
 *   1. migrace si strop CTE z li_settings a ma na nej padat na
 *      250, kdyz klic chybi, neni cislo nebo je zaporny;
 *   2. zapis spotreby ji POROVNAVA a nad limit odmitne PRED
 *      insertem, takze odmitnuty pocet v tabulce neni;
 *   3. funkce neni dosazitelna pro public, anon ani authenticated,
 *      protoze pise service_role a nikdo jiny;
 *   4. klient v lihunt/ do li_search_usage uz nevklada vubec,
 *      jde pres funkci, a neobsahuje mrtvou konstantu
 *      SERPER_MESICNE ani vetu "spotrebu neomezuje";
 *   5. chovani za pravidla, ne za jeho prepisu: pet pametovych
 *      behu lihunt/beh.js, z nichz dva do limitu a dva nad nim.
 *
 * Zkouska padne, kdyz funkce limit necte, kdyz ho neporovnava,
 * kdyz je dosazitelna pro anon nebo authenticated, nebo kdyby
 * klient psal do li_search_usage primo a obesel ji.
 *
 * Bez pglite: je to text migrace a text klienta, takze
 * `node supabase/tests/li-rozpocet.cjs` bez zavislosti. Chovani
 * sql overuje migrace-pg.cjs na skutecnem PostgreSQL.
 *
 * Kazda zaporna kontrola bezi na ZMUTOVANE KOPII v docasnem
 * adresari (`node supabase/tests/li-rozpocet.cjs /tmp/kopie.sql`
 * pusti jen tu kontrolu, aby se dalo videt, ze na ni pada).
 * Zadny DROP v cizim souboru, zadny zasah do repa.
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { proved } = require('../../lihunt/beh');

const MIGRACE = '20260927020000_li_rozpocet.sql';
const migrations = path.join(__dirname, '..', 'migrations');
const cte = f => fs.readFileSync(path.join(migrations, f), 'utf8');
const cteZ = (adresar, f) => fs.readFileSync(path.join(adresar, f), 'utf8');
const lihunt = (...p) => fs.readFileSync(path.join(__dirname, '..', '..', 'lihunt', ...p), 'utf8');

/* Telo funkce od jeji hlavicky po koncove `$$;`. Format hlavicky
 * se mezi revizemi meni, takze se nehleda, kde zacina, ale kde
 * konci. */
function telo(text, jmeno) {
  const od = text.indexOf('create or replace function public.' + jmeno + '(');
  if (od < 0) throw new Error('funkce public.' + jmeno + ' v migraci neni');
  const doKonce = text.indexOf('$$;', od);
  if (doKonce < 0) throw new Error('funkce public.' + jmeno + ' nema ukonceni $$;');
  return text.slice(od, doKonce);
}
/* Bez radku s pomlckami: hlavicka migrace popisuje prave to, co
 * se nesmi zmenit, takze by kazda kontrola nad textem chytila i
 * vysvetleni. */
function kod(text) { return text.replace(/^--.*$/gm, ''); }

let kontrol = 0;
function ok(podminka, jmeno) { assert.ok(podminka, jmeno); kontrol++; }

const KLIC = 'linkedin_search_monthly';
const ZAPIS = 'li_record_search_usage';
const CTENI = 'li_remaining_search_budget';
const LIMIT = 'li_search_credit_limit';
const ZDROJE = ['beh.js', 'zapis.js', 'sber.js', 'kontrola.js'];

/* --- 1. Migrace: limit se cte, porovnava a odmita ------------- */
function staticke(sql, klient) {
  const n0 = kontrol;
  const cisty = kod(sql);

  /* --- Migrace je aditivni --- */
  ok(/^\s*begin\s*;/m.test(cisty) && /^\s*commit\s*;/m.test(cisty),
    'migrace je v transakci jako ostatni');
  ok(!/\bdrop\b/i.test(cisty), 'migrace nema zadny DROP, je aditivni');
  ok((cisty.match(/create or replace function/g) || []).length === 3,
    'tri funkce, vsechny create or replace, zadna createFunction navic');
  ok(/notify\s+pgrst,\s*'reload schema'\s*;/.test(cisty),
    'migrace necha notify pgrst, aby PostgREST novou funkci znal');

  /* --- 1a. Strop se cte z li_settings, jinak 250 --- */
  const limit = telo(cisty, LIMIT);
  ok(limit.includes("key = '" + KLIC + "'"),
    'jediny ctenar limitu cte klic ' + KLIC + ' z li_settings');
  ok(/else\s+250/.test(limit), 'chybejici, neplatny, zaporny i nulovy klic pada na vychozich 250');
  ok(!/\b(4|5)\d\d\b/.test(limit.replace(/\b250\b/g, '')),
    'v ctenari limitu neni jine cislo, ktere by mohlo chybit vypoctu');
  ok(/language sql\s+stable/.test(limit.replace(/\n/g, ' ').replace(/\s+/g, ' ')),
    'cteni limitu je sql stable jako ostatni cteni v repu');
  ok(/security definer/.test(limit) && /set search_path = pg_catalog/.test(limit),
    'cteni limitu bezi s pevnym search_path, ne s cestou volajiciho');
  /* `li_setting_int` z 0016 prevede hodnotu na integer bez
   * kontroly, takze pri '{"neni cislo"}' by to shodilo chybu
   * misto vypoctu. Tady to by nebylo odmitnuti stropu, ale
   * spadla databaze, takze se to nesmi pouzit. */
  ok(!/li_setting_int/.test(cisty),
    'limit se nescete pres li_setting_int, ktery shodi chybu na spatne nastaveni');

  const komentarLimitu = sql.slice(sql.indexOf('comment on function public.' + LIMIT + '()'));
  ok(/comment on function public\.li_search_credit_limit\(\) is/.test(sql),
    'vychozich 250 je napsany v komentari, ne jen v kodu');
  ok(komentarLimitu.slice(0, 1200).includes('250'),
    'komentari rika, ze bez platneho klice plati 250');

  /* --- 1b. Zapis spotreby limit porovnava --- */
  const zapis = telo(cisty, ZAPIS);
  ok(zapis.includes('public.' + LIMIT + '()'),
    'zapis si strop bere z tehoz ctenare, ne z druhe kopie pravidla');
  ok(/select\s+coalesce\(sum\(\s*\w+\.credits\s*\),\s*0\)\s+into/.test(zapis),
    'zapis pocita mesicni soucet kreditu, ne pocet radku');
  ok(/from public\.li_search_usage/.test(zapis), 'soucet se bere z tabulky, ne odhaduje');
  ok(/u\.month\s*=\s*usage_month/.test(zapis),
    'soucet je za mesic, ktery posilal Lov, ne za dnes');
  /* Porovnani: soucet PLUS novy pocet VETSI nez strop. Bez
   * `>` by funkce bud psala vzdy, nebo nikdy. */
  ok(/if[^;]*?\+\s*usage_credits\s*>\s*strop\s+then/i.test(zapis),
    'zapis porovnava soucet plus novy pocet se stropem pres >');
  ok(/raise\s+exception/.test(zapis) && /errcode/.test(zapis),
    'prekroceni ma vlastni errcode, ne jen tichy navrat');
  /* RAISE, KDYZY STROP PREKROCEN, musi byt MEZI porovnanim a
   * insertem. Kdyby byl az za insertem, odmitnuty pocet by v
   * tabulce byl a kontrola by klamala. */
  const porovnani = zapis.search(/utraceno\s*\+\s*usage_credits\s*>\s*strop/);
  const odmitnuti = zapis.indexOf('raise exception', porovnani);
  const vlozeni = zapis.indexOf('insert into public.li_search_usage');
  ok(porovnani >= 0 && odmitnuti > porovnani && vlozeni > odmitnuti,
    'odmitnuti po porovnani a pred insertem, takze odmitnuty pocet se nevlozi');
  ok(/return\s+zbyva/.test(zapis) || /return\s+strop\s*-/.test(zapis),
    'zapis vraci, kolik v limitu jeste zbiva');

  /* --- 1c. Omezeni 1 az 100 kreditu na radek --- */
  /* CHECK (credits between 1 and 100) je z 20260919210000:7 a zustava
   * v platnosti. Kdyby ho funkce necistila, vetsi soucet by spadl
   * cizim constraintem misto hlasky, ze si ho ma rozdelit. */
  ok(/usage_credits\s*>\s*100/.test(zapis) && /usage_credits\s*<\s*1/.test(zapis),
    'funkce hlida 1 az 100 kreditu na radek, protoze tabulka to ma v CHECK');
  ok(/usage_month\s*!\~\s*'\^\[0-9\]/.test(zapis), 'mesic se overuje, jina hodnota je 22023');
  ok(/22023/.test(zapis), 'spatny mesic, zdroj nebo pocet ma vlastni chybovy kod');
  const komentarZapisu = sql.slice(sql.indexOf('comment on function public.' + ZAPIS + '('));
  ok(/20260919210000/.test(komentarZapisu.slice(0, 2000)),
    'komentari rika, ze CHECK z 20260919210000 zustava a proc to nevypadalo za odmitnuti stropu');

  /* --- 1d. Cteni pro UI nesmi pocitat jine cislo --- */
  const cteni = telo(cisty, CTENI);
  ok(cteni.includes('public.' + LIMIT + '()'),
    'cteni zbytku bere strop ze stejneho ctenare, takze se s zapisem nerozchazi');
  ok(/u\.month = mesic/.test(cteni), 'cteni zbytku pocita stejny mesic');
  const stejneRadky = t => /u\.account = (usage_account|account_key) or u\.account is null or (usage_account|account_key) is null/.test(t);
  ok(stejneRadky(zapis) && stejneRadky(cteni),
    'zapis i cteni pocitaji stejne radky: vlastni ucet, sdilene radky bez uctu a pri bezu uctu cely mesic');
  ok(/returns integer\s+language plpgsql\s+stable/.test(cteni.replace(/\n/g, ' ').replace(/\s+/g, ' ')),
    'cteni zbytku ma tvar public.li_remaining_budget: integer, plpgsql, stable');
  ok(/security definer/.test(cteni) && /set search_path = pg_catalog/.test(cteni),
    'cteni zbytku bezi s pevnym search_path');

  /* --- 1e. Kdo muze volat --- */
  const rev = cisty.match(new RegExp('revoke all on function public\\.' + ZAPIS + '\\([^)]*\\)[^;]*;', 'i'));
  ok(rev, 'zapis spotreby ma revoke all');
  ok(rev && /from public, anon, authenticated/.test(rev[0]),
    'zapis spotreby je revoknuty od public, anon i authenticated');
  const grant = cisty.match(new RegExp('grant execute on function public\\.' + ZAPIS + '\\([^)]*\\)[^;]*;', 'i'));
  ok(grant && /^to service_role;?$/.test(grant[0].split(/\)\s*/)[1].trim()),
    'zapis spotreby ma execute jen pro service_role, ktery dnes psal do tabulky');
  ok(!new RegExp('grant execute on function public\\.' + ZAPIS + '\\([^)]*\\)[^;]*authenticated', 'i').test(cisty),
    'zapis spotreby nema grant pro authenticated');
  ok(!new RegExp('grant execute on function public\\.' + ZAPIS + '\\([^)]*\\)[^;]*anon', 'i').test(cisty),
    'zapis spotreby nema grant pro anon');
  const revCteni = cisty.match(new RegExp('revoke all on function public\\.' + CTENI + '\\([^)]*\\)[^;]*;', 'i'));
  ok(revCteni && /from public, anon/.test(revCteni[0]), 'cteni zbytku nema grant pro public ani anon');
  ok(new RegExp('grant execute on function public\\.' + CTENI + '\\([^)]*\\)[^;]*to authenticated', 'i').test(cisty),
    'cteni zbytku ma authenticated, protoze ho ma komu ukazat');
  /* Kdyby service_role smel vkladat do tabulky, brana by byla
   * obejtitelna jednim vloz ve stejnem souboru, ktery se prave
   * prepisuje. */
  ok(/revoke insert,\s*update,\s*delete on public\.li_search_usage\s+from anon,\s*authenticated\s*;/.test(cisty),
    'prime vklad do li_search_usage je zavrena prohlizeci, ktery do ni nikdy nepsal');
  ok(!/revoke insert,[^;]*service_role/.test(cisty),
    'service_role si prime vklad nechava, protoze nasazena edge funkce je stale a revok by ji zlomil');
  ok(!/grant insert on public\.li_search_usage/i.test(cisty),
    'migrace negrantuje nikomu prime vklady do li_search_usage');

  /* --- 2. Klient: nesmi psat do tabulky primo --- */
  const beh = klient['beh.js'], zapisKlient = klient['zapis.js'];
  const sber = klient['sber.js'], kontrola = klient['kontrola.js'];
  ok(beh.includes("'" + ZAPIS + "'"),
    'lihunt/beh.js vola ' + ZAPIS + ', ktera hlida strop v databazi');
  ok(!zapisKlient.includes('li_search_usage'),
    'lihunt/zapis.js uz tabulku nejmenuje, jde skrz funkci');
  ok(zapisKlient.includes("'" + ZAPIS + "'"),
    'lihunt/zapis.js vola ' + ZAPIS + ', ktera hlida strop v databazi');
  ok(/Math\.min\(100,\s*zbyva\)/.test(zapisKlient),
    'lihunt/zapis.js posila po kouscich do 100 kreditu, aby to nespadlo CHECKem');

  /* --- 3. Mrtve cislo a mrtva veta zmizely --- */
  ok(!/SERPER_MESICNE/.test(sber), 'konstanta SERPER_MESICNE z lihunt/sber.js zmizela');
  ok(!/neomezuje/.test(kontrola), 'lihunt/kontrola.js uz nepise, ze Papayai spotrebu neomezuje');
  ok(kontrola.includes("'" + CTENI + "'") && kontrola.includes("'" + LIMIT + "'"),
    'lihunt/kontrola.js cte zbytek a limit z databaze, ne cislo v kodu');
  /* 250 v kodu by byl dalsi mrtvy udaj vedle nastaveni, ktery
   * vlastnik meni bez zasahu do kodu. */
  ok(!/\b250\b/.test(kontrola) && !/\b500\b/.test(kontrola),
    'lihunt/kontrola.js neobsahuje cislo stropu, bere ho z li_settings');
  return kontrol - n0;
}

/* --- 4. Chovani: pametova databaze se stejnym pravidlem -------- *
 *
 * Neni to kontrola textu, ale beh lihunt/beh.js proti klientovi,
 * ktery pravidla public.li_record_search_usage opakuje. Kdyby
 * pravidlo v pameti a v migraci rozdily, padla by kontrola
 * jednoho z nich, ne obou. */
const hodina = 3600000;
function pamet({ limit, radky: seed = [] }) {
  const radky = structuredClone(seed);
  const stavy = [{
    account: 'ucet-a', status: 'running', run_number: 1, run_token: 'lease',
    hunt_enabled: true, lease_expires_at: new Date(Date.now() + hodina).toISOString()
  }];
  const klient = {
    async cti(table, query = '') {
      if (table === 'li_hunt_state') {
        const hledany = /account=eq\.([^&]*)/.exec(query);
        return structuredClone(hledany ? stavy.filter(s => s.account === decodeURIComponent(hledany[1])) : stavy);
      }
      if (table === 'li_settings') {
        return query.includes('key=eq.hunt_config')
          ? [{ key: 'hunt_config', value: {} }]
          : [{ key: 'autopilot_stop', value: false }, { key: 'autopilot_hunt', value: true }];
      }
      if (table === 'li_accounts') return [{ id: 'ucet-a', active: true, smazano: false, owner_user_id: 'clovek-1' }];
      if (table === 'li_targets') {
        return [{ id: 'cil-a', active: true, smazano: false, countries: ['CZ'], keywords: [], data: { places: { dotazy: ['fixture'] } } }];
      }
      return [];
    },
    async rpc(name, args) {
      if (name === 'li_claim_hunt') return stavy[0].run_token;
      if (name === ZAPIS) {
        const soucet = radky.filter(r => args.usage_account === null || r.account === null || r.account === args.usage_account)
          .reduce((n, r) => n + r.credits, 0);
        if (soucet + args.usage_credits > limit) {
          const e = new Error('Monthly paid search budget spent');
          e.stav = 'check_violation';
          throw e;
        }
        radky.push({ account: args.usage_account, source: args.usage_source, month: args.usage_month, credits: args.usage_credits });
        return limit - soucet - args.usage_credits;
      }
      if (name === 'li_finish_hunt') return true;
      throw new Error('Unexpected RPC ' + name);
    },
    async vloz() { throw new Error('klient nesmi psat do tabulek primo, jde skrz funkci'); },
    async oprav() { return []; },
    async pozadavek() { return []; }
  };
  return { klient, radky };
}

async function chovani() {
  const n0 = kontrol;
  const puvodniFetch = global.fetch;
  global.fetch = () => { throw new Error('paid requests are forbidden in the budget test'); };
  try {
    let plateb = 0;
    const cil = { collect: async opts => { await opts.onUsage('serper', 10); plateb++; return { davka: [] }; }, audit: async () => {}, research: async () => ({}) };
    const zapsat = (p, ucet, zdroj, kus) => p.klient.rpc(ZAPIS, { usage_account: ucet, usage_source: zdroj, usage_month: 'fixture', usage_credits: kus });
    const radek = (p, u, z, k) => ({ account: u, source: z, month: 'fixture', credits: k });

    /* Pod limitem: zapise a vrati zbytek. */
    const p1 = pamet({ limit: 30, radky: [radek(0, 'ucet-a', 'serper', 8)] });
    plateb = 0;
    await proved(p1.klient, 'ucet-a', cil);
    ok(plateb === 1, 'beh pod limitem dosahl sberu a jeden placeny dotaz si rezervoval');
    ok(p1.radky.length === 2 && p1.radky[1].credits === 10,
      'spotreba pod limitem se zapise jednim radkem');
    ok(p1.radky[1].account === 'ucet-a', 'radek nese uctu, pod kterym Lov bezi');

    /* Presne na limitu: projde a zbyva nula, ne minus jedna. */
    const p2 = pamet({ limit: 18, radky: [radek(0, 'ucet-a', 'serper', 8)] });
    ok(await zapsat(p2, 'ucet-a', 'serper', 10) === 0,
      'soucet, ktery presne dosahne limitu, projde a vrati nulu, ne minus jedna');

    /* Nad limitem: odmitnuto a nic se nevlozi. */
    const p3 = pamet({ limit: 17, radky: [radek(0, 'ucet-a', 'serper', 8)] });
    let odmitnuto = null;
    try { await zapsat(p3, 'ucet-a', 'serper', 10); } catch (e) { odmitnuto = e; }
    ok(odmitnuto && odmitnuto.stav === 'check_violation', 'soucet, ktery limit prekroci, je odmitnut');
    ok(p3.radky.length === 1 && p3.radky[0].credits === 8,
      'odmitnuty pocet se do tabulky nedostal, zustalo 8 z 8');

    /* Cely beh: kdyz je mesic vycerpan, Lov nesmi poslat ani
     * jeden placeny dotaz. */
    const p4 = pamet({ limit: 8, radky: [radek(0, 'ucet-a', 'serper', 8)] });
    let spadlo = null;
    plateb = 0;
    try { await proved(p4.klient, 'ucet-a', cil); } catch (e) { spadlo = e; }
    ok(!!spadlo, 'beh s vycerpanim mesicem spadne');
    ok(plateb === 0, 'z vycerpaneho mesice neodesel zadny placeny dotaz');
    ok(p4.radky.length === 1 && p4.radky[0].credits === 8, 'spadly beh do tabulky nic nepridal');

    /* Strop je na ucet, ne globalni: kdyz ma uctu A skoro
     * vycerpano, bezi s prazdnym uctem B dal. */
    const p5 = pamet({ limit: 250, radky: [radek(0, 'ucet-a', 'serper', 245)] });
    let jinehoOdmitnuto = null;
    try { await zapsat(p5, 'ucet-b', 'serper', 10); } catch (e) { jinehoOdmitnuto = e; }
    ok(!jinehoOdmitnuto && p5.radky.length === 2, 'prazdny ucet B ma vlastni mesicni rozpoct a bezi dal');
    let vlastniOdmitnuto = null;
    try { await zapsat(p5, 'ucet-a', 'serper', 10); } catch (e) { vlastniOdmitnuto = e; }
    ok(!!vlastniOdmitnuto && p5.radky.length === 2, 'ucet A, ktery ma 245 z 250, dalsich 10 uz nedostane');

    /* Radek bez uctu si nesmi vytvorit vlastni strop: bere cely
     * mesicni soucet, jinak by se tim dalo limit obejit. */
    const p6 = pamet({ limit: 250, radky: [radek(0, 'ucet-a', 'serper', 245)] });
    let bezuUctu = null;
    try { await zapsat(p6, null, 'serper', 10); } catch (e) { bezuUctu = e; }
    ok(!!bezuUctu && p6.radky.length === 1,
      'zapis bezu uctu bere cely mesicni soucet, ne si vlastni prazdny strop');
    ok(await zapsat(p6, 'ucet-b', 'serper', 5) === 245,
      'ucet B, ktery ma prazdnou vlastni sumu, dostane cely mesic bez sdilenych radku');
  } finally { global.fetch = puvodniFetch; }
  return kontrol - n0;
}

/* --- 5. Zaporne kontroly na zmutovane kopii ------------------- *
 *
 * Mutace nesmi v repu nic menit: kopie se pise do docasneho
 * adresare, ktery se po cyklu smaze. */
const MUTACE = [
  ['funkce limit necte', '20260927020000_li_rozpocet.sql',
    t => t.replace('strop := public.li_search_credit_limit();', 'strop := 250;')],
  ['zapis si drzi vlastni kopii limitu', '20260927020000_li_rozpocet.sql',
    t => t.replace('strop := public.li_search_credit_limit();', "strop := (select (value #>> '{}')::integer from public.li_settings where key = 'linkedin_search_monthly');")],
  ['limit se neporovnava', '20260927020000_li_rozpocet.sql',
    t => t.replace('if utraceno + usage_credits > strop then', 'if false then')],
  ['limit se porovnava opacne', '20260927020000_li_rozpocet.sql',
    t => t.replace('if utraceno + usage_credits > strop then', 'if utraceno + usage_credits < strop then')],
  ['zapis bezu uctu si vytvori vlastni strop', '20260927020000_li_rozpocet.sql',
    t => t.replace(' or usage_account is null);', ');')],
  ['cteni zbytku ignoruje sdilene radky', '20260927020000_li_rozpocet.sql',
    t => t.replace(' or u.account is null or account_key is null', '')],
  ['chybi vychozich 250', '20260927020000_li_rozpocet.sql',
    t => t.replace(/else\s+250/, 'else 0')],
  ['odmitnuto az po vlozeni', '20260927020000_li_rozpocet.sql',
    t => t.replace('raise exception\n      \'Monthly paid search budget spent', 'insert into public.li_search_usage (account, source, month, credits) values (usage_account, usage_source, usage_month, 1);\n    raise exception\n      \'Monthly paid search budget spent')],
  ['zapis je pro public', '20260927020000_li_rozpocet.sql',
    t => t.replace('from public, anon, authenticated;\ngrant execute on function public.li_record_search_usage', 'from anon;\ngrant execute on function public.li_record_search_usage')],
  ['zapis je pro authenticated', '20260927020000_li_rozpocet.sql',
    t => t.replace('grant execute on function public.li_record_search_usage(text,text,text,integer)\n  to service_role;', 'grant execute on function public.li_record_search_usage(text,text,text,integer)\n  to authenticated, service_role;')],
  ['cteni zbytku je i pro anon', '20260927020000_li_rozpocet.sql',
    t => t.replace('revoke all on function public.li_remaining_search_budget(text,text)\n  from public, anon;', 'revoke all on function public.li_remaining_search_budget(text,text)\n  from public;')],
  ['service_role si prime vklad necha', '20260927020000_li_rozpocet.sql',
    t => t.replace('revoke insert, update, delete on public.li_search_usage\n  from anon, authenticated;',
                   'revoke insert, update, delete on public.li_search_usage\n  from anon, authenticated, service_role;')],
  ['zapis jede s cestou volajiciho', '20260927020000_li_rozpocet.sql',
    t => t.replace('security definer\nset search_path = pg_catalog', 'security definer')],
  ['migrace ma DROP', '20260927020000_li_rozpocet.sql',
    t => t.replace("\nnotify pgrst, 'reload schema';", "\ndrop table if exists public.li_search_usage;\nnotify pgrst, 'reload schema';")],
  ['klient pise do tabulky primo', 'beh.js',
    t => t.replace("return client.rpc('li_record_search_usage',{usage_account:account,usage_source:source,usage_month:month,usage_credits:credits});", "return client.vloz('li_search_usage',[{account,source,month,credits}]);")],
  /* Kotva je retezec `await rpc(url, `, ne cele jmeno promenne s klicem.
     Promenna se v zapis.js jmenuje jinak, protoze si ji ted bere
     lihunt/klic.js, ktery vraci celý objekt kvuli hlavickam. Kdyby zde
     byla napsana hodnota promenne, mutace by prestala fungovat pri
     jakemkoli prejmenovani a brana by padla s "text vubec nezmenila",
     coz by vypadalo jako chyba v kodu, ktery vlastne nikdo nemenil. */
  ['zapis.js pise do tabulky primo', 'zapis.js',
    t => t.replace("await rpc(url, ", "await vloz(url, { klic: null, zpusob: '', jeStary: true }, 'li_search_usage', [{account:null,source:zdroje[d][0],month:String(spotreba.mesic),credits:kus}]), null, {")],
  ['zapis.js posila vetsi kus nez CHECK dovoli', 'zapis.js',
    t => t.replace('const kus = Math.min(100, zbyva);', 'const kus = zbyva;')],
  ['sber.js ma zase mrtvou konstantu', 'sber.js',
    t => t.replace('const SHODA_MIN = 0.82;', 'const SHODA_MIN = 0.82;\nconst SERPER_MESICNE = 500;')],
  ['kontrola.js rika, ze spotrebu neomezuje', 'kontrola.js',
    t => t.replace('/* Lov hledani, prehled mesicnih rozpoctu placenych zdroju.', '/* Papayai spotrebu neomezuje. Lov hledani, prehled mesicnih rozpoctu placenych zdroju.')],
  ['kontrola.js ma cislo stropu v kodu', 'kontrola.js',
    t => t.replace("const ucet = String(process.env.HUNT_UCET || '').trim() || null;", 'const stropVKodu = 250;\n  const ucet = String(process.env.HUNT_UCET || \'\' ).trim() || null;')],
];

(async () => {
  const sql = cte(MIGRACE);
  const klient = {};
  for (const f of ZDROJE) klient[f] = lihunt(f);
  /* node supabase/tests/li-rozpocet.cjs /tmp/kopie.sql pusti jen
   * kontrolu nad zmutovanou kopi, aby se dalo videt, ze pada. */
  if (process.argv[2]) {
    staticke(fs.readFileSync(process.argv[2], 'utf8'), klient);
    assert.fail('kontrola propustila zmutovanou kopii: ' + process.argv[2]);
  }

  const pocet = staticke(sql, klient);
  ok(pocet > 30, 'staticka kontrola ma pres ' + pocet + ' tvrzeni');
  const behovani = await chovani();

  const docasny = fs.mkdtempSync(path.join(os.tmpdir(), 'li-rozpocet-'));
  let proseloMutaci = 0;
  try {
    fs.writeFileSync(path.join(docasny, MIGRACE), sql);
    for (const f of ZDROJE) fs.writeFileSync(path.join(docasny, f), klient[f]);
    for (const [jmeno, soubor, zmutuj] of MUTACE) {
      const puvodni = cteZ(docasny, soubor);
      const zmuteno = zmutuj(puvodni);
      assert.notEqual(zmuteno, puvodni, 'mutace ' + jmeno + ' text vubec nezmenila');
      fs.writeFileSync(path.join(docasny, soubor), zmuteno);
      const zmutovanaKlient = {};
      for (const f of ZDROJE) zmutovanaKlient[f] = cteZ(docasny, f);
      assert.throws(() => staticke(cteZ(docasny, MIGRACE), zmutovanaKlient), undefined,
        'kontrola propustila mutaci: ' + jmeno);
      fs.writeFileSync(path.join(docasny, soubor), puvodni);
      proseloMutaci++;
    }
  } finally { fs.rmSync(docasny, { recursive: true, force: true }); }

  console.log('Rozpocet: ' + pocet + ' statickych tvrzeni nad ' + MIGRACE + ' a klientem v lihunt/, ' +
    behovani + ' behavioralnich nad lihunt/beh.js se stejnym pravidlem jako ma migrace, ' +
    proseloMutaci + ' zmutovanych kopii, ktere kontrola nesmela pustit. Limit se cte z li_settings.' +
    'linkedin_search_monthly (jinak 250), porovnava se pred insertem, funkce neni pro public, anon ani' +
    ' authenticated, prime vklady do li_search_usage jsou zavrene prohlizeci a service_role si je nechava, protoze nasazena edge funkce je stale, klient do tabulky' +
    ' nepsie a sber.js uz nema mrtvou konstantu SERPER_MESICNE.');
})().catch(e => { console.error(e); process.exitCode = 1; });
