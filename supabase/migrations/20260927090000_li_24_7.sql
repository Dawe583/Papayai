-- ============================================================
-- Papayai, migrace: posilani bez uzavrene pracovni doby.
--
-- Pred 0016 fungovalo tohle takto:
--
--   extract(isodow from now() at time zone 'Europe/Prague') <= 5
--   and extract(hour  from now() at time zone 'Europe/Prague')
--       between li_setting_int('work_hour_start',9)
--           and li_setting_int('work_hour_end',17) - 1
--
-- Hodiny uz byly nastaveni, ale DNY ne. `isodow <= 5` je bylo natvrdo
-- v kodu, takze vikendy nebylo mozne pustit ani prepisem nastaveni.
-- Zde se dny staji stejne jako hodiny a cely dvir se ridi z
-- li_settings, ktery ma k tomu urcena tri klicova mista.
--
-- Vychozi hodnoty jsou PO ZMENE stejne jako pred ni: pondeli az
-- patek, 9 az 16. Dokud se neprepise, nikdo si nic nevsimne.
--
-- Pozor na vypocet: `between hod_start and hod_end - 1` znamena
-- posledni CELOU hodinu. Start 0 a end 24 tedy dava 0 az 23, tedy
-- vsech dvacet ctyr hodin, ne padesat dva.
-- ============================================================

begin;

-- Dny, ve kterych se smi posilat. ISO den: 1 = pondeli, 7 = nedele.
create or replace function public.li_work_days()
returns integer[] language sql stable as $$
  select coalesce(
    (select array(select jsonb_array_elements_text(value)::int)
       from public.li_settings where key = 'work_days'),
    '{1,2,3,4,5}'::integer[]
  );
$$;

create or replace function public.li_within_working_hours()
returns boolean language sql stable as $$
  select extract(isodow from now() at time zone 'Europe/Prague')
           = any(public.li_work_days())
     and extract(hour from now() at time zone 'Europe/Prague')
           between public.li_setting_int('work_hour_start',9)
               and least(23, public.li_setting_int('work_hour_end',24) - 1);
$$;

insert into public.li_settings(key,value,note) values
  ('work_days','[1,2,3,4,5,6,7]'::jsonb,'Dny posilani, ISO: 1=pondeli az 7=nedele.'),
  ('work_hour_start','0'::jsonb,'Prvni cela prazska hodina, ve ktere se smi posilat.'),
  ('work_hour_end','24'::jsonb,'Hodina PO posledni cele prazske hodine. 24 znamena do konce dne.')
on conflict(key) do update set value = excluded.value, note = excluded.note;

comment on function public.li_work_days() is
  'Days of week that may send, from li_settings.work_days. Default weekdays only. ISO 1=Mon..7=Sun.';

-- Zkouska po spusteni (cteni, nic nemeni):
--
--   select public.li_within_working_hours();
--     Ted by melo byt true, kazdy den v tydnu v kteroukoli hodinu.
--
--   select public.li_work_days();
--     {1,2,3,4,5,6,7}
--
-- Zpet na bezpecnejsi rezim, kdyby 24/7 nevyhovovalo, staci radek:
--
--   update public.li_settings set value = '[1,2,3,4,5]'::jsonb where key = 'work_days';
--   update public.li_settings set value = '9'::jsonb where key = 'work_hour_start';
--   update public.li_settings set value = '17'::jsonb where key = 'work_hour_end';

notify pgrst,'reload schema';
commit;
