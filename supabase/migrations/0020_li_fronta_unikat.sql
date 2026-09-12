-- ============================================================
-- Papayai, migrace 20: unikat fronty napric ucty.
--
-- Puvedni unikat z 0015 drzel (ucet, druh, lead): dva ucty tak mohly
-- pozvat tehoz cloveka. Legitimni duvod pro dve cekajici stejne akce
-- neexistuje (lead patri vzdycky jednomu uctu), takze se unikat
-- zprisnuje na (druh, lead) napric vsemi ucty. Kdo to zkusi, dostane
-- 409 a appka mu to rekne driv (mistni pojistka v 96-lautomation.js).
--
-- Spustit po 0019_li_pomocnik.sql. Jde pustit opakovane.
-- ============================================================

drop index if exists public.li_jobs_pending_unique;

create unique index if not exists li_jobs_pending_unique
  on public.li_jobs (kind, lead_id)
  where status in ('pending','running') and lead_id is not null;


-- ============================================================
-- ZKOUSKA PO SPUSTENI:
--
--   Dva ruzne ucty, stejny lead, stejny druh, oba pending: druhy
--   insert vrati 409. Sync uloha (lead_id null) prochazi vzdycky.
-- ============================================================
