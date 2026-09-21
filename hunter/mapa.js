/* Připravenost NVIDIA: pevný model, bez překladu nebo náhradního poskytovatele.
   --online provede skutečný neobchodní dotaz. --credential-stdin čte klíč z pipe,
   nikdy z argumentu a nikdy ho nevypisuje. */
'use strict';
const fs = require('fs');
const mozek = require('./mozek');
async function main() {
  if (process.argv.includes('--credential-stdin')) process.env.NVIDIA_API_KEY = fs.readFileSync(0, 'utf8').trim();
  console.log('Poskytovatel: nvidia; model: ' + mozek.MODEL);
  if (!mozek.maKlic()) throw new Error(mozek.radaKeKlici());
  if (!process.argv.includes('--online')) return;
  const katalog = await fetch('https://integrate.api.nvidia.com/v1/models', { redirect: 'error', signal: AbortSignal.timeout(30000) });
  if (!katalog.ok) throw new Error('NVIDIA katalog HTTP ' + katalog.status);
  const modely = await katalog.json();
  if (!modely.data?.some((m) => m.id === mozek.MODEL)) throw new Error('Požadovaný model není v NVIDIA katalogu');
  console.log('Oficiální katalog obsahuje požadovaný model.');
  const vysledek = await mozek.volej({ model: mozek.MODEL, krok: 'pripravenost', usili: 'none', maxTokens: 128,
    system: 'Odpověz pouze objektem JSON podle schématu.', uziv: 'Vrať ready true.',
    schema: { type: 'object', additionalProperties: false, required: ['ready'], properties: { ready: { type: 'boolean', enum: [true] } } },
  });
  if (vysledek.ready !== true) throw new Error('NVIDIA odpověď nepotvrdila připravenost');
  console.log('Přímé NVIDIA HTTP: autentizovaný dotaz a kontrola JSON prošly.');
}
if (require.main === module) main().catch((e) => { console.error(e.message); process.exitCode = 1; });
module.exports = { main };
