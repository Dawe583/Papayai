begin;

-- Fix rekurze: je_clenem() bylo language sql -> planner ho inline-oval do
-- policy expression, security definer kontext se ztratil a politika volala
-- sama sebe (42P17 infinite recursion). plpgsql se nikdy neinlinuje, takze
-- select bezi jako owner funkce (postgres, RLS bypass) a rekurze mizi.
-- Stejny vzor jako vsechny li_* security definer funkce.

create or replace function public.je_clenem()
returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  return exists(select 1 from public.workspace_members m where m.user_id = auth.uid());
end;
$$;

-- je_nas() ma stejny problem - taky sql s selectem nad workspace_members.
create or replace function public.je_nas()
returns boolean language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  return exists(select 1 from public.workspace_members m where m.user_id = auth.uid());
end;
$$;

commit;
