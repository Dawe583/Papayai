begin;
-- Jednorazovy cleanup: dummy plumbing-test token z overovaceho behu
-- nasazeni fio-import (2026-11-28). Token je neplatny retezec
-- 'dummyplumbingtesttoken...' - bezny uzivatel by ho nikdy nemel.
delete from vault.secrets
 where name = 'papayai_fio_FIO_TOKEN'
   and id in (select id from vault.decrypted_secrets
              where name = 'papayai_fio_FIO_TOKEN'
                and decrypted_secret like 'dummyplumbingtesttoken%');
notify pgrst, 'reload schema';
commit;
