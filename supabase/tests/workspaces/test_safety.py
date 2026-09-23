"""Safety routing tests, no PostgreSQL/network needed."""
import importlib.util
import json
from pathlib import Path
from types import SimpleNamespace
import unittest
from unittest.mock import Mock

spec = importlib.util.spec_from_file_location('workspace_harness', Path(__file__).with_name('harness.py'))
harness = importlib.util.module_from_spec(spec)
spec.loader.exec_module(harness)

class SafetyTests(unittest.TestCase):
    def test_approved_socket_and_test_database(self):
        harness.validate(harness.SOCKET, 'papayai_test_safety')

    def test_rejects_tcp_and_other_sockets(self):
        for host in ['localhost', '127.0.0.1', 'db.example.invalid', '/tmp', '/tmp/socket']:
            with self.subTest(host=host), self.assertRaises(ValueError):
                harness.validate(host, 'papayai_test_safety')

    def test_rejects_non_test_and_injected_database(self):
        for name in ['postgres', 'template1', 'production', 'papayai_test_', 'papayai_test_x;drop database postgres', 'papayai_test_x/other']:
            with self.subTest(name=name), self.assertRaises(ValueError):
                harness.validate(harness.SOCKET, name)

    def test_cluster_mismatch_stops_before_ddl(self):
        valid = dict(directory=str(harness.CLUSTER/'data'), socket=True, port='65439', version='170011')
        for field, value in [('directory','/tmp/other'),('socket',False),('port','5432'),('version','160000')]:
            lab = object.__new__(harness.Lab)
            lab.sql = Mock(return_value=SimpleNamespace(stdout=json.dumps(dict(valid, **{field:value}))))
            with self.subTest(field=field), self.assertRaises(RuntimeError):
                lab.verify_cluster()
            self.assertEqual(lab.sql.call_count,1)
            self.assertNotIn('CREATE',lab.sql.call_args.args[0])

if __name__ == '__main__':
    unittest.main()
