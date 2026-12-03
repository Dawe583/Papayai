-- D110+ fixup: invoice_read_share cetl DPH rozpad pod klici sazbaDph/
-- castkaDph, ale records.js zapisuje dphSazba/dphCastka (shoda s ISDOC
-- exportem). Vystupni json klice zustavaji pro zpetnou kompatibilitu share
-- stranky, hodnoty se cte ze spravnych sloupcu data jsonb.
begin;

create or replace function public.invoice_read_share(share_token text)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare share public.invoice_shares;
declare inv public.faktury;
declare buyer_jmeno text;
declare buyer_data jsonb;
begin
 if share_token is null or btrim(share_token) = '' then
  raise exception 'Share token required.' using errcode='23514';
 end if;
 select * into share from public.invoice_shares where token = btrim(share_token);
 if not found then raise exception 'This link is not valid.' using errcode='P0002'; end if;
 if share.revoked_at is not null then raise exception 'This link was revoked.' using errcode='P0002'; end if;
 if share.expires_at < now() then raise exception 'This link expired.' using errcode='P0002'; end if;
 update public.invoice_shares set views = views + 1, last_viewed_at = now() where id = share.id;
 select * into inv from public.faktury where id = share.faktura and not smazano;
 if not found then raise exception 'The invoice no longer exists.' using errcode='P0002'; end if;
 select jmeno, data into buyer_jmeno, buyer_data from public.klienti where id = inv.klient;
 return jsonb_build_object(
  'invoice', jsonb_build_object(
    'cislo', inv.cislo,
    'castka', inv.castka,
    'stav', inv.stav,
    'vystaveno', inv.vystaveno,
    'splatnost', inv.splatnost,
    'zaplaceno', inv.zaplaceno,
    'mena', inv.data->>'mena',
    'popis', inv.data->>'popis',
    'polozky', inv.data->'polozky',
    'zakladDph', inv.data->>'zakladDph',
    'sazbaDph', inv.data->>'dphSazba',
    'castkaDph', inv.data->>'dphCastka',
    'castkaCzk', inv.data->>'castkaCzk',
    'kurzCzk', inv.data->>'kurzCzk',
    'kurzDatum', inv.data->>'kurzDatum',
    'timeLines', inv.data->'timeLines'
  ),
  'client', case when buyer_jmeno is null then null else jsonb_build_object(
    'jmeno', buyer_jmeno,
    'ico', buyer_data->>'ico',
    'dic', buyer_data->>'dic'
  ) end,
  'supplier', share.snapshot,
  'shareExpiresAt', share.expires_at
 );
end;
$$;

revoke all on function public.invoice_read_share(text) from public,authenticated;
grant execute on function public.invoice_read_share(text) to anon, authenticated;
commit;
