-- ============================================================
-- Papayai, migrace 19: atomicke brani uloh pro pomocnika.
--
-- Dva pomocnici (nebo pomocnik a clovek pres rucni davku) si nesmeji
-- vzit tutéz ulohu. Podminka status = pending primo v zapisu umoznuje
-- zavod: oba prectou pending a oba zapisi running. Tahle funkce bere
-- ulohu jednim atomickym krokem (SELECT ... FOR UPDATE SKIP LOCKED),
-- takze druhy dostane dalsi ulohu, ne tutéz.
--
-- RUCNI BRZDA JE SOUCASTI BRANI, NE KONTROLY VEDLE. Kdyz je v
-- li_settings autopilot_stop = true, funkce vrati prazdno, i kdyby
-- fronta praskala. Pomocnik nemusi na brzdu myslet, databaze ho
-- nepusti dal. Stejne tak neaktivni ucet nedostane nic.
--
-- KDO SME VOLAT. Funkce je security definer (obchazi RLS), takze si
-- pravo kontroluje sama: bez prihlaseneho clena tymu (je_nas())
-- vrati prazdno. Tajny klic ji volat muze, ten RLS obchazi vzdycky.
--
-- Spustit po 0018_li_prepinace.sql. Jde pustit opakovane
-- (create or replace, zadny stav se nedrzi ve funkci).
-- ============================================================

create or replace function public.li_claim_job(account_key text)
returns setof public.li_jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  stopnuto boolean;
  aktivni  boolean;
  vybrano  text;
begin
  -- Jen tym. Anonymni volani vrati prazdno, ne chybu: pomocnik, ktery
  -- se jeste neprihlasil, ma cekat, ne padat.
  if not public.je_nas() then
    return;
  end if;

  -- Rucni brzda pres vsechno.
  select coalesce((select (value #>> '{}')::boolean from public.li_settings
                   where key = 'autopilot_stop'), false)
    into stopnuto;
  if stopnuto then
    return;
  end if;

  -- Neaktivni ucet nedostane nic.
  select coalesce((select active from public.li_accounts where id = account_key), false)
    into aktivni;
  if not aktivni then
    return;
  end if;

  -- Nejstarsi cekajici uloha uctu, preskoc zamcene (bere je druhy
  -- pomocnik). Poradi je zamerne fifo: fronta se ma vyprazdnit
  -- poporadku, ne vybirat rozinky.
  select id into vybrano
  from public.li_jobs
  where account = account_key
    and status = 'pending'
  order by created_at asc
  limit 1
  for update skip locked;

  if vybrano is null then
    return;
  end if;

  update public.li_jobs
  set status = 'running',
      attempts = attempts + 1,
      started_at = now()
  where id = vybrano;

  return query
  select *
  from public.li_jobs
  where id = vybrano;
end;
$$;

comment on function public.li_claim_job(text) is
  'Atomicke brani ulohy pro pomocnika: nejstarsi pending daneho uctu prejde do running. Prazdno pri brzde, neaktivnim uctu, prazdne fronte i bez prihlaseni. Volat s prihlasenym tokenem clena tymu.';


-- ============================================================
-- ZKOUSKA PO SPUSTENI (cteni a jeden zapis zpet, zadna veda):
--
--   1. select * from public.li_claim_job('neexistujici');
--      Vrati prazdno (neaktivni ucet), ne chybu.
--   2. Dvakrat za sebou tutéz ulohu nevezme ani paralelni volani:
--      druhe vrati dalsi ulohu nebo prazdno.
--   3. update li_settings set value = 'true' where key =
--      'autopilot_stop'; pak vrati prazdno i plna fronta.
--      Po zkousce vratit zpet na false.
-- ============================================================
