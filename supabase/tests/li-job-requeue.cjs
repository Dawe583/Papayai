/* Staticni kontrola migrace, ktera vraci nedoruceny beh zpet do fronty.
 * Bez PGlite a bez databaze: overuje, ze blok je uvnitr li_claim_job, ze stoji
 * pred ukoncenim vyprsleho behu a ma vsechny podminky, bez kterych by se
 * pokus zopakoval i po kliknuti. node supabase/tests/li-job-requeue.cjs */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const file='20260926090000_li_job_requeue.sql';
const sql=fs.readFileSync(path.join(__dirname,'..','migrations',file),'utf8');
let checks=0;
function check(name,value){assert.ok(value,name);checks++;}
const fn=/create or replace function public\.li_claim_job\(account_key text\)\nreturns setof public\.li_jobs language plpgsql security definer set search_path = pg_catalog as \$\$([\s\S]*?)\n\$\$;/.exec(sql);
check('migration redefines li_claim_job with the same signature',!!fn);
const body=fn[1];
check('requeue block is inside li_claim_job',/update public\.li_jobs set status='pending'/.test(body));
const requeue=body.indexOf("update public.li_jobs set status='pending'");
const expire=body.indexOf("update public.li_jobs set status = 'failed'");
check('expired-lease termination still exists',expire>-1);
check('requeue runs before the expired-lease termination',requeue>-1&&requeue<expire);
check('requeue needs an undispatched job',/dispatch_started_at is null/.test(body));
check('requeue respects the three attempt budget',/attempts < 3/.test(body));
check('requeue waits for the same 15 minute staleness window',/started_at < now\(\) - interval '15 minutes'/.test(body));
check('requeue only touches the running jobs of this account',/where account = account_key and status = 'running'/.test(body));
check('requeue clears the lease and its token',/started_at=null, lease_expires_at=null,\s*\n\s*claim_token=null/.test(body));
check('requeue leaves the attempt counter to the claim below',!/attempts\s*=\s*attempts\s*\+\s*1/.test(body.slice(requeue,expire)));
check('requeue keeps an expired lease on running',/where account = account_key and status = 'running' and coalesce\(lease_expires_at,started_at \+ interval '15 minutes'\) < now\(\)/.test(body));
check('ambiguous delivery is still marked uncertain',/dispatch_outcome = case when dispatch_started_at is null then 'failed' else 'uncertain' end/.test(body));
check('claim still increments attempts once',/set status = 'running', attempts = attempts\+1/.test(body));
check('migration changes no grant or revoke',!/^\s*(grant|revoke)\b/im.test(sql));
console.log('Job requeue: block inside li_claim_job, before expired-lease termination, all four conditions, no permission change. '+checks+' checks passed.');
