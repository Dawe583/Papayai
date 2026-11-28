begin;
create or replace function public.debug_cron_state()
returns jsonb language plpgsql stable security definer set search_path=pg_catalog as $$
begin
 return jsonb_build_object(
  'cron_jobs', (select jsonb_agg(jsonb_build_object('jobname',jobname,'schedule',schedule,'active',active)) from cron.job),
  'recent_runs', (select jsonb_agg(jsonb_build_object('jobname',j.jobname,'status',d.status,'return',left(coalesce(d.return_message,''),80),'start',d.start_time) order by d.start_time desc)
    from cron.job_run_details d join cron.job j on j.jobid=d.jobid
    where d.start_time > now() - interval '3 hours' limit 8)
 );
end;
$$;
revoke all on function public.debug_cron_state() from public,anon;
grant execute on function public.debug_cron_state() to service_role;
commit;
