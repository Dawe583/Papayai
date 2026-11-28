/* D110 C3 - tymova spoluprace, frontend domena. Server autorita je
   workspace_members + RPC (bootstrap/invite/accept/remove). Tady jen ciste
   helpery: invite link, validace tokenu, merge konflikt politiky napric
   uzivateli. Zadne IO - RPC volaji komponenty. */

/* Invite link pro rucni odeslani. Token jednorazovy, expiruje za 14 dni.
   Hash route, at link neputuje pres server logy jako query. */
export function buildInviteLink(baseUrl, token) {
  const base = typeof baseUrl === "string" ? baseUrl.replace(/\/+$/, "") : "";
  const t = typeof token === "string" ? token.trim() : "";
  if (!base || !t) return null;
  return base + "/#invite/" + encodeURIComponent(t);
}

/* Token z invite linku nebo plaintext vstupu. Akceptuje cely link i samotny
   token - uzivatel muze vlozit cokoliv z mailu. */
export function parseInviteToken(input) {
  const raw = typeof input === "string" ? input.trim() : "";
  if (!raw) return null;
  const m = /#\/?invite\/([A-Za-z0-9]+)/.exec(raw);
  if (m) return decodeURIComponent(m[1]);
  if (/^[A-Fa-f0-9]{48}$/.test(raw)) return raw.toLowerCase();
  if (/^[A-Za-z0-9_-]{20,128}$/.test(raw) && !raw.includes("/")) return raw;
  return null;
}

/* Konfliktova politika napric uzivateli: mergeCollection je last-write-wins
   podle zmeneno. Dva uzivatele meni radky ve stejnych tabulkach - konflikt
   je jen zamen row.id, coz u UUID nehrozi; vyjimka jsou singletony (firma)
   a sdilene radky editovane soubezne. Tahle funkce rozhoduje vitexne pro
   dokumentaci i testy: novejsi zmeneno vyhrava, pri shode vyhrava server. */
export function resolveRowConflict(localRow, serverRow) {
  const localTs = localRow && typeof localRow.zmeneno === "string" ? localRow.zmeneno : "";
  const serverTs = serverRow && typeof serverRow.zmeneno === "string" ? serverRow.zmeneno : "";
  if (!serverRow) return { winner: "local", row: localRow };
  if (!localRow) return { winner: "server", row: serverRow };
  if (localTs > serverTs) return { winner: "local", row: localRow };
  return { winner: "server", row: serverRow };
}

/* Merge dvou workspace kolekci z pohledu dvou uzivatelu - stejna semantika
   jako mergeCollection, ale explicitne zdokumentovana pro team: serverova
   data jsou pravda pro sdilene tabulky, lokalni pending zmeny se aplikuji
   pres zmeneno. Vraci serazeny vysledek. */
export function mergeWorkspaceCollections(localRows, serverRows) {
  const local = Array.isArray(localRows) ? localRows : [];
  const server = Array.isArray(serverRows) ? serverRows : [];
  const byId = new Map();
  for (const row of server) {
    if (row && row.id != null) byId.set(String(row.id), { row, source: "server" });
  }
  for (const row of local) {
    if (!row || row.id == null) continue;
    const key = String(row.id);
    const existing = byId.get(key);
    if (!existing) {
      byId.set(key, { row, source: "local" });
      continue;
    }
    const verdict = resolveRowConflict(row, existing.row);
    byId.set(key, { row: verdict.row, source: verdict.winner });
  }
  return [...byId.values()].map((entry) => entry.row);
}
