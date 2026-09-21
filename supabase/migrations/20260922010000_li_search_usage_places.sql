-- Papayai migration: allow Places usage rows in the shared search budget.
-- lihunt/kontrola.js and lihunt/zapis.js already account for this source.
-- Re-running this file is safe.

begin;

alter table public.li_search_usage
  drop constraint if exists li_search_usage_source_check;

alter table public.li_search_usage
  add constraint li_search_usage_source_check
  check (source in ('linkedin', 'serper', 'places'));

commit;
