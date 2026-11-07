begin;

create or replace function public.li_research_ready(lead public.li_leads)
returns boolean language sql stable set search_path=pg_catalog as $$
  select coalesce(
    not exists (
      select 1 from public.li_companies company
      where company.id=lead.company_id and company.excluded
    ) and (
      not (lead.data ? 'researched_at') or (
        lead.data->>'research_version'='profile-personalization-v1'
        and lead.data#>>'{profileResearch,status}'='verified'
        and lead.data#>>'{personalization,status}'='ready'
        and coalesce(lead.data->>'draft_error','')=''
        and nullif(btrim(lead.opener),'') is not null
        and lead.linkedin_url is not null
        and public.li_profile_url(lead.data#>>'{profileResearch,url}')=public.li_profile_url(lead.linkedin_url)
      )
    ),false);
$$;

notify pgrst,'reload schema';
commit;
