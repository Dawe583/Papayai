-- Papayai migration 22: atomic draft storage for the Raspberry Pi Outreach worker.
-- The function is service-role only. It never approves, queues or sends a message.
-- Re-running this file is safe.

create or replace function public.hunter_save_draft(
  p_id text,
  p_lead_version timestamptz,
  p_company_version timestamptz,
  p_opener text,
  p_outreach jsonb
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  lead_row public.li_leads%rowtype;
  company_row public.li_companies%rowtype;
begin
  if coalesce(auth.role()::text, '') <> 'service_role' then
    raise insufficient_privilege using message = 'hunter_save_draft is service-role only';
  end if;

  if nullif(btrim(p_id), '') is null
     or nullif(btrim(p_opener), '') is null
     or char_length(p_opener) > 2000
     or p_outreach is null
     or jsonb_typeof(p_outreach) <> 'object' then
    return false;
  end if;

  select * into lead_row
    from public.li_leads
   where id = p_id
   for update;
  if not found then return false; end if;

  select * into company_row
    from public.li_companies
   where id = lead_row.company_id
   for update;
  if not found then return false; end if;

  if lead_row.zmeneno is distinct from p_lead_version
     or company_row.zmeneno is distinct from p_company_version
     or lead_row.smazano
     or company_row.smazano
     or company_row.excluded
     or lead_row.opener_status <> 'draft'
     or nullif(btrim(lead_row.opener), '') is not null
     or lead_row.stage not in ('NEW', 'INVITED', 'ACCEPTED')
     or lead_row.last_msg_at is not null
     or lead_row.replied_at is not null then
    return false;
  end if;

  if coalesce(lead_row.data ->> 'opt_out', '') in ('true', '1')
     or coalesce(lead_row.data ->> 'opted_out', '') in ('true', '1')
     or coalesce(lead_row.data ->> 'do_not_contact', '') in ('true', '1')
     or coalesce(lead_row.data ->> 'unsubscribed', '') in ('true', '1')
     or coalesce(lead_row.data ->> 'excluded', '') in ('true', '1')
     or coalesce(lead_row.data ->> 'blocked', '') in ('true', '1')
     or lead_row.data ? 'opted_out_at'
     or lead_row.data ? 'unsubscribed_at'
     or lead_row.data ->> 'consent' = 'false'
     or lead_row.data -> 'outreach' ->> 'consent' = 'false'
     or coalesce(lead_row.data -> 'outreach' ->> 'opt_out', '') in ('true', '1')
     or coalesce(lead_row.data -> 'outreach' ->> 'opted_out', '') in ('true', '1')
     or coalesce(lead_row.data -> 'outreach' ->> 'do_not_contact', '') in ('true', '1')
     or coalesce(lead_row.data -> 'outreach' ->> 'unsubscribed', '') in ('true', '1')
     or coalesce(lead_row.data -> 'outreach' ->> 'excluded', '') in ('true', '1')
     or coalesce(lead_row.data -> 'outreach' ->> 'blocked', '') in ('true', '1')
     or lead_row.data -> 'outreach' ? 'opted_out_at'
     or lead_row.data -> 'outreach' ? 'unsubscribed_at'
     or coalesce(company_row.data ->> 'opt_out', '') in ('true', '1')
     or coalesce(company_row.data ->> 'opted_out', '') in ('true', '1')
     or coalesce(company_row.data ->> 'do_not_contact', '') in ('true', '1')
     or coalesce(company_row.data ->> 'unsubscribed', '') in ('true', '1')
     or coalesce(company_row.data ->> 'excluded', '') in ('true', '1')
     or coalesce(company_row.data ->> 'blocked', '') in ('true', '1')
     or company_row.data ? 'opted_out_at'
     or company_row.data ? 'unsubscribed_at'
     or company_row.data ->> 'consent' = 'false'
     or company_row.data -> 'outreach' ->> 'consent' = 'false'
     or coalesce(company_row.data -> 'outreach' ->> 'opt_out', '') in ('true', '1')
     or coalesce(company_row.data -> 'outreach' ->> 'opted_out', '') in ('true', '1')
     or coalesce(company_row.data -> 'outreach' ->> 'do_not_contact', '') in ('true', '1')
     or coalesce(company_row.data -> 'outreach' ->> 'unsubscribed', '') in ('true', '1')
     or coalesce(company_row.data -> 'outreach' ->> 'excluded', '') in ('true', '1')
     or coalesce(company_row.data -> 'outreach' ->> 'blocked', '') in ('true', '1')
     or company_row.data -> 'outreach' ? 'opted_out_at'
     or company_row.data -> 'outreach' ? 'unsubscribed_at' then
    return false;
  end if;

  update public.li_leads
     set opener = p_opener,
         data = jsonb_set(coalesce(data, '{}'::jsonb), '{outreach}', p_outreach, true)
   where id = lead_row.id;

  return true;
end;
$$;

revoke all on function public.hunter_save_draft(text, timestamptz, timestamptz, text, jsonb) from public;
revoke all on function public.hunter_save_draft(text, timestamptz, timestamptz, text, jsonb) from anon;
revoke all on function public.hunter_save_draft(text, timestamptz, timestamptz, text, jsonb) from authenticated;
grant execute on function public.hunter_save_draft(text, timestamptz, timestamptz, text, jsonb) to service_role;

comment on function public.hunter_save_draft(text, timestamptz, timestamptz, text, jsonb) is
  'Atomically stores one draft after rechecking lead, company, versions and exclusions. Service role only; never approves, queues or sends.';
