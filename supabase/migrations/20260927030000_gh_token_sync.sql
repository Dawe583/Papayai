-- ============================================================
-- Papayai, migrace 20260927030000: GitHub token v databazi, aby
-- byl po prihlaseni k dispozici na kazdem zarizeni.
--
-- ROZHODNUTI VLASTNIKA, 27. zari 2026
--
-- Token se dosud drzel vyhradne v localStorage pod klicem
-- `etalon-gh` (preview/gh.js:87) a AGENTS.md:31-32 psal, ze se
-- nesynchronizuje ani nezalohuje. Meritelny dukaz toho, jak to
-- dnes stoji, je v preview/projdi.js:1395-1403: zkuska si rika
-- `ghp_zkouska_nikdy_do_zalohy` a radek 1402 pozada, aby token
-- v zaloze nebyl. Token zustava v prohlizeci, takze chybi po
-- vymazu udaju, na jinem prohlizeci nebo na jinem telefonu.
-- preview/gh.js:105-119 ho navic po zmene vlastnika ze sveho
-- trezoru maze, takze prihlaseni jineho cloveka v tomtez
-- prohlizeci pripojeni k GitHubu zrusi.
--
-- Vlastnik to vi a chce to. Tato migrace resi jen ulozene
-- strane: tabulku, Vault a tri funkce. Volani z klienta
-- (gh_token_uloz po ulozeni tokenu, gh_token_precti po
-- prihlaseni) je prace pro preview/gh.js a je oddelena zmena;
-- bez ni je tabulka prazdna, coz je v poradku a neni to chyba.
--
-- TOKEN JDE DO VAULTU, NE DO SLOUPCE TABULKY
--
-- Token je heslo. Kdyby lezel ve sloupci, sel by do vypisu
-- tabulky, do zalohy databaze a do logu, ktery dnes vidi
-- kdokoliv s odhadem. Vault v repu uz bezi: prihlaseni tokeny
-- Lovu lezi v `papayai_li_*` (20260919220000:43-44) a cte je
-- jen serverova funkce. Stejne reseni, jine jmeno: radek v
-- vault.secrets nese `user_token_<uuid>`, kde uuid je
-- auth.users.id vlastnika.
--
-- Schema `user_token_<uuid>` je ZAMERNY PREDPOKLAD, ne
-- overena vlastnost. Z dokumentace Supabase se overilo, ze
-- existuji `vault.create_secret(text,text,text)`,
-- `vault.update_secret(uuid,text,text,text)`, tabulka
-- `vault.secrets` a pohled `vault.decrypted_secrets` se sloupcem
-- `decrypted_secret` (supabase.com/docs/guides/database/vault,
-- casti Adding, Viewing a Updating secrets). Prefix
-- `user_token_` se v te dokumentaci NENASEL, takze je to
-- pojmenovani zamerne oddelene od `papayai_*`, s uvedenim
-- vlastnika uvnitr, aby dva lide nedali stejny radek. Kdyby
-- Supabase tenhle prefix nepodporoval, je to prejmenovani jednoho
-- stringu, ne prestavba.
--
-- KDO MA TOKEN CHOP
--
-- Token nesmi lezet v public.gh_tokeny. Proto tam neni sloupec
-- se tokenem, ale ani jakykoli jeho zlomek, ani jeho odrazek.
-- Radek v tabulce rika jen, ze token existuje a kdy naposledy
-- zapsan. Kdyby sem nekdo dodal sloupec, tabulka prestane byt
-- popisem a zacne byt uchovavarnou, coz je presne to, pred cim
-- ji chrani vypadek z localStorage.
--
-- TROSEK ZAMYSLENY ROZDIL PROTI ZALOZE
--
-- Token po ted nepobezi do zalohy dat (KOLEKCE_NAHORU,
-- preview/data.js:1570-1585), protoze public.gh_tokeny v te
-- sbirce neni a nesmi byt. Zpusobilo by to zbytecne prepisovani
-- pri kazdem synchronizovacim pruchodu a kazdy pruchod by si
-- sahal na tajemstvi. Zadalo to neni: co je v databazi, neni
-- automaticky v zaloze clovika. Zasah do gh.js a KOLEKCE_NAHORU,
-- kdyby ho nekdy chtel, je oddelena zmena.
--
-- RLS JE TU ZAKLIKANO
--
-- Podminka je `owner_user_id = (select auth.uid())` a nic
-- jineho. To je zamer a odchylka od zbytku repa: public.povoleni
-- a public.je_nas() (0002_prihlaseni.sql:70-82) jsou ALLOWLIST,
-- ne vlastnictvi. Rada poli v repu drzi podminku public.je_nas()
-- jen proto, ze tak vznikla drive, a proto ji dnes kazdy clen
-- seznamu vidi a prepise (viz hlavicka 20260926180000, cast
-- "Kdo je ctena jako infrastruktura"). Token neni nastaveni
-- firmy, ale soukromi jednoho cloveka: kdo je v seznamu, neni
-- totiz kdo ho ma byt. S je_nas() by kazdy z trojice mohl
-- prepsat token tomu druhemu a cist vsechny tri.
--
-- `(select auth.uid())` je zaloha z 20260907211436:267: funkce se
-- vyhodnoti jednou na dotaz, ne jednou na radek.
--
-- UID NIKDY NEPROTEKA ARGUMENTEM
--
-- Tri funkce nemaji jediny parametr uid. Kdyby ho mely,
-- volajici by si vyrobil libovolne cizi owner_user_id a mohl
-- tak cist i prepisat cizi token. Vlastnika bere vzdy auth.uid()
-- z JWT, ktery klient neposila a nemuze podvrhnout. Token
-- ulozene strany je tedy nejciste oddelena cast repa.
--
-- TOKEN ZMIZI S UCETEM, I KDY ZUSTANE V VAULTU
--
-- owner_user_id ma on delete cascade, stejne jako osobni tabulky
-- z 20260926180000:21-23 a public.profily (0001:87). Kdyby
-- zustal jen radek v tabulce, spoustec by ukoncil ucet a token
-- by ve Vaultu zustal viset, protoze Vault neni tabulka a
-- kaskadu neumi. Proto je tu spoustec after delete na auth.users
-- se jmenem gh_token_po_smazani_uctatu, ktery radek ve Vaultu
-- uklidi. Bez nej by po smazani uctu zustal platny token
-- v nej vetsinou bez zpetne vazby na cloveka, ktery ho nosil.
--
-- CO JE ADITIVNI
--
-- Jedna nova tabulka, jeden spoustec, pet funkci a pet revok.
-- Nic nepoustavani, nic nemaze, nic neprepisyje a cizi tabulky ani
-- funkce se nedotykaji. Da se to pustit vedle 20260926180000 i
-- vedle 20260927020000, protoze kazdy vykaz v tomhle souboru ma
-- `if not exists`, `if exists` nebo `create or replace`.
--
-- Revok na tabulce je jediny, ktery saha na cizi vec, a saha
-- jen na novou tabulku, ktera az vznikla o pet radku vys.
-- Ostatni revoky se tykaji tri funkci z tohoto souboru.
--
-- TRETI UDAJ O TOKENU NENI V TABULCE
--
-- Token ma v UI dva poli: jestli je tam a kdy byl zapsan.
-- Prvni zjisti existence radku, druhy sloupec napsan. Ani
-- posledni ctyri znaky tokenu se neukladaji: na obrazovce by
-- lezely vedle popisku, v kopii obrazovky i v protokolu
-- prohlizece, a v proc se neco takoveho objevuje, nemusi tam
-- lezet.
-- ============================================================
begin;

-- ============================================================
-- 1. TABULKA: JEDEN RADEK NA UCET, ZADNY TOKEN
--
-- owner_user_id je primo primary key, ne surrogate id. Je to
-- schvalne: tabulka rika "kazdy ma nejvys jeden token", takze
-- radek neni potreba hledat podle ciziho klice, a dva pokusy
-- o zapsani tokenu nemohou vytvorit dva radky. Stejnou vlastnost
-- ma jedina dosavadni tabulka v repu, public.profily (0001:87).
--
-- RLS je zapnuty hned tady, aby tabulka nikdy nebyla chvili
-- otevrena.
-- ============================================================
create table if not exists public.gh_tokeny (
  owner_user_id uuid primary key references auth.users(id) on delete cascade,
  napsan        timestamptz not null default now()
);

comment on table public.gh_tokeny is
  'Existuje GitHub token? Radek jednoho cloveka, sloupec owner_user_id = auth.users.id, on delete cascade. TOKEN TU NENI: lezi ve Vaultu jako user_token_<uuid> a prestava se radek ve vault.secrets. Tabulka rika jen, ze token existuje a kdy naposledy zapsan. Po smazani uctu zmizi radek i token; viz spoustec gh_token_po_smazani_uctatu na auth.users.';

comment on column public.gh_tokeny.owner_user_id is
  'Vlastnik tokenu, auth.users.id, primo primary key. Cteni a zapis ridi auth.uid(), ne public.je_nas(). Radek bez vlastnika neexistuje: tabulka ma radek jen pro toho, kdo je prihlaseny.';

comment on column public.gh_tokeny.napsan is
  'Kdy naposledy nekdo token opravdu zapsal, ne kdy ho tabulka vytvorila. Druhe cislo na obrazovce pripojeni: token existuje a kdy byl ulozen.';

alter table public.gh_tokeny enable row level security;

create index if not exists gh_tokeny_vlastnik on public.gh_tokeny (owner_user_id);

-- ============================================================
-- 2. POLITIKY: VLASTNIK, NE SEZNAM
--
-- cte_ je zbytecne vedle pis_ "for all", ktery cteni pokryva
-- (20260907211436:236-238), ale zaklada se oboji, protoze tak to
-- dela 0017_li_rls.sql a protoze cte_ zustava v repu prehledne,
-- ktery radek jde cist.
--
-- drop policy if exists je pred kazdym create policy schvalne:
-- migrace ma byt znovupouzitelna, druhy pruchod nesmi skoncit
-- chybou "policy already exists" (20260926180000:397-400).
-- ============================================================
drop policy if exists cte_gh_tokeny on public.gh_tokeny;
create policy cte_gh_tokeny on public.gh_tokeny
  for select to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid()));

drop policy if exists pis_gh_tokeny on public.gh_tokeny;
create policy pis_gh_tokeny on public.gh_tokeny
  for all to authenticated
  using ((select auth.uid()) is not null
         and owner_user_id = (select auth.uid()))
  with check ((select auth.uid()) is not null
              and owner_user_id = (select auth.uid()));


-- ============================================================
-- 3. TREZOR: JEDNO CISLO ZE SCHEMATU, TREI CESTY
--
-- Vsechny tri veci ridi auth.uid() z JWT. Zadna z nich nema
-- parametr uid a zadna neprijima jmeno vlastnika, protoze obojiho
-- lze podvrhnout.
--
-- KONTROLA FORMATU je vzata z 20260919220000:38-41, ktery takhle
-- pise klicove backendy Lovu. Dolni hranice 20 znaku a horni 512
-- jsou merene: klasicky GitHub token ma 40 znaku (ghp_ + 36
-- base62), jemny token asi 93 (github_pat_ + 22 + 59), a
-- zkuska v preview/projdi.js:1395 ma 26 znaku, takze projde i ta.
-- Mezera ani ridici znamenko ve tokenu nebyva, takze je podminka
-- `[[:space:]]` misto povoleni pismene, coz by token s mezerou
-- potichy preslo a pak sel do hlavicky rozbity.
--
-- Radek ve vault.secrets se NEUPSAVA rucne. Cte se jeho id
-- a pise se pres vault.create_secret, nebo pres
-- vault.update_secret, stejne jako v 20260919220000:42-44: cizi
-- create_secret na existujici jmeno spadne na unikatnim indexu,
-- takze poradi "najdi id, jinak zaloz" neni jen pohodli, ale
-- jediny spusob, ktery nebere chybu.
--
-- VRACENI JENO, NE HODNOTY. Funkce vraci slovo, radek existuje
-- nebo ne, a cas. Token zpet vraci jen public.gh_token_precti,
-- a to jen tomu, kdo ho ma.
-- ============================================================
create or replace function public.gh_token_uloz(token text)
returns text
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  kdo    uuid := auth.uid();
  jmeno  text;
  secret_id uuid;
begin
  if kdo is null then
    raise insufficient_privilege
      using message = 'GitHub token lze psat jen prihlasenemu vlastnikovi.';
  end if;

  token := btrim(coalesce(token, ''));
  if length(token) < 20 or length(token) > 512
     or token ~ '[[:space:]]' or token ~ '[[:cntrl:]]' then
    raise exception 'GitHub token ma byt 20 az 512 znaku bez mezer a ridicich znamenek.'
      using errcode = '22023';
  end if;

  jmeno := 'user_token_' || kdo::text;

  select id into secret_id from vault.secrets where name = jmeno;
  if secret_id is null then
    perform vault.create_secret(token, jmeno,
      'Papayai GitHub token, synchronizace 20260927030000');
  else
    perform vault.update_secret(secret_id, token, jmeno,
      'Papayai GitHub token, synchronizace 20260927030000');
  end if;

  insert into public.gh_tokeny (owner_user_id, napsan)
  values (kdo, now())
  on conflict (owner_user_id) do update set napsan = excluded.napsan;

  return 'ulozeno';
end;
$$;

create or replace function public.gh_token_precti()
returns text
language plpgsql
stable
security definer
set search_path = pg_catalog
as $$
declare
  kdo uuid := auth.uid();
begin
  if kdo is null then
    raise insufficient_privilege
      using message = 'GitHub token si da precist jen prihlaseny vlastnik.';
  end if;
  if not exists (select 1 from public.gh_tokeny where owner_user_id = kdo) then
    return null;
  end if;
  return (select d.decrypted_secret
            from vault.decrypted_secrets d
           where d.name = 'user_token_' || kdo::text);
end;
$$;

create or replace function public.gh_token_smaz()
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if auth.uid() is null then
    raise insufficient_privilege
      using message = 'GitHub token lze smazat jen prihlasenemu vlastnikovi.';
  end if;

  delete from vault.secrets where name = 'user_token_' || auth.uid()::text;
  delete from public.gh_tokeny where owner_user_id = auth.uid();

  return true;
end;
$$;

comment on function public.gh_token_uloz(text) is
  'Ulozi GitHub token vlastnika do Vaultu pod jmenem user_token_<auth.uid()> a zalozi nebo prepsac radek v public.gh_tokeny. Token 20 az 512 znaku, bez mezer a ridicich znamenek (hranice zmerene: klasicky token 40 znaku, jemny asi 93, zkuska v preview/projdi.js:1395 ma 26). Vlastnika bere z auth.uid(), parametr uid ani jmeno neprijima. Vraci slovo ulozeno, ne token. Zmenou tokenu se radek prepise, nevznika dalsi.';

comment on function public.gh_token_precti() is
  'Vraci GitHub token prihlaseneho vlastnika, nebo null, kdyz ho nema. Neprijima zadny parametr, vlastnika bere z auth.uid(). Tahle je jedina cesta, k jak token z databaze ven: neprechazi do public.gh_tokeny ani do zalohy dat, a ani do ni nesmi, viz hlavicka.';

comment on function public.gh_token_smaz() is
  'Smaze GitHub token vlastnika: radek ve Vaultu i radek v public.gh_tokeny. Vlastnika bere z auth.uid(), parametr uid neprijima. Vraci true, i kdyz token nebyl; mazani nejde na ridka jineho cloveka, protoze obe podminky filtruji auth.uid().';

-- ============================================================
-- 4. TOKEN ZMIZI S UCETEM
--
-- Vault neni tabulka v auth.users, takze kaskada se na nej
-- nevztahuje a radek ve vault.secrets by po smazani uctu zustal
-- viset, bez vazby na cloveka, ktery ho nosil. Proto je tu
-- spoustec after delete na auth.users, ktery uklidi radek podle
-- old.id, ktery ma porad, jak byl rad.
--
-- Jmeno ma jine nez spoustec z 0002 (novy_ucet), aby se oba
-- daly mit vedle sebe a nepritom o sobe nevedely, ktery
-- zacal. Stejne jako u vlastnika cilu v 20260927010000.
-- ============================================================
create or replace function public.gh_token_po_smazani_uctatu()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog
as $$
begin
  if old.id is not null then
    delete from vault.secrets where name = 'user_token_' || old.id::text;
  end if;
  return old;
end;
$$;

comment on function public.gh_token_po_smazani_uctatu() is
  'Po smazani radku v auth.users uklidi GitHub token toho uctu z Vaultu. Kaskada owner_user_id on delete cascade uklidi radek v public.gh_tokeny, ale vault.secrets neni tabulka navazana na auth.users a kaskadu neumi. Vlastnictvi urcuje radka, ne argument, takze se nic neprepise cizimu.';

drop trigger if exists gh_token_po_smazani_uctatu on auth.users;
create trigger gh_token_po_smazani_uctatu
  after delete on auth.users
  for each row execute function public.gh_token_po_smazani_uctatu();

-- ============================================================
-- 5. KDO MUZE VOLAT
--
-- Klient nesaha do Vaultu primo: schema vault ma vlastni
-- pravidla a udela sifrovani, a cesta pres hlavni Data API neni
-- pro tenhle ucel. Proto tri funkce a revoke z public, ktery
-- je defaultne ma kazda nova funkce.
--
-- revoke all z public, pak grant authenticated. Zadny parametr
-- uid, takze grantee nemuze chtit cizi token ani pri psani.
--
-- service_role tu zamerne nechavam: ma BYPASSRLS a vede si
-- svuj klic, takze se nim neda token ukradit presahem. Revok
-- service_role by byl lepsi pro obranu do hloubky, ale je to
-- jina prace a jina migrace, stejne jako v 20260927020000:255.
--
-- Revok z tabulky: klient ma cist, aby videl, ze token existuje
-- a kdy byl zapsan, a NESMA do ni psat. Zapis jde jednou cestou,
-- funkci. Ani kdyby se ten revok jednoho dne zrusil, tabulka
-- neobsahuje zadne tajemstvi, takze vycpani tabulkoveho grantu
-- by oznacilo jen to, ze ma token, ne jeho obsah.
-- ============================================================
revoke all on function public.gh_token_uloz(text) from public, anon;
revoke all on function public.gh_token_precti() from public, anon;
revoke all on function public.gh_token_smaz() from public, anon;
revoke all on function public.gh_token_po_smazani_uctatu() from public, anon, authenticated;

grant execute on function public.gh_token_uloz(text) to authenticated;
grant execute on function public.gh_token_precti() to authenticated;
grant execute on function public.gh_token_smaz() to authenticated;

revoke all on table public.gh_tokeny from anon;
revoke insert, update, delete on table public.gh_tokeny from authenticated;
grant select on table public.gh_tokeny to authenticated;

notify pgrst, 'reload schema';
commit;
