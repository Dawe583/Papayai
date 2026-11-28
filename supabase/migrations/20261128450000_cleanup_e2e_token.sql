begin;
-- Kriticky cleanup: e2e dummy token z overovaciho behu prepsal realny
-- uzivateluv Fio token (delete v 2026112843 nesedel na prefix 'writetest',
-- e2e beh pouzil jiny). Odstranuje test artefakt; uzivatel vlozi token znovu.
delete from vault.secrets
 where name = 'papayai_fio_FIO_TOKEN'
   and id in (select id from vault.decrypted_secrets
              where name = 'papayai_fio_FIO_TOKEN'
                and (decrypted_secret like 'e2edummytoken%'
                  or decrypted_secret like 'writetest%'
                  or decrypted_secret like 'dummyplumbingtesttoken%'));
notify pgrst, 'reload schema';
commit;
