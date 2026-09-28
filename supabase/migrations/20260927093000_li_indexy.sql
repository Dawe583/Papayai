-- ============================================================
-- Papayai, migrace: indexy pro dotazy, ktere se ptaji kazde minutu.
--
-- V 0015 jsou jen jednosloupcove indexy na li_leads(stage) a
-- li_leads(account). Pomocnik ale neptá na jeden sloupec, ptá se na
-- dvojici account + stage, ridene datem:
--
--   smycka.js   udrzba      account, smazano, stage, last_msg_at
--   smycka.js   prvni zprava account, stage=ACCEPTED, opener_status
--   followup.js             account, stage in (MSG1,MSG2), last_msg_at
--   pozvanky.js             stage=NEW, smazano, account or null
--
-- Bez kompozitniho indexu si to databaze musi vybrat z radku po
-- jednom sloupci a pak filtrovat. Pri stovkách leadu to neni poznat,
-- pri desetkách tisíc ano.
--
-- Index je partial na smazano = false, protoze tohle dotazy vsechny
-- filtruji. RLS index neobchazi: jeste porad plati.
--
-- POZOR: li_leads se po lihunt/src zapisuje z backendu, takze
-- vytvoreni indexu nad tabulkou s vice zapisovateli muze chvili
-- blokovat. Je to bezpecne, jen chvili.
-- ============================================================

begin;

-- Udrzba, follow-up, prvni zprava: vsechny tri filtruji account,
-- pak stage, pak datum posledni zpravy.
create index if not exists li_leads_udrzba_idx
  on public.li_leads (account, stage, last_msg_at desc, id)
  where smazano = false;

-- Planovani pozvanek bere vsechny NEW, ktere nikdo jeste nevzal,
-- se strankou i bez stranky, a chce je v poradi id.
create index if not exists li_leads_plan_idx
  on public.li_leads (id)
  where stage = 'NEW' and smazano = false and linkedin_url is not null;

-- Obrazovka schvaleni: openery, ktere cekaji na klinutí.
create index if not exists li_leads_schvaleni_idx
  on public.li_leads (account, zmeneno desc, id)
  where opener_status = 'draft' and smazano = false;

notify pgrst,'reload schema';
commit;
