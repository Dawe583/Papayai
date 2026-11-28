-- Papayai migration 20261128130000: enum CHECK constraints (review db low).
-- workspace_clen.role a faktury.stav jsou enum-like sloupce bez kontroly.
-- faktury.stav je dvoustavovy paid/unpaid - sync mapping nezname stavy
-- konzervativne preklada na unpaid, takze databazovy enum kryje realna data.
-- ROZSIRENI POUZE: not valid + validate = neblokuje inserty behem migrace.

begin;

alter table public.workspace_clen drop constraint if exists workspace_clen_role_check;
alter table public.workspace_clen add constraint workspace_clen_role_check
  check (role in ('owner','member')) not valid;
alter table public.workspace_clen validate constraint workspace_clen_role_check;

comment on column public.workspace_clen.role is
  'owner = plna sprava workspace, member = zakladni clenstvi. Enum drzen CHECK constraintem.';

alter table public.faktury drop constraint if exists faktury_stav_check;
alter table public.faktury add constraint faktury_stav_check
  check (stav in ('paid','unpaid')) not valid;
alter table public.faktury validate constraint faktury_stav_check;

comment on column public.faktury.stav is
  'Dvoustavovy stav: paid nebo unpaid. Sync klient nezname hodnoty mapuje konzervativne na unpaid.';

commit;
