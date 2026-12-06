/* P3 client portal - owner-side share helpers.
   Cista logika bez Reactu/DOM: klasifikace share radku z public.portal_shares
   (RLS owner select) a sestaveni klientovskeho odkazu. Server zustava
   autorita - portal_read_share znovu overuje revokaci i expiraci pri kazdem
   cteni; tady se jen rozhoduje, co ma smysl ukazat vlastnikovi. */

function nowMs(now) {
  if (now instanceof Date) return now.getTime();
  const n = Number(now);
  return Number.isFinite(n) ? n : Date.now();
}

/* Stavy: revoked ma prednost (uzivatel ho zrusil), pak expirace.
   Nezname/chybne datum expirace se povazuje za aktivni - server ma
   expires_at NOT NULL a definitivni verdikt dela az pri cteni. */
export function portalShareState(share, now = new Date()) {
  if (!share || typeof share !== "object") return "invalid";
  if (share.revoked_at) return "revoked";
  const expires = Date.parse(share.expires_at || "");
  if (Number.isFinite(expires) && expires <= nowMs(now)) return "expired";
  return "active";
}

function createdMs(share) {
  const t = Date.parse(share && share.created_at ? share.created_at : "");
  return Number.isFinite(t) ? t : 0;
}

/* Vrati vsechny radky obohacene o state + seskupene seznamy.
   latestActive je nejnovejsi aktivni share (podle created_at, pak
   expires_at) - presne ten, ktery ma UI nabidnout ke kopirovani/revokaci. */
export function summarizePortalShares(rows, now = new Date()) {
  const list = Array.isArray(rows)
    ? rows.filter((row) => row && typeof row === "object")
    : [];
  const all = list.map((row) => ({ ...row, state: portalShareState(row, now) }));
  const active = all.filter((row) => row.state === "active");
  active.sort((a, b) => {
    const byCreated = createdMs(b) - createdMs(a);
    if (byCreated !== 0) return byCreated;
    return Date.parse(b.expires_at || "") - Date.parse(a.expires_at || "") || 0;
  });
  return {
    all,
    active,
    latestActive: active[0] || null,
    expired: all.filter((row) => row.state === "expired"),
    revoked: all.filter((row) => row.state === "revoked"),
  };
}

/* Klientsky odkaz ve stejnem tvaru, jaky pouziva App.jsx routing:
   origin + pathname + #portal/<token>. Prazdny token = prazdny odkaz. */
export function portalShareLink(token, origin = "", pathname = "") {
  if (!token) return "";
  const base = String(origin || "").replace(/\/+$/, "");
  const path = String(pathname || "");
  return base + path + "#portal/" + String(token);
}
