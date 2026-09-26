-- ============================================================
-- Papayai, migrace 20260927010000: vlastnik cilu, ktery potrebuje
-- li_lead_to_job z 20260926200000.
--
-- PROC TOTO JE VLASTNI MIGRACE A NE OPRAVA 20260926180000
--
-- 20260926200000 (li_lead_to_job) overuje tri veci: vlastnictvi
-- schranky pres li_accounts, firmu pres li_companies a CILE pres
-- li_targets.owner_user_id. Treti sloupec spousti, ktery neni, takze
-- funkce v produkci spadne na `column "owner_user_id" does not exist`,
-- i kdyz je v repu a v brane migrace-pg nad 25/25 zelena.
--
-- 20260926180000 (oddeleni dat podle prihlaseneho cloveka) ten sloupec
-- pridava, ale taky prepisuje RLS devatenacti osobnich tabulek na
-- vlastnika. Tyhle radky jsou v produkci jeste neprirazene, takze po jeji
-- nasazeni by nevidel nikdo svuj stary zaznam, dokud nekdo nespusti
-- public.prirad_vlastnika('<mail>'). **Komu radek patri, je lidske
-- rozhodnuti, ne dotaz**, takze ta migrace zustava na lidsky krok a
-- todle resi jen to, co dnes nova funkce potrebuje.
--
-- CO JE MIGRACE ADITIVNI
--
-- Jen sloupec, index, spoustec a jeho funkce na public.li_targets.
-- Nic nepoustavani, nic nemaže, nic neprepisuje a cizi tabulky se
-- nedotyká. Kdyz se pozdeji nasadí 20260926180000, najde sloupec i
-- spoustec uz tam (vsem `if not exists` a `drop trigger if exists`) a
-- neprepise vlastnika, ktery uz neco ma.
--
-- Funkce spoustece ma jine jmeno nez v 20260926180000, aby se obe daly
-- mit vedle sebe a nepritom o sobe nevedely, ktera z nich zacala.
--
-- CILE BEZ VLASTNIKA NEJSOU VIDAJI. Sloupec plni spoustec pred vlozenim
-- z auth.uid(), takze serverovy zapis (Lov, rucni editace) si vlastnika
-- bere sam a klient nic neposila. Uz existujici cile zustavaji bez
-- vlastnika a je to zamer: vlastnik si je v UI navaze, stejne jako
-- schranku pomocnika, a do te doby je cil bez vlastnika v podminkach
-- li_lead_to_job odmitnut (42501), ne vymazany.
-- ============================================================
begin;

alter table public.li_targets
  add column if not exists owner_user_id uuid references auth.users(id) on delete cascade;
create index if not exists li_targets_vlastnik on public.li_targets (owner_user_id);

comment on column public.li_targets.owner_user_id is
  'Vlastnik cilu, auth.users.id. Doplnuje spoustec pred vlozenim z 20260927010000; 20260926180000 pridava stejny sloupec, kdyz jeste neni. Cile bez vlastnika nejsou v podminkach public.li_lead_to_job videt a je to zamer, ne chyba.';

-- Vlastni spoustec misto `dopln_vlastnika()` z 20260926180000, aby tato
-- migrace stala sama o sobe. Telo je stejne, jmeno jine, aby se obe daly
-- mit vedle sebe a nepritom o sobe nevedely, ktera z nich zacala.
create or replace function public.dopln_vlastnika_cile()
returns trigger
language plpgsql
set search_path = pg_catalog
as $$
begin
  if new.owner_user_id is null then
    new.owner_user_id := auth.uid();
  end if;
  return new;
end;
$$;

drop trigger if exists vlastnik_cilu_pred_vlozenim on public.li_targets;
create trigger vlastnik_cilu_pred_vlozenim
  before insert on public.li_targets
  for each row execute function public.dopln_vlastnika_cile();

comment on function public.dopln_vlastnika_cile() is
  'Pred vlozenim doplni owner_user_id = auth.uid(), jen kdyz je sloupec prazdny. Vlastnictvi urcuje databaze, ne klient. Stejne jako public.dopln_vlastnika() z 20260926180000, jen pod jinem, aby tato migrace nestavala spoustec, ktery jeste neni.';

notify pgrst, 'reload schema';
commit;
