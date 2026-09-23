#!/bin/sh
# Stage/install only. Never enables or starts a service or changes GitHub Actions.
set -eu
[ "$(id -u)" = 0 ] || { echo 'Run installer with sudo.' >&2; exit 1; }
[ "$#" = 0 ] || { [ "$#" = 1 ] && [ "$1" = --preflight-only ]; } || { echo "Credential replacement is not supported." >&2; exit 1; }
root=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
for unit in papayai-hunter.service papayai-outreach.service papayai-hunter.timer papayai-outreach.timer; do
  if ! state=$(systemctl show --property=ActiveState --value "$unit"); then
    echo "Cannot verify runtime state: $unit" >&2
    exit 1
  fi
  case "$state" in
    inactive|failed) ;;
    *) echo "Runtime must be inactive or failed before installation: $unit ($state)" >&2; exit 1 ;;
  esac
  # Failed/inactive alone does not prove that no process or timer can write.
  load=$(systemctl show --property=LoadState --value "$unit") || exit 1
  case "$load" in loaded|not-found) ;; *) echo "Unknown load state: $unit" >&2; exit 1 ;; esac
  mainpid=$(systemctl show --property=MainPID --value "$unit") || exit 1
  controlpid=$(systemctl show --property=ControlPID --value "$unit") || exit 1
  group=$(systemctl show --property=ControlGroup --value "$unit") || exit 1
  case "$unit" in
    *.timer)
      # Timer units have no MainPID/ControlPID properties. Empty is normal;
      # any reported process or cgroup is still rejected.
      [ -z "$mainpid" ] && [ -z "$controlpid" ] && [ -z "$group" ] || {
        echo "Unexpected timer process state: $unit" >&2; exit 1;
      } ;;
    *.service)
      [ "$mainpid" = 0 ] && [ "$controlpid" = 0 ] && [ -z "$group" ] || {
        echo "Runtime must have no process or retained cgroup: $unit" >&2; exit 1;
      } ;;
  esac
  if [ "$load" = loaded ]; then
    enabled=$(systemctl show --property=UnitFileState --value "$unit") || exit 1
    case "$unit:$enabled" in
      *.timer:disabled|*.service:static|*.service:disabled) ;;
      *) echo "Runtime must not be enabled: $unit" >&2; exit 1 ;;
    esac
  fi
done
[ "${1:-}" != --preflight-only ] || exit 0
# Python3 stdlib handles staged files and rollback; no downloads or package installs.
exec python3 -I - "$root" <<'PY'
# PYTHON_PROMOTION
import fcntl
import hashlib
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import tempfile

UNITS = ['papayai-hunter.service', 'papayai-outreach.service', 'papayai-hunter.timer', 'papayai-outreach.timer']
FILES = ['beh.js', 'publikuj.js', 'outreach.js', 'databaze.js', 'mapa.js', 'mozek.js', 'pisar.js', 'brief.js', 'posud.js', 'sber.js', 'overit.js', 'spolecne.js', 'psani.js', 'schema.json']
ENVS = ['nvidia.env', 'database.env', 'hunter.env', 'outreach.env']
NODE_TARGET = 'nodes/v24.21.0-6ad1325edbdb5649'
NODE_SHA256 = '0f8949d1028f6d61506b2d5bc57e7e6fe893d7b1997509b7847294fc9c616584'
NODE_MAX_BYTES = 200 * 1024 * 1024

def owned(path, directory=False, forbidden=0o022):
    info = path.lstat()
    kind = stat.S_ISDIR if directory else stat.S_ISREG
    access = 0o111 if directory else 0o444
    if not kind(info.st_mode) or info.st_uid != os.geteuid() or info.st_mode & forbidden or (forbidden != 0o077 and info.st_mode & access != access):
        raise ValueError('Unsafe owner, type or permissions: ' + str(path))
    return info

def directory(path, mode=0o755):
    if path.is_symlink(): raise ValueError('Symlink directory refused: ' + str(path))
    created = not path.exists()
    path.mkdir(mode=mode, parents=True, exist_ok=True)
    if created: path.chmod(mode)
    owned(path, directory=True, forbidden=0o077 if mode == 0o700 else 0o022)

def node_digest(path):
    info = owned(path)
    if not 0 < info.st_size <= NODE_MAX_BYTES: raise ValueError('Invalid interpreter size')
    digest = hashlib.sha256()
    remaining = info.st_size
    with path.open('rb') as stream:
        while remaining:
            block = stream.read(min(remaining, 1024*1024))
            if not block: raise ValueError('Truncated interpreter')
            digest.update(block)
            remaining -= len(block)
        if stream.read(1): raise ValueError('Interpreter size changed')
    return digest.hexdigest()

def same_content(path, data):
    if owned(path).st_size != len(data): return False
    with path.open('rb') as stream:
        for offset in range(0, len(data), 1024*1024):
            if stream.read(1024*1024) != data[offset:offset+1024*1024]: return False
        return not stream.read(1)

def replace_file(path, data, mode):
    fd, name = tempfile.mkstemp(prefix='.papayai-', dir=path.parent)
    try:
        with os.fdopen(fd, 'wb') as stream:
            stream.write(data)
            os.fchmod(stream.fileno(), mode)
            stream.flush()
            os.fsync(stream.fileno())
        os.replace(name, path)
    finally:
        if os.path.lexists(name): os.unlink(name)

def pointer(base, target):
    fd, name = tempfile.mkstemp(prefix='.current-', dir=base)
    os.close(fd)
    os.unlink(name)
    try:
        os.symlink(target, name)
        os.replace(name, base/'current')
    finally:
        if os.path.lexists(name): os.unlink(name)

def install_release(source, base, config, units):
    for path in [base, config, units]: directory(path, 0o700 if path == config else 0o755)
    directory(base/'releases')
    node_pointer = base/'node-current'
    if not node_pointer.is_symlink(): raise ValueError('Interpreter must be a managed pointer')
    node_target = Path(os.readlink(node_pointer))
    if node_target != Path(NODE_TARGET):
        raise ValueError('Unsafe interpreter pointer')
    for path in [base/'nodes', base/node_target, node_pointer/'bin']:
        owned(path, directory=True)
    binary = node_pointer/'bin'/'node'
    if owned(binary).st_mode & 0o111 != 0o111 or node_digest(binary) != NODE_SHA256:
        raise ValueError('Stage the pinned Papayai interpreter first')
    current = base/'current'
    previous = os.readlink(current) if current.is_symlink() else None
    if current.exists() and not current.is_symlink():
        raise ValueError('Current must be a managed symlink')
    if previous is not None:
        parts = Path(previous).parts
        if len(parts) != 2 or parts[0] != 'releases' or parts[1] in ('.', '..') or not current.is_dir() or (base/previous).is_symlink():
            raise ValueError('Unsafe current pointer')
        owned(base/previous, directory=True)
    for name in ENVS:
        file = config/name
        if os.path.lexists(file): owned(file, forbidden=0o077)
    saved = {}
    for name in UNITS:
        file = units/name
        if os.path.lexists(file) and owned(file).st_size > 1024*1024:
            raise ValueError('Oversized unit file')
        saved[name] = (file.read_bytes(), stat.S_IMODE(file.stat().st_mode)) if file.exists() else None
    content = { 'hunter/'+name: (source/'hunter'/name).read_bytes() for name in FILES }
    content.update({'hunter/zdroje/'+p.name:p.read_bytes() for p in sorted((source/'hunter'/'zdroje').glob('*.js'))})
    content['zpravy/opener.js'] = (source/'zpravy'/'opener.js').read_bytes()
    content.update({'systemd/'+name:(source/'hunter'/'systemd'/name).read_bytes() for name in UNITS})
    digest = hashlib.sha256()
    for name, data in sorted(content.items()):
        digest.update(name.encode()+b'\0'+hashlib.sha256(data).digest())
    release = base/'releases'/digest.hexdigest()
    staged = Path(tempfile.mkdtemp(prefix='.stage-', dir=base/'releases'))
    created_envs = []
    promoted = False
    try:
        for name, data in content.items():
            file = staged/name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(data)
            file.chmod(0o644)
        # DynamicUser must traverse the immutable release, not a 0700 mkdtemp.
        staged.chmod(0o755)
        for path in staged.rglob('*'):
            if path.is_dir(): path.chmod(0o755)
        if release.is_symlink(): raise ValueError('Unsafe release symlink')
        if release.exists():
            owned(release, directory=True)
            for name, data in content.items():
                parent = release
                for component in Path(name).parts[:-1]:
                    parent = parent/component
                    owned(parent, directory=True)
                if not same_content(release/name, data):
                    raise ValueError('Existing release content differs')
        else:
            os.rename(staged, release)
        for name in ENVS:
            if not (config/name).exists():
                replace_file(config/name, (source/'hunter'/'systemd'/(name+'.example')).read_bytes(), 0o600)
                created_envs.append(config/name)
        for name in UNITS:
            replace_file(units/name, content['systemd/'+name], 0o644)
        pointer(base, 'releases/'+release.name)
        promoted = True
        subprocess.run(['systemctl', 'daemon-reload'], check=True)
    except BaseException as original:
        # Best effort across every item, even if one rollback write fails.
        failures = []
        def restore(label, operation):
            try: operation()
            except BaseException as error:
                failures.append(label+': '+type(error).__name__)
        if promoted:
            restore('current', lambda: current.unlink() if previous is None else pointer(base, previous))
        for name, old in saved.items():
            restore(name, lambda name=name, old=old: (units/name).unlink(missing_ok=True) if old is None else replace_file(units/name, *old))
        for file in created_envs:
            restore('created env '+file.name, lambda file=file: file.unlink(missing_ok=True))
        if promoted:
            restore('daemon-reload', lambda: subprocess.run(['systemctl', 'daemon-reload'], check=True))
        if failures:
            raise RuntimeError('Installation failed ('+type(original).__name__+'); rollback incomplete: '+'; '.join(failures)) from original
        raise
    finally:
        shutil.rmtree(staged, ignore_errors=True)
    print('Installed release '+release.name+'; not started; existing credentials unchanged.')

if __name__ == '__main__':
    base = Path('/opt/papayai-runtime')
    directory(base)
    lock = base/'.install.lock'
    fd = os.open(lock, os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
    with os.fdopen(fd, 'w') as stream:
        fcntl.flock(stream, fcntl.LOCK_EX | fcntl.LOCK_NB)
        install_release(Path(sys.argv[1]), base, Path('/etc/papayai-runtime'), Path('/etc/systemd/system'))
PY
