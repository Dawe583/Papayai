-- ============================================================
-- Papayai, migrace 18: prepinace autonomie LinkedIn automatizace.
--
-- Tri nezavisle prepinace, kazdy zvlast: hledani leadu, posilani
-- pozvanek, posilani zprav. Vsechny defaultne VYPNUTE: zapina je clovek
-- v appce (prehled Automation, bok Autopilot), nikdy migrace ani kod.
-- Ctvrty klic je rucni brzda pres vsechno: kdyz je stop zapnuty,
-- pomocnik neodesle nic, ani rucne zarazene ulohy.
--
-- Seed se vklada jen kdyz chybi ("on conflict do nothing"), rucne
-- zmenene hodnoty druhy pruchod neprepise. Tabulka li_settings stoji
-- od migrace 0015, RLS od 0017; tenhle soubor nepridava tabulky ani
-- politiky, jen radky.
--
-- Spustit po 0017_li_rls.sql. Jde pustit opakovane.
-- ============================================================

insert into public.li_settings (key, value, note) values
  ('autopilot_hunt',    'false', 'hledani leadu bezi samo, tydenni beh'),
  ('autopilot_invite',  'false', 'pozvanky si pomocnik bere sam do stropu'),
  ('autopilot_message', 'false', 'zpravy po prijeti a follow-upy bez klikani'),
  ('autopilot_stop',    'false', 'rucni brzda: true znamena, ze se neodesila nic')
on conflict (key) do nothing;


-- ============================================================
-- ZKOUSKA PO SPUSTENI:
--
--   select key, value from public.li_settings
--     where key like 'autopilot%';
--   Vrati ctyri radky, vsechny false. Rucne prepnuty klic druhy
--   pruchod neprepise.
-- ============================================================
