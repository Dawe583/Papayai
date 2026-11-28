-- Papayai migration 20261128120000: opravy review db mediums.
-- 1) First-membership claim race: policy workspace_bez_clenu() je stable a bezi
--    na snapshot insertu - soubezne inserty do prazdneho workspace projdou oba.
--    Trigger vezme radkovy zamek workspace a sam overi prazdnost; zamek serializuje.
-- 2) faktury.verze: chybejici CAS sloupec na nejnovejsi sync tabulce.
-- 3) dopln_workspace bez klient kontroly: unique index jedna-clenstvi-na-uzivatele
--    cini ORDER BY neuskodnym (klient workspace nevybira, sdileni se neimplementovalo).
-- ROZSIRENI POUZE: zadne DROP TABLE; spusteni je idempotentni.

begin;

-- ---------------------------------------------------------------
-- 1. First-membership race: serializace pres zamek workspace radky
-- ---------------------------------------------------------------
create or replace function public.workspace_clen_chranit_prvni()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  -- Radkovy zamek workspace serializuje soubezne claimy: druhy insert ceka,
  -- az prvni commitne, a pak vidi clena. Bez zamku by oba snapshoty videli
  -- prazdny workspace a oba prosla (review db medium).
  perform 1 from public.workspace where id = new.workspace_id for update;

  if exists (
    select 1 from public.workspace_clen wc
    where wc.workspace_id = new.workspace_id
      and wc.uzivatel_id is distinct from new.uzivatel_id
  ) then
    -- Jiny clen uz existuje: povolene jsou jen owner-invite cesty (owner scope),
    -- ktere resi politika; self-claim do obsazeneho workspace se zamita.
    if new.uzivatel_id = auth.uid() and not private.workspace_has_membership() then
      raise exception 'workspace already has members'
        using errcode = '23505';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists workspace_clen_chranit_prvni on public.workspace_clen;
create trigger workspace_clen_chranit_prvni before insert on public.workspace_clen
  for each row execute function public.workspace_clen_chranit_prvni();

comment on function public.workspace_clen_chranit_prvni() is
  'Serializace prvniho clenstvi: zamek workspace radky + self-claim kontrola. Doplnek k RLS policy, ktera sama na stable snapshotu nestaci.';

-- ---------------------------------------------------------------
-- 2. faktury.verze - CAS pro nejnovejsi sync tabulku
-- ---------------------------------------------------------------
alter table public.faktury add column if not exists verze integer not null default 0;

drop trigger if exists papayai_zvys_verzi on public.faktury;
create trigger papayai_zvys_verzi before update on public.faktury
  for each row execute function public.papayai_zvys_verzi();

comment on column public.faktury.verze is
  'CAS verze: trigger zvysuje pri kazdem UPDATE; klient posila ocekavanou verzi a neshoda vyvola konflikt kod=konflikt.';

-- ---------------------------------------------------------------
-- 3. Jedna clenstvi na uzivatele - dopln_workspace ORDER BY je pak
--    deterministicky (existuje prave jedno clenstvi). Signup trigger a
--    backfill tento model uz dodrzuji; sdileni se zatim neimplementuje.
-- ---------------------------------------------------------------
create unique index if not exists workspace_clen_uzivatel_key
  on public.workspace_clen (uzivatel_id);

comment on index public.workspace_clen_uzivatel_key is
  'Jedno clenstvi na uzivatele: dopln_workspace() nemuze tise vybrat spatny workspace z vice clenstvi. Pri implementaci sdileni se index nahradi.';

commit;
