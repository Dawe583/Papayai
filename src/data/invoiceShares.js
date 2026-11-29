/* D111 - invoice share links. Cista domenova logika: snapshot firemniho
   profilu pro share payload, skladani verejneho linku, vyber aktivniho
   share ze seznamu. Zadny IO - supabase dotazy a RPC delaji views. */

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

/* Snapshot firemnich udaju pro invoice_create_share. Uklada se k share,
   protoze company profil zije local-only v prohlizeci a klient ho jinak
   nikdy neuvidi. IBAN se uklada jen jako validni retezec - nevalidni vstup
   by klientovi vyrobil rozbitou QR platbu. */
export function buildShareSnapshot(profile, { iban, ibanValid } = {}) {
  const src = profile && typeof profile === "object" ? profile : {};
  const out = {};
  const name = text(src.companyName) || text(src.ownerName);
  if (name) out.companyName = name;
  if (text(src.ico)) out.ico = text(src.ico);
  if (text(src.dic)) out.dic = text(src.dic);
  if (text(src.address)) out.address = text(src.address);
  if (src.vatPayer === true) out.vatPayer = true;
  const cleanIban = text(iban) || text(src.iban);
  if (cleanIban && ibanValid !== false) out.iban = cleanIban;
  return out;
}

/* Verejny link na sdilenou fakturu. Hash routing: #invoice/<token>. */
export function buildShareLink(token, locationLike) {
  const clean = text(token);
  if (!clean) return "";
  const loc = locationLike || (typeof window !== "undefined" ? window.location : null);
  if (!loc) return "#invoice/" + clean;
  return loc.origin + loc.pathname + "#invoice/" + clean;
}

/* Aktivni share: neodvolany a neexpirovany. Ze seznamu radku (select z
   invoice_shares) vybere ten nejnovejsi - radky muzou byt v libovolnem
   poradi. */
export function pickActiveShare(rows, now) {
  const list = Array.isArray(rows) ? rows : [];
  const nowMs = now instanceof Date ? now.getTime() : Date.now();
  let best = null;
  for (const row of list) {
    if (!row || row.revoked_at) continue;
    const exp = row.expires_at ? Date.parse(row.expires_at) : NaN;
    if (Number.isFinite(exp) && exp <= nowMs) continue;
    if (!best) {
      best = row;
      continue;
    }
    const a = Date.parse(row.created_at || "") || 0;
    const b = Date.parse(best.created_at || "") || 0;
    if (a > b) best = row;
  }
  return best;
}
