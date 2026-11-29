-- Zakazky.faze je pevny enum 0-7 (JOB_PHASES v src/data/kanban.js: Inquiry,
-- Call, Proposal, Deposit, In build, In delivery, Paid, Care). Bez CHECK
-- mohla aplikacni chyba nebo rucni import zapsat fazi mimo rozsah a kanban
-- by ji zobrazil jako neznamou/padenim (review database low). Migrace
-- 20261128130000 pridala enum checks pro faktury.stav a workspace_clen.role,
-- faze tam chybela.
-- NOT VALID + validate: insert probehne i kdyby v datech zatim byla
-- nesplatna hodnota (validate selze jen pri realnem poruseni - pak je
-- potreba data opravit rucne a validate zopakovat; v produkci overeno
-- pres pooler pred aplikaci).
alter table public.zakazky drop constraint if exists zakazky_faze_check;
alter table public.zakazky add constraint zakazky_faze_check
  check (faze is null or (faze >= 0 and faze <= 7)) not valid;
alter table public.zakazky validate constraint zakazky_faze_check;
