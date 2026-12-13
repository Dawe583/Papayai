/* D110 B1 - cista mapovaci logika Fio API pohybu na radky plateb.
   Bez IO, bez vymyslenych dat. Runtime-agnostic (Node i Deno) - sdileno
   edge funkci i node:test kontraktem (stejny pattern jako digest-core). */

/* Fio API pohyb -> radek platby. castka nezaporna (check constraint
   platby_money_nonnegative), znamenko nese druh/data.typ. vs jde do data.vs
   pro parovani na faktury (bank reconciliation se deje client-side jako u
   CSV importu). Neplatny pohyb vraci null. */
export function movementToPayment(m, workspaceId) {
  if (!m || typeof m !== "object") return null;
  const ws = typeof workspaceId === "string" ? workspaceId.trim() : "";
  if (!ws) return null;
  const amount = Math.abs(Number(m.column1 && m.column1.value));
  if (!Number.isFinite(amount) || amount === 0) return null;
  const dateRaw = m.column0 && m.column0.value;
  const date = typeof dateRaw === "string" ? dateRaw.slice(0, 10) : null;
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = new Date(date + "T00:00:00Z");
  if (!Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== date) return null;
  const txId = m.column22 && m.column22.value != null ? String(m.column22.value) : null;
  if (!txId) return null;
  const out = Number(m.column1 && m.column1.value) < 0;
  const vs = m.column5 && m.column5.value != null ? String(m.column5.value) : "";
  const counterparty = m.column10 && m.column10.value != null ? String(m.column10.value) : "";
  const message = m.column16 && m.column16.value != null ? String(m.column16.value) : "";
  const note = [counterparty, message].filter(Boolean).join(" - ") || "Fio payment";
  return {
    id: "fio:" + txId,
    workspace_id: ws,
    zakazka: null,
    cislo: null,
    castka: amount,
    druh: out ? "vydaj" : "prijem",
    zaplaceno: date,
    data: {
      popis: note.slice(0, 500),
      typ: out ? "out" : "in",
      importKey: "fio:" + txId,
      importSource: "fio-api",
      importReference: vs || undefined,
      vs: vs || undefined,
      counterparty: counterparty || undefined,
    },
  };
}

/* Pole pohybu z transakcniho listu -> deduplikovane radky plateb.
   Nevalidni pohyby se zahazuji, duplicitni transactionId vyhrava prvni
   vyskyt (Fio API obcas vrati stejny pohyb v prekryvnem okne). */
export function movementsToPaymentRows(txs, workspaceId) {
  const rows = [];
  const seen = new Set();
  for (const m of Array.isArray(txs) ? txs : []) {
    const row = movementToPayment(m, workspaceId);
    if (row && !seen.has(row.id)) {
      seen.add(row.id);
      rows.push(row);
    }
  }
  return rows;
}

/* Vytazeni transakcniho listu z Fio odpovedi - defenzivne proti chybejicim
   urovnim (prazdne obdobi, API zmena). */
export function extractTransactions(fioResponse) {
  const statement = fioResponse && fioResponse.accountStatement;
  const list = statement && statement.transactionList;
  const txs = list && list.transaction;
  return Array.isArray(txs) ? txs : [];
}
