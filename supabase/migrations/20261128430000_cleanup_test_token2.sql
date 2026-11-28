begin;
delete from vault.secrets
 where name = 'papayai_fio_FIO_TOKEN'
   and id in (select id from vault.decrypted_secrets
              where name = 'papayai_fio_FIO_TOKEN'
                and decrypted_secret like 'writetest1234567890%');
notify pgrst, 'reload schema';
commit;
