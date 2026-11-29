/* D110 B1 - ciste wrappery nad Fio banka RPC. Token zije vyhradne ve vaultu
   na serveru; klient ho jen zapise (write-only) a nikdy ho zpet necte.
   Chyby RPC se normalizuji na FioError se stabilnim code, aby UI nemuselo
   parsovat serverove hlasky. */

export class FioError extends Error {
  constructor(code, message) {
    super(message);
    this.name = "FioError";
    this.code = code;
  }
}

function normalizeRpcError(error) {
  const message = (error && error.message) || "Fio request failed.";
  const lower = message.toLowerCase();
  if ((error && error.code === "42501") || lower.includes("workspace owner required")) {
    return new FioError("unauthorized", "Only the workspace owner can manage Fio bank sync.");
  }
  if (lower.includes("not configured")) {
    return new FioError("not-configured", "Fio token is not configured yet.");
  }
  if (lower.includes("invalid token format")) {
    return new FioError("invalid-token", "Invalid token format. Paste the token exactly as Fio bank issued it.");
  }
  if (lower.includes("fetch") || lower.includes("network") || lower.includes("timeout")) {
    return new FioError("network", "Network error - check your connection and try again.");
  }
  return new FioError("unknown", message);
}

async function callRpc(client, name, params) {
  if (!client || typeof client.rpc !== "function") {
    throw new FioError("network", "Supabase client is not available.");
  }
  let result;
  try {
    result = await client.rpc(name, params);
  } catch {
    throw new FioError("network", "Network error - check your connection and try again.");
  }
  if (result && result.error) throw normalizeRpcError(result.error);
  return result ? result.data : null;
}

/* Stav konfigurace: {FIO_TOKEN: true/false} - pouze existence, nikdy hodnota. */
export async function fioStatus(client) {
  const data = await callRpc(client, "fio_config_status", undefined);
  return data && typeof data === "object" ? data : {};
}

/* Ulozeni tokenu do vaultu. Prazdny token se odmitne lokalne - write-only
   input nema smysl posilat prazdny, protoze server by ho ignoroval. */
export async function fioConfigure(client, token) {
  const plain = typeof token === "string" ? token.trim() : "";
  if (!plain) {
    throw new FioError("invalid-token", "Enter the Fio token first.");
  }
  return callRpc(client, "fio_configure", { values: { FIO_TOKEN: plain } });
}

/* Manualni trigger server-side importu. Import je async - vraci se jen
   request_id z pg_net, platby se objevi az po dalsim synchronizacnim pullu. */
export async function fioImportNow(client) {
  return callRpc(client, "fio_import_now", undefined);
}

/* Odstraneni tokenu z vaultu. Po smazani je cron import no-op; platby
   importovane driv zustavaji. Vraci nove config status. */
export async function fioRemove(client) {
  return callRpc(client, "fio_remove", undefined);
}
