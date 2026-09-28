-- ============================================================
-- Papayai, migrace: mereni, ktere dosud neexistovalo.
--
-- `udrzba.js` zapisuje `accepted_at`, `replied_at`, `meeting_at` a
-- `won_at`, ale nikde v repu se z toho nespoctalo ANI JEDNO CISLO.
-- Bez toho nepoznate, jestli targeting funguje, a pozname to az ve
-- chvili, kdy uz je pozdě. Přijetí pod 25 procent je podle veřejně
-- dostupných podkladů první varování, které předchází omezení účtu,
-- a je tiché: nezobrazí se v aplikaci.
--
-- CO TU JE A CO NE:
--   Pozvano       leady s invited_at v okně. Kohorta, ne kalendář.
--   Prijato       accepted_at neni null
--   Odpovedlo     replied_at neni null
--   Schuzka       meeting_at neni null
--   Vyhralo       won_at neni null
--
-- PRAVIDLO OHRADU. Percenta se ukazuji az od vzorku
-- `min_sample_for_rate` (v li_settings, dnes 20). Pod dvaceti
-- pozvanek je kazde procento hluk a ruzne kazdy den, coz by vedlo
-- k rozhodnutim o targetingu na zaklade neceho, co neni signal.
-- Proto procento vraci NULL, ne nulu.
--
-- CO TU NAOPAK NENI: zadne hodnoceni osob. `docs/09-agent.md` zakazuje
-- skorovat lidi, jen firmy a problemy. Tohle je agregat pres minimalne
-- 20 leadu, nema zadny radek na jednotliveho cloveka a nema zadny
-- rank. Skutecne hodnoceni cileneho profilu by v tomhle nebylo.
--
-- Stejne jako zbytek repozitare: security definer funkce, ne view.
-- View na starsim Postgresu bezi s pravami vlastnika a obchazi RLS.
-- ============================================================

begin;

-- Vypocet procenta s hradem vzorku. Vraci NULL pod limitem.
-- Stable, ne immutable: cte li_settings, takze neni immutable.
create or replace function public.li_pct(a integer, b integer)
returns integer language sql stable as $$
  select case
    when b is null or b = 0 then null
    when b < public.li_setting_int('min_sample_for_rate',20) then null
    else round(100.0 * a::numeric / b::numeric)::integer
  end;
$$;

-- Pohon pro obe varianty. Kohorta je vzdy leady pozvane v okně.
create or replace function public.li_vykon(p_okno_dni integer default 30)
returns table(
  account text, segment text, target text, target_label text,
  pozvano integer, prijato integer, prijato_pct integer,
  odpovedlo integer, odpoved_pct integer,
  schuzky integer, schuzka_pct integer,
  vyhralo integer, vyhrano_pct integer
) language sql stable security definer set search_path=pg_catalog as $$
  select
    l.account::text,
    coalesce(nullif(c.segment,''),'admin')::text,
    coalesce(c.target,'')::text,
    coalesce(t.label,'')::text,
    (count(*))::integer,
    (count(*) filter (where l.accepted_at is not null))::integer,
    public.li_pct((count(*) filter (where l.accepted_at is not null))::integer, (count(*))::integer),
    (count(*) filter (where l.replied_at  is not null))::integer,
    public.li_pct((count(*) filter (where l.replied_at  is not null))::integer, (count(*))::integer),
    (count(*) filter (where l.meeting_at  is not null))::integer,
    public.li_pct((count(*) filter (where l.meeting_at  is not null))::integer, (count(*))::integer),
    (count(*) filter (where l.won_at      is not null))::integer,
    public.li_pct((count(*) filter (where l.won_at      is not null))::integer, (count(*))::integer)
  from public.li_leads l
  left join public.li_companies c on c.id = l.company_id
  left join public.li_targets   t on t.id = c.target
  where l.smazano = false
    and l.invited_at is not null
    and l.invited_at >= now() - make_interval(days => greatest(1, p_okno_dni))
  group by l.account,
           coalesce(nullif(c.segment,''),'admin'),
           coalesce(c.target,''),
           coalesce(t.label,'');
$$;

-- Souhrn za ucet, bez segmentu a bez procent. Procenta se spocitaji
-- az na vrstvu niz, protoze soucet procent neni procento souctu.
--
-- `label` jde přes max() schválně: je to korelovaný poddotaz, takže
-- ho Postgres v SELECTU bez agregace odmítne, i když je v rámci
-- skupiny konstantní. max() z něj udělá legitimní agregát.
create or replace function public.li_vykon_ucet(p_okno_dni integer default 30)
returns table(
  account text, label text,
  pozvano integer, prijato integer,
  odpovedlo integer, schuzky integer, vyhralo integer
) language sql stable security definer set search_path=pg_catalog as $$
  select
    v.account::text,
    max(coalesce((select a.label from public.li_accounts a where a.id = v.account),''))::text,
    sum(v.pozvano)::integer,
    sum(v.prijato)::integer,
    sum(v.odpovedlo)::integer,
    sum(v.schuzky)::integer,
    sum(v.vyhralo)::integer
  from public.li_vykon(p_okno_dni) v
  group by v.account;
$$;

-- Toto je cislo, ktere ma byt na obrazovce: jeden radek na schranku.
create or replace function public.li_vykon_ucet_pct(p_okno_dni integer default 30)
returns table(
  account text, label text,
  pozvano integer, prijato integer, prijato_pct integer,
  odpovedlo integer, odpoved_pct integer,
  schuzky integer, schuzka_pct integer,
  vyhralo integer, vyhrano_pct integer
) language sql stable security definer set search_path=pg_catalog as $$
  select
    v.account::text, v.label::text,
    v.pozvano::integer, v.prijato::integer, public.li_pct(v.prijato, v.pozvano),
    v.odpovedlo::integer, public.li_pct(v.odpovedlo, v.pozvano),
    v.schuzky::integer, public.li_pct(v.schuzky, v.pozvano),
    v.vyhralo::integer, public.li_pct(v.vyhralo, v.pozvano)
  from public.li_vykon_ucet(p_okno_dni) v;
$$;

-- Varovani, ne graf. Vrati jen radky, ktere neco znamenaji.
--   'nepouzivej'  prijeti pod min_acceptance_pct
--   'hlida_se'    prijeti pod dvojnasek minimum, jeste ne ale slizne
-- Prazdno znamena, ze je vsechno v poradi.
create or replace function public.li_vykon_varovani(p_okno_dni integer default 30)
returns table(account text, label text, pozvano integer, prijato integer, prijato_pct integer, varovani text)
language sql stable security definer set search_path=pg_catalog as $$
  with r as (
    select v.account, v.label, v.pozvano, v.prijato,
      public.li_pct(v.prijato, v.pozvano) as p,
      greatest(1, public.li_setting_int('min_acceptance_pct',25)) as minimum
    from public.li_vykon_ucet(p_okno_dni) v
  )
  select r.account::text, r.label::text, r.pozvano::integer, r.prijato::integer, r.p::integer,
    (case when r.p < r.minimum then 'nepouzivej' else 'hlida_se' end)::text
  from r
  where r.p is not null and r.p < r.minimum * 2
  order by r.p asc;
$$;

insert into public.li_settings(key,value,note) values
  ('min_acceptance_pct','25','Prijeti pod tohle procent pri dostatecnem vzorku znamena neprestat pouzivat ten targeting.')
on conflict(key) do update set value = excluded.value, note = excluded.note;

revoke all on function public.li_pct(integer,integer) from public,anon,authenticated;
revoke all on function public.li_vykon(integer) from public,anon,authenticated;
revoke all on function public.li_vykon_ucet(integer) from public,anon,authenticated;
revoke all on function public.li_vykon_ucet_pct(integer) from public,anon,authenticated;
revoke all on function public.li_vykon_varovani(integer) from public,anon,authenticated;
grant execute on function public.li_pct(integer,integer),public.li_vykon(integer),
  public.li_vykon_ucet(integer),public.li_vykon_ucet_pct(integer),
  public.li_vykon_varovani(integer) to authenticated;

-- Zkouska po spusteni (cteni, nic nemeni):
--
--   select public.li_pct(30,100);   -- 30
--   select public.li_pct(20,100);   -- 20, presne na hrane vzorku
--   select public.li_pct(19,100);   -- 19, jmenovatel vetsi nez 20, takze ukaze
--   select public.li_pct(3,10);     -- null, vzorek 10 je pod 20
--   select public.li_pct(0,0);      -- null
--
-- HLAVA POZOR: hranice se hlida na JMENOVATELI, ne na cislici. Ve
-- `li_vykon` je jmenovatel vzdy `count(*)`, tedy pocet pozvanych leadov
-- v kohorte. Proto `li_vykon_ucet_pct` ukaze prazdne procento, dokud
-- nekdos nepozval aspoň `min_sample_for_rate` lidi. To je zamysl, ne
-- chyba: pri peti pozvanek a jednom prijeti by to psalo 20 procent a
-- to je jen hluk.

notify pgrst,'reload schema';
commit;
