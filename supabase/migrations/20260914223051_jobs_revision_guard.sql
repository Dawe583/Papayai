-- Jobs use compare-and-swap. Other collections keep their current contract.
-- No records are deleted. Existing RLS and the je_nas allowlist stay in force.
begin;
alter table public.zakazky add column if not exists revize bigint not null default 1;
alter table public.zakazky add column if not exists zapis uuid;

-- A legacy client omits both fields: reject its insert or update rather than
-- letting a cached build bypass the revision check. Hard deletes are forbidden;
-- tombstones preserve the revision for devices that have been disconnected.
create or replace function public.zakazky_revision_guard()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  if TG_OP = 'DELETE' then
    raise exception using errcode = '23514', message = 'Jobs require a versioned tombstone';
  end if;
  if NEW.zapis is null then
    raise exception using errcode = '23514', message = 'Reload Papayai before saving Jobs';
  end if;
  if TG_OP = 'UPDATE' then
    if NEW.id is distinct from OLD.id or NEW.revize <> OLD.revize
       or NEW.zapis is not distinct from OLD.zapis then
      raise exception using errcode = '40001', message = 'Job revision conflict';
    end if;
    NEW.revize := OLD.revize + 1;
  else
    if NEW.revize <> 0 then
      raise exception using errcode = '40001', message = 'New Jobs require revision zero';
    end if;
    NEW.revize := 1;
  end if;
  return NEW;
end;
$$;
revoke all on function public.zakazky_revision_guard() from public, anon, authenticated;
drop trigger if exists zakazky_revision_guard on public.zakazky;
create trigger zakazky_revision_guard before insert or update or delete on public.zakazky
for each row execute function public.zakazky_revision_guard();

create or replace function public.save_job(p_row jsonb, p_expected bigint, p_mutation uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  current_row public.zakazky;
  incoming public.zakazky;
  job_id text := p_row->>'id';
begin
  if not public.je_nas() then
    raise exception using errcode = '42501', message = 'Account is not allowed';
  end if;
  if job_id is null or length(job_id) = 0 or p_expected is null or p_expected < 0 or p_mutation is null then
    raise exception using errcode = '22023', message = 'Invalid Job revision request';
  end if;
  -- Creation competes on the primary key. After a collision the row lock below
  -- observes the winning transaction; concurrent creators never overwrite it.
  if p_expected = 0 then
    incoming := jsonb_populate_record(null::public.zakazky,
      '{"nazev":"","kdo":"","data":{},"odkazy":[],"checklist":[],"historie":[],"smazano":false}'::jsonb
      || p_row || jsonb_build_object('revize', 0, 'zapis', p_mutation));
    insert into public.zakazky(id,cislo,klient,nazev,typ,faze,cena,zaloha,termin,odhad,dalsikrok,odkazy,checklist,historie,kdo,data,smazano,revize,zapis)
    values(incoming.id,incoming.cislo,incoming.klient,incoming.nazev,incoming.typ,incoming.faze,incoming.cena,incoming.zaloha,incoming.termin,incoming.odhad,incoming.dalsikrok,incoming.odkazy,incoming.checklist,incoming.historie,incoming.kdo,incoming.data,incoming.smazano,0,p_mutation)
    on conflict (id) do nothing;
  end if;
  select * into current_row from public.zakazky where id = job_id for update;
  if not found then return jsonb_build_object('status','conflict','row',null); end if;
  -- A lost response can be retried without applying the same edit twice.
  if current_row.zapis = p_mutation then
    return jsonb_build_object('status','saved','row',to_jsonb(current_row));
  end if;
  if current_row.revize <> p_expected then
    return jsonb_build_object('status','conflict','row',to_jsonb(current_row));
  end if;
  incoming := jsonb_populate_record(current_row, p_row || jsonb_build_object('revize',p_expected,'zapis',p_mutation));
  update public.zakazky set
    cislo=incoming.cislo,klient=incoming.klient,nazev=incoming.nazev,typ=incoming.typ,faze=incoming.faze,
    cena=incoming.cena,zaloha=incoming.zaloha,termin=incoming.termin,odhad=incoming.odhad,dalsikrok=incoming.dalsikrok,
    odkazy=incoming.odkazy,checklist=incoming.checklist,historie=incoming.historie,kdo=incoming.kdo,
    data=incoming.data,smazano=incoming.smazano,revize=p_expected,zapis=p_mutation
    where id=job_id returning * into current_row;
  return jsonb_build_object('status','saved','row',to_jsonb(current_row));
end;
$$;
revoke all on function public.save_job(jsonb,bigint,uuid) from public, anon, authenticated;
grant execute on function public.save_job(jsonb,bigint,uuid) to authenticated;
comment on function public.save_job(jsonb,bigint,uuid) is 'Versioned Jobs writes with idempotent retries; security invoker preserves RLS.';
notify pgrst, 'reload schema';
commit;
