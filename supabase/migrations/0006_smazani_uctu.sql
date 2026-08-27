-- ============================================================
-- Papayai, migrace 6: člověk si smaže vlastní účet bez servisního klíče.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vložit celý tenhle soubor a spustit.
-- Skript je IDEMPOTENTNÍ stejně jako 0001 az 0005: funkce je "create or
-- replace", práva se nejdřív odeberou a pak přidělí, takže druhý průchod
-- skončí ve stejném stavu jako první a nic nesmaže.
--
-- PROČ VZNIKÁ
-- Guideline 5.1.1(v): appka, která umí účet založit, musí umět účet
-- i smazat. Je to položka B6 z docs/29-appstore.md a blokátor review,
-- ne kosmetika. Appka svou půlku UŽ MÁ HOTOVOU: preview/ucet.js:665
-- volá POST /rest/v1/rpc/smaz_ucet BEZ ARGUMENTŮ a podle odpovědi řekne
-- člověku jedno ze dvou slov, 'smazano' nebo 'zadost'.
--
-- NAMĚŘENO 27. srpna nad databází: všechna tři jména funkce, na která
-- se appka ptala (smaz_ucet, smaz_muj_ucet, zadost_o_smazani), vrátila
-- 404 s kódem PGRST202 "Could not find the function". Naměřeno dnes nad
-- repozitářem: v supabase/migrations je slovo smaz_ucet nulakrát, tedy
-- funkce nechybí jen na serveru, chybí i ve schématu. Dokud tenhle
-- soubor neproběhne, vrací appka poctivě 'zadost' a člověk musí psát
-- mail. Po něm začne být mazání skutečné BEZ JEDINÉ ZMĚNY V APPCE.
--
-- PROČ FUNKCE A NE PŘÍMÉ VOLÁNÍ Z APPKY
-- Účet umí smazat DELETE /auth/v1/admin/users/{id} a ta cesta chce
-- service_role. Naměřeno 27. srpna zvenku veřejným klíčem: 401
-- no_authorization. Servisní klíč by obešel RLS na všech dvanácti
-- tabulkách a repozitář je veřejný, takže je ta cesta zavřená natrvalo.
-- Funkce se security definer je jediná zbylá: běží s právy vlastníka
-- a koho mazat, pozná z auth.uid(), tedy z tokenu, ne z argumentu.
--
-- BEZ ARGUMENTU, A JE TO SMLOUVA, NE OPOMENUTÍ
-- Kdyby funkce brala uid, byl by to nejnebezpečnější endpoint v celé
-- appce: kdokoliv přihlášený by smazal kohokoliv. Argument, který není,
-- se nemá jak podstrčit. Navíc se klíč v těle POSTu páruje na
-- POJMENOVANÝ argument, takže by přejmenování argumentu tiše rozešlo
-- appku a databázi; přesně to stálo jedno měření u mail_pro_prezdivku().
--
-- CO SE MAŽE A CO NE. Datový model appky je TÝMOVÝ, ne osobní: klienti,
-- zakázky, platby ani zápisy nemají sloupec s vlastníkem, patří firmě
-- a čte je každý ze seznamu povolených (viz zámky v 0001). Smazání
-- jednoho účtu je proto NESMÍ odnést, jinak by odchod jednoho člověka
-- smazal firmě knihy. Odchází právě tohle:
--
--   auth.users        řádek účtu, tedy e-mail a heslo
--   public.profily    kaskádou, uid má "on delete cascade" (0001:87)
--   auth.sessions     kaskádou uvnitř schématu auth, tedy odhlášení
--                     na všech přístrojích, ne jen na tomhle
--   public.povoleni   řádek se stejnou adresou
--
-- POVOLENI SE MAŽE SCHVÁLNĚ. Appka slibuje v mazaniUctu() jako první
-- položku "záznam účtu na serveru, tedy e-mail a heslo". Kdyby táž
-- adresa zůstala ležet v seznamu povolených, byl by ten slib nepravdivý:
-- e-mail by ze serveru nezmizel, jen by se přestěhoval o tabulku vedle.
-- Registrace je vypnutá (disable_signup), takže se tím nikomu nezavírají
-- dveře, které by si sám otevřel. Zpátky na seznam ho přidá David
-- v dashboardu, stejně jako každou jinou adresu.
--
-- CO TAHLE MIGRACE NEDĚLÁ: nemaže workspace ani firemní knihy, nemaže
-- řádky, které mají v textovém sloupci kdo přezdívku odcházejícího
-- (zakázka po odchodu člověka zůstává zakázkou firmy), a nezakládá
-- žádnou úlohu, která by cokoliv promazávala po čase.
-- ============================================================

-- ============================================================
-- SMAZÁNÍ VLASTNÍHO ÚČTU
--
-- Vyhazuje výjimku vždycky, když se nepovedlo. Je to ZÁVAZNÉ, ne otázka
-- vkusu: appka bere každou 2xx odpověď jako potvrzené smazání a v tu
-- chvíli maže trezor v přístroji (preview/ucet.js, smazUcet). Funkce,
-- která při nezdaru vrátí void a mlčí, by tedy člověku vzala přihlášení
-- a nechala mu účet stát. Výjimka z plpgsql přijde do PostgREST jako
-- 4xx nebo 5xx a appka na ni odpoví žádostí, ne lží.
-- ============================================================

create or replace function public.smaz_ucet()
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  kdo     uuid := auth.uid();
  adresa  text;
begin
  -- Nepřihlášený sem nemá co volat. auth.uid() je null i u anonymního
  -- klíče, takže tohle je zároveň jediná potřebná kontrola práv:
  -- token nese uid a jiné uid než své vlastní do funkce nikdo nedostane.
  if kdo is null then
    raise exception 'Smazat jde jedině účet, do kterého jsi přihlášený.'
      using errcode = '28000';
  end if;

  -- Adresa se čte z auth.users, ne z tokenu. Token může být hodinu
  -- starý (STROP_PLATNOSTI je v appce jeden den) a e-mail se mezitím
  -- mohl změnit; podle staré adresy by v seznamu povolených zůstal
  -- řádek, o kterém by si appka myslela, že ho smazala.
  select lower(u.email) into adresa from auth.users u where u.id = kdo;

  -- Bez vlastního errcode, tedy P0001. Naměřený důvod: PostgREST překládá
  -- třídu 28 na 403 a P0002 na 404, a čtyřistačtyřka má v appce jiný
  -- význam. zkusRpc() ji čte jako "server tuhle funkci nemá" a mlčky
  -- zkusí druhou cestu (preview/ucet.js, komentář u RPC_SMAZANI), takže
  -- by se skutečná chyba schovala za neexistující funkci. P0001 chodí
  -- jako 400 a to appka vypíše jako větu.
  if not found then
    raise exception 'Účet už neexistuje.';
  end if;

  -- Nejdřív seznam, pak účet. Obojí je jedna transakce PostgRESTu,
  -- takže když druhý krok spadne, nezůstane člověk bez povolení
  -- s účtem, do kterého se přihlásí a nic neuvidí.
  if adresa is not null then
    delete from public.povoleni where lower(mail) = adresa;
  end if;

  -- Tenhle jediný řádek je celé mazání. Profil odejde kaskádou z 0001,
  -- relace kaskádou uvnitř schématu auth.
  delete from auth.users where id = kdo;
end;
$$;

comment on function public.smaz_ucet() is
  'Smaže účet volajícího podle auth.uid(). Guideline 5.1.1(v), volá se bez argumentů z preview/ucet.js.';

-- ============================================================
-- PRÁVA
--
-- Odebrat od public a anon PŘÍMO, ne spoléhat na to, že je nemají:
-- nová funkce dostává execute pro public automaticky. Anonymnímu
-- klíči by k ničemu nebyla (auth.uid() je u něj null a funkce hned
-- vyhodí výjimku), ale nechat otevřenou cestu, která se jen uvnitř
-- brání, je horší než ji zavřít. Týž postup jako u
-- dalsi_cislo_faktury() v 0003.
-- ============================================================

revoke all on function public.smaz_ucet() from public;
revoke all on function public.smaz_ucet() from anon;
grant execute on function public.smaz_ucet() to authenticated;

-- ============================================================
-- ZKOUŠKA, KTERÁ ZA TÍMHLE SOUBOREM STOJÍ
--
-- SPUŠTĚNO, ale ne proti živému projektu: 27. srpna nad dočasným
-- clusterem PostgreSQL 16.13 na stroji, kde tenhle repozitář vzniká.
-- Cluster dostal náhradní schéma auth (tabulky users a sessions
-- s kaskádou a funkce auth.uid() čtená z proměnné sezení) a tři tabulky
-- z migrací 0001 a 0002: profily s kaskádou, povoleni a zakazky.
-- Naměřeno, pět čísel:
--
--   1. soubor projde bez chyby a funkce vznikne
--   2. volání BEZ přihlášení vyhodí výjimku, tedy 2xx nepřijde a appka
--      nemá jak si myslet, že se smazalo (naměřeno: ERROR "Smazat jde
--      jedině účet, do kterého jsi přihlášený.")
--   3. volání S přihlášením smaže čtyři řádky a nechá jeden: users,
--      profily, povoleni a sessions spadly z 1 na 0, zakazky zůstaly
--      na 1. Adresa v seznamu povolených byla schválně psaná jinou
--      velikostí písmen (Max@ proti max@) a smazala se, tedy lower()
--      na obou stranách drží.
--   4. druhé volání týmž tokenem vyhodí "Účet už neexistuje.", ne 2xx
--   5. druhý běh celého souboru projde znovu a nic nerozbije, tedy
--      idempotence je změřená, ne slíbená. Práva po obou bězích:
--      EXECUTE má vlastník a authenticated, anon ani PUBLIC nic.
--
-- CO SE PŘESTO NETVRDÍ: že to proběhlo na živém projektu (DDL chce
-- osobní token sbp_, ten je admin k celému účtu a do veřejného
-- repozitáře nepatří), a že kaskáda ve SKUTEČNÉM schématu auth od
-- Supabase odnese úplně všechno, co si tam Supabase u účtu vede.
-- Náhradní schéma má jen dvě tabulky, to pravé jich má víc.
--
-- JAK SE TO OVĚŘÍ PO SPUŠTĚNÍ, na demo účtu z B3, ne na svém:
--
--   1. nepřihlášený POST /rest/v1/rpc/smaz_ucet vrátí chybu, ne 2xx.
--      Dnes vrací 404 PGRST202, po téhle migraci má vrátit 401 nebo
--      403 z chybějícího práva execute pro anon.
--   2. přihlášený POST /rest/v1/rpc/smaz_ucet vrátí 204 a hned nato
--      se týmž heslem nejde přihlásit.
--   3. select count(*) from public.profily where uid = '<uid>' vrátí 0
--      a select count(*) from public.povoleni where mail = '<mail>'
--      taky 0.
--   4. select count(*) from public.zakazky se NESMÍ změnit. Knihy
--      firmy odchodem jednoho člověka nemizí.
-- ============================================================
