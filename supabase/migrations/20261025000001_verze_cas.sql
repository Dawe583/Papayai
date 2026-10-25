-- Papayai migration 20261025000001: verze / CAS pro DAT-03.
-- Pridava sloupec verze (celocislo, vychozi 0) na 19 osobnich tabulek.
-- ROZSIRENI POUZE: zadne DROP TABLE ani mazani dat; trigger se pri opakovani nahradi.
-- Spustit je bezpecne opakovane.

begin;

create or replace function public.papayai_zvys_verzi()
returns trigger
language plpgsql
as $$
begin
  new.verze := old.verze + 1;
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['klienti','zakazky','platby','sliby','zapisy',
                           'nabidky','naklady','rozhodnuti','checklisty',
                           'kontakty','aktivity','smlouvy','majetek','ukoly',
                           'cesty','predplatne','objednavky','schuzky','sekvence']
  loop
    execute format(
      'alter table public.%1$I add column if not exists verze integer not null default 0', t);
    execute format('drop trigger if exists papayai_zvys_verzi on public.%1$I', t);
    execute format(
      'create trigger papayai_zvys_verzi before update on public.%1$I
       for each row execute function public.papayai_zvys_verzi()', t);
    execute format(
      'comment on column public.%1$I.verze is ''CAS verze pro DAT-03: trigger zvysuje verzi pri kazdem UPDATE, vcetne starsich klientu; klient posila ocekavanou verzi a neshoda vyvola konflikt kod=konflikt.''', t);
  end loop;
end $$;

commit;
