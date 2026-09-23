-- Local-only safety precondition. No business values are inspected.
DO $$ BEGIN
  IF current_database() !~ '^papayai_test_[a-z0-9_]+$'
     OR inet_server_addr() IS NOT NULL
     OR current_setting('port') <> '65439'
     OR current_setting('data_directory') <> '/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/papayai-v101-pg-o02zs0yb/data'
  THEN RAISE EXCEPTION 'Refusing non-test database or unapproved private cluster';
  END IF;
END $$;
