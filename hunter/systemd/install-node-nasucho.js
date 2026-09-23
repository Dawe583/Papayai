/* Offline interpreter staging tests: tiny archives, temporary paths, no Linux binary execution. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const file = path.join(__dirname, 'install-node.sh');
assert.ok(fs.existsSync(file), 'Isolated pinned interpreter installer is required');
const script = fs.readFileSync(file, 'utf8');
assert.ok(script.includes('install.sh" --preflight-only'), 'Node staging must share disabled-service preflight');
function isolation() {
  const os = require('node:os');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'papayai-python-isolation-'));
  try {
    const marker = path.join(temp, 'imported');
    fs.writeFileSync(path.join(temp, 'hashlib.py'), 'open(' + JSON.stringify(marker) + ', "w").write("unsafe import")\n');
    for (const name of ['install.sh', 'install-node.sh']) {
      fs.rmSync(marker, { force: true });
      const source = fs.readFileSync(path.join(__dirname, name), 'utf8');
      const flags = source.match(/^exec python3(.*?) - "/m)[1].trim().split(/\s+/).filter(Boolean);
      const result = spawnSync('python3', [...flags, '-c', 'import hashlib'], {
        cwd: temp, env: { ...process.env, PYTHONPATH: temp }, encoding: 'utf8', timeout: 5000
      });
      assert.ifError(result.error); assert.equal(result.status, 0, result.stderr);
      assert.ok(!fs.existsSync(marker), name + ' must ignore cwd and PYTHONPATH modules');
    }
  } finally { fs.rmSync(temp, { recursive: true, force: true }); }
}
if (process.argv[2] === '--isolation') { isolation(); process.exit(0); }

const payload = script.split('# PYTHON_NODE\n')[1]?.split('\nPY\n')[0];
assert.ok(payload, 'Expected isolated interpreter payload');
const python = String.raw`
import hashlib, io, os, pathlib, subprocess, sys, tarfile, tempfile
ns={'__name__':'test_payload'}
exec(sys.argv[1],ns)
assert ns['VERSION']=='v24.21.0'
assert ns['SHA256']=='6ad1325edbdb5649c379b75a237147a666c95d4f9ae8d340fef2d1575d289ad2'
original_tar_open=tarfile.open
for scenario in ['success','archive_replaced','checksum','symlink','duplicate','traversal','missing','oversize','wrong_version','wrong_platform','wrong_arch','old_libc','unsafe_pointer','owner_prefix','owner_release','owner_node','writable_node','writable_bin','symlink_bin','oversized_reuse','restrictive_umask']:
    if len(sys.argv)>2 and sys.argv[2] and scenario!=sys.argv[2]: continue
    tarfile.open=original_tar_open
    with tempfile.TemporaryDirectory(prefix='papayai-node-') as d:
        root=pathlib.Path(d); base=root/'runtime'; base.mkdir()
        (base/'nodes').mkdir(); previous=base/'nodes'/'previous'; previous.mkdir()
        (base/'node-current').symlink_to('nodes/previous')
        untouched=root/'global-node'; untouched.write_text('never changed')
        archive=root/'node.tar.xz'
        with tarfile.open(archive,'w:xz') as tar:
            name='node-'+ns['VERSION']+'-linux-arm64/bin/node'
            info=tarfile.TarInfo(name); data=b'fake binary not executed'
            info.size=len(data)
            if scenario=='missing': info.name='unrelated'
            if scenario=='symlink': info.type=tarfile.SYMTYPE; info.linkname='/usr/bin/node'; info.size=0
            tar.addfile(info,io.BytesIO(data) if info.isfile() else None)
            if scenario=='duplicate': tar.addfile(info,io.BytesIO(data))
            if scenario=='traversal':
                evil=tarfile.TarInfo('../escape'); evil.size=1; tar.addfile(evil,io.BytesIO(b'x'))
        ns['SHA256']=hashlib.sha256(archive.read_bytes()).hexdigest() if scenario!='checksum' else '0'*64
        ns['MAX_BYTES']=10 if scenario=='oversize' else 200*1024*1024
        if scenario=='archive_replaced':
            def mutate_then_open(*args,**kwargs):
                with original_tar_open(archive,'w:xz') as attack:
                    item=tarfile.TarInfo(name); evil=b'replaced executable'; item.size=len(evil)
                    attack.addfile(item,io.BytesIO(evil))
                return original_tar_open(*args,**kwargs)
            ns['tarfile'].open=mutate_then_open

        ns['platform'].system=lambda: 'Darwin' if scenario=='wrong_platform' else 'Linux'
        ns['platform'].machine=lambda: 'x86_64' if scenario=='wrong_arch' else 'aarch64'
        ns['platform'].libc_ver=lambda: ('glibc','2.27' if scenario=='old_libc' else '2.36')
        calls=[]
        def run(args,**kwargs):
            calls.append(args)
            assert args[1:]==['--version']
            assert str(base) in str(args[0]), 'global executable invoked'
            assert kwargs['env']=={'PATH':'/usr/bin:/bin','LC_ALL':'C'}, 'ambient secrets or preload inherited'
            return subprocess.CompletedProcess(args,0,stdout='v20.19.2\n' if scenario=='wrong_version' else ns['VERSION']+'\n')
        ns['subprocess'].run=run
        if scenario=='unsafe_pointer':
            (base/'node-current').unlink(); (base/'node-current').symlink_to(root/'elsewhere')
        original_stat, original_lstat, original_read = pathlib.Path.stat, pathlib.Path.lstat, pathlib.Path.read_bytes
        unsafe_path = [base if scenario=='owner_prefix' else None]
        def change_owner(method):
            def read(path,*args,**kwargs):
                result=method(path,*args,**kwargs)
                if path==unsafe_path[0]:
                    values=list(result); values[4]+=1; return os.stat_result(values)
                return result
            return read
        pathlib.Path.stat, pathlib.Path.lstat = change_owner(original_stat), change_owner(original_lstat)
        reused = scenario in ('owner_release','owner_node','writable_node','writable_bin','symlink_bin','oversized_reuse')
        if reused:
            ns['stage_node'](archive,base)
            previous_pointer=os.readlink(base/'node-current')
            release=base/previous_pointer
            old=release/'bin'/'node'
            if scenario=='owner_release': unsafe_path[0]=release
            if scenario=='owner_node': unsafe_path[0]=old
            if scenario=='writable_node': os.chmod(old,0o777)
            if scenario=='writable_bin': os.chmod(release/'bin',0o777)
            if scenario=='symlink_bin':
                os.rename(release/'bin',root/'outside-bin'); (release/'bin').symlink_to(root/'outside-bin')
            if scenario=='oversized_reuse':
                with old.open('r+b') as stream: stream.truncate(201*1024*1024)
                def bounded_read(path):
                    assert path != old, 'Unbounded read_bytes on oversized reused binary'
                    return original_read(path)
                pathlib.Path.read_bytes=bounded_read
        old_umask=os.umask(0o077) if scenario=='restrictive_umask' else None
        try:
            ns['stage_node'](archive,base)
            assert scenario in ('success','archive_replaced','restrictive_umask'), scenario+' accepted'
        except (OSError,ValueError,subprocess.CalledProcessError):
            assert scenario not in ('success','archive_replaced','restrictive_umask'), 'valid staging failed'
        if old_umask is not None: os.umask(old_umask)
        if scenario in ('success','archive_replaced','restrictive_umask'):
            pointer=os.readlink(base/'node-current')
            assert (base/'node-current'/'bin'/'node').read_bytes()==b'fake binary not executed'
            assert (base/'node-current'/'bin'/'node').stat().st_mode & 0o111
            assert (base/'node-current'/'bin').stat().st_mode & 0o777 == 0o755, 'DynamicUser cannot traverse bin'
            assert not (base/'node-current'/'bin'/'npm').exists()
            if scenario=='success': ns['stage_node'](archive,base)
            assert os.readlink(base/'node-current')==pointer
        elif reused: assert os.readlink(base/'node-current')==previous_pointer
        elif scenario!='unsafe_pointer': assert os.readlink(base/'node-current')=='nodes/previous'
        pathlib.Path.stat, pathlib.Path.lstat, pathlib.Path.read_bytes=original_stat, original_lstat, original_read
        assert previous.exists() and untouched.read_text()=='never changed'
        assert not (root/'escape').exists()
        print('PASS Node '+scenario)
`;
const result = spawnSync('python3', ['-c', python, payload, process.argv[2] || ''], { encoding: 'utf8', timeout: 10000 });
process.stdout.write(result.stdout || ''); process.stderr.write(result.stderr || '');
assert.ifError(result.error); assert.equal(result.status, 0, 'Interpreter staging regression');

isolation();
