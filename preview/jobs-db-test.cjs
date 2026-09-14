'use strict';
const assert = require('node:assert/strict');
const { PGlite } = require('@electric-sql/pglite');
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { prostredi } = require('./sklad-nasucho');

(async () => {
  const pg = new PGlite();
  try {
    const original = fs.readFileSync(path.join(__dirname,'../supabase/migrations/0001_zaklad.sql'),'utf8');
    const table = original.match(/create table if not exists public\.zakazky \([\s\S]*?\n\);/)[0];
    await pg.exec(`create role anon; create role authenticated; create schema auth;
      create function auth.role() returns text language sql as $$ select current_user::text $$;
      create function auth.jwt() returns jsonb language sql as $$ select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb $$;
      create table public.povoleni(mail text); insert into public.povoleni values ('allowed@example.invalid');
      grant usage on schema auth to authenticated; grant select on public.povoleni to authenticated;
      create table public.klienti(id text primary key); ${table}
      create function public.dotkni_se() returns trigger language plpgsql as $$ begin NEW.zmeneno=clock_timestamp(); return NEW; end $$;
      create trigger dotkni_zakazky before insert or update on public.zakazky for each row execute function public.dotkni_se();
      grant select,insert,update,delete on public.zakazky to authenticated;`);
    const hardening = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20260907211436_quant_security_integrity_hardening.sql'),'utf8');
    await pg.exec(hardening.match(/create or replace function public\.je_nas\(\)[\s\S]*?\$\$;/)[0]);
    await pg.exec(`alter table public.zakazky enable row level security;
      create policy jobs_member on public.zakazky to authenticated using(public.je_nas()) with check(public.je_nas());`);
    const migration = fs.readFileSync(path.join(__dirname,'../supabase/migrations/20260914223051_jobs_revision_guard.sql'),'utf8');
    await pg.exec(migration);
    const security = await pg.query("select prosecdef, proconfig from pg_proc where proname in ('save_job','zakazky_revision_guard')");
    assert.equal(security.rows.length,2);
    assert(security.rows.every(row=>!row.prosecdef && row.proconfig.some(setting=>setting.startsWith('search_path='))));
    await pg.exec(`set role authenticated; set request.jwt.claims = '{"email":"allowed@example.invalid"}';`);
    const save = async (row, rev, mutation = randomUUID()) => (await pg.query('select public.save_job($1::jsonb,$2::bigint,$3::uuid) as result',[JSON.stringify(row),rev,mutation])).rows[0].result;
    const firstId = randomUUID();
    let result = await save({id:'job-a',nazev:'Original'},0,firstId);
    assert.equal(result.status,'saved'); assert.equal(result.row.revize,1);
    assert.equal((await save({id:'job-a',nazev:'Original'},0,firstId)).row.revize,1,'Lost acknowledgement must be idempotent');
    const rivals = await Promise.all([save({id:'job-a',nazev:'First edit'},1),save({id:'job-a',nazev:'Stale edit'},1)]);
    assert.equal(rivals.filter(x=>x.status==='saved').length,1);
    assert.equal(rivals.filter(x=>x.status==='conflict').length,1);
    assert.equal((await save({id:'job-a',smazano:true},1)).status,'conflict');
    assert.equal((await save({id:'job-a',smazano:true},2)).status,'saved');
    assert.equal((await save({id:'job-a',nazev:'Late edit'},2)).status,'conflict');
    for (const sql of ["insert into public.zakazky(id) values('legacy')", "update public.zakazky set nazev='legacy' where id='job-a'", "delete from public.zakazky where id='job-a'"]) {
      await assert.rejects(pg.exec(sql),'Legacy writes must not bypass revision validation');
    }
    await pg.exec(`set request.jwt.claims = '{"email":"outside@example.invalid"}';`);
    assert.equal((await pg.query('select * from public.zakazky')).rows.length,0);
    await assert.rejects(save({id:'denied'},0),/not allowed/);
    await pg.exec('set role anon');
    await assert.rejects(save({id:'denied'},0),/permission denied/);
    await pg.exec(`set role authenticated; set request.jwt.claims = '{"email":"allowed@example.invalid"}';`);

    // Two actual sklad.js clients share the PostgreSQL function via an isolated
    // HTTP responder. No test endpoint or credential can reach a real project.
    let afterSave;
    const request = async (url, options) => {
      if (url.pathname.endsWith('/rpc/save_job')) {
        const args = JSON.parse(options.body);
        const res = await save(args.p_row,args.p_expected,args.p_mutation);
        if (afterSave) { const hook = afterSave; afterSave=null; await hook(); }
        return new Response(JSON.stringify(res));
      }
      if (url.pathname.endsWith('/zakazky') && options.method === 'GET') {
        const rows = (await pg.query('select * from public.zakazky')).rows;
        return new Response(JSON.stringify(rows),{headers:{'content-range':'0-'+(rows.length-1)+'/'+rows.length}});
      }
    };
    const a = prostredi({request}), b = prostredi({request});
    a.D.zmen(db=>db.zakazky.push({id:'client-job',nazev:'Start'}));
    assert.equal((await a.S.odesli()).zbylo,0);
    await b.S.stahni(true);
    a.D.zmen(db=>db.zakazky.find(r=>r.id==='client-job').nazev='Device A');
    b.D.zmen(db=>db.zakazky.find(r=>r.id==='client-job').nazev='Device B');
    await a.S.odesli(); await b.S.odesli();
    assert.equal(b.S.conflicts().length,1);
    assert.equal(b.D.db.zakazky.find(r=>r.id==='client-job').nazev,'Device B');
    let queued = b.D.fronta().find(p=>p.id==='client-job');
    assert(b.S.resolveConflict('client-job',true,queued,b.S.conflicts()[0]));
    assert.equal((await b.S.odesli()).zbylo,0);
    b.D.zmen(db=>db.zakazky.find(r=>r.id==='client-job').nazev='Response lost');
    afterSave = () => { b.D.zmen(db=>db.zakazky.find(r=>r.id==='client-job').nazev='Newer local edit'); throw new TypeError('Network lost'); };
    assert.equal((await b.S.odesli()).zbylo,1);
    assert.equal((await b.S.odesli()).zbylo,1,'Retry only acknowledges the attempted version');
    assert.equal((await b.S.odesli()).zbylo,0);
    assert.equal((await pg.query("select nazev from public.zakazky where id='client-job'")).rows[0].nazev,'Newer local edit');
    // Stale deletion retains the intent; accepting the server restores the row.
    a.D.zmen(db=>{db.zakazky=db.zakazky.filter(r=>r.id!=='client-job');});
    await a.S.odesli();
    assert.equal(a.S.conflicts().length,1);
    queued=a.D.fronta().find(p=>p.id==='client-job');
    assert(a.S.resolveConflict('client-job',false,queued,a.S.conflicts()[0]));
    assert.equal(a.D.db.zakazky.find(r=>r.id==='client-job').nazev,'Newer local edit');
    assert.equal(a.D.fronta().length,0);
    a.D.zmen(db=>db.zakazky.push({id:'deleted-during-create',nazev:'Pending creation'}));
    afterSave=()=>{a.D.zmen(db=>{db.zakazky=db.zakazky.filter(r=>r.id!=='deleted-during-create');});};
    assert.equal((await a.S.odesli()).zbylo,1);
    assert.equal((await a.S.odesli()).zbylo,0);
    assert.equal((await pg.query("select smazano from public.zakazky where id='deleted-during-create'")).rows[0].smazano,true);
    console.log('Jobs: real PostgreSQL revision guard, idempotency, stale edits/deletes, legacy rejection, RLS and two-client sync passed.');
  } finally { await pg.close(); }
})().catch(error=>{console.error(error);process.exitCode=1;});
