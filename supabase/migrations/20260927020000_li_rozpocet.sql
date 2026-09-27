-- ============================================================
-- Papayai, migrace 20260927020000: mesicni strop kreditu za
-- vyhledavani, ktery dnes neexistuje.
--
-- CO DNES NEPLATI
--
-- Klic li_settings.linkedin_search_monthly ma v produkci hodnotu
-- 250 a v repu byl jen seed (0015_li_schema.sql:296): grep po
-- repu nalezl zadny ctici radek az do teto migrace. Zmereno
-- v bsjsrzrdryrltjoobqdv za 2026-09: 181 kreditu (serper 172,
-- places 9) v li_search_usage, tedy 72 procent stropu, ktery
-- nikdo necetl. Zapisovali dva roboti: lihunt/zapis.js a
-- lihunt/beh.js, oba sluzebnim klicem, takze RLS je obchazelo a
-- zadna kontrola v klientu nebyla a nebyla by. Oba dnes
-- volaji tuto migraci a do tabulky nepsou.
--
-- PROC TO MUSI BYT V DATABAZI
--
-- Papayai bezi pres service_role, ktery RLS obchazi. Kontrola
-- v Node kodu je obejitelna, takze strop, ktery by byl jen v
-- klientovi, by neplatil nikdy. Tady je to serverova funkce:
-- limit si precte, spocte a odmitne, az kdyz je prekrocen, a
-- protoze je to raise exception pred insertem, odmitnuty pocet
-- se do tabulky vubec nedostane.
--
-- SPOTREBA SE REZERVUJE PRED PLACENYM DOTAZEM
--
-- lihunt/sber.js:827, :887 a :907 a lihunt/beh.js:234 volaji
-- onUsage pred tim, nez se posle placeny dotaz, takze kdyz tato
-- funkce vyhodi, run se zastavi drive, nez penize vyjdou. Proto
-- je odmitnuty pocet chyba behu (li_finish_hunt se ulozi jako
-- neuspech), ne tichy ztraceny udaj.
--
-- CO JE ADITIVNI
--
-- Tri `create or replace function` a jeden revoke na tabulce,
-- zadny DROP, zadna zmena sloupce, tabulky ani cizi funkce.
-- Opakovana migrace udela presne to same. Opet `notify pgrst`
-- na konci, protoze novou funkci ma PostgREST poznat.
-- ============================================================
begin;

-- ============================================================
-- 1. JEDINY CTENAR LIMITU
--
-- Tri funkce v teto migraci nesmi drzet tri kopie pravidla
-- "kolik je strop", protoze by se jednou rozeschly a UI by
-- ukazalo cislo, ktere uz brana neplati. Tato funkce je ten
-- jediny spoj: zapis (li_record_search_usage) i cteni
-- (li_remaining_search_budget) berou strop odsud.
--
-- VYCHOZI 250, KDYZ KLIC CHYBI, NENI CISLO, JE ZAPORNY NEBO NULA.
-- To je vychozi hodnota ze seedu 0015_li_schema.sql:296, ktery
-- v produkci bezi, takze pri omyle v konfiguraci Lov porad
-- neutece pryc, ale prestane tvrdit, ze umi pustit libovolne
-- mnozstvi. O zadny vypocet nejde: `~ '^[0-9]+$'` na null
-- (chybejici klic) vrati null, takze vetev else bere 250.
--
-- `li_setting_int` z 0016 tu nejde pouzit: prevede hodnotu na
-- integer bez kontroly a pri `'"neni cislo"'` shodi chybu misto
-- vypoctu, takze spatne nastaveni by zastavilo Lov chybou
-- misto vypoctu.
--
-- security definer, protoze lim ma precist i vlastnik uctu, ktery
-- neni v allowlistu, a i server bezi na bezpecnostnim prihlaseni
-- s `request.uid` prazdnym. Cteni bez zadniho opravneni na
-- li_settings by vracelo nulu, ne 250, a to by nebylo ono.
-- ============================================================
create or replace function public.li_search_credit_limit()
returns integer
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select case
           when klic ~ '^[0-9]+$' and klic::integer > 0 then klic::integer
           else 250
         end
    from (select (select s.value #>> '{}'
                    from public.li_settings s
                   where s.key = 'linkedin_search_monthly') as klic) s;
$$;

comment on function public.li_search_credit_limit() is
  'Mesicni strop kreditu za vyhledavani, jediny spoj mezi zapisem a ctenim spotreby. Cte li_settings.linkedin_search_monthly; kdyz klic chybi, neni to cislo, je zaporny nebo je nula, pouzije vychozi 250 (hodnota ze seedu 0015_li_schema.sql:296). Ctu ji veci: public.li_record_search_usage (zapis) a public.li_remaining_search_budget (c.UI). Bez ni by UI pocitalo vlastnim souctem a mohlo ukazat cislo, ktere brana neplati.';


-- ============================================================
-- 2. ZAPIS SPOTREBY, KTERY STROP VYNUCUJE
--
-- Navraci, kolik v limitu jeste zbiva po tomto zapisu. Pri
-- prekroceni vyhodi chybu a NEVLOZI NIC (raise je pred
-- insertem), takze odmitnuty pocet nejde omylem zapsat jinudy.
--
-- SOUCET JE NA MESIC A NA UCET, ZDROJE DOLU DOHROMADY
--
-- Kl se jmenuje linkedin_search_monthly, ne linkedin_search_
-- serper_monthly, a oba zdroje jsou placene, takze se scitaji
-- oba. Filtr je na mesic, ne na dnes: mesic si posila Lov
-- (lihunt/beh.js:195 a lihunt/zapis.js z davky), protoze
-- beh, ktery preskocil patek, nesmi ucet za minuly mesic
-- omylem zapsat do dnesniho.
--
-- RADKY BEZ UCETU PATRI KE SPOLECNEMU LOVU
--
-- `or u.account is null` je tu schvalne. lihunt/zapis.js pise
-- spotrebu bez uctu (spolecny beh z prikazove radky) a kdyby se
-- takove radky nepoctly, limit by se obehel tim, ze se vynecha
-- sloupec. Ucet, ktery neni null, se tim nemeni: jeho vlastni
-- radky se stejne spocitaji, jen k tomu pribude sdilena
-- spotreba, ktera se nepripise zadnemu uctu.
--
-- `or usage_account is null` je druha polovina te same ochrany:
-- kdyby psal bezu uctu, nesumovalo by se nic a jeho radky by se
-- nikomu neucitly, takze by si takhle kdokoliv vytvoril vlastni
-- strop. Bez uctu se proto bere cely mesicni soucet, jako by
-- utracoval za vsechny.
--
-- JEDEN RADEK NESE 1 AZ 100 KREDITU
--
-- Tabulka ma od 20260919210000:7 `CHECK (credits >= 1 AND
-- credits <= 100)`. Tato funkce ta omezeni NEZRUSI: sloupec
-- uctnictvi, ktery nesmi delat 500 v jednom radku, si zaslzi
-- vlastni podminku, a zrusit ji by bylo proschnuti jednoho
-- pravidla, ne dalsi. Protoze ale vetsi soucet by spadl
-- chybou kontroly (23514) a ne hlaskou o stropu, funkce
-- rozsah hlida sama a odmita s `22023` jeste pred insertem.
-- Vola proto dostane "jeden radek nese 1 az 100 kreditu,
-- rozdel to", ne cisty `li_search_usage_credits_check`, ktery
-- nevi, o co jde. Klient dela to same: lihunt/zapis.js deli
-- soucet na kousky po 100 a posila je po jednom.
--
-- KDYZ KLIC NENI PLATNY MESIC NEBO ZDROJ, JE TO 22023
--
-- Stejny chybovy kod jako u prazdneho klice v
-- 20260926200000:187. PostgREST preklada 23514 i P0001 na
-- 400, takze klient vidi stejnou hlasku, ale jina je pricina.
-- ============================================================
create or replace function public.li_record_search_usage(
  usage_account text,
  usage_source  text,
  usage_month   text,
  usage_credits integer default 1
)
returns integer
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  strop    integer;
  utraceno bigint;
  zbyva    integer;
begin
  if usage_month is null or usage_month !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Month must be YYYY-MM.' using errcode = '22023';
  end if;
  if usage_source is null or usage_source not in ('linkedin','serper','places') then
    raise exception 'Unknown paid source.' using errcode = '22023';
  end if;
  if usage_credits is null or usage_credits < 1 or usage_credits > 100 then
    raise exception 'One usage row carries 1 to 100 credits, split the request.'
      using errcode = '22023';
  end if;

  strop := public.li_search_credit_limit();
  select coalesce(sum(u.credits), 0) into utraceno
    from public.li_search_usage u
   where u.month = usage_month
     and (u.account = usage_account or u.account is null or usage_account is null);

  if utraceno + usage_credits > strop then
    raise exception
      'Monthly paid search budget spent: % of % credits used, % requested. Raise li_settings.linkedin_search_monthly to continue.',
      utraceno, strop, usage_credits
      using errcode = 'check_violation';
  end if;

  insert into public.li_search_usage (account, source, month, credits)
  values (nullif(usage_account, ''), usage_source, usage_month, usage_credits);

  zbyva := strop - (utraceno + usage_credits)::integer;
  return zbyva;
end;
$$;

comment on function public.li_record_search_usage(text,text,text,integer) is
  'Jedina cesta, kterou se da zapsat spotreba placenych zdroju. Precte strop z public.li_search_credit_limit (li_settings.linkedin_search_monthly, jinak 250), spocete mesicni spotrebu uctu i radku bez uctu, a kdyz soucet plus novy pocet prekroci strop, vyhodi chybu s errcode check_violation a NEVLOZI NIC. Jinak vlozi radek a vrati, kolik v limitu jeste zbiva. Spotreba se rezervuje pred placenym dotazem (lihunt/sber.js:827, :887, :907 a lihunt/beh.js:234), takze odmitnuti zastavi beh drive, nez penize vyjdou. Execute ma jen service_role, ktery psal do li_search_usage pred timto: lihunt/zapis.js:188 a lihunt/beh.js:225. Omezeni 1 az 100 kreditu na radek z 20260919210000:7 zustava v platnosti a je tu zkontrolovano explicitne, aby chyba mluvila o rozdeleni requestu, ne o cizim constraintu.';


-- ============================================================
-- 3. ZBYSTATEK NA CTENI
--
-- Stejny tvar jako public.li_remaining_budget
-- (20260919120000:162-181 a :183-186): plpgsql, stable,
-- security definer, `set search_path = pg_catalog`, jeden
-- celociselny navrat. Mesic je volitelny, protoze
-- li_remaining_budget bere dnes a tady to chci taky mit
-- vychozi.
--
-- Proc to vubec existuje: UI nesmi pocitat zbytek sam. Kdyby
-- si rydlo udelalo vlastni `250 - soucet`, dostalo by jine
-- cislo nez brana hned pri prvnim behu dne, kdyz nekdo
-- dopoledne zmeni linkedin_search_monthly. Tahle funkce bere
-- stejnou sumu, stejny strop a stejne radky bez uctu, takze
-- cislo, ktere ukaze, je cislo, ktere brana pusti.
-- ============================================================
create or replace function public.li_remaining_search_budget(account_key text, usage_month text default null)
returns integer
language plpgsql
stable
security definer
set search_path = pg_catalog
as $$
declare
  mesic text := coalesce(usage_month, to_char(now() at time zone 'Europe/Prague', 'YYYY-MM'));
begin
  return greatest(0, (public.li_search_credit_limit() - coalesce((
    select sum(u.credits)
      from public.li_search_usage u
     where u.month = mesic
       and (u.account = account_key or u.account is null or account_key is null)), 0))::integer);
end;
$$;

comment on function public.li_remaining_search_budget(text,text) is
  'Kolik mesicnich kreditu za placene vyhledavani jeste zbiva pro dany ucet. Jen cteni: nic nevlozi a nic neprepise. Vycet je stejny jako v public.li_record_search_usage (vcetne radku bez uctu), takze UI nemusi pocitat sam a nemuze ukazat cislo, ktere brana neplati. Bez mesice bere beznoucastny mesic podle Europe/Prague. Vzor: public.li_remaining_budget (20260919120000:183-186).';


-- ============================================================
-- 4. KDO MUZE VOLAT
--
-- Kdo dnes spotrebu zapisuje: service_role, a tak to bude i
-- po teto migraci, protoze nasazena edge funkce je stale o
-- tyden a vola vloz primo. Dve pisici mista v repu
-- (lihunt/zapis.js a lihunt/beh.js) obe jdou sem, coz brana
-- `li-rozpocet` kontroluje pisenim.
--
-- Zapis: jen service_role. `anon` a `authenticated` jsou
-- odmornute, aby si nikdo z prohlizece nemohl poslat vlastni
-- uctovani do tabulky, ktera resi penize.
--
-- Cteni: `authenticated`, protoze zbytek ma ktery ukazat
-- (lihunt/kontrola.js a UI) a neda se tim nic vypsat ani
-- zmenit. `anon` ne, ten v UI neni.
--
-- PROCHAZI Z BRYZLOZE JEN ANON A AUTHENTICATED
--
-- Mereno na skutecne produkci pred nasazenim (jen select,
-- 27. zari 2026): na public.li_search_usage ma INSERT,
-- UPDATE i DELETE vschni tri role, tedy i prohlizec. To je
-- dira, ktera se zavira ted, a jeji obrana je tabulka, ne
-- funkce, protoze funkce by se obehla primo dotazem.
--
-- `service_role` tu ZAMERNE NECHAVAM a zamer zapisu v
-- komentari pred timto blokem je opraven: pise service_role
-- a tak to bude i po téhle migraci, protoze
--
--   a) nasazena edge funkce `li-discovery` je verze 16
--      a ta si vola `vloz` primo, ne tuto funkci; revok by
--      ji zlomil o `permission denied` uprostred behu, coz
--      je horsi nez pomyceny strop,
--   b) brana `li-rozpocet` padne, kdyz se v repu objevi
--      jiny primy zapis, takze tohle je pojistka, ktera
--      drzi kod v poradku, ne hlavni obrana,
--   c) revok service_role prijde s nasazenim novyho bundlu,
--      v samostatne migraci, aby se nestalo, ze skryte
--      schema nejde rucit.
--
-- Po revoku z tabulky zbyva jen vlastnik, ktery ji spravuje
-- (postgres), a zapis jde jednou cestou, funkci.
-- ============================================================
revoke all on function public.li_search_credit_limit()
  from public, anon;
grant execute on function public.li_search_credit_limit()
  to authenticated, service_role;

revoke all on function public.li_record_search_usage(text,text,text,integer)
  from public, anon, authenticated;
grant execute on function public.li_record_search_usage(text,text,text,integer)
  to service_role;

revoke all on function public.li_remaining_search_budget(text,text)
  from public, anon;
grant execute on function public.li_remaining_search_budget(text,text)
  to authenticated, service_role;

revoke insert, update, delete on public.li_search_usage
  from anon, authenticated;

notify pgrst, 'reload schema';
commit;
