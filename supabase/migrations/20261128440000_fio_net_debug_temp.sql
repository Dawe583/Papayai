begin;
create or replace function public.fio_debug_net_state()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
declare result jsonb;
begin
  select jsonb_build_object(
    'responses', coalesce((select jsonb_agg(jsonb_build_object(
      'id', x.id, 'status', x.status_code, 'error', left(coalesce(x.error_msg,''),90),
      'timed_out', x.timed_out, 'age_s', extract(epoch from now()-x.created)::int,
      'body', left(coalesce(x.content,''),200)) order by x.created desc)
      from (select * from net._http_response order by created desc limit 4) x), '[]'::jsonb),
    'platby_count', (select count(*) from public.platby where data->>'importSource' = 'fio-api')
  ) into result;
  return result;
exception when others then
  return jsonb_build_object('error', sqlerrm);
end;
$$;
revoke all on function public.fio_debug_net_state() from public,anon;
grant execute on function public.fio_debug_net_state() to service_role;
commit;
