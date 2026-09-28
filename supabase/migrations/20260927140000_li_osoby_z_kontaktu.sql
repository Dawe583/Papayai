-- ============================================================
-- Papayai, migrace: z ridku na firmu udelat ridky na lidi.
--
-- CO JE TED V DATABAZI. Zrcadlo, ktere sem jednou nacinalo data ze
-- systemu `synx`, slozilo JEDEN radek na firmu a jmeno cloveka dalo
-- dovnitr JSONu:
--
--   {"emails":[],"people":[{"name":"...","source":"synx"}],
--    "phones":[],"websites":[],"addresses":[]}
--
-- Schema ale rika, ze radek `li_leads` je OSOBA: ma `full_name`,
-- `title`, `stage`, `opener`. Kod cte prave `full_name` a `title`.
-- Takze tech 502 radku je obraceno: obsahuji data, ale ne tam, kde je
-- kod hleda. Zmereno v zari: 601 jmen, 590 unikatnich, vsechna se
-- dvema slovy, a NENI CO POSLAT, protoze 377 leadu ve stavu NEW a z
-- toho tri s profilem.
--
-- NEMAZEME TY RADKY. Nejsou prazdne, obsahuji 590 jmen, ktera by se
-- smazanim ztracila. Rozsadime je.
--
-- CO SE ZMENI
--   z 502 radku na firmu vznikne az 590+ novych radku, jeden na
--   cloveka, s vyplnenym `full_name` a `linkedin_url` = NULL.
--   Puvodni radky se oznací `smazano = true`, coz je repozitarem
--   pouzivana vlajka: nejde o DELETE, jde o skryti, da se to vratit.
--
-- PROCHAZNOST. Bez ni by pusteni migrace znovu udelalo 590 duplicit.
-- Vypocet id je odvozene ze stareho id a poradi v poli, ne generovane:
--
--   '<puvodni id>-osoba-1', '<puvodni id>-osoba-2', ...
--
-- Takze lze pustit znovu a `on conflict (id) do nothing` nic neposkodi.
--
-- CO MIGRACE NEUMI. Nenajde profil. To je oddelena vec, o ktere jde
-- v `lihunt/beh.js:dohledejProfily`: vyzkum umi profil cist, ale ne
-- ho najit, a hledani po jmenu se spoustelo vyhradne pri objevovani
-- uplne nove firmy. Tato migrace jen udela z jmen schopne leady.
-- ============================================================

begin;

-- 1. Novy radek na kazdeho cloveka z contacts.people.
--
-- `full_name` prazdne je podminka: devet radku uz ma jmeno zapsane
-- spravne a ty se nesmimeji duplikovat. Stejne tak preskakujeme
-- prazdna jmena a nechame `stage` a `variant` z puvodniho radku.
insert into public.li_leads
  (id, company_id, full_name, title, stage, variant, account, opener_status, data)
select
  l.id || '-osoba-' || (ord.n - 1)::text,
  l.company_id,
  btrim(ord.osoba ->> 'name'),
  left(coalesce(ord.osoba ->> 'funkce', ''), 200),
  'NEW',
  l.variant,
  l.account,
  'draft',
  coalesce(l.data, '{}'::jsonb) || jsonb_build_object(
    'osoba_z',   l.id,
    'osoba_jmeno', btrim(ord.osoba ->> 'name')
  )
from public.li_leads l
cross join lateral jsonb_array_elements(
  coalesce(l.data -> 'contacts' -> 'people', '[]'::jsonb)
) with ordinality as ord(osoba, n)
where l.smazano = false
  and btrim(l.full_name) = ''
  and btrim(coalesce(ord.osoba ->> 'name', '')) <> ''
on conflict (id) do nothing;

-- 2. Puvodni radky oznacit za spotrebovane.
--
-- Podminka `data->>'osoba_z' is null` je pojistka: kdyby se neco
-- vlozilo dvakrat, radky z kroku 1 by se takhle nesmazaly, protoze
-- ONO TAG maji.
update public.li_leads
   set smazano = true
 where smazano = false
   and btrim(full_name) = ''
   and (linkedin_url is null or btrim(linkedin_url) = '')
   and (data ->> 'osoba_z') is null
   and jsonb_array_length(coalesce(data -> 'contacts' -> 'people', '[]'::jsonb)) > 0;

notify pgrst,'reload schema';
commit;

-- Zkouska po spusteni (cteni, nic nemeni):
--
--   select count(*) from public.li_leads where smazano = false;
--     Pred 502, ted 502 - devet puvodnich + pocet novych osob.
--
--   select count(*) from public.li_leads
--    where smazano = false and full_name <> '' and linkedin_url is null;
--     Kolik lidi se ma vyhledat. Tohle je cislo, podle ktereho poznas,
--     ze hledani bezi.
--
--   select count(distinct full_name) from public.li_leads
--    where smazano = false and full_name <> '';
--     Unikatnich jmen. Melo by vyjit kolem 590.
--
-- Vraceni, kdyby to bylo potreba: smazane radky se daji odhalit, maji
-- puvodni `data.contacts`, a nesou `data.osoba_z`? ne, ten maji jen
-- nove. Takze obnoveni je:
--
--   update public.li_leads set smazano = false
--    where smazano = true
--      and (data ->> 'osoba_z') is null
--      and jsonb_array_length(coalesce(data -> 'contacts' -> 'people','[]'::jsonb)) > 0;
--
-- Tim se vraceji radky na firmy ZPET, ale nove radky na osoby zustanou.
-- Ty se uklidi smazanim presne podle `osoba_z`:
--
--   delete from public.li_leads where data ->> 'osoba_z' is not null;
