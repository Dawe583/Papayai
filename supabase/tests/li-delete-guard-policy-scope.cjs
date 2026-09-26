/* Staticka kontrola migrace, ktera zavira primemu DELETE a presne
 * urcuje, komu jsou RLS politiky urceny. Bez PGlite a bez databaze:
 * cte text souboru a hlida, co v nem musi a nesmi byt.
 * node supabase/tests/li-delete-guard-policy-scope.cjs
 */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const migrations = path.join(__dirname, '..', 'migrations');
const read = f => fs.readFileSync(path.join(migrations, f), 'utf8');
const added = read('20260926161000_li_delete_guard_policy_scope.sql');
const contract = read('20260919120000_li_worker_contract.sql');
const original = read('0017_li_rls.sql');
let checks = 0;
function check(name, value) { assert.ok(value, name); checks++; }

const FN = /create or replace function public\.li_guard_client_write\(\)\nreturns trigger language plpgsql set search_path = pg_catalog as \$\$([\s\S]*?)\n\$\$;/;
const addedFn = FN.exec(added);
const oldFn = FN.exec(contract);
check('migration redefines li_guard_client_write with the same signature', !!addedFn);
const body = addedFn[1];
check('the earlier definition is still there to compare against', !!oldFn);

/* 1. Primy DELETE nesmi projit. */
function trigger(sql, name) {
  return new RegExp('create trigger ' + name + ' before ([a-z ]+) on (public\\.\\w+)').exec(sql);
}
const accounts = trigger(added, 'li_accounts_client_guard');
check('li_accounts guard covers delete', !!accounts && /\bdelete\b/.test(accounts[1]));
check('li_accounts guard is dropped before it is recreated', /drop trigger if exists li_accounts_client_guard on public\.li_accounts;\s*\ncreate trigger li_accounts_client_guard before insert or update or delete on public\.li_accounts/.test(added));
const leadsTrigger = trigger(added, 'li_leads_client_guard');
check('li_leads guard covers delete', !!leadsTrigger && /\bdelete\b/.test(leadsTrigger[1]));
check('li_leads guard is dropped before it is recreated', /drop trigger if exists li_leads_client_guard on public\.li_leads;\s*\ncreate trigger li_leads_client_guard before update or delete on public\.li_leads/.test(added));
const jobs = trigger(contract, 'li_jobs_client_guard');
check('li_jobs guard still covers delete', !!jobs && /\bdelete\b/.test(jobs[1]));

const jobsBranch = /elsif tg_table_name = 'li_jobs' then\n    if tg_op = 'DELETE' then\n      raise exception '([^']+)' using errcode = '(\d+)';/.exec(body);
check('li_jobs raises on delete', !!jobsBranch);
const accountsBranch = /if tg_table_name = 'li_accounts' then([\s\S]*?)elsif tg_table_name = 'li_jobs'/.exec(body);
check('li_accounts has its own delete branch', !!accountsBranch && /if tg_op = 'DELETE' then\s*\n\s*raise exception/.test(accountsBranch[1]));
const leadsBranch = /elsif tg_table_name = 'li_leads' then([\s\S]*?)elsif tg_table_name = 'li_actions'/.exec(body);
check('li_leads has its own delete branch', !!leadsBranch && /if tg_op = 'DELETE' then\s*\n\s*raise exception/.test(leadsBranch[1]));
/* Text chyby musi rikat, co delat misto, ne jen co nejde. */
const HARD = 'Hard delete is not allowed. Mark the row deleted with smazano instead.';
function refusal(branch) {
  const m = branch && /if tg_op = 'DELETE' then\s*\n\s*raise exception '([^']+)' using errcode = '(\d+)'/.exec(branch[1]);
  return m ? { text: m[1], code: m[2] } : null;
}
const accountsRefusal = refusal(accountsBranch);
const leadsRefusal = refusal(leadsBranch);
check('li_accounts names what to do instead of deleting', !!accountsRefusal && accountsRefusal.text === HARD);
check('li_leads names what to do instead of deleting', !!leadsRefusal && leadsRefusal.text === HARD);
check('the header quotes the sentence the code raises', added.includes('--    Hard delete is not allowed. Mark the row deleted with\n--    smazano instead.') && accountsRefusal.text === HARD);
check('both tables refuse on the errcode the queue already uses', accountsRefusal.code === '42501' && leadsRefusal.code === '42501');
check('the errcode is a deliberate match, not a leftover', jobsBranch[2] === '42501' && /42501[^\n]*NENI OMOPENUTI|NENI OMOPENUTI[^\n]*42501/.test(added));
check('li_jobs keeps its own wording', jobsBranch[1] === 'Cancel queue entries instead of deleting delivery history.');
check('the queue wording is not reused where there is no queue', (body.match(/Cancel queue entries/g) || []).length === 1);
check('the migration says the trigger is what stops DELETE, not the policy', /PROC JDE O TRIGGER, NE O POLITIKU/.test(added) && /for all to authenticated[\s\S]{0,80}DELETE propusti/.test(added));

/* Na DELETE neni NEW, takze podminka pro UPDATE musi zustat za tg_op. */
check('the li_leads update guard cannot fire on delete', /if tg_op = 'UPDATE' and \(new\.account is distinct from old\.account/.test(body));
check('the li_leads update guard kept its original wording', body.includes("'The helper is processing this lead. Wait for its result before changing recipient or text.'"));
check('the li_leads update guard kept its original condition', body.includes("or new.opener_status is distinct from old.opener_status)"));
/* create or replace nesmí ztratit puvodni chovani. */
check('the account bind guard survived', /'Bind the helper account through li_bind_account\.'/.test(body));
check('the account owner guard survived', /'Account ownership is managed through li_bind_account\.'/.test(body));
check('the helper status guard survived', /'Only the helper owner can report its status\.'/.test(body));
check('the queue state guard survived', /'Helper state is managed by queue RPCs\.'/.test(body));
check('the new queue entry guard survived', /'A new queue entry must be an unclaimed proposal or approved request\.'/.test(body));
check('the claimed queue entry guard survived', /'A claimed or completed request cannot be overwritten by the app\.'/.test(body));
check('the outreach needs a lead guard survived', /'An outreach request needs a lead\.'/.test(body));
check('the lead must belong guard survived', /'The lead must belong to the selected sending account\.'/.test(body));
check('the delivery evidence guard survived', /'Delivery evidence is append-only through li_finish_job\.'/.test(body));
check('the function keeps its terminal delete passthrough for the owner role', /if tg_op = 'DELETE' then return old; end if;\n  return new;\nend;/.test(body));

/* 2. Vsech 16 politik musi rikat, komu jsou urceny. */
const POLICY = /create policy (\w+) on (public\.\w+) for (\w+)( to authenticated)?\n  using \(public\.je_nas\(\)\)( with check \(public\.je_nas\(\)\))?;/g;
function policies(sql) {
  const out = new Map();
  for (const m of sql.matchAll(POLICY)) out.set(m[1], { table: m[2], cmd: m[3], to: Boolean(m[4]), withCheck: Boolean(m[5]) });
  return out;
}
const before = policies(original);
const after = policies(added);
check('0017 still declares sixteen policies', before.size === 16);
check('the migration declares the same sixteen policies', after.size === 16);
check('every policy in the migration names authenticated', [...after.values()].every(p => p.to));
check('every policy in 0017 lacked the clause, so this is a real change', [...before.values()].every(p => !p.to));
const narrowed = 'pis_li_search_usage';
for (const [name, p] of after) {
  check(name + ' is dropped before it is recreated', added.includes('drop policy if exists ' + name + ' on ' + p.table + ';'));
  const was = before.get(name);
  check(name + ' is not invented here', !!was);
  if (name === narrowed) {
    /* Zmena z mezery 3, jina nez u ostatnich. */
    check(narrowed + ' lost the write policy', was.cmd === 'all' && was.withCheck && p.cmd === 'select' && !p.withCheck);
    continue;
  }
  check(name + ' keeps the same command', was.cmd === p.cmd);
  check(name + ' keeps the same with check', was.withCheck === p.withCheck);
}
check('li_targets keeps the client write policy', after.get('pis_li_targets').cmd === 'all' && after.get('pis_li_targets').withCheck);
check('li_companies keeps the client write policy', after.get('pis_li_companies').cmd === 'all' && after.get('pis_li_companies').withCheck);
check('li_accounts keeps the write policy the soft delete needs', after.get('pis_li_accounts').cmd === 'all' && after.get('pis_li_accounts').withCheck);
check('li_leads keeps the write policy the app needs', after.get('pis_li_leads').cmd === 'all' && after.get('pis_li_leads').withCheck);

/* 3. Opravneni. Jedina povolena vyjimka, a musi byt okomentovana. */
const ALLOWED = [
  'grant select on public.li_search_usage to authenticated;',
  'revoke insert,update,delete on public.li_search_usage from anon,authenticated;'
];
const permission = added.split('\n').map((l, i) => [i, l]).filter(([, l]) => /^\s*(grant|revoke)\b/i.test(l));
check('the migration changes exactly two permissions', permission.length === 2);
permission.forEach(([i, l], n) => {
  const statement = l.trim();
  check('permission ' + (n + 1) + ' is the one the narrowing needed', ALLOWED.includes(statement));
  const comment = added.slice(0, added.split('\n').slice(0, i).join('\n').length).split('\n').reverse().find(x => x.trim().startsWith('--'));
  check(statement + ' carries a comment saying why', !!comment && /li_hunt_state|zuzen|zuri/.test(comment));
});
const residue = added.split('\n').filter(l => /^\s*(grant|revoke)\b/i.test(l) && !ALLOWED.includes(l.trim()));
check('no other permission statement hides in the file', residue.length === 0);
check('the migration adds no table and alters no table', !/^\s*(create|alter|drop)\s+table\b/im.test(added));
check('the migration adds no privileged function', !/security\s+definer/i.test(added));
check('the migration changes no role', !/^\s*(create|alter|drop)\s+role\b/im.test(added));
check('the migration is a supplement and says so', /^--.*DOPLINEK, NE PREPIS/m.test(added));
check('the migration says it must not be deleted', /^--.*Nesmi se mazat/m.test(added));

console.log('Delete guard and policy scope: ' + checks + ' checks passed. li_accounts and li_leads refuse a hard DELETE and say to mark the row with smazano, ' +
  'on the same errcode the queue uses and without borrowing the queue wording, li_jobs keeps its own, the li_leads update guard cannot fire on DELETE, ' +
  'all sixteen policies name authenticated, li_search_usage lost the write policy, li_targets and li_companies keep theirs because the client writes them, ' +
  'two commented permissions and nothing else.');
