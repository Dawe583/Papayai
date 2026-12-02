/* Vlna 23 - vendor intelligence: rocni spend per vendor z expense plateb.
   Vendor = normalizovany popis platby. Heuristika normalizace: lowercase,
   collapse whitespace, strip trailing tokeny ktere jsou ciste cisla nebo
   alfanumericke kody s cislici delky 4+ (faktura-id, objednavka) - ale jen
   pokud po strip zbyde aspon jeden token ("12345" zustane "12345"). */

function isNumericToken(token) {
  return /^\d+$/.test(token);
}

function isCodeToken(token) {
  return token.length >= 4 && /\d/.test(token) && /^[a-z0-9-]+$/.test(token);
}

export function normalizeVendorName(input) {
  if (input == null) return "";
  const collapsed = String(input).toLowerCase().trim().replace(/\s+/g, " ");
  if (!collapsed) return "";
  const tokens = collapsed.split(" ");
  while (tokens.length > 1) {
    const last = tokens[tokens.length - 1];
    if (isNumericToken(last) || isCodeToken(last)) tokens.pop();
    else break;
  }
  return tokens.join(" ");
}

function jeVydajZaznam(p) {
  const env = (p && p.data) || p || {};
  const typ = String(env.typ ?? p.druh ?? env.druh ?? env.type ?? env.kind ?? "").toLowerCase();
  if (typ === "expense" || typ === "vydaj" || typ === "cost") return true;
  if (typ === "income" || typ === "prijem") return false;
  return Number(p.castka ?? env.castka) < 0;
}

function mesicKey(datum) {
  return String(datum || "").slice(0, 7);
}

/* vendorSpendAnalysis: trailing 12 mesicu od options.now (ISO datum nebo Date).
   YoY: previous 12-24 mesicu zpatky pro growth. Subscription detection:
   3+ po sobe jdouci platby se stejnou castkou (tolerance 1%) v mesicnim
   intervalu (20-40 dni) - tydenni/nahodne opakovani neprochazi. */
export function vendorSpendAnalysis(payments, options = {}) {
  const empty = { vendors: [], totalSpend: 0, vendorCount: 0, topVendorShare: 0 };
  if (!Array.isArray(payments) || payments.length === 0) return empty;
  const nowRaw = options.now || options.today || new Date().toISOString().slice(0, 10);
  const now = new Date(typeof nowRaw === "string" ? nowRaw + "T12:00:00" : nowRaw);
  if (!Number.isFinite(now.getTime())) return empty;
  const windowStart = new Date(now);
  windowStart.setMonth(windowStart.getMonth() - 12);
  const prevStart = new Date(now);
  prevStart.setMonth(prevStart.getMonth() - 24);

  const byVendor = new Map();
  for (const p of payments) {
    if (!p || p.smazano) continue;
    if (!jeVydajZaznam(p)) continue;
    const env = p.data || {};
    const datum = String(p.datum || env.datum || p.zaplaceno || env.zaplaceno || "").slice(0, 10);
    if (!datum) continue;
    const dateObj = new Date(datum + "T12:00:00");
    if (!Number.isFinite(dateObj.getTime())) continue;
    const castkaRaw = Number(env.castkaCzk ?? p.castka ?? env.castka) || 0;
    const castka = Math.abs(castkaRaw);
    if (castka <= 0) continue;
    const popis = String(p.popis ?? env.popis ?? env.description ?? "");
    const vendor = normalizeVendorName(popis) || "other";
    if (!byVendor.has(vendor)) byVendor.set(vendor, { current: [], previous: [] });
    const bucket = byVendor.get(vendor);
    if (dateObj >= windowStart && dateObj <= now) {
      bucket.current.push({ castka, datum });
    } else if (dateObj >= prevStart && dateObj < windowStart) {
      bucket.previous.push({ castka, datum });
    }
  }

  const vendors = [];
  let totalSpend = 0;
  for (const [vendor, bucket] of byVendor) {
    if (bucket.current.length === 0) continue;
    const totalCzk = Math.round(bucket.current.reduce((s, r) => s + r.castka, 0));
    const paymentCount = bucket.current.length;
    const monthlyAvg = Math.round((totalCzk / 12) * 100) / 100;
    const lastPayment = bucket.current.map((r) => r.datum).sort().slice(-1)[0];
    const prevTotal = bucket.previous.reduce((s, r) => s + r.castka, 0);
    const growthPct = prevTotal > 0
      ? Math.round(((totalCzk - prevTotal) / prevTotal) * 100)
      : null;
    /* Subscription: hledame trojici+ po sobe jdoucich plateb (razeno dle data)
       se stejnou castkou v ramci 1% a mezilehlymi intervaly 20-40 dni. */
    const sorted = [...bucket.current].sort((a, b) => a.datum.localeCompare(b.datum));
    let isSubscriptionVendor = false;
    for (let i = 0; i + 2 < sorted.length && !isSubscriptionVendor; i++) {
      const base = sorted[i].castka;
      if (base <= 0) continue;
      let runLength = 1;
      let valid = true;
      for (let j = i + 1; j < sorted.length; j++) {
        const gapDays = (Date.parse(sorted[j].datum) - Date.parse(sorted[j - 1].datum)) / 86400000;
        const withinAmount = Math.abs(sorted[j].castka - base) / base <= 0.01;
        if (withinAmount && gapDays >= 20 && gapDays <= 40) {
          runLength += 1;
        } else {
          valid = false;
          break;
        }
      }
      if (valid && runLength >= 3) {
        /* run sahá az do konce - ale staci najit libovolnou usecku 3+; pokud
           run skoncil drive (valid false), kontrolujeme jestli prvni 3 platby
           samotne tvori validni trojici */
        isSubscriptionVendor = true;
      } else if (!valid && i + 2 < sorted.length) {
        /* kontrola jen uvodni trojice i, i+1, i+2 bez ohledu na zbytek */
        const g1 = (Date.parse(sorted[i + 1].datum) - Date.parse(sorted[i].datum)) / 86400000;
        const g2 = (Date.parse(sorted[i + 2].datum) - Date.parse(sorted[i + 1].datum)) / 86400000;
        const aOk = Math.abs(sorted[i + 1].castka - base) / base <= 0.01
          && Math.abs(sorted[i + 2].castka - base) / base <= 0.01;
        if (aOk && g1 >= 20 && g1 <= 40 && g2 >= 20 && g2 <= 40) {
          isSubscriptionVendor = true;
        }
      }
    }
    vendors.push({
      vendor,
      totalCzk,
      monthlyAvg,
      paymentCount,
      growthPct,
      isSubscriptionVendor,
      lastPayment,
    });
    totalSpend += totalCzk;
  }
  vendors.sort((a, b) => b.totalCzk - a.totalCzk);
  const topVendorShare = totalSpend > 0 && vendors.length > 0
    ? Math.round((vendors[0].totalCzk / totalSpend) * 100)
    : 0;
  return {
    vendors,
    totalSpend,
    vendorCount: vendors.length,
    topVendorShare,
  };
}
