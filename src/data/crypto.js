/* D86 - crypto tracker z verejneho CoinGecko API, bez klice. */
const API =
  "https://api.coingecko.com/api/v3/simple/price" +
  "?ids=bitcoin,ethereum,solana&vs_currencies=czk,usd&include_24hr_change=true";

const MAP = [
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum" },
  { id: "solana", symbol: "SOL", name: "Solana" },
];

export async function fetchCrypto() {
  const res = await fetch(API, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error("Rates unavailable");
  const raw = await res.json();
  return MAP.map((coin) => {
    const r = raw[coin.id] || {};
    return {
      ...coin,
      czk: r.czk ?? null,
      usd: r.usd ?? null,
      change: r.usd_24h_change ?? null,
    };
  });
}

export function money(value, currency = "CZK") {
  if (value == null) return "Not recorded";
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(value);
  } catch {
    return String(value);
  }
}
