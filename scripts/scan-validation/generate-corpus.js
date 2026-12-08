/* Generator korpusu: z definic v receipts.js vyrendruje PNG uctenky
   a zapise ground truth JSON ke kazde z nich. Deterministicke (seedovane
   PRNG), takze vysledek je reprodukovatelny a diff stabilni.

   Pouziti: node scripts/scan-validation/generate-corpus.js */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderReceipt } from './lib/render.js';
import { corpus } from './receipts.js';

const here = dirname(fileURLToPath(import.meta.url));
const corpusDir = join(here, 'corpus');
mkdirSync(corpusDir, { recursive: true });

for (const receipt of corpus()) {
  const png = renderReceipt(receipt.ops, receipt.layout);
  writeFileSync(join(corpusDir, receipt.file + '.png'), png);

  const truth = {
    file: receipt.file + '.png',
    note: receipt.note,
    expected: {
      merchant: receipt.merchant,
      date: receipt.dateIso,
      amount: receipt.amount,
      currency: 'CZK',
      vatRate: receipt.truth.vatRate,
      vatAmount: receipt.truth.vatAmount,
    },
  };
  writeFileSync(join(corpusDir, receipt.file + '.json'), JSON.stringify(truth, null, 2) + '\n');
  console.log(
    `${receipt.file}.png  ${(png.length / 1024).toFixed(1)} kB  ` +
      `amount=${receipt.amount} vatRate=${receipt.truth.vatRate} vatAmount=${receipt.truth.vatAmount}`,
  );
}
console.log('corpus generated:', corpusDir);
