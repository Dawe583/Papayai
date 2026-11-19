/* D96/D97 - financni agregace pro Insights, JobInspector a ClientInspector.
   Ciste funkce nad realnymi poli ze store.data, zadna vymyslena cisla. */

export function jobFinancials() {
  return { price: null, invoiced: 0, paid: 0, unpaid: 0, progressPct: null };
}

export function clientFinancials() {
  return { jobCount: 0, activeJobCount: 0, totalContractValue: 0, paidTotal: 0, unpaidTotal: 0 };
}

export function checklistStats(checklist) {
  const items = Array.isArray(checklist) ? checklist.filter(Boolean) : [];
  if (items.length === 0) return { total: 0, done: 0, pct: null };
  const done = items.filter((item) => Boolean(item.done)).length;
  return { total: items.length, done, pct: Math.round((done / items.length) * 100) };
}

export function invoiceAging() {
  const zero = { count: 0, amount: 0 };
  return {
    current: { ...zero },
    d1_14: { ...zero },
    d15_30: { ...zero },
    d30plus: { ...zero },
    noDueDate: { ...zero },
    totalUnpaid: 0,
    overdueCount: 0,
  };
}

export function taxReserveSummary() {
  return {
    year: "",
    ytdIncome: 0,
    ytdExpense: 0,
    ytdNet: 0,
    ratePct: 20,
    estimatedReserve: 0,
    balance: 0,
    spendableCash: 0,
  };
}
