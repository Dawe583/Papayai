/* HTTP dvojník pouze pro nasucho. Žádný průchod na skutečnou síť. */
'use strict';
const fs = require('fs');
const O = require('./odpovedi');

function vytvor({ pripad, dotazy = [] } = {}) {
  return async function stahni(url, volby) {
    const telo = JSON.parse(volby.body);
    dotazy.push(telo);
    if (process.env.HUNTER_HTTP_ZAZNAM) fs.appendFileSync(process.env.HUNTER_HTTP_ZAZNAM, JSON.stringify(telo) + '\n');
    if (url === 'https://google.serper.dev/search') {
      return Response.json({ organic: O.FAKTA_DOBRA.map((f) => ({ link: 'https://' + f.domena + '/', snippet: f.veta })) });
    }
    if (url === 'https://scrape.serper.dev') return Response.json({ text: O.FAKTA_DOBRA.map((f) => f.veta).join(' ') });
    if (url !== 'https://integrate.api.nvidia.com/v1/chat/completions') throw new Error('nasucho: nepovolená síť');
    if (pripad === 'bezKlice') return new Response('', { status: 401 });
    if (pripad === 'cekani') return new Promise((_, reject) => {
      const timer = setTimeout(() => reject(new Error('nasucho: nezastavený dotaz')), 1000);
      volby.signal.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('timeout')); }, { once: true });
    });
    let hodnota;
    if (pripad) {
      hodnota = { odpoved: pripad, pocet: 1 };
      if (pripad === 'tvar') hodnota = dotazy.length === 1 ? { odpoved: 'neovereny-pokyn', pocet: 'neovereny-pokyn' } : { odpoved: 'napodruhe', pocet: 2 };
      if (pripad === 'nikdy') hodnota = { odpoved: 0 };
    } else {
      const system = telo.messages[0].content;
      const zprava = telo.messages.find((m) => m.role === 'user').content;
      const schema = JSON.parse(system.split('\n').at(-1)).properties;
      const vidi = O.idZeZpravy(zprava);
      if (schema.kandidati) hodnota = { kandidati: O.KANDIDATI.filter((k) => vidi.includes(k.id)) };
      else if (schema.nalezy) hodnota = { nalezy: O.NALEZY.filter((n) => vidi.includes(n.id)) };
      else if (schema.verdikt) {
        const jak = process.env.HUNTER_HTTP_KRITIK;
        const nalez = O.nalezZeZpravy(zprava);
        hodnota = jak === 'prepis' ? O.kritikaPrepis(nalez) : jak === 'past' ? O.kritikaPast() :
          jak === 'spatny' ? { ...O.kritikaPrepis(nalez), prepis: O.prepisSpatny() } : O.kritikaBeru();
      } else if (schema.formular) hodnota = O.navrhy(O.nalezZeZpravy(zprava));
      else if (schema.fakta) {
        if (!telo.messages.some((m) => m.role === 'tool')) return Response.json({ choices: [{ finish_reason: 'tool_calls', message: {
          role: 'assistant', content: null, tool_calls: [{ id: 'hledani', type: 'function', function: { name: 'web_search', arguments: JSON.stringify({ query: 'organizace' }) } }],
        } }] });
        hodnota = { hledani: 'ok', fakta: O.FAKTA_DOBRA };
      } else throw new Error('nasucho: neznámé schéma odpovědi');
    }
    return Response.json({ choices: [{ finish_reason: pripad === 'useknuty' ? 'length' : 'stop',
      message: { role: 'assistant', content: JSON.stringify(hodnota) } }] });
  };
}
if (process.env.HUNTER_HTTP_ZAZNAM) global.fetch = vytvor();
module.exports = { vytvor };
