begin;
create or replace function public.debug_net_recent()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
  return jsonb_build_object(
    'responses', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', x.id, 'status', x.status_code, 'error', left(coalesce(x.error_msg,''),90),
      'timed_out', x.timed_out, 'created', x.created,
      'body', left(coalesce(x.content,''),150)) order by x.created desc), '[]'::jsonb)
      from (select * from net._http_response order by created desc limit 6) x)
  );
exception when others then
  return jsonb_build_object('error', sqlerrm);
end;
$$;
revoke all on function public.debug_net_recent() from public,anon;
grant execute on function public.debug_net_recent() to service_role;
commit;
