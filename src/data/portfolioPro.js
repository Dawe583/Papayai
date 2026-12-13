/* D107 - rozsirena P&L analytika portfolia (Cost Basis, Unrealized P&L,
   Best/Worst Performer) a priprava CSV radku pro export.
   Komentare cesky bez diakritiky, pouze ASCII a zadne zakazane pomlcky. */

export const PORTFOLIO_CSV_COLUMNS = [
  { key: "symbol", label: "Symbol" },
  { key: "coinId", label: "Coin ID" },
  { key: "amount", label: "Amount" },
  { key: "priceBuy", label: "Buy Price" },
  { key: "currentPrice", label: "Current Price" },
  { key: "costBasis", label: "Cost Basis" },
  { key: "currentValue", label: "Current Value" },
  { key: "unrealizedPnl", label: "Unrealized P&L" },
  { key: "unrealizedPnlPct", label: "Unrealized P&L (%)" },
  { key: "date", label: "Date" },
];

function extractNumericPrice(entry) {
  if (Number.isFinite(entry) && entry >= 0) return entry;
  if (entry && typeof entry === "object") {
    const raw = entry.current_price ?? entry.price ?? entry.usd;
    if (typeof raw !== "number" && !(typeof raw === "string" && raw.trim())) return null;
    const p = Number(raw);
    if (Number.isFinite(p) && p >= 0) return p;
  }
  return null;
}

function buildPriceLookup(prices) {
  const map = new Map();
  if (Array.isArray(prices)) {
    for (const item of prices) {
      if (!item || item.id == null) continue;
      const num = extractNumericPrice(item);
      if (num !== null) map.set(String(item.id), num);
    }
    return map;
  }
  if (prices instanceof Map) {
    for (const [k, v] of prices.entries()) {
      const num = extractNumericPrice(v);
      if (num !== null) map.set(String(k), num);
    }
    return map;
  }
  if (prices && typeof prices === "object") {
    for (const [k, v] of Object.entries(prices)) {
      const num = extractNumericPrice(v);
      if (num !== null) map.set(String(k), num);
    }
  }
  return map;
}

function performerSummary(row) {
  if (!row) return null;
  return {
    id: row.id,
    coinId: row.coinId,
    symbol: row.symbol,
    amount: row.amount,
    priceBuy: row.priceBuy,
    price: row.price,
    costBasis: row.costBasis,
    currentValue: row.currentValue,
    unrealizedPnl: row.unrealizedPnl,
    unrealizedPnlPct: row.unrealizedPnlPct,
  };
}

/* Spocita costBasis, currentValue, unrealizedPnl, unrealizedPnlPct,
   bestPerformer a worstPerformer ze skutecnych drzeb a aktualnich cen. */
export function analyzePortfolioPro(holdings, prices) {
  const list = Array.isArray(holdings) ? holdings : [];
  const priceMap = buildPriceLookup(prices);

  const rows = [];
  const pricedRows = [];
  let costBasis = 0;
  let currentValue = 0;
  let unpricedCount = 0;

  for (const h of list) {
    if (!h || typeof h !== "object") continue;
    const amount = Number.isFinite(h.amount) && h.amount > 0 ? h.amount : null;
    const priceBuy = Number.isFinite(h.priceBuy) && h.priceBuy > 0 ? h.priceBuy : null;
    const rowCost = amount !== null && priceBuy !== null ? amount * priceBuy : null;
    const coinKey = h.coinId != null ? String(h.coinId) : "";
    const price = coinKey && priceMap.has(coinKey) ? priceMap.get(coinKey) : null;

    let rowValue = null;
    let rowPnl = null;
    let rowPnlPct = null;

    if (price !== null && amount !== null && rowCost !== null) {
      rowValue = amount * price;
      rowPnl = rowValue - rowCost;
      rowPnlPct = rowCost > 0 ? (rowPnl / rowCost) * 100 : null;
      costBasis += rowCost;
      currentValue += rowValue;
    } else {
      unpricedCount += 1;
    }

    const enriched = {
      ...h,
      price,
      costBasis: rowCost,
      currentValue: rowValue,
      unrealizedPnl: rowPnl,
      unrealizedPnlPct: rowPnlPct,
    };
    rows.push(enriched);
    if (rowValue !== null && rowPnlPct !== null) {
      pricedRows.push(enriched);
    }
  }

  const unrealizedPnl = currentValue - costBasis;
  const unrealizedPnlPct = costBasis > 0 ? (unrealizedPnl / costBasis) * 100 : null;

  let bestRow = null;
  let worstRow = null;
  for (const row of pricedRows) {
    if (
      !bestRow ||
      row.unrealizedPnlPct > bestRow.unrealizedPnlPct ||
      (row.unrealizedPnlPct === bestRow.unrealizedPnlPct &&
        row.unrealizedPnl > bestRow.unrealizedPnl)
    ) {
      bestRow = row;
    }
    if (
      !worstRow ||
      row.unrealizedPnlPct < worstRow.unrealizedPnlPct ||
      (row.unrealizedPnlPct === worstRow.unrealizedPnlPct &&
        row.unrealizedPnl < worstRow.unrealizedPnl)
    ) {
      worstRow = row;
    }
  }

  return {
    costBasis,
    currentValue,
    unrealizedPnl,
    unrealizedPnlPct,
    bestPerformer: performerSummary(bestRow),
    worstPerformer: performerSummary(worstRow),
    pricedCount: pricedRows.length,
    unpricedCount,
    rows,
  };
}

/* Prevod analyzy portfolia na radky pro CSV export. */
export function buildPortfolioCsvRows(analysis) {
  const rows = analysis && Array.isArray(analysis.rows) ? analysis.rows : [];
  return rows.map((r) => ({
    symbol: String(r.symbol || r.coinId || "").toUpperCase(),
    coinId: r.coinId || "",
    amount: r.amount ?? "",
    priceBuy: r.priceBuy ?? "",
    currentPrice: r.price ?? "",
    costBasis: r.costBasis !== null && r.costBasis !== undefined ? r.costBasis : "",
    currentValue: r.currentValue !== null && r.currentValue !== undefined ? r.currentValue : "",
    unrealizedPnl:
      r.unrealizedPnl !== null && r.unrealizedPnl !== undefined ? r.unrealizedPnl : "",
    unrealizedPnlPct:
      r.unrealizedPnlPct !== null && r.unrealizedPnlPct !== undefined
        ? r.unrealizedPnlPct.toFixed(2)
        : "",
    date: r.date || "",
  }));
}
