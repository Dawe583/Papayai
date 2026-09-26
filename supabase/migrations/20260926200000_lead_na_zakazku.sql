-- ============================================================
-- Papayai, migrace 20260926200000: lead na zakazku v jedne
-- transakci a s klicem poctatosti.
--
-- CO MENA
--
-- 1. NOVA TABULKA public.zakazky_leady. Vazba mezi zakazkou a
--    leadem, ktery ji vyrobil. Dve unikatni podminky, obe v
--    databazi: jeden lead ma jednu zakazku (primary key na
--    lead_id) a jeden klic poctatosti ma jednu zakazku (unique
--    na kluc). UI sem nepsalo ani psat nesmi, psat muze jen
--    funkce nize.
--
-- 2. FUNKCE public.li_lead_to_job(lead_key text, request_key
--    text). Zalozi zakazku a vazbu k ni, oboji v jedne
--    transakci, a vrati id zakazky, kterou uz tentyz lead ma,
--    kdyz ji ma uz hotovou. Vlastnictvi se overuje uvnitr
--    transakce, presne jak u ostatnich li_ funkci.
--
-- 3. SEKVENCE public.cislo_zakazky. Cislo zakazky, kterou
--    zalozila tato funkce, ve tvaru, ktery umi cist i
--    prohlizec: tri cisla, bez predpony.
--
-- 4. POSUN SEKVENCE NAD NEJVYSSI VYDANE CISLO, dopredu,
--    stejne jako v 0009:49 a 0003:181. Bez toho by cislo
--    z funkce mohlo byt stejne, jake ma zakazka zalozena
--    drive v prohlizeci.
--
-- PROCO TO NELZE NECHAT V UI
--
-- Dnesni cesta je optimisticky zapis: kliknuti zalozi radek
-- v prohlizeci a server septa az potom. Dvojklik nebo retry
-- po ztracenem siti proto umi udelat dve zakazky, jednu bez
-- vazby, nebo vazbu na lead, ktereho clovek nevidel.
-- tasks/todo.md DAT-04 (podtitul "Atomicke konverze a
-- vicekrokove prikazy") to vyslovne zakazuje a rika, ze
-- retry ani dvojklik nesmi nic zdvojit.
--
-- Tvar, ktery se opakuje, je uz v repu: li_approve_message
-- (20260919230000) je takhle jedna transakce se stejnym
-- krokem "vlastnictvi, pak klic, pak zapis", a vlastnictvi je
-- schema z 20260926180000 (sloupec vlastnika a spoustec), ne
-- nove schema.
--
-- CO SE NESMI MAZAT
--
-- Migrace nic neprepisuje: prida jednu tabulku, jednu
-- sekvenci a jednu funkci, jinak jen cetla. Jediny prikaz,
-- ktery neco bere, je "drop policy if exists", aby se
-- politika stejneho jmena dala vytvorit znovu; tabulka ji
-- jeste nemela. Nezaklada trigger na zakazky_leady, protoze
-- do tabulky nesmi psat nikdo krome funkce nize, a ta
-- vlastnika plni sama z auth.uid(). Funkce je create or
-- replace, takze ji lze spustit znovu; posun sekvence je
-- dopredu, takze druhy pruchod nema cim cislo poskodit.
--
-- CO ZUSTAVA VECHLE NA STOLE
--
-- Prihlaseny clovek, ktery lead nevlastni, dostane vyjimku a
-- nic nevznikne. Tabulka zakazky_leady ma zapnute RLS a jen
-- jednu cteci politiku, ktera filtruje pres vlastnika
-- zakazky; zapisova cesta je jedina ta funkce. Kdyby zakazku
-- nekdo smazal, vazba zmizi s ni (on delete cascade) a stejny
-- lead se da udelat znovu, coz je po smazani spravne.
-- ============================================================
begin;

-- ============================================================
-- 1. VAZBA ZAKAZKY A LEADU
--
-- Dve unikatni podminky misto dvou kontrol v UI. Kdyby misto
-- toho vznikla vazba bez omezeni, dva ruzne klice by udelaly
-- dve zakazky jednomu leadu a deduplikace by zase zavisela na
-- tom, ktery prohlizece se ptal driv.
-- ============================================================
create table if not exists public.zakazky_leady (
  lead_id       text primary key references public.li_leads(id) on delete cascade,
  zakazka_id    text not null references public.zakazky(id) on delete cascade,
  kluc          text not null,
  owner_user_id uuid not null,
  created_at    timestamptz not null default now(),
  constraint zakazky_leady_kluc_uniq unique (kluc)
);

comment on table public.zakazky_leady is
  'Vazba zakazky na lead, ktery ji zalozil. primary key na lead_id je jedna zakazka na lead, unique na kluc je jedna zakazka na klic poctatosti. Zapisuje vyhradne public.li_lead_to_job.';
comment on column public.zakazky_leady.kluc is
  'Klic poctatosti poslany z prohlizece. Dva kliky a retry po ztracenem siti nesmi udelat druhou zakazku.';
comment on column public.zakazky_leady.owner_user_id is
  'Vlastnik vazby, auth.users.id. Plni ho jen public.li_lead_to_job po overeni vlastnictvi leadu, firmy a schranky; klient posilat nesmi.';

-- RLS JE ZAPNUTE A VLASTNOST JE JEDINY ZPUSOB, JAK SE DA PRECTI.
-- Pisovani neni zadne policy: jediny zapis je bezpecnostni
-- funkce, ktera RLS obchazi, a kdyby tu byla i pisovka, byla by
-- druha cesta ke stejne veci.
alter table public.zakazky_leady enable row level security;
drop policy if exists cte_zakazky_leady on public.zakazky_leady;
create policy cte_zakazky_leady on public.zakazky_leady for select to authenticated
  using ((select auth.uid()) is not null and owner_user_id = (select auth.uid()));

-- ============================================================
-- 2. CISLO ZAKAZKY ZE SERVERU
--
-- data.js:5784 pocita cislo jako maximum plus jedna v
-- prohlizeci: parseInt(cislo,10) || 0, pak +1 a padStart(3,'0').
-- Dva lide s otevrenym stejnym seznamem tak vytvori dve zakazky
-- se stejnym cislem, coz je presne duvod, proc 0001 hlavicka
-- cisla odmitla a proc 0009 cisla dela databaze.
--
-- TVAR JE STEJNY, JAKY DAVA KLIENT, NE JAKY MA ZALOHY.
-- ZAL 2026/003 a OBJ 2026/002 v 0009 slouzi jenom v ramci
-- teho vlny; zakazky cislo klient dnes bere jako parseInt
-- retezce. parseInt('ZAK 2026/001',10) je NaN, takze tvar s
-- predponou by vsechna stara cisla zahodil, maximum by spadlo
-- na nulu a dalsi zakazka v prohlizeci by dostala zase 001.
create sequence if not exists public.cislo_zakazky start 1;

--    Sekvence se posadi nad nejvyssi cislo, ktere zakazky uz
--    maji, ale jen dopredu: kdyby byla napred (cislo vydane,
--    radek jeste nezapsany), couvnout by znamenalo duplicitu.
--    Druhy pruchod nema kam posunout, takze nemeni nic.
--
--    Cteni cisla je jine nez v 0009, ktery bere za cislo druhou
--    cast za lomitkem, protoze tam je tvar 'OBJ ROK/NNN'. Tady
--    je cislo '001', lomitka v nem nejsou, a split_part by vratil
--    prazdny retezec, takze by se maximum nenaplnilo vubec.
--    Proto se bere to, co je za poslednim lomitkem, jinak cely
--    cislo: stejny retezec, ktery spojuje oba zpusoby zapisu
--    cisla do zakazky.
do $$
declare
  nejvyssi bigint;
  vydane   bigint;
begin
  select coalesce(max(nullif(regexp_replace(reverse(split_part(reverse(z.cislo), '/', 1)), '\D', '', 'g'), '')::bigint), 0)
    into nejvyssi
    from public.zakazky z
   where z.cislo is not null;

  select case when s.is_called then s.last_value else s.last_value - 1 end
    into vydane
    from public.cislo_zakazky s;

  if nejvyssi > vydane then
    perform setval('public.cislo_zakazky', nejvyssi, true);
  end if;
end $$;

revoke all on sequence public.cislo_zakazky from public;
revoke all on sequence public.cislo_zakazky from anon;
revoke all on sequence public.cislo_zakazky from authenticated;

-- ============================================================
-- 3. JEDNA FUNKCE, JEDNA TRANSAKCE
--
-- Poradi kroku je zavazne:
--
--   a) kdoj:   auth.uid() plus public.je_nas(), stejne jako
--              20260919230000:8-10,
--   b) vlastnictvi: schranka leadu pres li_accounts, cil firmy
--              pres li_targets, vsechno pod auth.uid(),
--              presne podle oddilu 6 migrace 20260926180000,
--   c) klic poctatosti: kdyz uz neco vytvoril, vrati se ta
--              zakazka a nic se nevklada,
--   d) lead:   kdyz uz ma zakazku, vrati se ta zakazka,
--   e) zapis:  INSERT zakazky a INSERT vazby, oba v tele
--              funkce, tedy v jedne transakci.
--
-- Proto se nestane, ze by zakazka existovala bez vazby nebo
-- obracene: kdyz druhy INSERT spadne, prvni se take odroli.
--
-- Vlastnika radku zakazky plni spoustec
-- public.dopln_vlastnika() z 20260926180000, takze ho tady
-- neurcujeme podruhe.
-- ============================================================
create or replace function public.li_lead_to_job(lead_key text, request_key text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  l public.li_leads; f public.li_companies; a public.li_accounts; g public.li_targets;
  v public.zakazky_leady; z public.zakazky;
  job_key text; job_cislo text; poradi text; dnes text; nazev_radku text;
begin
  if auth.uid() is null or public.je_nas() is not true then
    raise exception 'Sign in with an allowed Papayai account.' using errcode='42501';
  end if;
  if request_key is null or btrim(request_key) = '' or char_length(request_key) > 200 then
    raise exception 'A request key is required to turn a lead into a job.' using errcode='22023';
  end if;
  dnes := to_char(now() at time zone 'Europe/Prague', 'YYYY-MM-DD');
  -- ZAMK NA LEADU. Dva soubehy s ruznymi klicemi se nesmi minout
  -- v cudne veteve mezi kontrolou a zapisem: radek leadu se
  -- zamkne jeste pred obema hledanimi, takze druhy ceka.
  select * into l from public.li_leads where id = lead_key for update;
  if not found or l.smazano then
    raise exception 'That lead is not in the queue any more.' using errcode='23514';
  end if;
  select * into a from public.li_accounts
    where id = l.account and owner_user_id = auth.uid() and active and not smazano;
  if not found then
    raise exception 'Only the owner of the sending account of this lead can turn it into a job.' using errcode='42501';
  end if;
  select * into f from public.li_companies where id = l.company_id and not smazano;
  if not found then
    raise exception 'The company behind this lead is not available.' using errcode='23514';
  end if;
  select * into g from public.li_targets where id = f.target and owner_user_id = auth.uid() and not smazano;
  if not found then
    raise exception 'Only the owner of the hunting target of this lead can turn it into a job.' using errcode='42501';
  end if;
  -- KLIC POCTATOSTI. Dvojklik a retry po ztracenem siti nesmi
  -- udelat druhou zakazku, takze klic, ktery neco uz vytvoril,
  -- vraci tu samou zakazku a nepsou nic.
  select * into v from public.zakazky_leady where kluc = request_key;
  if found then
    if v.owner_user_id is distinct from auth.uid() then
      raise exception 'This request key belongs to another account.' using errcode='42501';
    end if;
    if v.lead_id is distinct from l.id then
      raise exception 'This request key already answered a different lead.' using errcode='23505';
    end if;
    select * into z from public.zakazky where id = v.zakazka_id;
    return jsonb_build_object('zakazka_id', z.id, 'cislo', z.cislo, 'lead_id', l.id, 'already', true);
  end if;
  -- JEDEN LEAD, JEDNA ZAKAZKA. Toto hledani plus primary key na
  -- lead_id znameaji duplicitni vazbu i pri dvou ruznych klicech.
  select * into v from public.zakazky_leady where lead_id = l.id;
  if found then
    select * into z from public.zakazky where id = v.zakazka_id;
    return jsonb_build_object('zakazka_id', z.id, 'cislo', z.cislo, 'lead_id', l.id, 'already', true);
  end if;
  -- Tri cisla, protoze tak to cislo vraci i klient a tak ho taky
  -- zpet precita: data.js:5784 ma parseInt(cislo,10) || 0, ktery
  -- na 'ZAK 2026/001' da NaN a na '001' da 1.
  poradi := nextval('public.cislo_zakazky')::text;
  job_cislo := lpad(poradi, greatest(3, char_length(poradi)), '0');
  job_key := 'z' || gen_random_uuid()::text;
  -- NAZEV A VYCHOZI HODNOTY jsou ty, co dava novaZakazka()
  -- (data.js:5789-5803), protoze lead o typu prace nerekl a jiny
  -- vymysleny text by byl jen dalsi slovo bez opory.
  -- Promenna se jmenuje jinak nez sloupec zakazky: v INSERT VALUES
  -- by se `nazev` vylozilo jako sloupec noveho radku, ktery je tam
  -- jeste prazdny, a jmeno prace by se ztratilo.
  nazev_radku := left(coalesce(nullif(btrim(f.name), ''), nullif(btrim(l.full_name), ''), l.id), 120);
  -- CHECKLIST JE JSONB (0001:155), ne text: holy 'web' by databaze
  -- odmitla, protoze to neni JSON. Klic je stejny, jaky dava
  -- novaZakazka() pro typ Web (data.js:5800).
  insert into public.zakazky(id, cislo, nazev, typ, faze, cena, zaloha, odhad, dalsiKrok, odkazy, checklist, historie, kdo)
    values (job_key, job_cislo, nazev_radku, 'Web', 0, 0, 0, 0, 'Reach out and arrange a call.',
      '[]'::jsonb, '"web"'::jsonb, jsonb_build_array(jsonb_build_object('faze', 0, 'kdy', dnes)), auth.uid()::text);
  insert into public.zakazky_leady(lead_id, zakazka_id, kluc, owner_user_id)
    values (l.id, job_key, request_key, auth.uid());
  return jsonb_build_object('zakazka_id', job_key, 'cislo', job_cislo, 'lead_id', l.id, 'already', false);
end;
$$;

comment on function public.li_lead_to_job(text, text) is
  'Zalozi zakazku z leadu a vazbu mezi nimi v jedne transakci. Stejny request_key vrati stejnou zakazku, jine klice u stejneho leadu taky, protoze lead_id je primary key v public.zakazky_leady. Vlastnictvi leadu, firmy a schranky se overuje uvnitr transakce.';

revoke all on function public.li_lead_to_job(text, text) from public;
revoke all on function public.li_lead_to_job(text, text) from anon;
grant execute on function public.li_lead_to_job(text, text) to authenticated;

notify pgrst, 'reload schema';
commit;
