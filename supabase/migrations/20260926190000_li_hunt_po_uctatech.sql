-- ============================================================
-- Papayai, migrace 20260926190000: lov po uctatech, ne
-- jeden lov pro cely pocet.
--
-- TOTO JE DOPLINEK, NE PREPIS. Tato migrace nemeni zadnou
-- cizi tabulku, nic nepise do drivejsiho souboru a nema
-- DROP TABLE ani DROP COLUMN. Prepisuje jen ctyri funkce,
-- ktere jeste existuji, a pridava jeden sloupec k tabulce,
-- ktera jeste existuje. Da se pustit znovu: kazdy prikaz
-- ma if not exists, on conflict nebo create or replace.
--
-- NESMI SE MAZAT. Bez ni se Lov vraci do stavu, kdy se
-- z tri svazanych uctu behnul jen jeden, druhy a treti
-- meli vlastni schranku i rozpocet, ale beh se nikdy
-- nespustil, a UI pritom vypadalo jako "bezi".
--
-- CO BYLO, DUKAZ V REPU
--
-- 1. JEDINY RADEK. public.li_hunt_state ma
--    id boolean primary key default true check(id)
--    (20260919120000:336-337), takze unese jediny radek,
--    a :352 vlozi prave jeden.
-- 2. JEDINY UCET. Ucet se nebere od volajiciho, ale z
--    jedineho li_settings.key='hunt_account'
--    (20260919120000:353).
-- 3. REZERVACE JEN PRO TEN UCET. li_claim_hunt odmita
--    kazdy jiny (20260919120000:362, naposledy
--    20260919250000:63-65).
-- 4. REZERVACE NA JEDNOM RADKU. for update je na tom
--    jednom radku (20260919120000:365 a :381), takze dva
--    behy dvou ruznych uctu se nikdy nespotkaji a jeden
--    zablokuje druhy.
-- 5. KLIENT TO CITAL BEZ UCETU. Pred touto vlnou beh.js ctil radek
--    stavu pres ?limit=1, tedy jediny radek bez filtru, a kontroloval
--    lease rezervace, ktera patri vlastne jinemu behu. Dnes tohle
--    neplati: lihunt/beh.js:176 a :184 ctou radek s filtrem
--    account=eq. a stejnou kontrolu dela :212 (throw na :213),
--    takze si beh nestavuje stav ciziho uctu. Migrace klienta
--    nemeni; supabase/tests/li-hunt-po-uctatech.cjs to overuje
--    nad lihunt/beh.js, vcetne techhle radku.
--
-- CO MENI
--
-- 1. PREPINACKA LOVU NA UCET A PAMET ROZHODNUTI. Novy sloupec
--    public.li_hunt_state.hunt_enabled, default false.
--    Radek stavu je tim p primo povoleni: existuje, jen kdyz
--    ma smazel hledat pro tento ucet. Default false je
--    zamereny, aby ucet, ktery nikdy nebehal, po migraci
--    nebehal jen proto, ze pribyl sloupec.
--
--    Vedle nej sloupec hunt_decided, default false: true znamena,
--    ze clovek na tomhle uctu prepinac pouzil. Bez nej by
--    "vypnuto" a "nikdy nerozhodnuto" byly jeden a tatyz stav
--    (hunt_enabled=false), takze by opakovany beh migrace zase
--    zapinal Lov, ktery nekdo vypnul, a hlavicka to popira.
--
-- 2. KLIC JE UCET. Boolean id prestane byt primarni klic,
--    klicem se stane account (castocny unikatni index nad
--    sloupcem account). Sloupec id zustava, protoze na nej
--    jeste ptaji starci migrace (where id), a pada jen
--    omezeni, ktere jediny radek vynucovalo. Cizi sloupec
--    na li_accounts se prepina z on delete set null na
--    on delete cascade, aby po smazani uctu nezustal radek
--    bez uctu, ktery by po znovuvytvoreni uctu lov bezel
--    bez rozhodnuti cloveka.
--
-- 3. STAV SE PRENESE, IDEMPOTENTNE. Tri kroky, kazdy
--    s podminkou, ktera po sobe zhasne, a kazda opravuje
--    jen radek, o kterom clovek jeste nerozhodl
--    (hunt_decided=false). Opakovany beh migrace tak nema
--    cim se vaseho rozhodnuti dotknout.
--
-- 4. REZERVACE, UKONCENI A ZADANI JSOU NA UCET.
--    li_claim_hunt a li_finish_hunt ctou a prepisuji
--    radek podle account=account_key, li_request_hunt si
--    vybere ucet, ktery vlastni spravny prihlaseny clovek
--    a ktery ma vlastni zapnuty radek stavu.
--    li_set_outreach_mode zapise hunt_enabled a hunt_decided
--    pro ten ucet, kterym prepinas automatizaci, takze stejny
--    vypinac v UI zridi i povoleni lovu pro dalsi ucet a
--    jednou zapsane rozhodnuti uz nepovoli migraci, aby ho
--    zase zapnula.
--    li_discovery_config_status uz nevyzaduje vlastnictvi
--    uctu z hunt_account, ale vlastnictvi libovolneho
--    zapnuteho uctu. li_discovery_tick se ani nezepta
--    Edge funkce, kdyz neni zapnuty zadny ucet.
--
-- CO ZUSTAVA A PROCO
--
-- * li_backend_hunt, obal, kterym jdou obe rezervace, je
--   beze zmeny: vlastnika uz bere z li_accounts
--   (.owner_user_id, 20260919210000:19-21) a prepisuje
--   podle nej JWT. Je odnaty vsem vcetne authenticated a
--   udeleny jen service_role (:44-45).
-- * li_settings.hunt_account zustava, protoze ho UI stale
--   zobrazuje a zapisuje (20260921143000:24), ale uz
--   neni branou pro lov. Je to vyber uctu pro UI, ne
--   povoleni.
-- * Cteni stavu z tabulky zustava na urovni allowlistu
--   (politika cte_li_hunt_state, 20260919120000:349) a
--   nestrili se. Stejne tak dnes vidi vsechny povolene
--   cleny vsechny ucty (cte_li_accounts, 0017_li_rls.sql),
--   takze zuzeni by stav schovalo, ale nepribudlo by
--   tim nic noveho. Zapis je porad jen na strane serveru.
-- * UI si stav cte bez filtru na ucet
--   (preview/moduly/96b-automation-management.js:145) a
--   ted ukaze stav prvniho uctu, ktery prijde. Soubor neni
--   vlastni teto prace; zadano v scratchpadu.
-- ============================================================
begin;

-- 1. PREPINACKA LOVU NA UCET. Stoji vedle stavu, ktery
--    uz na uctu je, aby povoleni nebylo jinde nez rezervace.
alter table public.li_hunt_state add column if not exists hunt_enabled boolean not null default false;

comment on column public.li_hunt_state.hunt_enabled is
  'Per account permission to run discovery. The state row is the permission; default false keeps a never hunting account idle.';

--    Rozhodnuti cloveka je jiny udaj nez zapnuti, proto ma vlastni
--    sloupec. Bez nej by opakovany beh migrace nemel jak poznat,
--    ze "vypnuto" neznamena "nikdy nerozhodnuto".
alter table public.li_hunt_state add column if not exists hunt_decided boolean not null default false;

comment on column public.li_hunt_state.hunt_decided is
  'True once a person used the outreach switch for this account. The migration decides hunt_enabled only for rows that were never decided, so re-running it never re-enables what a person switched off.';

-- 2. KLIC JE UCET, NE PRAVDA. Boolean id drzel tabulku na
--    jednom radku (20260919120000:336). Sloupec zustava,
--    aby starci migrace, ktere po nem jeste ptaji, nesely
--    nebohavane; pada jen omezeni jedineho radku.
alter table public.li_hunt_state drop constraint if exists li_hunt_state_pkey;
create unique index if not exists li_hunt_state_ucet_key
  on public.li_hunt_state (account) where account is not null;

--    Po smazani uctu nesmi zustat radek bez uctu: po
--    znovuvytvoreni stejneho id by jinak lov bezel bez
--    rozhodnuti cloveka.
alter table public.li_hunt_state drop constraint if exists li_hunt_state_account_fkey;
alter table public.li_hunt_state add constraint li_hunt_state_account_fkey
  foreign key (account) references public.li_accounts(id) on delete cascade;

-- 3. STAV SE PRENESE, IDEMPOTENTNE. Tri kroky, kazdy
--    s podminkou, ktera po sobe zhasne.
update public.li_hunt_state h set account=s.value #>> '{}'
from public.li_settings s
where s.key='hunt_account' and jsonb_typeof(s.value)='string' and s.value #>> '{}'<>''
  and h.account is null;

update public.li_hunt_state h set hunt_enabled=true
from public.li_settings s
where s.key='hunt_account' and jsonb_typeof(s.value)='string' and s.value #>> '{}'<>''
  and h.account=s.value #>> '{}' and not h.hunt_decided;

--    Ucet, ktery uz jednou behal, zustava zapnuty, i kdyz
--    nastaveni ukazuje jinam: bez nej by jeho stav zustal
--    viset a nikdo by ho nepokracoval. Radek bez uctu se
--    nikdy nezapina, at je jakykoli. Podminka hunt_decided
--    po sobe nezmeni a radek, ktery clovek vypnul, zustane
--    vypnuty, i kdyz se migrace pusti znovu.
update public.li_hunt_state h set hunt_enabled=true
where h.hunt_enabled=false and h.account is not null and not h.hunt_decided
  and (h.run_number>0 or h.last_started_at is not null);

--    Bez puvodniho radku neni co prenest; tabulka ale musi
--    umet popustit ucet, ktery ukazuje nastaveni, jinak by
--    lov nikdy nespustil. Podminka prazdne tabulky po sobe
--    zhasne. Noveho uctu se to tyka jen tehdy, kdyz clovek
--    lov globalne nevypnul: radek o globalnim vypinaci musi
--    existovat a rikat false, jinak se zadani nebere za
--    rozhodnuti cloveka a radek se vytvori, at si to nepreje.
insert into public.li_hunt_state (id,account,hunt_enabled)
select true, s.value #>> '{}', true from public.li_settings s
where s.key='hunt_account' and jsonb_typeof(s.value)='string' and s.value #>> '{}'<>''
  and not exists(select 1 from public.li_hunt_state)
  and not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='false'::jsonb)
on conflict (account) where account is not null do nothing;

-- 4. REZERVACE, UKONCENI A ZADANI PO UCETECH. Podminky
--    z 20260919250000:66-75 zustavaji stejne, jmenovite
--    interval, cekani na nezpracovany model a patnactimin
--    utlum po neuspesnem behu; meni se jen to, ktery radek
--    se cte a ktery se prepisuje.
create or replace function public.li_claim_hunt(account_key text)
returns uuid language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state; token uuid; hours integer := 168; config jsonb; pending_model boolean;
begin
  if auth.uid() is null or public.je_nas() is not true or account_key is null then return null; end if;
  -- Lock the account first: it also orders the hunt toggle written by
  -- li_set_outreach_mode, so a switch cannot be read half applied.
  perform 1 from public.li_accounts where id=account_key and owner_user_id=auth.uid() and active and not smazano for update;
  if not found then return null; end if;
  -- The state row is the permission. An account without one never hunts.
  if not exists(select 1 from public.li_hunt_state where account=account_key and hunt_enabled) then return null; end if;
  if not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb)
    or exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) then return null; end if;
  select value into config from public.li_settings where key='hunt_config';
  if config->>'intervalHours' in ('24','72','168') then hours:=(config->>'intervalHours')::integer;
  elsif config->>'mode'='services' then hours:=24; end if;
  select exists(select 1 from public.li_leads where account=account_key and stage='NEW' and opener_status='draft'
    and not smazano and data#>>'{profileResearch,status}'='pending'
    and (data#>>'{profileResearch,analysis_request_id}')~'^[0-9]+$') into pending_model;
  select * into h from public.li_hunt_state where account=account_key for update;
  if not found then return null; end if;
  if h.lease_expires_at>now() or
    (h.last_success_at>now()-make_interval(hours=>hours) and not coalesce(h.requested_at>h.last_started_at,false) and not pending_model) or
    (h.status='failed' and h.last_finished_at>now()-interval '15 minutes' and not coalesce(h.requested_at>h.last_finished_at,false)) then return null; end if;
  token:=gen_random_uuid();
  update public.li_hunt_state set run_token=token,lease_expires_at=now()+interval '1 hour',
    last_started_at=now(),last_finished_at=null,status='running',detail='',run_number=run_number+1 where account=account_key;
  return token;
end;
$$;

create or replace function public.li_finish_hunt(account_key text,run_token uuid,success boolean,result_detail text default '')
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state;
begin
  if auth.uid() is null or public.je_nas() is not true or run_token is null or success is null then return false; end if;
  perform 1 from public.li_accounts where id=account_key and owner_user_id=auth.uid() for update;
  if not found then return false; end if;
  -- The row belongs to this account, so the token is the only guard left.
  select * into h from public.li_hunt_state where account=account_key for update;
  if not found or h.run_token is distinct from run_token then return false; end if;
  if h.status<>'running' then return h.status=case when success then 'done' else 'failed' end; end if;
  update public.li_hunt_state set lease_expires_at=null,last_finished_at=now(),
    last_success_at=case when success then now() else last_success_at end,
    status=case when success then 'done' else 'failed' end,detail=left(coalesce(result_detail,''),1000) where account=account_key;
  return true;
end;
$$;

--    Bez argumentu, protoze tak to vola i Edge funkce
--    (supabase/functions/li-discovery/index.ts). Ucet si
--    vyberu stejne pravidlem, jakym ho vybira ona: vlastni,
--    aktivni, nezablokovany, s vlastnim zapnutym radkem
--    stavu, prvni podle id.
create or replace function public.li_request_hunt()
returns boolean language plpgsql security definer set search_path=pg_catalog as $$
declare h public.li_hunt_state; chosen text;
begin
  if auth.uid() is null or public.je_nas() is not true then return false; end if;
  if not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb)
    or exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) then return false; end if;
  select a.id into chosen from public.li_accounts a
    join public.li_hunt_state s on s.account=a.id and s.hunt_enabled
   where a.active and not a.smazano and a.owner_user_id=auth.uid()
   order by a.id limit 1;
  if chosen is null then return false; end if;
  select * into h from public.li_hunt_state where account=chosen for update;
  if not found then return false; end if;
  if h.lease_expires_at>now() or h.last_started_at>now()-interval '1 minute' then return false; end if;
  if h.requested_at>h.last_started_at then return true; end if;
  update public.li_hunt_state set requested_at=now() where account=chosen;
  return true;
end;
$$;

--    Stejny vypinac, ktery zapina automaticke odesilani pro
--    jeden ucet, zapne i lov pro ten ucet. Toto je jedina
--    mistnost, kde se da povoleni lovu zmenit z UI, a tedy
--    i jedina, kde vznikne rozhodnuti cloveka (hunt_decided).
--    Po setmicknuti sem si migrace o opakovane behy smi rict,
--    ze o tomhle uctu jeste nikdo nerozhodl.
create or replace function public.li_set_outreach_mode(account_key text, enabled boolean)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  owner_id uuid := auth.uid();
begin
  if owner_id is null or not public.je_nas() then
    raise exception 'Workspace access is required.' using errcode='42501';
  end if;
  if account_key is null or account_key='' or not exists(
    select 1 from public.li_accounts
    where id=account_key and owner_user_id=owner_id and active and not smazano
    for update
  ) then
    raise exception 'Choose an active sending account owned by your user.' using errcode='42501';
  end if;

  insert into public.li_settings(key,value,note) values
    ('hunt_account',to_jsonb(account_key),'Selected account for recurring discovery.'),
    ('autopilot_hunt',to_jsonb(enabled),'Automatic company and profile research.'),
    ('autopilot_invite',to_jsonb(enabled),'Automatic connection invitations after verified research.'),
    ('autopilot_message','false'::jsonb,'Messages require a human approval; approval queues the exact text.'),
    ('autopilot_stop',case when enabled then 'false'::jsonb else coalesce((select value from public.li_settings where key='autopilot_stop'),'false'::jsonb) end,'Emergency stop for all delivery.')
  on conflict(key) do update set value=excluded.value;

  update public.li_accounts set autopilot=enabled where id=account_key and owner_user_id=owner_id;
  -- Hunt permission for this account only. The row may not exist yet, and an
  -- account nobody enabled keeps an inert row instead of no row at all.
  -- hunt_decided marks that a person used this switch here, so a repeated
  -- migration cannot decide hunt_enabled for this account again.
  insert into public.li_hunt_state (id,account,hunt_enabled,hunt_decided) values (true,account_key,enabled,true)
  on conflict (account) where account is not null do update set hunt_enabled=excluded.hunt_enabled,hunt_decided=true;
  return jsonb_build_object('enabled',enabled,'account',account_key,'messages',false);
end;
$$;

--    Tajemstva jsou jedna na cely Lov, takze sprava patri
--    vlastnikovi libovolneho zapnuteho uctu, ne jednoho
--    vybraneho v nastaveni. li_configure_discovery tuto
--    funkci vola, takze ji prebira bez zmeny.
create or replace function public.li_discovery_config_status()
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare result jsonb:='{}'; k text;
begin
 if public.je_nas() is not true or not exists(select 1 from public.li_accounts a
   where a.owner_user_id=auth.uid() and a.active and not a.smazano
     and exists(select 1 from public.li_hunt_state s where s.account=a.id and s.hunt_enabled))
 then raise exception 'Discovery account owner required.' using errcode='42501'; end if;
 foreach k in array array['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY'] loop
  result:=result||jsonb_build_object(k,exists(select 1 from vault.secrets where name='papayai_li_'||k));
 end loop;
 return result;
end;
$$;

--    Planovac bezi po peti minutach. Bez zapnuteho uctu neni
--    co delat a Edge funkce se zbytecne nevypaluje.
create or replace function public.li_discovery_tick()
returns bigint language plpgsql security definer set search_path=pg_catalog as $$
declare config jsonb; endpoint text; request_id bigint;
begin
 if not exists(select 1 from public.li_settings where key='autopilot_hunt' and value='true'::jsonb)
  or exists(select 1 from public.li_settings where key='autopilot_stop' and value='true'::jsonb) then return null; end if;
 if not exists(select 1 from public.li_hunt_state s join public.li_accounts a on a.id=s.account
   where s.hunt_enabled and a.active and not a.smazano and a.owner_user_id is not null) then return null; end if;
 config:=public.li_discovery_server_config();
 if not (config ?& array['SERPER_KEY','PLACES_KEY','PAPAYAI_NVIDIA_KEY','LI_DISCOVERY_SCHEDULER_SECRET']) then return null; end if;
 select decrypted_secret into endpoint from vault.decrypted_secrets where name='papayai_li_endpoint';
 if endpoint is null then return null; end if;
 select net.http_post(url:=endpoint||'/functions/v1/li-discovery',headers:=jsonb_build_object(
  'Content-Type','application/json','x-discovery-secret',config->>'LI_DISCOVERY_SCHEDULER_SECRET'),
  body:='{"action":"run"}'::jsonb,timeout_milliseconds:=5000) into request_id;
 return request_id;
end;
$$;

-- 5. OPRAVNENI. Rezervace zustavaji odnate vsem vcetne
--    service_role, protoze jedina cesta je li_backend_hunt
--    (20260919210000:44-45). Zadna z techto funkci neni
--    pro public ani anon a zadna nepridava sloupec, ktery
--    by zvedl pravnici na lide.
revoke all on function public.li_claim_hunt(text) from public,anon,authenticated,service_role;
revoke all on function public.li_finish_hunt(text,uuid,boolean,text) from public,anon,authenticated,service_role;
revoke all on function public.li_request_hunt() from public,anon;
grant execute on function public.li_request_hunt() to authenticated;
revoke all on function public.li_set_outreach_mode(text,boolean) from public,anon;
grant execute on function public.li_set_outreach_mode(text,boolean) to authenticated;
revoke all on function public.li_discovery_config_status() from public,anon;
grant execute on function public.li_discovery_config_status() to authenticated;
revoke all on function public.li_discovery_tick() from public,anon,authenticated;
grant execute on function public.li_discovery_tick() to service_role;
notify pgrst, 'reload schema';
commit;
