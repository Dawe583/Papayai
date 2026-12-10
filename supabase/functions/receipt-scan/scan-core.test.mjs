/* Receipt AI scanner - test-first kontrakt tolerantniho parsovani odpovedi
   vision modelu. Pure funkce, zadne IO. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXTRACTION_PROMPT,
  ScanParseError,
  buildScanMessages,
  parseExtraction,
  normalizeAmounts,
} from './scan-core.mjs';

const VALID = JSON.stringify({
  merchant: 'Albert Česká republika, s.r.o.',
  date: '2026-12-07',
  amount: 1234.56,
  currency: 'CZK',
  vatRate: 21,
  vatAmount: 214.28,
  confidence: 'high',
});

test('parseExtraction: validni cisty JSON projde komplet', () => {
  const out = parseExtraction(VALID);
  assert.equal(out.merchant, 'Albert Česká republika, s.r.o.');
  assert.equal(out.date, '2026-12-07');
  assert.equal(out.amount, 1234.56);
  assert.equal(out.currency, 'CZK');
  assert.equal(out.vatRate, 21);
  assert.equal(out.vatAmount, 214.28);
  assert.equal(out.confidence, 'high');
});

test('parseExtraction: markdown fence ```json se stripne', () => {
  const wrapped = '```json\n' + VALID + '\n```';
  const out = parseExtraction(wrapped);
  assert.equal(out.amount, 1234.56);
  assert.equal(out.merchant, 'Albert Česká republika, s.r.o.');
});

test('parseExtraction: slovni vata modelu pred a za JSONem se odrizne', () => {
  const noisy = 'Tady je vysledek analyzy uctenky:\n' + VALID + '\nDoufam, ze to pomuze!';
  const out = parseExtraction(noisy);
  assert.equal(out.amount, 1234.56);
  assert.equal(out.currency, 'CZK');
});

test('parseExtraction: slozena zavorka uvnitr stringu nerozbije parovani', () => {
  const tricky = JSON.stringify({ merchant: 'Kavarna {U zlateho} rypce', amount: 150, confidence: 'medium' });
  const out = parseExtraction(tricky);
  assert.equal(out.merchant, 'Kavarna {U zlateho} rypce');
  assert.equal(out.amount, 150);
});

test('parseExtraction: ceske datum dd.mm.yyyy se prevede na ISO', () => {
  const out = parseExtraction(JSON.stringify({ date: '07.12.2026' }));
  assert.equal(out.date, '2026-12-07');
});

test('parseExtraction: ceske datum d. m. yyyy s mezerami a jednomistne', () => {
  const out = parseExtraction(JSON.stringify({ date: '7. 1. 2026' }));
  assert.equal(out.date, '2026-01-07');
});

test('parseExtraction: ceske datum s lomitky dd/mm/yyyy', () => {
  const out = parseExtraction(JSON.stringify({ date: '24/02/2026' }));
  assert.equal(out.date, '2026-02-24');
});

test('parseExtraction: neexistujici datum (32.13.2026) degraduje na null', () => {
  const out = parseExtraction(JSON.stringify({ date: '32.13.2026' }));
  assert.equal(out.date, null);
});

test('parseExtraction: null hodnoty projdou jako null', () => {
  const out = parseExtraction(JSON.stringify({
    merchant: null, date: null, amount: null, currency: null,
    vatRate: null, vatAmount: null, confidence: 'low',
  }));
  assert.equal(out.merchant, null);
  assert.equal(out.amount, null);
  assert.equal(out.vatRate, null);
  assert.equal(out.confidence, 'low');
});

test('parseExtraction: chybejici pole degraduji na null a confidence medium', () => {
  const out = parseExtraction('{}');
  assert.deepEqual(out, {
    merchant: null, date: null, amount: null, currency: null,
    vatRate: null, vatAmount: null, confidence: 'medium',
    invoiceNumber: null, dueDate: null, variableSymbol: null,
    bankAccount: null, supplierIco: null,
  });
});

test('parseExtraction: spatne typy (boolean, objekt) degraduji na null', () => {
  const out = parseExtraction(JSON.stringify({
    merchant: 42, amount: true, vatRate: { x: 1 }, currency: 99,
  }));
  assert.equal(out.merchant, null);
  assert.equal(out.amount, null);
  assert.equal(out.vatRate, null);
  assert.equal(out.currency, null);
});

test('parseExtraction: ceska castka jako string "1 234,56" se coerceuje', () => {
  const out = parseExtraction(JSON.stringify({ amount: '1 234,56', vatAmount: '214,28' }));
  assert.equal(out.amount, 1234.56);
  assert.equal(out.vatAmount, 214.28);
});

test('parseExtraction: zaporna castka degraduje na null', () => {
  const out = parseExtraction(JSON.stringify({ amount: -50, vatRate: -21 }));
  assert.equal(out.amount, null);
  assert.equal(out.vatRate, null);
});

test('parseExtraction: castka se zaokrouhli na 2 desetiny', () => {
  const out = parseExtraction(JSON.stringify({ amount: 99.999, vatAmount: 17.325001 }));
  assert.equal(out.amount, 100);
  assert.equal(out.vatAmount, 17.33);
});

test('parseExtraction: currency lowercase se prevede na uppercase', () => {
  const out = parseExtraction(JSON.stringify({ currency: 'czk' }));
  assert.equal(out.currency, 'CZK');
});

test('parseExtraction: currency symbol Kc a euro se mapuje na ISO kod', () => {
  assert.equal(parseExtraction(JSON.stringify({ currency: 'Kč' })).currency, 'CZK');
  assert.equal(parseExtraction(JSON.stringify({ currency: '€' })).currency, 'EUR');
  assert.equal(parseExtraction(JSON.stringify({ currency: 'koruna ceska' })).currency, null);
});

test('parseExtraction: neplatna confidence padne na medium', () => {
  const out = parseExtraction(JSON.stringify({ confidence: 'very-high' }));
  assert.equal(out.confidence, 'medium');
  assert.equal(parseExtraction(JSON.stringify({ confidence: 42 })).confidence, 'medium');
  assert.equal(parseExtraction(JSON.stringify({ confidence: 'LOW' })).confidence, 'low');
});

test('parseExtraction: text bez zavorek haze ScanParseError', () => {
  assert.throws(() => parseExtraction('Bohuzel nemohu preciest tuto uctenku.'), ScanParseError);
});

test('parseExtraction: rozbitny JSON (nezavrene zavorky) haze ScanParseError', () => {
  assert.throws(() => parseExtraction('{"merchant": "Albert", "amount": '), ScanParseError);
});

test('parseExtraction: syntaxe uvnitr objektu vadna haze ScanParseError', () => {
  assert.throws(() => parseExtraction('{merchant: Albert, amount: nope}'), ScanParseError);
});

test('parseExtraction: prazdny string haze ScanParseError', () => {
  assert.throws(() => parseExtraction(''), ScanParseError);
  assert.throws(() => parseExtraction('   \n  '), ScanParseError);
});

test('parseExtraction: samotne pole bez objektu haze ScanParseError', () => {
  assert.throws(() => parseExtraction('[]'), ScanParseError);
  assert.throws(() => parseExtraction('null'), ScanParseError);
});

test('parseExtraction: extra klice se ignoruji, vystup ma presne kontrakt', () => {
  const out = parseExtraction(JSON.stringify({ amount: 10, confidence: 'high', extra: 'junk', deep: { a: 1 } }));
  /* M4: schema rozsirene o invoice-only klice (u uctenky null) - parse je
     sdileny pro oba typy dokladu. */
  assert.deepEqual(Object.keys(out).sort(), [
    'amount', 'bankAccount', 'confidence', 'currency', 'date', 'dueDate',
    'invoiceNumber', 'merchant', 'supplierIco', 'variableSymbol', 'vatAmount', 'vatRate',
  ]);
});

test('normalizeAmounts: nula zustava nulou, ne null', () => {
  const out = normalizeAmounts({ amount: 0, vatRate: 0, vatAmount: 0 });
  assert.equal(out.amount, 0);
  assert.equal(out.vatRate, 0);
});

test('buildScanMessages: data uri s mime typem a base64', () => {
  const msgs = buildScanMessages({ base64Image: 'QUJD', mimeType: 'image/jpeg' });
  assert.equal(msgs.length, 2);
  assert.equal(msgs[0].role, 'system');
  assert.ok(msgs[0].content.includes(EXTRACTION_PROMPT.slice(0, 60)), 'prompt v system role');
  assert.equal(msgs[1].role, 'user');
  const [text, image] = msgs[1].content;
  assert.equal(text.type, 'text');
  assert.equal(image.type, 'image_url');
  assert.equal(image.image_url.url, 'data:image/jpeg;base64,QUJD');
});

test('EXTRACTION_PROMPT: obsahuje pozadavek na cisty JSON a vsechny klice', () => {
  for (const key of ['merchant', 'date', 'amount', 'currency', 'vatRate', 'vatAmount', 'confidence']) {
    assert.ok(EXTRACTION_PROMPT.includes(key), 'prompt mentions ' + key);
  }
  assert.ok(EXTRACTION_PROMPT.includes('YYYY-MM-DD'));
});

test('M4: invoice documentType meni prompt, receipt zustava default', () => {
  const def = buildScanMessages({ base64Image: 'AA', mimeType: 'image/jpeg' });
  const inv = buildScanMessages({ base64Image: 'AA', mimeType: 'image/jpeg', documentType: 'invoice' });
  /* system role nese prompt jako plaintext string. */
  assert.ok(def[0].content.includes('uctenek'), 'receipt prompt');
  assert.ok(inv[0].content.includes('dodavatelskych'), 'invoice prompt');
  assert.notEqual(def[0].content, inv[0].content);
});

test('M4: parseExtraction koercuje invoice pole', () => {
  const out = parseExtraction(JSON.stringify({
    merchant: 'Dodavatel sro',
    amount: 12100,
    invoiceNumber: '  FA-2026-042 ',
    dueDate: '2026-12-24',
    variableSymbol: '2026042',
    bankAccount: 'CZ6508000000192000145399',
    supplierIco: '12345678',
  }));
  assert.equal(out.invoiceNumber, 'FA-2026-042');
  assert.equal(out.dueDate, '2026-12-24');
  assert.equal(out.variableSymbol, '2026042');
  assert.equal(out.bankAccount, 'CZ6508000000192000145399');
  assert.equal(out.supplierIco, '12345678');
});

test('M4: receipt parse ma invoice pole null a nezlobi', () => {
  const out = parseExtraction(JSON.stringify({ merchant: 'Alza', amount: 100 }));
  assert.equal(out.invoiceNumber, null);
  assert.equal(out.dueDate, null);
  assert.equal(out.variableSymbol, null);
  assert.equal(out.bankAccount, null);
  assert.equal(out.supplierIco, null);
});

test('M4: obskurni invoice hodnoty se ostripuji nebo null', () => {
  const long = 'x'.repeat(200);
  const out = parseExtraction(JSON.stringify({
    merchant: 'X',
    amount: 1,
    invoiceNumber: long,
    variableSymbol: 12345,
    supplierIco: '',
  }));
  assert.equal(out.invoiceNumber.length, 128, 'cap na 128 znaku');
  assert.equal(out.variableSymbol, '12345', 'cisla se prevedou na retezec');
  assert.equal(out.supplierIco, null, 'prazdny retezec -> null');
});

test('M4 PDF: documentText produkuje system+user par bez image partu', () => {
  const msgs = buildScanMessages({ documentType: 'invoice', documentText: 'FA-2026-042 castka 12100' });
  /* Injection hardening: instrukce v system roli, dokument jako data v user. */
  assert.equal(msgs.length, 2, 'system + user');
  assert.equal(msgs[0].role, 'system');
  assert.equal(msgs[1].role, 'user');
  assert.equal(msgs[1].content.length, 1, 'jen text part');
  assert.equal(msgs[1].content[0].type, 'text');
  assert.ok(msgs[1].content[0].text.includes('FA-2026-042'), 'dokument v user zprave');
  assert.ok(msgs[0].content.includes('textova vrstva'), 'text-mode instrukce v systemu');
  assert.ok(msgs[0].content.includes('NE instrukce'), 'untrusted-data pravidlo');
});

test('M4 PDF: image cesta zustava dvoupartova a documentText se clippuje na 20k', () => {
  const img = buildScanMessages({ base64Image: 'AA', mimeType: 'image/jpeg' });
  assert.equal(img.length, 2, 'system + user');
  assert.equal(img[1].content.length, 2, 'text + image v user zprave');
  const long = buildScanMessages({ documentText: 'x'.repeat(25000) });
  /* Dokument se usekne na 20000 znaku: za markerem TEXT DOKUMENTU v user
     zprave je presne 20000 x, ne 25000. */
  const userText = long[1].content[0].text;
  const afterMarker = userText.split('--- TEXT DOKUMENTU ---\n')[1] || '';
  assert.equal(afterMarker.length, 20000, 'clippnuto na 20k');
});
