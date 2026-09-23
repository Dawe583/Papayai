/* Pomocnik, REST klient nad vlastni databazi.
 *
 * Jeden balik na jeden dotaz, zadne SDK a zadne zavislosti: na domacim
 * pocitaci ma instalace bolet co nejmin (node 22 staci, npm install
 * netreba, jen na zive klikani Playwright).
 *
 * TOKEN PATRI DO PROFILU, NE DO REPOZITARE. Prihlaseni probehne jednou
 * e-mailem a heslem clena tymu, dal se vozi refresh token ze slozky
 * profil/ (gitignore). Heslo se nikam neuklada, LinkedIn heslo vubec
 * neexistuje: to zije v profilu prohlizece, kam si ho ulozil vlastnik
 * sam. Vsechny klice jdou volat jen prihlasene: RLS pusti tym, funkce
 * li_claim_job si je_nas() kontroluje sama. */

'use strict';

const fs = require('fs');
const path = require('path');

function adresarProfilu() {
  return path.join(__dirname, 'profil');
}

function cestaTokenu() {
  return path.join(adresarProfilu(), 'token.json');
}

/* Umask ani mode pri writeFile neopravi starsi soubor. Prava se nastavi
   na otevrenem descriptoru pred ctenim/zapisem, bez nasledovani symlinku. */
function otevriToken(prava) {
  const profil = adresarProfilu();
  fs.mkdirSync(profil, { recursive: true, mode: 0o700 });
  const adresar = fs.lstatSync(profil);
  if (!adresar.isDirectory() || (process.getuid && adresar.uid !== process.getuid())) {
    throw new Error('Nebezpecny profil tokenu.');
  }
  fs.chmodSync(profil, 0o700);
  const fd = fs.openSync(cestaTokenu(), prava | fs.constants.O_NOFOLLOW, 0o600);
  try {
    const soubor = fs.fstatSync(fd);
    if (!soubor.isFile() || soubor.nlink !== 1 || (process.getuid && soubor.uid !== process.getuid())) {
      throw new Error('Nebezpecny soubor tokenu.');
    }
    fs.fchmodSync(fd, 0o600);
    return fd;
  } catch (e) {
    fs.closeSync(fd);
    throw e;
  }
}

function ulozTokeny(tokeny) {
  const obsah = JSON.stringify({
    access: tokeny.access || '',
    refresh: tokeny.refresh || '',
    kdy: new Date().toISOString()
  }, null, 2) + '\n';
  const fd = otevriToken(fs.constants.O_WRONLY | fs.constants.O_CREAT);
  try {
    fs.ftruncateSync(fd, 0);
    fs.writeFileSync(fd, obsah);
  } finally { fs.closeSync(fd); }
}

function nactiTokeny() {
  let fd;
  try {
    if (!fs.existsSync(adresarProfilu())) return null;
    fd = otevriToken(fs.constants.O_RDONLY);
    return JSON.parse(fs.readFileSync(fd, 'utf8'));
  } catch (e) {
    return null;
  } finally { if (fd !== undefined) fs.closeSync(fd); }
}

function Klient(url, klic) {
  this.url = String(url || '').replace(/\/+$/, '');
  this.klic = String(klic || '');
  this.token = '';
}

Klient.prototype.hlavy = function (token) {
  return {
    apikey: this.klic,
    Authorization: 'Bearer ' + (token || this.token),
    'Content-Type': 'application/json'
  };
};

/* Prihlaseni e-mailem a heslem clena tymu. Vola se jednou pri instalaci
   a pak uz nikdy: dal se jezdi na refresh tokenu. */
Klient.prototype.prihlasMailem = async function (email, heslo) {
  const r = await fetch(this.url + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { apikey: this.klic, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email, password: heslo })
  });
  if (r.status !== 200) throw new Error('Prihlaseni odmitnuto (' + r.status + ').');
  const j = await r.json();
  this.token = j.access_token || '';
  ulozTokeny({ access: j.access_token, refresh: j.refresh_token });
  if (!this.token) throw new Error('Prihlaseni bez tokenu.');
  return true;
};

/* Nacteni ulozene relace + tiche obnoveni. Vraci true, kdyz se jezdi. */
Klient.prototype.prihlasTokenem = async function () {
  const t = nactiTokeny();
  if (!t || !t.refresh) return false;
  try {
    const r = await fetch(this.url + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { apikey: this.klic, 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: t.refresh })
    });
    if (r.status !== 200) return false;
    const j = await r.json();
    this.token = j.access_token || '';
    if (!this.token) return false;
    if (j.refresh_token && j.refresh_token !== t.refresh) {
      ulozTokeny({ access: j.access_token, refresh: j.refresh_token });
    }
    return true;
  } catch (e) {
    return false;
  }
};

Klient.prototype.cti = async function (tabulka, dotaz) {
  const r = await fetch(this.url + '/rest/v1/' + tabulka + (dotaz || ''), {
    headers: this.hlavy()
  });
  if (r.status !== 200) throw new Error('Cteni ' + tabulka + ' (' + r.status + ').');
  return await r.json();
};

Klient.prototype.vloz = async function (tabulka, radky) {
  const r = await fetch(this.url + '/rest/v1/' + tabulka, {
    method: 'POST',
    headers: Object.assign(this.hlavy(), { Prefer: 'return=minimal' }),
    body: JSON.stringify(radky)
  });
  if (r.status !== 201 && r.status !== 200 && r.status !== 204) {
    throw new Error('Zapis ' + tabulka + ' (' + r.status + ').');
  }
  return true;
};

Klient.prototype.oprav = async function (tabulka, filtr, zmeny) {
  const r = await fetch(this.url + '/rest/v1/' + tabulka + filtr, {
    method: 'PATCH',
    headers: Object.assign(this.hlavy(), { Prefer: 'return=minimal' }),
    body: JSON.stringify(zmeny)
  });
  if (r.status !== 200 && r.status !== 204) {
    throw new Error('Oprava ' + tabulka + ' (' + r.status + ').');
  }
  return true;
};

/* Atomicke brani ulohy (migrace 0019). Vrati radek, nebo null, kdyz
   neni co brat: prazdna fronta, brzda, neaktivni ucet. */
Klient.prototype.berUlohu = async function (ucet) {
  const r = await fetch(this.url + '/rest/v1/rpc/li_claim_job', {
    method: 'POST',
    headers: this.hlavy(),
    body: JSON.stringify({ account_key: ucet })
  });
  if (r.status !== 200) throw new Error('Fronta (' + r.status + ').');
  const j = await r.json();
  return (Array.isArray(j) && j.length) ? j[0] : null;
};

/* Rozpocet pozvanek z databaze (migrace 0016). Cislo, ne slib. */
Klient.prototype.rozpocet = async function (ucet) {
  const r = await fetch(this.url + '/rest/v1/rpc/li_invite_budget', {
    method: 'POST',
    headers: this.hlavy(),
    body: JSON.stringify({ account_key: ucet })
  });
  if (r.status !== 200) throw new Error('Rozpocet (' + r.status + ').');
  const j = await r.json();
  return Math.max(0, Math.round(Number(j) || 0));
};

module.exports = { Klient: Klient, ulozTokeny: ulozTokeny, nactiTokeny: nactiTokeny };
