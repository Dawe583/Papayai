-- ============================================================
-- Papayai, migrace 20260926161000: hlidka proti primemu DELETE
-- a presne urceni, komu jsou RLS politiky urceny.
--
-- TOTO JE DOPLINEK, NE PREPIS. Tato migrace nic nepise do
-- zadnoho drivejsi souboru, nic nebere a nepere zadna opravneni
-- vyjma dvou prikazu uvedenych dole, ktere jsou soucasti treti
-- opravy. Nesmi se mazat: bez ni se chraneni vrati do stavu,
-- kdy se dalo libovolne mazat a politiky visely na PUBLIC.
-- Vsechno ostatni zustava, jen se to posiluje.
--
-- CO MENA (tri mezery, ktere nasel audit databazove vrstvy):
--
-- 1. PRIMO DELETE. Spoustece public.li_guard_client_write()
--    byl na li_accounts jen "before insert or update"
--    (20260919120000:112) a na li_leads jen "before update"
--    (20260919120000:121). Ani jeden nemal vetev DELETE, zatimco
--    li_jobs mazani vyhazuje (20260919120000:69-70) a li_actions
--    taky (20260919120000:103-105). Politika pis_li_accounts
--    "for all" (0017_li_rls.sql:33-34) a pis_li_leads "for all"
--    (0017_li_rls.sql:54-55) davaly DELETE kazdemu clenu
--    allowlistu, takze prime DELETE /rest/v1/li_accounts?id=eq.x
--    prosel, prestoze vlastni cesta aplikace maze soft -- a vsechno
--    dalsi na tom stoji: sklad.js:1218-1221 posila PATCH se
--    smazano, pomocnik/pozvanky.js:17-18 filtruje smazano=eq.false
--    a li_begin_job kontroluje l.smazano
--    (20260923185022:50). Replika ruku bez nahrobku.
--    vyjimku, stejne na kodu 42501, ktery pouziva i fronta
--    (20260919120000:69-70), aby klient dostal stejny tvar
--    chyby. Text vsak rika, co delat misto, ne jen co nejde:
--    Hard delete is not allowed. Mark the row deleted with
--    smazano instead.
--    Na li_leads zustava spoustec "before update or delete": INSERT
--    se zamerne nedava, protoze ten tu nikdy nehlidal a zpetne
--    by to bylo jine chovani, nez o ktere tady jde.
--
-- 2. KDE JE POLITIKA. Vsech 16 politik z 0017_li_rls.sql
--    (radky 31-34, 38-41, 45-48, 52-55, 59-62, 66-69, 73-76,
--    80-83) nemalo klausuli TO, takze se vazaly na PUBLIC, a tim
--    taky na anon. Neni to zranitelne: public.je_nas()
--    (0002_prihlaseni.sql:70-82) vyzaduje auth.role()='authenticated'
--    A radek v allowlistu, takze pro anon vyjde false. Nesoulad
--    je ale v tom, ze nove migrace to maji spravene
--    (20260919120000:349, 20260922000000:13). Politiky se tim
--    znovu vytvori s "to authenticated", jinak beze zmeny:
--    definice je bajtove stejna jako v 0017_li_rls.sql, jen
--    s doplnenou klausuli TO. Vyznam se nemeni, jen je presne
--    receno, komu politika patri.
--
-- 3. ZAPIS DO BAZENI. Tri tabulky mely "for all", ale je nepokryval
--    zadny spoustec: li_targets, li_companies, li_search_usage.
--    Prozkoumano, kdo do nich z klienta pise:
--      * li_targets a li_companies POSYLAJI. Jsou v LI_NAVIC
--        (sklad.js:715-716), takze je obecny prevodnik posila
--        po radeckach presne POST/PATCH na /rest/v1/<kolekce>
--        (sklad.js:1146-1160) a nahrobek jako PATCH se smazano
--        (sklad.js:1218-1221). Zapisuje je primo UI: cil se
--        zaklada a upravuje v 96b-automation-management.js:242-247,
--        prepina se jeho active v 96b-automation-management.js:293
--        a firma s leadem vznikaji v
--        96b-automation-management.js:193-196. Tyhle dve zuzit
--        nelze, jinak by se rozbila sprava cilu, a prepsat ji na
--        databazove funkce neni v dosahu migrace. NECHANO ZMENO
--        V PUVODNIM ROZSAHU, zamerne.
--      * li_search_usage z klienta NEPISE nikdo. Ani appka
--        (preview/), ani pomocnik/ na to nemaji ani jediny dotaz.
--        Pise ji jen serverovy lov: lihunt/zapis.js:188 a
--        lihunt/beh.js:204, oboji klientem s tajnym sluzebnim
--        klicem z prostredi (lihunt/README.md:61-62). Stejny
--        klient si bere i leases: lihunt/beh.js:175 vola
--        li_claim_hunt, ktery je odnateny authenticated
--        (20260919210000:43) a jehoz obal je udelen jen
--        service_role (20260919210000:45). Zapis tedy jde mimo
--        RLS a zuzeni se ho nedotkne. Proto se pis_li_search_usage
--        zuzi na "for select to authenticated" a zapis se
--        presune na stranu serveru, presne tak, jak to udelala
--        li_hunt_state na 20260919120000:347-351. Jediny prikaz,
--        ktery bere nebo dava opravneni, je v teto migraci
--        grant select a revoke insert,update,delete na
--        li_search_usage, zkopirovany poctu z li_hunt_state.
-- ============================================================
begin;

-- 1. Hlidka proti primemu DELETE. Telo spoustece je prevzato z
--    20260919120000:47-109 beze zmeny; pridavaji se dve vetve
--    DELETE, jedna pro kazdou z tabulek.
create or replace function public.li_guard_client_write()
returns trigger language plpgsql set search_path = pg_catalog as $$
begin
  if current_user not in ('anon', 'authenticated') then
    if tg_op = 'DELETE' then return old; end if;
    return new;
  end if;
  if tg_table_name = 'li_accounts' then
    if tg_op = 'INSERT' then
      if new.owner_user_id is not null or new.worker_seen_at is not null or new.worker_status <> '' then
        raise exception 'Bind the helper account through li_bind_account.' using errcode = '42501';
      end if;
    elsif tg_op = 'UPDATE' then
      if new.owner_user_id is distinct from old.owner_user_id then
        raise exception 'Account ownership is managed through li_bind_account.' using errcode = '42501';
      end if;
      if (new.worker_seen_at is distinct from old.worker_seen_at or new.worker_status is distinct from old.worker_status)
         and old.owner_user_id is distinct from auth.uid() then
        raise exception 'Only the helper owner can report its status.' using errcode = '42501';
      end if;
    elsif tg_op = 'DELETE' then
      raise exception 'Hard delete is not allowed. Mark the row deleted with smazano instead.' using errcode = '42501';
    end if;
  elsif tg_table_name = 'li_jobs' then
    if tg_op = 'DELETE' then
      raise exception 'Cancel queue entries instead of deleting delivery history.' using errcode = '42501';
    elsif tg_op = 'INSERT' then
      if new.status not in ('navrh','pending') or new.attempts <> 0 or new.claim_token is not null
         or new.lease_expires_at is not null or new.dispatch_started_at is not null
         or new.dispatch_outcome is not null or new.started_at is not null or new.finished_at is not null then
        raise exception 'A new queue entry must be an unclaimed proposal or approved request.' using errcode = '42501';
      end if;
    else
      if old.status not in ('navrh','pending') or new.status not in ('navrh','pending','cancelled') then
        raise exception 'A claimed or completed request cannot be overwritten by the app.' using errcode = '42501';
      end if;
      if new.claim_token is distinct from old.claim_token or new.lease_expires_at is distinct from old.lease_expires_at
         or new.dispatch_started_at is distinct from old.dispatch_started_at or new.dispatch_outcome is distinct from old.dispatch_outcome
         or new.attempts is distinct from old.attempts or new.started_at is distinct from old.started_at
         or new.finished_at is distinct from old.finished_at or new.last_error is distinct from old.last_error then
        raise exception 'Helper state is managed by queue RPCs.' using errcode = '42501';
      end if;
    end if;
    if new.kind in ('invite','message') and new.lead_id is null then
      raise exception 'An outreach request needs a lead.' using errcode = '23514';
    end if;
    if new.lead_id is not null and not exists (
      select 1 from public.li_leads l where l.id = new.lead_id and not l.smazano
        and l.account = new.account
    ) then
      raise exception 'The lead must belong to the selected sending account.' using errcode = '23514';
    end if;
  elsif tg_table_name = 'li_leads' then
    -- Stejne jako u li_accounts: tabulka se maze soft pres sloupec
    -- smazano, takze tvrdy DELETE z klienta neni dovoleny.
    if tg_op = 'DELETE' then
      raise exception 'Hard delete is not allowed. Mark the row deleted with smazano instead.' using errcode = '42501';
    end if;
    -- Podminka z 20260919120000:98-102 je porad stejna, jen je
    -- vyhradne pro UPDATE, protoze na DELETE neni co porovnavat.
    if tg_op = 'UPDATE' and (new.account is distinct from old.account or new.linkedin_url is distinct from old.linkedin_url
       or new.opener is distinct from old.opener or new.opener_status is distinct from old.opener_status)
       and exists(select 1 from public.li_jobs where lead_id=old.id and status='running') then
      raise exception 'The helper is processing this lead. Wait for its result before changing recipient or text.' using errcode='42501';
    end if;
  elsif tg_table_name = 'li_actions' then
    raise exception 'Delivery evidence is append-only through li_finish_job.' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
--
-- PROC JDE O TRIGGER, NE O POLITIKU. li_accounts a li_leads se v
-- Papayai nemazou tvrde, ale soft pres sloupec smazano: aplikace
-- posila PATCH se smazano (sklad.js:1218-1221) a vsechno dalsi
-- na tom nahrobku stoji (pomocnik/pozvanky.js:17 filtruje
-- smazano=eq.false, li_begin_job kontroluje l.smazano v
-- 20260923185022:50). Politika to samo o sobe nezabrani: pis_
-- li_accounts i pis_li_leads jsou "for all to authenticated", takze
-- DELETE propusti. Zastavi ho az spoustec, proto musi byt na
-- udalosti delete a ne jen na insert a update.
--
-- KOD CHYBY 42501 NENI OMOPENUTI, JE TO ZAMERNA SHODA. li_jobs
-- hazi na 42501 (20260919120000:69-70) a stejne tak i ostatni
-- vety tehle hlidky. Nove veteve DELETE pouzivaji 42501 schvalne,
-- aby klient dostal stejny kod a stejny tvar chyby jako u fronty,
-- a ne aby ho to ticho zmenilo.

-- Spoustec musi nejdrive zmizet, jinak create trigger spadne,
-- ze uz existuje. Casy udalosti zustavaji beze zmeny.
drop trigger if exists li_accounts_client_guard on public.li_accounts;
create trigger li_accounts_client_guard before insert or update or delete on public.li_accounts
  for each row execute function public.li_guard_client_write();
drop trigger if exists li_leads_client_guard on public.li_leads;
create trigger li_leads_client_guard before update or delete on public.li_leads
  for each row execute function public.li_guard_client_write();

-- 2. Vsech 16 politik znovu, tentokrat s "to authenticated".
--    Definice je vezmena slovo po slovu z 0017_li_rls.sql.
drop policy if exists cte_li_accounts on public.li_accounts;
drop policy if exists pis_li_accounts on public.li_accounts;
create policy cte_li_accounts on public.li_accounts for select to authenticated
  using (public.je_nas());
create policy pis_li_accounts on public.li_accounts for all to authenticated
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_targets on public.li_targets;
drop policy if exists pis_li_targets on public.li_targets;
create policy cte_li_targets on public.li_targets for select to authenticated
  using (public.je_nas());
create policy pis_li_targets on public.li_targets for all to authenticated
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_companies on public.li_companies;
drop policy if exists pis_li_companies on public.li_companies;
create policy cte_li_companies on public.li_companies for select to authenticated
  using (public.je_nas());
create policy pis_li_companies on public.li_companies for all to authenticated
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_leads on public.li_leads;
drop policy if exists pis_li_leads on public.li_leads;
create policy cte_li_leads on public.li_leads for select to authenticated
  using (public.je_nas());
create policy pis_li_leads on public.li_leads for all to authenticated
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_actions on public.li_actions;
drop policy if exists pis_li_actions on public.li_actions;
create policy cte_li_actions on public.li_actions for select to authenticated
  using (public.je_nas());
create policy pis_li_actions on public.li_actions for all to authenticated
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_jobs on public.li_jobs;
drop policy if exists pis_li_jobs on public.li_jobs;
create policy cte_li_jobs on public.li_jobs for select to authenticated
  using (public.je_nas());
create policy pis_li_jobs on public.li_jobs for all to authenticated
  using (public.je_nas()) with check (public.je_nas());

drop policy if exists cte_li_settings on public.li_settings;
drop policy if exists pis_li_settings on public.li_settings;
create policy cte_li_settings on public.li_settings for select to authenticated
  using (public.je_nas());
create policy pis_li_settings on public.li_settings for all to authenticated
  using (public.je_nas()) with check (public.je_nas());

-- 3. li_search_usage uz neni "for all". Pisou do ni jen
--    lihunt/zapis.js:188 a lihunt/beh.js:204, oba sluzebnim
--    klicem, takze RLS obchazi. Zde se to lidi jen cte, coz je
--    presne to, co 0017_li_schema.sql:44-45 slibuje.
drop policy if exists cte_li_search_usage on public.li_search_usage;
drop policy if exists pis_li_search_usage on public.li_search_usage;
create policy cte_li_search_usage on public.li_search_usage for select to authenticated
  using (public.je_nas());
create policy pis_li_search_usage on public.li_search_usage for select to authenticated
  using (public.je_nas());

-- Dva prikazy, ktere meni opravneni. Jsou tady proto, ze
-- politika sama zapis neurizila a tabulka ma z 0015 vychozi
-- grant pro authenticated. Kopie postupu z
-- 20260919120000:350-351, kde to udelala pro li_hunt_state.
grant select on public.li_search_usage to authenticated;
revoke insert,update,delete on public.li_search_usage from anon,authenticated;

commit;
