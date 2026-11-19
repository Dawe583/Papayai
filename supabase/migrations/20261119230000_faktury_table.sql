-- Papayai migration 20261119230000: tabulka faktury s RLS public.je_nas().
-- Idempotentni skript: bezpecny pri opakovanem spusteni.

create table if not exists public.faktury (
  id         text primary key,
  cislo      text,
  klient     text references public.klienti(id) on delete set null,
  zakazka    text references public.zakazky(id) on delete set null,
  castka     numeric not null default 0,
  vystaveno  date,
  splatnost  date,
  zaplaceno  date,
  stav       text not null default 'open',
  poznamka   text,
  kdo        text not null default '',
  data       jsonb not null default '{}'::jsonb,
  smazano    boolean not null default false,
  zmeneno    timestamptz not null default now()
);

create index if not exists faktury_zmeneno on public.faktury (zmeneno);
create index if not exists faktury_klient on public.faktury (klient);
create index if not exists faktury_zakazka on public.faktury (zakazka);
create index if not exists faktury_stav on public.faktury (stav);

drop trigger if exists dotkni_faktury on public.faktury;
create trigger dotkni_faktury
  before insert or update on public.faktury
  for each row execute function public.dotkni_se();

alter table public.faktury enable row level security;

drop policy if exists cte_faktury on public.faktury;
create policy cte_faktury on public.faktury
  for select using (public.je_nas());

drop policy if exists pis_faktury on public.faktury;
create policy pis_faktury on public.faktury
  for all using (public.je_nas()) with check (public.je_nas());

grant select, insert, update, delete on public.faktury to authenticated;
