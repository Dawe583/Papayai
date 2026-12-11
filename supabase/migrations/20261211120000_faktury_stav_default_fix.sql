-- faktury.stav default 'open' odporuje enum checku ('paid','unpaid')
-- z 20261128130000. Insert bez explicitniho stav (durable tombstone insert
-- z flushOutbox, rucni create) by skoncil check_violation. Nova faktura je
-- vzdy nezaplacena, default sjednocen na 'unpaid'. Existujici radky se
-- nemeni - zadna data netreba backfillovat, 'open' v datech nikdy nevzniklo
-- (check ho odmitl uz pri insertu).

alter table public.faktury alter column stav set default 'unpaid';
