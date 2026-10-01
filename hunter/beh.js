/* RPi běh: pevné kroky, oddělené klíče, kanonický zápis bez git oprávnění. */
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { DATA, SOUBORY } = require('./spolecne');
const { kandidati, maDostupnyKlic } = require('./mozek');

async function krok(skript, argumenty, klice) {
  const env = { PATH: process.env.PATH, LANG: 'C.UTF-8', TZ: 'Europe/Prague',
    HUNTER_DATA_DIR: DATA, HUNTER_MOZEK: 'nvidia' };
  const modelovyKrok = ['posud.js', 'brief.js', 'pisar.js'].includes(path.basename(skript));
  const modeloveKlice = modelovyKrok ? kandidati().map((k) => k.keyEnv) : [];
  for (const k of [...klice, ...(modelovyKrok
    ? ['HUNTER_NVIDIA_MODEL', 'HUNTER_MOZEK_KANDIDATI', ...modeloveKlice] : [])]) {
    if (process.env[k]) env[k] = process.env[k];
  }
  console.log('Hunter: krok ' + skript);
  await new Promise((resolve, reject) => {
    // Jen shrnutí z mozku patří do journald; zbytek stderr může obsahovat cizí data.
    let chybaModelu = '';
    const child = spawn(process.execPath, ['--dns-result-order=ipv4first', path.join(__dirname, skript), ...argumenty], {
      cwd: DATA, env, shell: false, stdio: ['ignore', 'ignore', modelovyKrok ? 'pipe' : 'ignore'],
    });
    child.stderr?.on('data', (chunk) => {
      if (chybaModelu.length < 4096) chybaModelu += chunk.toString('utf8').slice(0, 4096 - chybaModelu.length);
    });
    child.once('error', () => reject(new Error('Hunter: nelze spustit krok ' + skript)));
    child.once('exit', (code, signal) => {
      if (code === 0) return resolve();
      const shrnuti = /^mozek: žádný model neodpověděl;[^\r\n]*/m.exec(chybaModelu);
      if (shrnuti) console.error('Hunter: ' + shrnuti[0]);
      reject(new Error('Hunter: krok ' + skript + ' selhal, kód ' + code + ', signál ' + signal));
    });
  });
}
async function main() {
  if (process.env.PAPAYAI_RUNTIME_AUTHORIZED !== '1') throw new Error('Hunter: produkční běh není autorizovaný');
  /* SUPABASE_SERVICE_ROLE_KEY je porad povinny, protoze dnes v repu jsou
     vyplnene jen legacy klice a zadny jiny zdroj sluzebniho klice tady neni.
     SUPABASE_SECRET_KEYS je volitelny a slouzi k prechodu: jakmile se
     objevi, precte ho lihunt/klic.js a stara promenna prestane byt
     potreba. Bez tohoto povoleni by se vymena klicu v prostredi nesla
     jen do databaze.js, ne do kroku, ktery ji fakticky pouziva. */
  for (const k of ['HLIDAC_TOKEN', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']) {
    if (!process.env[k]) throw new Error('Hunter: chybí ' + k);
  }
  if (!maDostupnyKlic()) {
    throw new Error('Hunter: žádný model nemá klíč; zkoušeno: nic; přeskočeno: ' +
      kandidati().map((k) => k.provider + ' (chybí ' + k.keyEnv + ')').join(', ') +
      '; poslední chyba: chybí klíč. Nastav NVIDIA_API_KEY nebo ověřenou náhradu v HUNTER_MOZEK_KANDIDATI.');
  }
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  // Nepřevzít minulý brief, jestli se dnešní rešerše nepovede.
  fs.rmSync(path.join(DATA, 'brief.json'), { force: true });
  await krok('sber.js', [], ['HLIDAC_TOKEN', 'SERPER_API_KEY']);
  await krok('posud.js', [], ['NVIDIA_API_KEY']);
  await krok('brief.js', [], ['NVIDIA_API_KEY', 'SERPER_API_KEY']);
  await krok('pisar.js', [], ['NVIDIA_API_KEY']);
  await krok('publikuj.js', [SOUBORY.osloveni],
    ['SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY', 'SUPABASE_SECRET_KEYS', 'PAPAYAI_RUNTIME_AUTHORIZED']);
  console.log('Hunter: kanonický zápis dokončen.');
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
module.exports = { main, krok };
