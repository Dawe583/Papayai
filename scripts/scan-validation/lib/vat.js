/* DPH matematika pro korpus - stejna logika jako na realnych uctenkach:
   z castky vcetne DPH se vypocte zaklad a dan se zaoahrouhlenim na 2 desetiny
   (half-up, cesky standard). Generator i ground truth ctou z tehoz vypoctu,
   takze PNG a JSON nemuzou nikdy nesouhlasit. */

export function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/* items: [{total, rate}] - total je castka vcetne DPH.
   Vraci [{rate, base, vat, total}] serazene podle sazby. */
export function vatBreakdown(items) {
  const byRate = new Map();
  for (const it of items) {
    byRate.set(it.rate, round2((byRate.get(it.rate) || 0) + it.total));
  }
  return [...byRate.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([rate, total]) => {
      const vat = round2(total - total / (1 + rate / 100));
      return { rate, base: round2(total - vat), vat, total };
    });
}

/* Shoda s pravidly extrakce: vatRate = sazba s nejvyssi castkou DPH,
   vatAmount = suma DPH pres vsechny sazby. */
export function extractionTruth(vatRows) {
  if (vatRows.length === 0) return { vatRate: null, vatAmount: null };
  const vatAmount = round2(vatRows.reduce((s, r) => s + r.vat, 0));
  const top = vatRows.reduce((best, r) => (r.vat > best.vat ? r : best), vatRows[0]);
  return { vatRate: top.rate, vatAmount };
}
