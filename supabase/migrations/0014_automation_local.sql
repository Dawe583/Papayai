-- 0014 automation local. Lokalni fronty pro zero setup, cteni pres RLS, zadny seed ciziho projektu.
create table if not exists automation_leads (
  id text primary key,
  firma text not null default '',
  stav text not null default 'NEW',
  vytvoreno timestamptz not null default now()
);
create table if not exists automation_actions (
  id text primary key,
  druh text not null default 'invite',
  den date not null default current_date,
  ucet text not null default ''
);
create table if not exists automation_accounts (
  id text primary key,
  jmeno text not null default '',
  stav text not null default 'ok'
);
alter table automation_leads enable row level security;
alter table automation_actions enable row level security;
alter table automation_accounts enable row level security;
