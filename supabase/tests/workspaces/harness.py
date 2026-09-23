#!/usr/bin/env python3
"""Local-only PG17 laboratory. Never runs against Supabase or a TCP endpoint."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[2]
CLUSTER = Path('/var/folders/7x/j48g50ds3qb8vwhsfcbccl5c0000gn/T/papayai-v101-pg-o02zs0yb')
SOCKET = CLUSTER / 'socket'
PORT = 65439
USER = 'papayai_test_admin'


def validate(socket, database):
    if Path(socket).resolve() != SOCKET.resolve():
        raise ValueError('Only the explicitly approved private Unix socket is allowed')
    if not re.fullmatch(r'papayai_test_[a-z0-9_]+', database):
        raise ValueError('Only papayai_test_ databases are allowed')


class Lab:
    def __init__(self, socket, database, logs):
        validate(socket, database)
        self.socket, self.database = str(Path(socket).resolve()), database
        self.logs = Path(logs)
        self.logs.mkdir(parents=True, exist_ok=True)
        self.env = {k: v for k, v in os.environ.items() if not k.startswith('PG')}
        self.env['PGCONNECT_TIMEOUT'] = '5'

    def sql(self, text, name, *, maintenance=False, allow_failure=False):
        db = 'postgres' if maintenance else self.database
        result = subprocess.run(['psql', '-X', '-h', self.socket, '-p', str(PORT),
            '-U', USER, '-d', db, '-v', 'ON_ERROR_STOP=1', '-A', '-t'],
            input=text, text=True, capture_output=True, env=self.env)
        (self.logs / (name + '.log')).write_text(result.stdout + result.stderr)
        (self.logs / (name + '.exit')).write_text(str(result.returncode) + '\n')
        if result.returncode and not allow_failure:
            raise RuntimeError(f'{name}: psql exit {result.returncode}; see {self.logs}')
        return result

    def verify_cluster(self):
        result = self.sql("select json_build_object('directory',current_setting('data_directory'),"
            "'socket',inet_server_addr() is null,'port',current_setting('port'),"
            "'version',current_setting('server_version_num'));", 'cluster', maintenance=True)
        state = json.loads(result.stdout)
        if (Path(state['directory']).resolve() != (CLUSTER / 'data').resolve()
                or state['socket'] is not True or state['port'] != str(PORT)
                or not 170000 <= int(state['version']) < 180000):
            raise RuntimeError('Cluster identity mismatch: no DDL allowed')

    def file(self, file, name=None):
        # Absolute psql include paths; no shell and no connection strings.
        return self.sql(f"\\ir {HERE / 'guard.sql'}\n\\ir {file}\n", name or Path(file).stem)

    def bootstrap(self):
        self.verify_cluster()
        # Root explicitly authorized creating only these missing NOLOGIN roles.
        # Existing roles are never ALTERed; unexpected attributes stop this lab.
        self.sql("""
DO $$ DECLARE r text; BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('CREATE ROLE %I NOLOGIN %s', r,
        CASE WHEN r='service_role' THEN 'BYPASSRLS' ELSE 'NOBYPASSRLS' END);
    ELSIF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=r AND
      (rolcanlogin OR rolsuper OR rolbypassrls<>(r='service_role'))) THEN
      RAISE EXCEPTION 'Existing role % is incompatible; refusing to alter it', r;
    END IF;
  END LOOP;
END $$;
""", 'roles', maintenance=True)
        # CREATE fails if the name exists; never overwrite, DROP or reuse a DB.
        self.sql(f'CREATE DATABASE "{self.database}";', 'create', maintenance=True)
        self.file(HERE / 'platform-stubs.sql')
        manifest = []
        for file in sorted((ROOT / 'supabase/migrations').glob('*.sql')):
            self.file(file, 'migration-' + file.stem)
            manifest.append({'file': str(file.relative_to(ROOT)),
                'sha256': hashlib.sha256(file.read_bytes()).hexdigest()})
        (self.logs / 'migration-manifest.json').write_text(json.dumps(manifest, indent=2)+'\n')
        self.file(HERE / 'fixtures.sql')
        self.file(HERE / 'catalog.sql')
        self.file(HERE / 'baseline-controls.sql')


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('phase', choices=['bootstrap','catalog','controls','isolation-red','expand-audit'])
    p.add_argument('--socket', required=True)
    p.add_argument('--database', required=True)
    p.add_argument('--logs', required=True)
    args = p.parse_args()
    lab = Lab(args.socket, args.database, args.logs)
    if args.phase == 'bootstrap':
        lab.bootstrap()
    else:
        lab.verify_cluster()
        file = {'catalog':'catalog.sql','controls':'baseline-controls.sql','isolation-red':'isolation-red.sql',
                'expand-audit':'expand-audit.sql'}[args.phase]
        lab.file(HERE / file)
    print(f'{args.phase}: completed in isolated {args.database}; not Supabase proof')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, RuntimeError) as error:
        print(error, file=sys.stderr)
        sys.exit(1)
