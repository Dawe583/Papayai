-- ============================================================
-- Papayai, migrace 9: BUSINESS vlna, ciselne rady a rezim DPH.
--
-- JAK TO SPUSTIT
-- Supabase dashboard, SQL Editor, vlozit cely tenhle soubor a spustit.
-- Skript je IDEMPOTENTNI jako 0001 az 0008: sekvence jsou
-- "create sequence if not exists", funkce "create or replace", prava se
-- nejdriv odeberou a pak prideli, sloupec je "add column if not exists",
-- takze druhy pruchod skonci ve stejnem stavu jako prvni.
--
-- PROC VZNIKA
-- Faktury uz radu v databazi maji (sekvence cislo_faktury a funkce
-- dalsi_cislo_faktury z migrace 0003). Zalohove faktury a objednavky
-- dostavaji tady kazda vlastni sekvenci a vlastni funkci, aby tri rady
-- bezely vedle sebe a nikdy se nesrazily: duplicita je ucetni problem,
-- ne technicky detail. Navic pribyde sloupec dphPlatce do firemniho
-- radku, tedy prepinac rezimu DPH s dopadem na runway.
--
-- TVAR CISEL
-- Zaloha: ZAL ROK/NNN, napriklad ZAL 2026/003.
-- Objednavka: OBJ ROK/NNN, napriklad OBJ 2026/002.
-- Poradi bezi pres vsechny roky jako u faktur, na Novy rok se nenuluje.
-- ============================================================

create sequence if not exists public.cislo_zalohy start 1;
create sequence if not exists public.cislo_objednavky start 1;

-- Sekvence se posadi nad nejvyssi vydane cislo, ale jedine dopredu:
-- kdyby byla sekvence napred (cislo vydane, radek jeste nezapsany),
-- couvnout by znamenalo vyrobit duplicitu. Druhy pruchod uz nema kam
-- posunout, takze nemeni nic. Totez rozhodnuti jako v migraci 0003.
do $$
declare
  nejvyssi bigint;
  vydane   bigint;
begin
  select coalesce(max(nullif(regexp_replace(split_part(o.cislo, '/', 2), '\D', '', 'g'), '')::bigint), 0)
    into nejvyssi
    from public.objednavky o
   where o.cislo is not null;

  select case when s.is_called then s.last_value else s.last_value - 1 end
    into vydane
    from public.cislo_objednavky s;

  if nejvyssi > vydane then
    perform setval('public.cislo_objednavky', nejvyssi, true);
  end if;
end $$;

-- Zalohove faktury ziji v platbach (druh = 'záloha'), takze vlastni
-- tabulku nemaji a sekvence se nad nic neposazuje: cislo ma predponu
-- ZAL a s radou faktur se nikdy nepotka.
create or replace function public.dalsi_cislo_zalohy()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  poradi bigint;
  cifry  text;
begin
  if not public.je_nas() then
    raise exception 'Cislo zalohy dostane jen prihlaseny clovek ze seznamu povolenych.';
  end if;

  poradi := nextval('public.cislo_zalohy');
  cifry  := poradi::text;
  return 'ZAL ' || to_char(now(), 'YYYY') || '/' || lpad(cifry, greatest(3, length(cifry)), '0');
end;
$$;

comment on function public.dalsi_cislo_zalohy() is
  'Dalsi cislo zalohove faktury ve tvaru ZAL ROK/NNN. Vlastni rada vedle faktur, aby se rady nikdy nesrazily.';

create or replace function public.dalsi_cislo_objednavky()
returns text
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  poradi bigint;
  cifry  text;
begin
  if not public.je_nas() then
    raise exception 'Cislo objednavky dostane jen prihlaseny clovek ze seznamu povolenych.';
  end if;

  poradi := nextval('public.cislo_objednavky');
  cifry  := poradi::text;
  return 'OBJ ' || to_char(now(), 'YYYY') || '/' || lpad(cifry, greatest(3, length(cifry)), '0');
end;
$$;

comment on function public.dalsi_cislo_objednavky() is
  'Dalsi cislo objednavky ve tvaru OBJ ROK/NNN. Poradi bere sekvence cislo_objednavky.';

revoke all on function public.dalsi_cislo_zalohy() from public;
revoke all on function public.dalsi_cislo_zalohy() from anon;
grant execute on function public.dalsi_cislo_zalohy() to authenticated;

revoke all on function public.dalsi_cislo_objednavky() from public;
revoke all on function public.dalsi_cislo_objednavky() from anon;
grant execute on function public.dalsi_cislo_objednavky() to authenticated;

revoke all on sequence public.cislo_zalohy from public;
revoke all on sequence public.cislo_zalohy from anon;
revoke all on sequence public.cislo_zalohy from authenticated;

revoke all on sequence public.cislo_objednavky from public;
revoke all on sequence public.cislo_objednavky from anon;
revoke all on sequence public.cislo_objednavky from authenticated;

-- ============================================================
-- REZIM DPH DO FIREMNIHO RADKU
-- Prepinac s dopadem na runway: platce odvadi 21 procent ze zaplaceneho.
-- Jen pridani sloupce, zbytek radku se nedotkne. Vychozi false, tedy
-- neplatce, protoze platce se musi priznat, ne predpokladat.
-- ============================================================

alter table public.firma add column if not exists dphPlatce boolean not null default false;

comment on column public.firma.dphPlatce is
  'Prepinac rezimu DPH z BUSINESS vlny. Platce odvadi 21 procent ze zaplaceneho a odtok roste s nim.';
