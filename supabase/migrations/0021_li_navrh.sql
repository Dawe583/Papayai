-- ============================================================
-- Papayai, migrace 21: navrhovy stav fronty pro rucni bránu Odeslat.
--
-- Clovek zkontroluje kazdou zpravu a teprve pak klikne Odeslat.
-- Fronta proto rozlisuje NAVRH (napsano, ceka na oko a na klik)
-- a PENDING (odklepnuto, smi to vzit pomocnik). Pomocnik bere jen
-- pending (li_claim_job se nemeni), autopilot si zaklada rovnou
-- pending (jeho rozhodnuti je to schvaleni).
--
-- Unikat drzi i navrhy: stejna (druh, lead) nesmi cekat dvakrat ani
-- jako navrh, ani jako kombinace navrh a pending. Stary unikat z 0020
-- se nahrazuje sirsim.
--
-- Spustit po 0020_li_fronta_unikat.sql. Jde pustit opakovane.
-- ============================================================

alter table public.li_jobs drop constraint if exists li_jobs_status_check;
alter table public.li_jobs add constraint li_jobs_status_check
  check (status in ('navrh','pending','running','done','failed','cancelled'));

comment on column public.li_jobs.status is
  'navrh = napsano, ceka na klik Odeslat. pending = odklepnuto, bere pomocnik. running, done, failed, cancelled beze zmeny.';

drop index if exists public.li_jobs_pending_unique;

create unique index if not exists li_jobs_pending_unique
  on public.li_jobs (kind, lead_id)
  where status in ('navrh','pending','running') and lead_id is not null;


-- ============================================================
-- ZKOUSKA PO SPUSTENI:
--
--   Dvakrat stejny (druh, lead) jako navrh: druhy insert vrati 409.
--   Navrh a pending tehoz: taky 409. Sync uloha (lead_id null) projde.
-- ============================================================
