/* Runs actual PostgreSQL migrations against an isolated in-memory PGlite database.
 * Install @electric-sql/pglite outside the checkout, then set NODE_PATH to its
 * node_modules directory. No network, credentials or real database are used.
 * Without the module this gate says so in one line and exits 1; it never
 * reports a pass it did not measure. See ./pglite-bez-modulu.cjs.
 * node supabase/tests/li-worker-contract.cjs
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PGlite } = require('./pglite-bez-modulu.cjs').PGlite('li-worker-contract');
const root = path.resolve(__dirname, '..', 'migrations');
const migration = '20260919120000_li_worker_contract.sql';
let checks = 0;
const db = new PGlite();
const a = '11111111-1111-4111-8111-111111111111';
const b = '22222222-2222-4222-8222-222222222222';
async function sql(s,params) { return (await db.query(s,params)).rows; }
async function scalar(s,params) { return Object.values((await sql(s,params))[0])[0]; }
function check(name,value) { assert.ok(value,name); checks++; }
async function rejects(name,s) { await assert.rejects(()=>db.exec(s)); checks++; }
async function user(id) {
  await db.exec('reset role');
  await sql("select set_config('request.uid',$1,false)",[id]);
  await db.exec('set role authenticated');
}
async function admin(s) { await db.exec('reset role'); await db.exec(s); await user(a); }
async function job(id,lead,kind='invite',payload='{}') {
  await sql("insert into public.li_jobs(id,account,lead_id,kind,payload,requested_by) values($1,'alpha',$2,$3,$4,'owner')",[id,lead,kind,payload]);
}
async function lead(id,stage='NEW') {
  await sql("insert into public.li_leads(id,company_id,account,linkedin_url,stage,opener,opener_status) values($1,'company','alpha',$2,$3,'Approved message','approved')",[id,'https://www.linkedin.com/in/'+id,stage]);
}
async function claim() { return (await sql("select * from public.li_claim_job('alpha')"))[0]; }
async function begin(j) { return scalar('select public.li_begin_job($1,$2)',[j.id,j.claim_token]); }
async function finish(j,outcome) { return scalar('select public.li_finish_job($1,$2,$3,$4)',[j.id,j.claim_token,outcome,'Browser evidence']); }
(async()=>{
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.uid',true),'')::uuid$$;
    create function public.je_nas() returns boolean language sql stable as $$select auth.uid() in ('${a}'::uuid,'${b}'::uuid)$$;
    create function public.dotkni_se() returns trigger language plpgsql as $$begin new.zmeneno=clock_timestamp(); return new; end$$;
    grant usage on schema public,auth to anon,authenticated;
    grant execute on all functions in schema auth to anon,authenticated;
    insert into auth.users values('${a}'),('${b}');`);
  // Poradi je casove razeni, ne nejake zamerne usporadani. Dvakrat
  // opakovane migrace jsou schvalne: cast opakovani si nesmela nic
  // rozbite a cast ano, aby se v testu ukazalo, ze je jedno, jestli se
  // pusti dvakrat. Migrace od 20260927 jsou pridane pri praci na
  // stropech; bez nich v tomto seznamu test necistil, ze
  // `20260927120000` opravdu prepise `li_remaining_budget` zpet bez
  // casove brany, ale s dennim a tydennim stropem. Seznam je natvrdo
  // zamerne: kdyz se zapomne pridat novou migraci, test ji tiše
  // preskoci a zeleny vysledek znamena jen starou databazi.
  const noveMigrace = [
    '20260927090000_li_24_7.sql',
    '20260927092000_li_vykon.sql',
    '20260927093000_li_indexy.sql',
    '20260927120000_li_denni_strop.sql',
    '20260927140000_li_osoby_z_kontaktu.sql',
  ];
  for (const file of ['0015_li_schema.sql','0016_li_limity.sql','0017_li_rls.sql','0018_li_prepinace.sql','0019_li_pomocnik.sql','0020_li_fronta_unikat.sql','0021_li_navrh.sql',migration,migration,'20260919180000_li_recurring_discovery.sql','20260919180000_li_recurring_discovery.sql','20260919190000_li_request_discovery.sql','20260919190000_li_request_discovery.sql','20260921150000_li_single_outreach_limit.sql','20260923165603_allow_approved_messages_anytime.sql','20260923185022_allow_automatic_invites_anytime.sql',...noveMigrace]) {
    await db.exec(fs.readFileSync(path.join(root,file),'utf8'));
  }
  check('migration runs twice',true);
  await db.exec(fs.readFileSync(path.join(root,'20260919200000_li_explicit_retry.sql'),'utf8'));
  await db.exec(`grant select,insert,update,delete on all tables in schema public to anon,authenticated;
    grant usage,select on all sequences in schema public to anon,authenticated;
    create or replace function public.li_within_working_hours() returns boolean language sql stable as $$select true$$;
    insert into public.li_accounts(id,label) values('alpha','Alpha'),('beta','Beta');
    insert into public.li_companies(id,name,name_norm) values('company','Test company','test-company');`);
  await user(a);
  await sql("insert into public.li_search_usage(account,source,month) values('alpha','places','2026-09')");
  check('Places usage can be counted',await scalar("select count(*)::int from public.li_search_usage where source='places'")===1);
  await sql("insert into public.li_leads(id,company_id,linkedin_url) values('blank1','company',''),('blank2','company','  ')");
  check('multiple unknown profiles allowed',await scalar("select count(*)::int from public.li_leads where id in ('blank1','blank2') and linkedin_url is null")===2);
  await sql("insert into public.li_leads(id,company_id,linkedin_url) values('canonical','company',' https://cz.linkedin.com/in/Test-Slug/?trk=search ')");
  check('profile normalized',await scalar("select linkedin_url from public.li_leads where id='canonical'")==='https://www.linkedin.com/in/test-slug');
  await rejects('profile variants deduplicated',"insert into public.li_leads(id,company_id,linkedin_url) values('variant','company','http://www.linkedin.com/in/TEST-SLUG')");
  check('unbound owner cannot claim',(await claim())===undefined);
  check('bind to authenticated uid',await scalar("select public.li_bind_account('alpha')")===a);
  check('binding idempotent',await scalar("select public.li_bind_account('alpha')")===a);
  await rejects('cannot forge owner',`update public.li_accounts set owner_user_id='${b}' where id='alpha'`);
  await user(b);
  await rejects('cannot steal bound owner',"select public.li_bind_account('alpha')");
  check('foreign owner cannot claim',(await claim())===undefined);
  await rejects('foreign heartbeat rejected',"update public.li_accounts set worker_status='forged' where id='alpha'");
  await user(a);
  await lead('lead1'); await job('job1','lead1');
  await rejects('duplicate queue request rejected',"insert into public.li_jobs(id,account,lead_id,kind) values('duplicate','alpha','lead1','invite')");
  await rejects('cross-account lead rejected',"insert into public.li_jobs(id,account,lead_id,kind) values('wrong','beta','lead1','message')");
  await rejects('fake running request rejected',"insert into public.li_jobs(id,account,lead_id,kind,status) values('fake','alpha','lead1','message','running')");
  await sql("update public.li_settings set value='true' where key='autopilot_stop'");
  check('stop prevents claim',(await claim())===undefined);
  await sql("update public.li_settings set value='false' where key='autopilot_stop'");
  await sql("update public.li_accounts set active=false where id='alpha'");
  check('inactive account cannot claim',(await claim())===undefined);
  await sql("update public.li_accounts set active=true where id='alpha'");
  const j1=await claim(); check('claim has lease',!!j1.claim_token&&!!j1.lease_expires_at&&j1.attempts===1);
  check('same account cannot claim twice',(await claim())===undefined);
  await rejects('claimed recipient cannot change',"update public.li_leads set linkedin_url='https://www.linkedin.com/in/someone-else' where id='lead1'");
  await rejects('stale UI cannot restore pending',"update public.li_jobs set status='pending' where id='job1'");
  check('finish without reserved click rejected',await finish(j1,'done')===false);
  check('wrong lease rejected',await scalar('select public.li_begin_job($1,$2)',[j1.id,b])===false);
  const before=await scalar("select public.li_invite_budget('alpha')");
  check('first begin reserves',await begin(j1)===true);
  check('begin cannot repeat click',await begin(j1)===false);
  check('reservation consumes budget',await scalar("select public.li_invite_budget('alpha')")===before-1);
  check('reserve does not record delivery',await scalar('select count(*)::int from public.li_actions')===0);
  await user(b); check('foreign owner cannot finish',await finish(j1,'done')===false); await user(a);
  check('confirmed finish',await finish(j1,'done')===true);
  check('confirmed finish idempotent',await finish(j1,'done')===true);
  check('one delivery record',await scalar('select count(*)::int from public.li_actions')===1);
  check('lead advances only on evidence',await scalar("select stage from public.li_leads where id='lead1'")==='INVITED');
  check('completion retains reserved budget',await scalar("select public.li_invite_budget('alpha')")===before-1);
  await rejects('audit cannot be forged',"insert into public.li_actions(lead_id,account,kind,dry_run) values('lead1','alpha','invite',false)");
  await rejects('audit cannot be deleted',"delete from public.li_actions");
  await lead('lead2'); await job('job2','lead2'); const j2=await claim(); await begin(j2);
  check('uncertain outcome accepted',await finish(j2,'uncertain')===true);
  check('uncertain does not mark lead sent',await scalar("select stage from public.li_leads where id='lead2'")==='NEW');
  check('uncertain retains reservation',await scalar("select public.li_invite_budget('alpha')")===before-2);
  check('uncertain cannot release reservation',await finish(j2,'failed')===false);
  check('uncertain is not retried',(await claim())===undefined);
  await job('job2-retry','lead2'); const j2retry=await claim();
  check('fresh request cannot bypass uncertain delivery',await begin(j2retry)===false); await finish(j2retry,'cancelled');
  await lead('lead3'); await job('job3','lead3'); const j3=await claim(); await begin(j3);
  await admin("update public.li_jobs set lease_expires_at=now()-interval '1 minute' where id='job3'");
  check('expired delivery not reclaimed',(await claim())===undefined);
  check('expired dispatch uncertain',await scalar("select dispatch_outcome from public.li_jobs where id='job3'")==='uncertain');
  check('late confirmed evidence recorded',await finish(j3,'done')===true);
  await lead('lead4'); await job('job4','lead4'); const j4=await claim();
  await admin("update public.li_jobs set lease_expires_at=now()-interval '1 minute' where id='job4'");
  await claim(); check('expired before click safely fails',await scalar("select dispatch_outcome from public.li_jobs where id='job4'")==='failed');
  await lead('lead5','ACCEPTED'); await job('job5','lead5','message');
  await sql("update public.li_settings set value='0' where key='weekly_invite_cap'");
  await lead('budget-wait'); await job('budget-wait','budget-wait');
  const j5=await claim(); check('messages independent of invite budget',await begin(j5)===true); await finish(j5,'done');
  check('over-budget invite remains pending',await scalar("select status from public.li_jobs where id='budget-wait'")==='pending');
  check('message advances MSG1',await scalar("select stage from public.li_leads where id='lead5'")==='MSG1');
  await job('job6','lead5','message'); const j6=await claim();
  check('duplicate message stage rejected',await begin(j6)===false); await finish(j6,'cancelled');
  await lead('lead7','REPLIED'); await job('job7','lead7','message',JSON.stringify({text:'A deliberate reply',manual_reply:true}));
  const j7=await claim(); check('explicit reply may be sent',await begin(j7)===true); await finish(j7,'done');
  check('reply does not reopen lead',await scalar("select stage from public.li_leads where id='lead7'")==='REPLIED');
  await lead('lead8','CLOSED'); await job('job8','lead8','message',JSON.stringify({text:'No',manual_reply:true}));
  const j8=await claim(); check('closed lead never sent',await begin(j8)===false); await finish(j8,'cancelled');
  await lead('lead9','ACCEPTED'); await job('job9','lead9','message'); const j9=await claim();
  await sql("update public.li_settings set value='true' where key='autopilot_stop'");
  check('stop after claim blocks begin',await begin(j9)===false); await finish(j9,'cancelled');
  await sql("update public.li_settings set value='false' where key='autopilot_stop'");
  await lead('late-message','ACCEPTED'); await job('late-message','late-message','message'); const late=await claim();
  await admin('create or replace function public.li_within_working_hours() returns boolean language sql stable as $$select false$$');
  check('approved message begins after hours',await begin(late)===true); await finish(late,'done');
  await lead('weekend-invite'); await job('weekend-invite','weekend-invite');
  await lead('weekend-message','ACCEPTED'); await job('weekend-message','weekend-message','message');
  await sql("update public.li_settings set value='100' where key='weekly_invite_cap'");
  const backlog=await claim();
  check('old invite resumes when budget returns',backlog.id==='budget-wait');
  check('old invite can start after hours',await begin(backlog)===true); await finish(backlog,'done');
  check('invite budget remains open after hours',await scalar("select public.li_remaining_budget('alpha','invite')")>0);
  check('message budget remains open after hours',await scalar("select public.li_remaining_budget('alpha','message')")>0);
  const weekend=await claim();
  check('invite claimed after hours',weekend.id==='weekend-invite');
  check('invite starts after hours',await begin(weekend)===true); await finish(weekend,'done');
  const weekendMessage=await claim();
  check('message claimed after invite',weekendMessage.id==='weekend-message');
  check('message starts after hours',await begin(weekendMessage)===true); await finish(weekendMessage,'done');
  await lead('hours-switch-invite'); await job('hours-switch-invite','hours-switch-invite');
  await admin('create or replace function public.li_within_working_hours() returns boolean language sql stable as $$select true$$');
  const waiting=await claim();
  check('invite can be claimed during hours',waiting.id==='hours-switch-invite');
  await admin('create or replace function public.li_within_working_hours() returns boolean language sql stable as $$select false$$');
  check('closing hours after invite claim still permits click',await begin(waiting)===true); await finish(waiting,'done');
  await admin('create or replace function public.li_within_working_hours() returns boolean language sql stable as $$select true$$');
  check('hunt requires explicit assignment',await scalar("select public.li_claim_hunt('alpha')")===null);
  await sql("update public.li_settings set value='\"alpha\"' where key='hunt_account'");
  check('hunt requires enabled switch',await scalar("select public.li_claim_hunt('alpha')")===null);
  await sql("update public.li_settings set value='true' where key='autopilot_hunt'");
  await user(b); check('foreign owner cannot hunt',await scalar("select public.li_claim_hunt('alpha')")===null); await user(a);
  const hunt=await scalar("select public.li_claim_hunt('alpha')"); check('hunt has token',!!hunt);
  check('parallel hunt denied',await scalar("select public.li_claim_hunt('alpha')")===null);
  check('wrong hunt token denied',await scalar("select public.li_finish_hunt('alpha',$1,true,'ok')",[b])===false);
  check('failed hunt recorded',await scalar("select public.li_finish_hunt('alpha',$1,false,'test failure')",[hunt])===true);
  check('failed hunt does not advance success',await scalar('select last_success_at from public.li_hunt_state')===null);
  check('failed hunt has shared cooldown',await scalar("select public.li_claim_hunt('alpha')")===null);
  await admin("update public.li_hunt_state set last_finished_at=now()-interval '16 minutes'");
  const hunt2=await scalar("select public.li_claim_hunt('alpha')"); check('failed hunt can retry',!!hunt2);
  check('stale hunt cannot finish new run',await scalar("select public.li_finish_hunt('alpha',$1,true,'stale')",[hunt])===false);
  check('successful hunt recorded',await scalar("select public.li_finish_hunt('alpha',$1,true,'ok')",[hunt2])===true);
  check('hunt finish idempotent',await scalar("select public.li_finish_hunt('alpha',$1,true,'ok')",[hunt2])===true);
  check('weekly cadence',await scalar("select public.li_claim_hunt('alpha')")===null);
  await admin("update public.li_hunt_state set last_success_at=now()-interval '25 hours'");
  check('legacy cadence remains weekly',await scalar("select public.li_claim_hunt('alpha')")===null);
  await sql("insert into public.li_settings(key,value) values('hunt_config','{\"mode\":\"services\",\"intervalHours\":24}') on conflict(key) do update set value=excluded.value");
  const daily=await scalar("select public.li_claim_hunt('alpha')");
  check('service discovery repeats after one day',!!daily);
  check('cursor advances durably',Number(await scalar('select run_number from public.li_hunt_state'))===3);
  await scalar("select public.li_finish_hunt('alpha',$1,true,'ok')",[daily]);
  check('restart cannot bypass daily interval',await scalar("select public.li_claim_hunt('alpha')")===null);
  check('manual run cannot hammer API',await scalar('select public.li_request_hunt()')===false);
  await admin("update public.li_hunt_state set last_started_at=now()-interval '2 minutes'");
  const lastSuccess=await scalar('select last_success_at from public.li_hunt_state');
  check('manual discovery requested',await scalar('select public.li_request_hunt()')===true);
  check('manual request preserves last success',String(await scalar('select last_success_at from public.li_hunt_state'))===String(lastSuccess));
  const requested=await scalar("select public.li_claim_hunt('alpha')");
  check('requested run starts before daily interval',!!requested);
  await scalar("select public.li_finish_hunt('alpha',$1,true,'ok')",[requested]);
  check('request consumed once',await scalar("select public.li_claim_hunt('alpha')")===null);
  await admin("update public.li_hunt_state set status='failed',last_finished_at=now(),last_started_at=now(),requested_at=now(),last_success_at=now()-interval '25 hours',lease_expires_at=null");
  check('equal timestamps are stale before the last start',await scalar('select requested_at=last_finished_at and requested_at<=last_started_at from public.li_hunt_state')===true);
  check('equal stale request stays in failure backoff',await scalar("select public.li_claim_hunt('alpha')")===null);
  await admin("update public.li_hunt_state set status='failed',last_finished_at=now()-interval '1 minute',last_started_at=now()-interval '2 minutes',requested_at=now()-interval '3 minutes',last_success_at=now(),lease_expires_at=null");
  check('automatic failure retry remains blocked',await scalar("select public.li_claim_hunt('alpha')")===null);
  check('explicit request after failure accepted',await scalar('select public.li_request_hunt()')===true);
  check('request timestamp is newer than failure',await scalar('select requested_at>last_finished_at from public.li_hunt_state')===true);
  const retried=await scalar("select public.li_claim_hunt('alpha')");
  check('fresh explicit request bypasses failure backoff',!!retried);
  await scalar("select public.li_finish_hunt('alpha',$1,true,'ok')",[retried]);
  await sql('update public.li_hunt_state set last_success_at=null');
  check('hunt state cannot be forged',await scalar('select last_success_at is not null from public.li_hunt_state'));
  await admin("update public.li_hunt_state set last_success_at=now()-interval '8 days'; update public.li_settings set value='true' where key='autopilot_stop'");
  check('global stop prevents hunt',await scalar("select public.li_claim_hunt('alpha')")===null);
  await sql("update public.li_settings set value='false' where key='autopilot_stop'");
  const oldHunt=await scalar("select public.li_claim_hunt('alpha')");
  await admin("update public.li_hunt_state set lease_expires_at=now()-interval '1 minute'");
  const newHunt=await scalar("select public.li_claim_hunt('alpha')");
  check('expired hunt can be replaced',!!newHunt&&newHunt!==oldHunt);
  check('expired hunt cannot overwrite replacement',await scalar("select public.li_finish_hunt('alpha',$1,true,'old')",[oldHunt])===false);
  await user('33333333-3333-4333-8333-333333333333');
  check('unallowlisted user cannot claim',(await claim())===undefined);
  await rejects('unallowlisted user cannot bind',"select public.li_bind_account('alpha')");
  await db.exec('reset role'); await sql("select set_config('request.uid','',false)"); await db.exec('set role anon');
  check('anonymous cannot read leads',(await sql('select * from public.li_leads')).length===0);
  await rejects('anonymous cannot invoke claim',"select public.li_claim_job('alpha')");
  await rejects('anonymous cannot bind',"select public.li_bind_account('alpha')");
  console.log('LI database contract: '+checks+' checks passed (isolated PostgreSQL/PGlite).');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>db.close());
