begin;

create or replace function public.li_nvidia_exchange(request_body jsonb, request_id bigint default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare
  key_value text;
  queued_id bigint;
  result net._http_response;
begin
  if request_id is null then
    if request_body is null or jsonb_typeof(request_body)<>'object'
      or request_body->>'model'<>'z-ai/glm-5.3-flash'
      or request_body->>'reasoning_effort'<>'low'
      or jsonb_typeof(request_body->'messages')<>'array'
      or jsonb_array_length(request_body->'messages') not between 2 and 3
      or octet_length(request_body::text)>65536
    then raise exception 'Invalid model request.'; end if;
    select decrypted_secret into key_value from vault.decrypted_secrets
      where name='papayai_li_PAPAYAI_NVIDIA_KEY';
    if key_value is null then raise exception 'NVIDIA backend key is missing.'; end if;
    select net.http_post(
      url:='https://integrate.api.nvidia.com/v1/chat/completions',
      headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||key_value),
      body:=request_body||jsonb_build_object('stream',false),
      timeout_milliseconds:=600000
    ) into queued_id;
    return jsonb_build_object('status','pending','request_id',queued_id);
  end if;

  select * into result from net._http_response where id=request_id order by created desc limit 1;
  if not found then
    -- pg_net removes a row from its SQL queue while libcurl is still processing
    -- it, so absence from both tables is also an in-flight state.
    return jsonb_build_object('status','pending','request_id',request_id);
  end if;
  delete from net._http_response where id=request_id;
  if result.timed_out or result.error_msg is not null or result.status_code<>200 then
    return jsonb_build_object('status','failed','error','NVIDIA model request failed in the backend queue.');
  end if;
  begin
    return jsonb_build_object('status','done','response',result.content::jsonb);
  exception when others then
    return jsonb_build_object('status','failed','error','NVIDIA returned an invalid backend response.');
  end;
end;
$$;
revoke all on function public.li_nvidia_exchange(jsonb,bigint) from public,anon,authenticated;
grant execute on function public.li_nvidia_exchange(jsonb,bigint) to service_role;

notify pgrst,'reload schema';
commit;
