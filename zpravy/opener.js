/* Zpravy, generátor openerů pro balíček agenti.
 *
 * Vytváří text openeru podle balíčku 'agenti' + volitelná věta
 * z free modelu (minimax-m3:free přes OpenRouter).
 *
 * Vstup: kontext (lead, firma, ucet), volitelný OpenRouter klíč
 * Vystup: { opener, koncept, chyba? } */

'use strict';

const https = require('https');

/* ============================================================
 * Prompty pro free model
 * ============================================================ */

const SYSTEM_PROMPT = `Jsi asistent pro obchodní outreach. Tvým úkolem je napsat první zprávu (opener) pro konkrétní lead.

Pravidla:
1. Vykání, množné číslo, rodově neutrální.
2. Krátce (max 300 znaků), dvě věty max.
3. První věta: pozorování o nich (z LinkedIn profilu/firmy).
4. Druhá věta: co děláme + konkrétní dopad pro NÍ.
5. Žádné superlativy, žádné "nejlepší/revoluční/zaručeně".
6. Žádné pomlčky (en dash, em dash, figure dash).
7. Končí otázkou: "Má smysl si povídat o tom za 15 minut?"

Vstup: JSON s leadem (jméno, role, firma, segment, velikost, pain, atd.)
Výstup: JEN text openeru, nic jiného.`;

const USER_PROMPT_TEMPLATE = `Lead:
- Jméno: {jmeno}
- Role: {role}
- Firma: {firma}
- Segment: {segment}
- Velikost: {velikost}
- Pain: {pain}
- LinkedIn URL: {linkedin_url}

Napiš opener podle pravidel výše.`;

/* ============================================================
 * Volání OpenRouter API
 * ============================================================ */

async function volejOpenRouter(apiKey, prompt) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify({
      model: 'minimax/minimax-m3:free',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: prompt }
      ],
      max_tokens: 500,
      temperature: 0.3
    });

    const req = https.request({
      hostname: 'openrouter.ai',
      path: '/api/v1/chat/completions',
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(data)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => { data += chunk; });
      res.on('end', () => {
        if (res.statusCode !== 200) {
          reject(new Error('OpenRouter ' + res.statusCode + ': ' + data));
          return;
        }
        try {
          const parsed = JSON.parse(data);
          const text = parsed.choices?.[0]?.message?.content?.trim();
          if (text) resolve(text);
          else reject(new Error('Prázdná odpověď'));
        } catch (e) {
          reject(new Error('Chyba parsování: ' + e.message));
        }
      });
    });

    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

/* ============================================================
 * Validace výstupu modelu
 * ============================================================ */

const POMLCKY = new RegExp('[\\u2010-\\u2015\\u2212]', 'u');
const RODOVE = /(viděl|viděla|videli|mohl|mohla|chtěl|chtěla|říkal|říkala|řekl|řekla|psal|psala|myslel|myslela)\b/u;
const ZARGON = /\bsloty\b/i;
/* Koncova otazka je zmrazena ve zpravy/overit.js: opener bez ni
   neni schvaleny text a do fronty nepatri. */
const OTAZKA = 'Mělo by to pro Vás využití?';

function overOtevreny(text) {
  if (!text || text.length > 500) return 'příliš dlouhý nebo prázdný';
  if (POMLCKY.test(text)) return 'obsahuje zakázanou pomlčku';
  if (RODOVE.test(text)) return 'není rodově neutrální';
  if (ZARGON.test(text)) return 'obsahuje systémový žargon';
  if (text.indexOf(OTAZKA) < 0) return 'chybí koncová otázka';
  return null;
}

/* ============================================================
 * Hlavní funkce: generuj opener
 * ============================================================ */

async function generujOpener(kontext, openRouterKey) {
  /* 1. Sestav prompt z kontextu leadu */
  const lead = kontext.lead;
  const firma = kontext.firma;

  const prompt = `Lead:
- Jméno: ${lead.full_name || lead.title || 'Neznámý'}
- Role: ${lead.title || 'Neznámá'}
- Firma: ${firma?.name || 'Neznámá'}
- Segment: ${firma?.segment || 'admin'}
- Velikost: ${firma?.job_salary_min ? 'nad 50' : 'do 50'} lidí
- Pain: ${firma?.pain || 'rutinní administrativní práce'}

Napiš opener podle pravidel výše.`;

  /* 2. Pokus o volání modelu (pokud je klíč v kontextu nebo v parametru) */
  let opener = null;
  let modelError = null;
  const klicModelu = kontext.openRouterKey || openRouterKey || '';

  if (klicModelu) {
    try {
      opener = await volejOpenRouter(klicModelu,
        `System: Jsi asistent pro obchodní outreach. Tvým úkolem je napsat první zprávu (opener) pro konkrétní lead.

Pravidla:
1. Vykání, množné číslo, rodově neutrální.
2. Krátce (max 300 znaků), dvě věty max.
3. První věta: pozorování o nich (z LinkedIn profilu/firmy).
4. Druhá věta: co děláme + konkrétní dopad pro NÍ.
5. Žádné superlativy, žádné "nejlepší/revoluční/zaručeně".
6. Žádné pomlčky (en dash, em dash, figure dash).
7. Končí otázkou: "Má smysl si povídat o tom za 15 minut?"

Vstup: JSON s leadem (jméno, role, firma, segment, velikost, pain, atd.)
Výstup: JEN text openeru, nic jiného.

Lead:
- Jméno: ${kontext.lead?.full_name || 'Neznámý'}
- Role: ${kontext.lead?.title || 'Neznámá'}
- Firma: ${kontext.firma?.name || 'Neznámá'}
- Segment: ${kontext.firma?.segment || 'admin'}
- Velikost: ${kontext.firma?.job_salary_min ? 'nad 50' : 'do 50'} lidí
- Pain: ${kontext.firma?.pain || 'rutinní administrativní práce'}

Napiš opener podle pravidel výše.`);
    } catch (e) {
      modelError = e.message;
    }
  }

  /* Osloveni bez koncove carky, tu nese veta za nim. S carkou
     by vychazely dve za sebou. */
  function osloveni(jmeno) {
    if (!jmeno) return 'Dobrý den';
    const j = String(jmeno).trim();
    if (!j) return 'Dobrý den';
    const slova = j.split(/\s+/);
    return 'Dobrý den, ' + slova[slova.length - 1];
  }

  /* 3. Fallback na deterministickou šablonu */
  if (!opener) {
    opener = osloveni(kontext.lead?.full_name || '') +
      ', všiml jsem si, že u ' + (kontext.firma?.name || 'vaší firmy') +
      ' často trávíte čas ' + (kontext.firma?.pain || 'rutinní administrativou') +
      '. Napadlo mě, že bychom Vám mohli jednu věc zautomatizovat zdarma, ' +
      'abyste viděli, jak se s tím pracuje. Mělo by to pro Vás využití?';
  }

/* 3. Validace výstupu */
  const chyba = overOtevreny(opener);
  if (chyba) {
    return { chyba: 'Nelze vygenerovat validní opener: ' + chyba };
  }

  return { opener, modelError };
}

module.exports = {
  generujOpener: generujOpener,
  volejOpenRouter: volejOpenRouter,
  overOtevreny: overOtevreny
};