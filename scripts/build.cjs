'use strict';
const { spawnSync } = require('node:child_process');
const command = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const result = spawnSync(command, ['preview/build.py'], { stdio: 'inherit', env: { ...process.env, PYTHONUTF8: '1' } });
if (result.error) console.error(result.error.message);
process.exitCode = result.status ?? 1;
