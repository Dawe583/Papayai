-- Beh, ktery spadl drive nez klikl do prohlizece, jde zpet do fronty.
-- Beh, ktery uz klikl, zustava uncertain a rucne se kontroluje. Cely
-- prepsany bezel funkce je z 20260919120000_li_worker_contract.sql beze
-- zmeny; pridany je jen blok pred stavajicim ukoncenim vyprsleho behu.
begin;

create or replace function public.li_claim_job(account_key text)
returns setof public.li_jobs language plpgsql security definer set search_path = pg_catalog as $$
declare picked text; invite_budget integer; message_budget integer;
begin
  if auth.uid() is null or public.je_nas() is not true then return; end if;
  -- Lock the account first in every execution RPC; one sender per account.
  perform 1 from public.li_accounts where id = account_key and owner_user_id = auth.uid()
    and active and not smazano for update;
  if not found then return; end if;
  -- Ultradely beh, ktery prohlizece nikdy nedosahl, se vraci do fronty pro
  -- dalsi pokus. Zapis bezi stejnou cestou jako zbytek funkce, tedy pod
  -- zamkem uctu z radku vyse: dva pomocnici jednoho uctu se k sobe nedostanou.
  -- Blok MUSI byt pred nasledujicim ukoncenim vyprsleho behu. Ten rozhoduje
  -- mezi 'failed' a 'uncertain' podle dispatch_started_at a kazdy zbytecny
  -- pokus zbytecne prevede na 'failed', takze podminka attempts < 3 ve vybiru
  -- dole by se nikdy nevycerpala: pocet pokusu by rostl, ale nikdo by ho
  -- nespotreboval. Zpet se vraci jen to, co prohlizece nedostalo; jakmile
  -- je dispatch_started_at vyplneny (li_begin_job ho zapisuje tesne pred
  -- klikem), uz se uloha nikdy neopakuje. attempts zde nemeni, zvyseju ho
  -- az update pri zabrani pod timto blokem.
  update public.li_jobs set status='pending', started_at=null, lease_expires_at=null,
    claim_token=null, last_error='Pokus zopakovan po vyprslem behu.'
  where account = account_key and status = 'running'
    and dispatch_started_at is null
    and attempts < 3
    and started_at < now() - interval '15 minutes';
  -- Never retry an ambiguous browser action. Expired claims require review.
  update public.li_jobs set status = 'failed', finished_at = now(),
    dispatch_outcome = case when dispatch_started_at is null then 'failed' else 'uncertain' end,
    last_error = case when dispatch_started_at is null then 'Helper lease expired before sending.' else 'Delivery uncertain after helper lease expired. Check LinkedIn before any retry.' end
    where account = account_key and status = 'running' and coalesce(lease_expires_at,started_at + interval '15 minutes') < now();
  if exists (select 1 from public.li_jobs where account = account_key and status = 'running')
    or exists (select 1 from public.li_settings where key = 'autopilot_stop' and value = 'true'::jsonb)
    or not public.li_within_working_hours() then return; end if;
  invite_budget := public.li_remaining_budget(account_key,'invite');
  message_budget := public.li_remaining_budget(account_key,'message');
  select id into picked from public.li_jobs where account = account_key and status = 'pending' and not smazano
    and attempts < 3 and ((kind='invite' and invite_budget>0) or (kind='message' and message_budget>0))
    order by created_at,id limit 1 for update skip locked;
  if picked is null then return; end if;
  update public.li_jobs set status = 'running', attempts = attempts+1, started_at = now(),
    claim_token = gen_random_uuid(), lease_expires_at = now() + interval '15 minutes',
    finished_at = null, last_error = '' where id = picked;
  return query select * from public.li_jobs where id = picked;
end;
$$;
notify pgrst, 'reload schema';
commit;
