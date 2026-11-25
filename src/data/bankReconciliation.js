/* D109 - ciste, konzervativni navrhy shod bankovni platby s fakturami. */

function list(value) {
  return Array.isArray(value) ? value : [];
}

function currency(record) {
  const raw = record && record.data && record.data.mena;
  return String(raw || record && record.mena || "CZK").trim().toUpperCase();
}

function amount(record) {
  const value = Number(record && (record.castka ?? record.amount));
  return Number.isFinite(value) ? Math.abs(value) : 0;
}

function reference(record) {
  return String(record && (record.cislo ?? record.reference) || "").trim().toLowerCase();
}

function isIncome(record) {
  const kind = String(
    record && (record.druh || record.typ || record.type || (record.data && record.data.typ)) || ""
  ).toLowerCase();
  if (["expense", "out", "vydaj", "naklad", "debit"].includes(kind)) return false;
  if (["income", "in", "prijem", "credit"].includes(kind)) return true;
  return Number(record && (record.castka ?? record.amount)) > 0;
}

function key(record) {
  const value = record && record.data && record.data.importKey;
  return typeof value === "string" && value !== "" ? value : null;
}

export function deduplicateImportedPayments(rows, existingPayments) {
  const seen = new Set(list(existingPayments).map(key).filter(Boolean));
  const unique = [];
  let duplicateCount = 0;
  for (const row of list(rows)) {
    const importKey = key(row);
    if (importKey && seen.has(importKey)) {
      duplicateCount += 1;
      continue;
    }
    if (importKey) seen.add(importKey);
    unique.push(row);
  }
  return { rows: unique, duplicateCount };
}

export function matchImportedPayments(rows, invoices, existingPayments) {
  const liveInvoices = list(invoices).filter((invoice) => invoice && !invoice.smazano);
  const livePayments = list(existingPayments).filter((payment) => payment && !payment.smazano);

  return list(rows).map((row) => {
    const rowAmount = amount(row);
    const rowCurrency = currency(row);
    if (!isIncome(row) || rowAmount <= 0) {
      return { ...row, candidateInvoiceIds: [], suggestedInvoiceId: null };
    }

    const candidates = liveInvoices.filter((invoice) => {
      if (currency(invoice) !== rowCurrency) return false;
      const state = String(invoice.stav || invoice.status || "unpaid").toLowerCase();
      if (state === "paid" || state === "zaplaceno") return false;
      const total = amount(invoice);
      const linked = livePayments
        .filter((payment) =>
          String(payment.data && payment.data.faktura || "") === String(invoice.id) &&
          currency(payment) === currency(invoice)
        )
        .reduce((sum, payment) => sum + amount(payment), 0);
      const remaining = Math.max(0, total - linked);
      return remaining > 0.009 && rowAmount <= remaining + 0.009;
    });

    const rowReference = reference(row);
    const byReference = rowReference
      ? candidates.filter((invoice) => reference(invoice) === rowReference)
      : [];
    const suggested = byReference.length === 1 ? byReference[0] : candidates.length === 1 ? candidates[0] : null;
    return {
      ...row,
      candidateInvoiceIds: candidates.map((invoice) => String(invoice.id)),
      suggestedInvoiceId: suggested ? String(suggested.id) : null,
    };
  });
}
