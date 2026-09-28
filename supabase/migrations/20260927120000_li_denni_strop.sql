-- ============================================================
-- Papayai, migrace: denni a tydenni strop, ktere v zive databazi chybi.
--
-- POZOR, TATO MIGRACE MA PREDNOST PRED `20260923165603` A
-- `20260923185022`. Tyhle dve resi stejnou vec jinak:
--
--   20260923165603  Pozvanky DRZI pracovni dobu, schvalene zpravy
--                   mujou kdykoliv. Podminka v `li_remaining_budget`:
--                   `action_kind = 'invite' and not li_within_working_hours()`.
--   20260923185022  Stejne, pro automaticke pozvanky.
--   20260927120000  ZADNA casova brana, a misto toho denni a tydenni
--                   strop: 14 a 100.
--
-- Rozhodnuto nasledovne. Dne 23. zari bylo v planu, aby pozvanky chodily
-- jen v pracovni dobe. O pet dnu pozdeji bylo rozhodnuto opacne: posilat
-- ma byt 24 hodin denne, vcetne vikendu, a rozlozene po dnech. Tato
-- migrace to je to rozhodnuti, a ma pozdejsi cas razeni nez ty dvě, takze
-- pri prehrani vsech migraci od zacatku vyhraje. VZDEL SE OD ZIVE
-- DATABAZE: ta ma od 27. zari tuhle verzi, coz je zmereno.
--
-- PROTO KDYBY NEKDO PUSTIL ZNOVU TY ZARIJOVE: prepsal by tuhle verzi,
-- vratil by casovou branu pozvankam a zahodil denni stropy. Kdyz se to
-- stane, spust znovu TUTU migraci.
--
-- CO BYLO ZIVOTE. `li_remaining_budget` v databaze vedela JEDINOU vec:
-- `weekly_invite_cap` po rovnicovych sedmi dnech, ktery tam byl 80,
-- ne 100. Dalsi tri veci chybely:
--
--   1. denni strop neznamy
--   2. rampup neznamy
--   3. cast `or not public.li_within_working_hours()` z `li_begin_job`
--
-- Vysledek byl tento: pomohl vzal z fronty 78 pozvanek a poslal je za
-- dvě a půl hodiny, protoze `rozpocet.js` ma prodlevu 40 az 180
-- sekund. Pak sest dnu ticho. Pak zase. To neni rozlozeni pres tyden,
-- to je davka v pondeli rano. Strop 80 byl jedina prekazka a nechala
-- vsechno projit.
--
-- CO JE TED. Dva stropy, oba pri spustu mista pred kliknutim:
--
--   denne   14 pozvanek, 14 zprav
--   tydne   100 pozvanek, 100 zprav   (kluzavych sedm dni)
--
-- 14 x 7 je 98, takze tydenni ma rezervu dva a denni se neprepise.
-- Ktery z dvoch je mensi, ten vyhrani; kdyz je rovno, kratka
-- podminka jede dal.
--
-- Casova brana: ZAMYSLENE NENI. Posilat ma byt 24 hodin denne, vcetne
-- vikendu. Proto se `li_within_working_hours` v této funkci NECHAZI.
-- Funkce zustava v databazi, protoze na ni odkazuje starý trigger, ale
-- nikdo ji nevola a nema ji volat. Vysvetleni, aby to nezbylo past:
-- viz comment na konci.
--
-- POZOR NA JEDNU VEC. Migrace `20260919150000_li_single_outreach_limit`
-- v repu NIKDY NEBELA SPUSTENA, takze `weekly_invite_cap` v databazi
-- byl 80 misto 100. Tato migrace to spravuje. Aby se to neopakovalo,
-- je zde `weekly_invite_cap` zapsany explicitne.
--
-- DRUHODRUHA POZNAMKA. Sto za tyden je zverejnene cislo pro POZVANKY.
-- Zpravy ma LinkedIn vlastni, vyssi a nepublikovany limit. Tady se
-- prosim 100 za tyden na zpravy bere jako VLASTNI pravidlo, ktere je
-- prisnejsi, nez LinkedIn vyzaduje. Kdyz to melo byt jen na pozvanek,
-- zmen `weekly_message_cap` na vetsi cislo.
-- ============================================================

begin;

create or replace function public.li_remaining_budget(account_key text, action_kind text)
returns integer language plpgsql stable security definer set search_path=pg_catalog as $$
declare
  today date := (now() at time zone 'Europe/Prague')::date;
  day_used integer;
  week_used integer;
  day_cap integer;
  week_cap integer;
begin
  if public.je_nas() is not true or action_kind not in ('invite','message')
     or not exists (
       select 1 from public.li_accounts
        where id = account_key and active and not smazano
     ) then return 0; end if;

  if action_kind = 'invite' then
    day_cap  := greatest(0, public.li_setting_int('daily_invite_limit',14));
    week_cap := greatest(0, public.li_setting_int('weekly_invite_cap',100));
  else
    day_cap  := greatest(0, public.li_setting_int('daily_message_limit',14));
    week_cap := greatest(0, public.li_setting_int('weekly_message_cap',100));
  end if;

  -- Dvakrat pocitame, a schvalne takhle: z `li_actions` jen hotove
  -- zaznamy, z `li_jobs` jen to, co se uz odstartovalo a neni dohledne
  -- jako hotove nebo vyhozene. Taky nejde o dvojnasob: hotova prace ma
  -- v obou, a ta se pocita jen jednou, protože z `li_jobs` padne ven.
  -- Rozhodujici sloupec je `dispatch_started_at`, ne `started_at`:
  -- rozbehnuta uloha bez rezervace nikdy nic neposlala.
  select count(*) filter (where used_day = today),
         count(*) filter (where used_day > today - 7)
    into day_used, week_used
  from (
    select (dispatch_started_at at time zone 'Europe/Prague')::date as used_day
      from public.li_jobs
     where account = account_key
       and kind = action_kind
       and dispatch_started_at is not null
       and dispatch_outcome is distinct from 'done'
       and dispatch_outcome is distinct from 'failed'
       and dispatch_outcome is distinct from 'cancelled'
    union all
    select day from public.li_actions
     where account = account_key and kind = action_kind and not dry_run
  ) uses;

  return greatest(0, least(day_cap - day_used, week_cap - week_used));
end;
$$;

revoke all on function public.li_remaining_budget(text,text) from public,anon;
grant execute on function public.li_remaining_budget(text,text) to authenticated;

-- 14 denne, 100 tydenne. `daily_invite_hard_max` jde taky dolu, aby
-- starsi verze funkce, kdyby ji nekdo nekdy obnovil, nemohla pustit
-- vic, nez 14.
--
-- `rampup_week_limits` se tady nastavuje na `[14,14,14,14]` schvalne.
-- Ziva funkce ho necete, ale verze v `20260919120000` ano. Kdyby se
-- kdykoli pouzila, vyslo by z ni 14, ne 5 a ne 20. Probihaji ruzne
-- verze ted bere stejne cislo.
insert into public.li_settings(key,value,note) values
  ('daily_invite_limit','14','Pozvanek za den na ucet. Rozdavani, ne razeni.'),
  ('daily_invite_hard_max','14','Tvrdy strop dnesniho pozvanek, pres nej databaze nikoho nepusti.'),
  ('daily_message_limit','14','Zprav za den na ucet.'),
  ('weekly_invite_cap','100','Pozvanek za kluzavych sedm dni na ucet. Zverejnene cislo LinkedInu.'),
  ('weekly_message_cap','100','Zprav za kluzavych sedm dni na ucet. Vlastni prisnejsi pravidlo, LinkedIn takhle nerozkladuje.'),
  ('rampup_week_limits','[14,14,14,14]'::jsonb,
   'Uz nerozjezd, ale plny denni strop po vsechny tyden. Cte ho jen starsi verze li_remaining_budget, aby rozjezd nerozjel.')
on conflict(key) do update set value = excluded.value, note = excluded.note;

-- Trigger `li_actions_hours_guard` porad zustava, ale uz nic nehlida.
-- Jeho funkce ma v sobe komentar, ze "working hours are checked
-- atomically by li_begin_job", coz zive `li_begin_job` NEDELA. Kdyby
-- tenhle komentar zustal, priste migrace by to spravedlive opravila a
-- posilani by se zarazilo, aniz by nikdo nevedel proc.
create or replace function public.li_enforce_working_hours()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  -- ZADNE OMEZENI PRACOVNI DOBY. Zamerne: posilat 24/7, vcetne vikendu.
  -- Dlouhy cas tahle funkce nevolal nic, coz je dnes spravedlivo.
  -- Raz denne a sto pozvanek resi `li_remaining_budget`, ktery bezi
  -- bezprostredne pred kliknutim v `li_begin_job`.
  return new;
end;
$$;

comment on function public.li_remaining_budget(text,text) is
  'Remaining sends for one account. Daily and rolling seven-day cap, Prague calendar dates, checked in li_begin_job immediately before the click. Deliberately does NOT apply a time-of-day gate: sending is 24/7 by decision. Counts confirmed li_actions plus li_jobs that already started dispatch.';

notify pgrst,'reload schema';
commit;
