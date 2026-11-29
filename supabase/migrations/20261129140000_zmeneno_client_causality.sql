begin;

-- LWW kauzalita podle ratifikovane sync politiky (docs/35, §2.2):
-- "zmeneno vytvari zarizeni v okamziku zapisu; synchronizace tuto hodnotu
-- neprepocitava." Trigger dotkni_se z 0001_zaklad.sql ji ale pri kazdem
-- upsertu prepsal serverovym now() - casem PRICHODEHO zapisu, ne editace.
-- Offline editace z minuleho tydne, ktera se flushne az dnes, tak na serveru
-- vypadala cerstvejsi nez skutecne novsi editace a v LWW merge ji tise
-- prepsala - ztrata dat bez ohledu na outbox pendingKeys, ktery chrani jen
-- jeste neodeslane zmeny (review 2026-11, LWW re-stamp).
--
-- Oprava: klientem nesene zmeneno se zachova, trigger jen doplni serverovy
-- cas, kdyz zadne neni (server-side mutace, li cancel u 20261128240000,
-- legacy importy bez casu). Triggery jsou vsude create ... execute function
-- public.dotkni_se(), takze jedna nahrada funkce pokryje vsechny tabulky
-- z 0001/0003/0007/0008/0012 bez dalsich zmen.

create or replace function public.dotkni_se()
returns trigger
language plpgsql
as $$
begin
  if new.zmeneno is null then
    new.zmeneno = now();
  end if;
  return new;
end;
$$;

commit;
