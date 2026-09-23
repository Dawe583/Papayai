#!/bin/sh
# Offline staging of one pinned interpreter, never a global installation.
set -eu
[ "$#" = 1 ] || { echo "Usage: install-node.sh verified-node-archive.tar.xz" >&2; exit 1; }
[ "$(id -u)" = 0 ] || { echo "Run installer with sudo." >&2; exit 1; }
root=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
"$root/install.sh" --preflight-only
exec python3 -I - "$1" <<'PY'
# PYTHON_NODE
import fcntl
import hashlib
import os
from pathlib import Path, PurePosixPath
import platform
import shutil
import stat
import subprocess
import sys
import tarfile
import tempfile

# Verified against the official Node release SHASUMS by the release owner.
VERSION = 'v24.21.0'
SHA256 = '6ad1325edbdb5649c379b75a237147a666c95d4f9ae8d340fef2d1575d289ad2'
MAX_BYTES = 200 * 1024 * 1024

def owned(path, is_directory=False):
    info = path.lstat()
    kind = stat.S_ISDIR if is_directory else stat.S_ISREG
    access = 0o111 if is_directory else 0o555
    if not kind(info.st_mode) or info.st_uid != os.geteuid() or info.st_mode & 0o022 or info.st_mode & access != access:
        raise ValueError('Unsafe interpreter owner, type or permissions')
    return info

def directory(path):
    if path.is_symlink(): raise ValueError('Symlink directory refused')
    created = not path.exists()
    path.mkdir(mode=0o755, parents=True, exist_ok=True)
    if created: path.chmod(0o755)
    owned(path, is_directory=True)

def same_binary(old, candidate):
    expected = owned(candidate).st_size
    info = owned(old)
    if not 0 < expected <= MAX_BYTES or info.st_size != expected or not info.st_mode & 0o111:
        return False
    with old.open('rb') as left, candidate.open('rb') as right:
        remaining = expected
        while remaining:
            size = min(remaining, 1024*1024)
            a, b = left.read(size), right.read(size)
            if len(a) != size or a != b: return False
            remaining -= size
        return not left.read(1) and not right.read(1)

def stage_node(archive, base):
    if platform.system() != 'Linux' or platform.machine() not in ('aarch64', 'arm64'):
        raise ValueError('Requires Linux ARM64; no foreign binary will be executed')
    libc, version = platform.libc_ver()
    if libc != 'glibc' or tuple(int(v) for v in version.split('.')[:2]) < (2, 28):
        raise ValueError('Requires verified glibc >= 2.28')
    if archive.is_symlink() or not archive.is_file(): raise ValueError('Expected regular archive')
    # A private snapshot prevents a caller mutating the input after verification.
    with archive.open('rb') as original, tempfile.TemporaryFile() as stream:
        digest = hashlib.sha256()
        size = 0
        for block in iter(lambda: original.read(1024*1024), b''):
            size += len(block)
            if size > 200 * 1024 * 1024: raise ValueError('Archive too large')
            digest.update(block)
            stream.write(block)
        if digest.hexdigest() != SHA256: raise ValueError('Archive checksum mismatch')
        stream.seek(0)
        with tarfile.open(fileobj=stream, mode='r:xz') as tar:
            members = tar.getmembers()
            for member in members:
                parts = PurePosixPath(member.name)
                if parts.is_absolute() or '..' in parts.parts:
                    raise ValueError('Unsafe archive path')
            target = 'node-'+VERSION+'-linux-arm64/bin/node'
            candidates = [m for m in members if m.name == target]
            if len(candidates) != 1 or not candidates[0].isfile() or not 0 < candidates[0].size <= MAX_BYTES:
                raise ValueError('Expected exactly one bounded regular bin/node')
            directory(base)
            directory(base/'nodes')
            current = base/'node-current'
            if current.is_symlink():
                if current.lstat().st_uid != os.geteuid(): raise ValueError('Unsafe pointer owner')
                previous = Path(os.readlink(current))
                if len(previous.parts) != 2 or previous.parts[0] != 'nodes' or previous.parts[1] in ('.','..') or not current.is_dir() or (base/previous).is_symlink():
                    raise ValueError('Unsafe interpreter pointer')
                owned(base/previous, is_directory=True)
            elif current.exists(): raise ValueError('Interpreter pointer must be managed symlink')
            lock = os.open(base/'.install.lock', os.O_CREAT | os.O_RDWR | os.O_NOFOLLOW, 0o600)
            with os.fdopen(lock, 'w') as handle:
                fcntl.flock(handle, fcntl.LOCK_EX | fcntl.LOCK_NB)
                staged = Path(tempfile.mkdtemp(prefix='.node-', dir=base/'nodes'))
                link = None
                try:
                    (staged/'bin').mkdir()
                    (staged/'bin').chmod(0o755)
                    binary = staged/'bin'/'node'
                    with tar.extractfile(candidates[0]) as source, binary.open('wb') as output:
                        shutil.copyfileobj(source, output)
                        output.flush(); os.fsync(output.fileno())
                    if binary.stat().st_size != candidates[0].size: raise ValueError('Truncated node binary')
                    binary.chmod(0o755)
                    result = subprocess.run([str(binary), '--version'], check=True, text=True, capture_output=True,
                        timeout=10, env={'PATH':'/usr/bin:/bin','LC_ALL':'C'})
                    if result.stdout.strip() != VERSION: raise ValueError('Node version mismatch')
                    staged.chmod(0o755)
                    release = base/'nodes'/(VERSION+'-'+SHA256[:16])
                    if release.is_symlink(): raise ValueError('Unsafe interpreter release')
                    if release.exists():
                        owned(release, is_directory=True)
                        owned(release/'bin', is_directory=True)
                        if not same_binary(release/'bin'/'node', binary):
                            raise ValueError('Existing interpreter differs')
                    else: os.rename(staged, release)
                    fd, link = tempfile.mkstemp(prefix='.node-current-', dir=base)
                    os.close(fd); os.unlink(link)
                    os.symlink('nodes/'+release.name, link)
                    os.replace(link, current)
                finally:
                    if link and os.path.lexists(link): os.unlink(link)
                    shutil.rmtree(staged, ignore_errors=True)
    print('Staged '+VERSION+' linux-arm64; no services started and no global Node changed.')

if __name__ == '__main__':
    stage_node(Path(sys.argv[1]), Path('/opt/papayai-runtime'))
PY
