import { resolveRoute } from "./route-registry.mjs";

function freezeRows(rows) {
  return Object.freeze(rows.map(row => Object.freeze(row)));
}

export function vytvorDocumentsRuntime(Etalon, oznam) {
  const D = Etalon.data;
  let archiveQuery = "";

  function cti() {
    const api = Etalon.dokumenty;
    if (!Etalon.ucet.mam() || typeof api?.objednavky !== "function" || typeof D.cislo !== "function") return null;

    const orders = api.objednavky().filter(order => order && typeof order.id === "string").map(order => ({
      id: order.id,
      number: String(order.cislo || ""),
      supplier: String(order.dodavatel || ""),
      detail: [order.stav === "open" ? "Open" : String(order.stav || "Unknown"), order.datum || ""].filter(Boolean).join(" · "),
      amountText: D.cislo(order.castka) + " CZK"
    }));
    const archiveResults = typeof api.archivHledej === "function" && archiveQuery.trim().length >= 2
      ? api.archivHledej(archiveQuery).filter(row => row && typeof row.nazev === "string").map(row => ({
        id: String(row.druh || "document") + ":" + String(row.id || row.nazev),
        title: row.nazev,
        detail: [row.druh, row.pod].filter(Boolean).join(", "),
        valueText: row.strana == null ? "" : String(row.strana),
        route: typeof row.kam === "string" && resolveRoute(row.kam).status !== "unavailable" ? row.kam : "",
        routeId: typeof row.id === "string" ? row.id : ""
      }))
      : [];
    const db = D.db || {};
    const invoiceCount = (db.platby || []).filter(row => row && row.cislo).length;
    const contractCount = (db.smlouvy || []).length;

    return Object.freeze({
      route: "dokumenty",
      summary: freezeRows([
        { label: "Invoices", valueText: D.cislo(invoiceCount) },
        { label: "Orders", valueText: D.cislo(orders.length) },
        { label: "Contracts", valueText: D.cislo(contractCount) }
      ]),
      documents: Object.freeze({
        archiveResults: freezeRows(archiveResults),
        orders: freezeRows(orders)
      })
    });
  }

  function vytvorObjednavku(fields) {
    const api = Etalon.dokumenty;
    if (!Etalon.ucet.mam() || typeof api?.pridejObjednavku !== "function") return null;
    return api.pridejObjednavku(fields);
  }

  function nastavDotazArchivu(value) {
    const query = typeof value === "string" ? value : "";
    if (query === archiveQuery) return;
    archiveQuery = query;
    oznam();
  }

  function exportAccounting(format) {
    const api = Etalon.dokumenty;
    if (!Etalon.ucet.mam() || !["json", "csv"].includes(format) || typeof api?.uctoBalicek !== "function") return false;
    const bundle = api.uctoBalicek();
    const content = bundle && bundle[format];
    if (typeof content !== "string") return false;

    const blob = new window.Blob([content], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = format === "csv" ? "ucto.csv" : "ucto.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    return true;
  }

  return Object.freeze({ cti, vytvorObjednavku, nastavDotazArchivu, exportAccounting });
}
