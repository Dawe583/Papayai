-- ============================================================
-- QuantX, migrace 2: přihlášení přezdívkou a seznam povolených.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vložit celý soubor a spustit.
-- Skript je IDEMPOTENTNÍ, dá se pustit znovu.
--
-- PROČ VZNIKLA
-- Migrace 1 říká v public.je_nas() jen tohle: "auth.role() = 'authenticated'".
-- Dokud je registrace v projektu vypnutá, je to bezpečné. Ve chvíli, kdy se
-- zapne, přestává to platit: veřejný klíč appky leží v commitnutém index.html,
-- takže se může kdokoliv na světě zaregistrovat a je_nas() mu odpoví ano.
-- Registrace a seznam povolených adres proto musí přijít jedním krokem.
--
-- CO SE TÍM MĚNÍ PROTI MIGRACI 1
-- 1. Přibývá tabulka povoleni. Kdo v ní není, na data nedosáhne, i kdyby byl
--    přihlášený. Seznam se při prvním spuštění NAPLNÍ ze stávajících účtů,
--    aby si tahle migrace nezavřela dveře před tím, kdo už účet má.
-- 2. je_nas() se ptá na seznam. Je to teď security definer, protože povoleni
--    má vlastní RLS a funkce se do ní musí dostat.
-- 3. Přibývá překlad přezdívky na e-mail, aby šlo přihlášení na "max" i na
--    e-mail. Supabase Auth zná jen e-mail a heslo, přezdívku ne.
-- 4. Přibývá trigger, který novému účtu založí profil.
--
-- POCTIVĚ O JEDNÉ SLABINĚ
-- mail_pro_prezdivku() smí volat i nepřihlášený, jinak by přihlášení přezdívkou
-- nefungovalo: klient potřebuje e-mail dřív, než pošle heslo. Znamená to, že kdo
-- uhodne přezdívku, dozví se e-mail. U nástroje pro tři lidi, jejichž přezdívky
-- jsou max, david a oliver, je to přijatelná cena za to, že se jde přihlásit
-- jménem. Funkce vrací adresu jen pro toho, kdo je na seznamu povolených.
-- ============================================================

-- ============================================================
-- SEZNAM POVOLENÝCH
-- ============================================================

create table if not exists public.povoleni (
  mail     text primary key,
  clovek   text not null default '',
  pridano  timestamptz not null default now()
);

comment on table public.povoleni is
  'Kdo smí na data firmy. Registrovat se může kdokoliv, vidět smí jen ten, kdo je tady.';

alter table public.povoleni enable row level security;

-- Seznam čte přihlášený, aby mu appka uměla říct, na čem je. Nezapisuje ho
-- nikdo z appky: adresy přidává člověk v dashboardu. Kdyby seznam směla měnit
-- appka, byl by k ničemu, protože kdokoliv přihlášený by se do něj dopsal sám.
drop policy if exists cte_povoleni on public.povoleni;
create policy cte_povoleni on public.povoleni
  for select using (auth.role() = 'authenticated');

-- První naplnění ze stávajících účtů. Běží jen tehdy, když je seznam prázdný,
-- takže druhé spuštění migrace už nikoho nepřidá a smazání adresy ze seznamu
-- se příštím spuštěním nevrátí zpátky.
insert into public.povoleni (mail, clovek)
select lower(u.email), coalesce(p.clovek, '')
  from auth.users u
  left join public.profily p on p.uid = u.id
 where u.email is not null
   and not exists (select 1 from public.povoleni)
on conflict (mail) do nothing;

-- ============================================================
-- BRÁNA
-- ============================================================

create or replace function public.je_nas()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.role() = 'authenticated'
     and exists (
           select 1 from public.povoleni p
            where lower(p.mail) = lower(coalesce(auth.jwt() ->> 'email', ''))
         );
$$;

comment on function public.je_nas() is
  'Přihlášený člověk ze seznamu povolených. Samotné přihlášení nestačí.';

-- ============================================================
-- PŘEKLAD PŘEZDÍVKY NA E-MAIL
-- ============================================================

create or replace function public.mail_pro_prezdivku(prezdivka text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select u.email
    from public.profily p
    join auth.users u on u.id = p.uid
    join public.povoleni v on lower(v.mail) = lower(u.email)
   where lower(p.clovek) = lower(btrim(prezdivka))
   limit 1;
$$;

comment on function public.mail_pro_prezdivku(text) is
  'Přezdívka na e-mail pro přihlašovací obrazovku. Viz slabina v hlavičce migrace.';

revoke all on function public.mail_pro_prezdivku(text) from public;
grant execute on function public.mail_pro_prezdivku(text) to anon, authenticated;

-- ============================================================
-- PROFIL PRO NOVÝ ÚČET
--
-- profily.clovek je unique, takže se sráží dva lidé se stejnou přezdívkou.
-- Řeší se přidáním čísla, ne pádem registrace: spadlá registrace by člověku
-- řekla jen "něco se nepovedlo" a nikdo by neuhodl proč.
-- ============================================================

create or replace function public.zaloz_profil()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  zaklad text;
  volne  text;
  i      int := 1;
begin
  zaklad := lower(btrim(coalesce(
    nullif(new.raw_user_meta_data ->> 'clovek', ''),
    split_part(coalesce(new.email, 'clovek'), '@', 1)
  )));
  zaklad := regexp_replace(zaklad, '[^a-z0-9]+', '', 'g');
  if zaklad = '' then zaklad := 'clovek'; end if;

  volne := zaklad;
  while exists (select 1 from public.profily where clovek = volne) loop
    i := i + 1;
    volne := zaklad || i::text;
  end loop;

  insert into public.profily (uid, clovek, jmeno)
  values (new.id, volne, coalesce(new.raw_user_meta_data ->> 'jmeno', ''))
  on conflict (uid) do nothing;

  return new;
end;
$$;

drop trigger if exists novy_ucet on auth.users;
create trigger novy_ucet
  after insert on auth.users
  for each row execute function public.zaloz_profil();

-- ============================================================
-- ZKOUŠKA, KTERÁ ZA TÍMHLE SOUBOREM STOJÍ
--
-- Spuštěno proti skutečnému PostgreSQL 16.13 s napodobeninou schématu
-- auth (tabulka users, funkce role, jwt a uid), ne přečteno očima.
-- Naměřeno:
--
--   migrace 0001 i 0002 projdou dvakrát po sobě, druhý průchod nemění nic
--   prázdný seznam povolených      brána zavřená úplně všem
--   David na seznamu               čte 1 řádek, zápis projde
--   cizí registrovaný, není na něm čte 0 řádků, zápis vrací
--                                  "new row violates row-level security policy"
--   nepřihlášený                   čte 0 řádků
--   e-mail velkými písmeny         brána ho pozná, porovnává se přes lower()
--   mail_pro_prezdivku('  DaViD ') vrátí david@dsak.tech, ořízne a snese velikost
--   mail_pro_prezdivku('cizi')     vrátí prázdno, protože není na seznamu
--   mail_pro_prezdivku('nikdo')    vrátí prázdno
--
-- Napodobenina není Supabase a nedokazuje všechno: chování GoTrue při
-- registraci, potvrzovací maily a skutečné nároky v tokenu se takhle
-- ověřit nedají. Dokazuje ale to podstatné, tedy že tabulky, funkce
-- a politiky dělají to, co se o nich tvrdí.
-- ============================================================
