/* RPi běh: pevné kroky, oddělené klíče, kanonický zápis bez git oprávnění. */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { DATA, SOUBORY } = require('./spolecne');

async function krok(skript, argumenty, klice) {
  const env = { PATH: process.env.PATH, LANG: 'C.UTF-8', TZ: 'Europe/Prague',
    HUNTER_DATA_DIR: DATA, HUNTER_MOZEK: 'nvidia' };
  for (const k of klice) if (process.env[k]) env[k] = process.env[k];
  console.log('Hunter: krok ' + skript);
  await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--dns-result-order=ipv4first', path.join(__dirname, skript), ...argumenty], {
      cwd: DATA, env, shell: false, stdio: ['ignore', 'ignore', 'ignore'],
    });
    child.once('error', () => reject(new Error('Hunter: nelze spustit krok ' + skript)));
    child.once('exit', (code, signal) => code === 0 ? resolve() : reject(new Error('Hunter: krok ' + skript + ' selhal, kód ' + code + ', signál ' + signal)));
  });
}
async function main() {
  if (process.env.PAPAYAI_RUNTIME_AUTHORIZED !== '1') throw new Error('Hunter: produkční běh není autorizovaný');
  for (const k of ['NVIDIA_API_KEY', 'HLIDAC_TOKEN', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
    if (!process.env[k]) throw new Error('Hunter: chybí ' + k);
  }
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  // Nepřevzít minulý brief, jestli se dnešní rešerše nepovede.
  fs.rmSync(path.join(DATA, 'brief.json'), { force: true });
  await krok('sber.js', [], ['HLIDAC_TOKEN', 'SERPER_API_KEY']);
  await krok('posud.js', [], ['NVIDIA_API_KEY']);
  await krok('brief.js', [], ['NVIDIA_API_KEY', 'SERPER_API_KEY']);
  await krok('pisar.js', [], ['NVIDIA_API_KEY']);
  await krok('publikuj.js', [SOUBORY.osloveni],
    ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'PAPAYAI_RUNTIME_AUTHORIZED']);
  console.log('Hunter: kanonický zápis dokončen.');
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
module.exports = { main };
