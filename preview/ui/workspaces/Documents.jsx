import { useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
} from "@mui/material";
import AppIcon from "../AppIcon.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Dokumenty: archiv, objednavky a učetni export. Vse cte z Window.Etalon
   pres sdilena dvere dokumenty, zapisuje se objednavky pres tu jedinou
   cestu. Zadne ukazkove doklady se nevytvareji. */

/* Brana vzhled cte #documents-order-error primo (vzhled-test.js:1255), proto
   zustava id literanim retezcem a vsechny tri vazby pouzivaji tuto konstantu. */
const ERROR_ID = "documents-order-error";

function documentsApi() {
  const api = window.Etalon?.dokumenty;
  if (!api || typeof api.objednavky !== "function" || typeof api.archivHledej !== "function"
    || typeof api.pridejObjednavku !== "function" || typeof api.uctoBalicek !== "function") {
    throw new Error("Papayai Documents actions are unavailable");
  }
  return api;
}

function readModel() {
  const data = window.Etalon?.data;
  if (!data?.db) throw new Error("Papayai Documents data is unavailable");
  const orders = documentsApi().objednavky();
  return {
    invoiceCount: (data.db.platby || []).filter((payment) => payment?.cislo).length,
    contractCount: (data.db.smlouvy || []).length,
    orderCount: orders.length,
    orders: orders.slice(0, 10),
  };
}

function formattedAmount(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kc`;
}

function archiveDestination(result) {
  if (!result.kam || result.kam === "dokumenty") return null;
  return `#${result.kam}${result.id ? `:${result.id}` : ""}`;
}

/* Brana prazdno.cjs:163 a :229 vybira prazdne stavy pres [data-ui="empty-state"],
   nadpis pres [data-ui="empty-state-title"] a telo pres [data-ui="empty-state-detail"].
   Bez techto tri hooku nema stav smlouvu a brana ho preskoci i s merenim
   kontrastu 4,5:1 (:273). Text, ikonu i tlacitko New order v hlavicce
   (data-order-new, 44 px) ponechavame puvodne, jen pridavame tuto smlouvu. */
/* Audit 196 / G8: ikona cerpala legacy --neu-ink-2, ktery nepatri do MUI
   vrstvy. --apa-text-tertiary pouziva i sdilena EmptyState a ma 5,07:1 ve
   Dni a 8,16:1 v Noci. Jmeno "lg" pochazi ze skaly AppIcon.jsx:15 a kresli
   porad 32 px, takze se geometrie zapsanych snimku nemeni. */
function EmptyState({ title, children }) {
  return (
    <div className="work-empty" role="status" data-ui="empty-state">
      <AppIcon name="file-text" size="lg" barva="var(--apa-text-tertiary)" aria-hidden="true" />
      <p className="work-empty-title" data-ui="empty-state-title">{title}</p>
      <p className="work-empty-copy" data-ui="empty-state-detail">{children}</p>
    </div>
  );
}

/* Audit 195 / table a11y: bez th se scope ctenar nevycita nazvy sloupcu ani
   radku. Kompozice.js:869 povazuje TH za TD, takze zapsane snimky zustavaji.
   Sdilena Table z components/Data.jsx:101-139 pouziva stejny kontrakt; plna
   migrace by vlozila dalsi obaly a zmenila by snimky, proto bereme jen tuto
   cast kontraktu. */
function ArchiveTable({ results }) {
  return (
    <div className="work-table-wrap">
      <Table size="small" aria-label="Document archive">
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">Document</TableCell>
            <TableCell component="th" scope="col">Type</TableCell>
            <TableCell component="th" scope="col" align="right">Details</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {results.map((result, index) => {
            const href = archiveDestination(result);
            return (
              <TableRow key={result.id || `${result.druh}-${index}`} data-document-id={result.id}>
                <TableCell component="th" scope="row">
                  {href ? <a href={href} data-go={result.kam} data-id={result.id || undefined} className="work-focus" style={{ color: "inherit" }}>{result.nazev || ""}</a> : (result.nazev || "")}
                </TableCell>
                <TableCell>{result.pod ? `${result.druh}, ${result.pod}` : result.druh}</TableCell>
                <TableCell align="right">{result.strana || ""}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function OrdersTable({ orders }) {
  return (
    <div className="work-table-wrap">
      <Table size="small" aria-label="Orders">
        <TableHead>
          <TableRow>
            <TableCell component="th" scope="col">Order</TableCell>
            <TableCell component="th" scope="col">Supplier</TableCell>
            <TableCell component="th" scope="col" align="right">Amount</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {orders.map((order) => (
            <TableRow key={order.id} data-order-id={order.id}>
              <TableCell component="th" scope="row">{order.cislo || ""}</TableCell>
              <TableCell>{order.dodavatel || ""}</TableCell>
              <TableCell align="right">{formattedAmount(order.castka)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

export default function DocumentsWorkspace() {
  const [model, setModel] = useState(readModel);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [supplier, setSupplier] = useState("");
  const [amount, setAmount] = useState("");
  const supplierInputRef = useRef(null);
  const amountInputRef = useRef(null);
  const newOrderButtonRef = useRef(null);
  const predchoziOtevreni = useRef(false);
  const [orderError, setOrderError] = useState(null);

  const refresh = () => setModel(readModel());
  useEffect(() => subscribeDataChanged(refresh), []);

  const archiveResults = useMemo(
    () => submittedQuery !== null && submittedQuery.length >= 2 ? documentsApi().archivHledej(submittedQuery) : [],
    [submittedQuery, model]
  );

  useEffect(() => {
    if (!orderError) return;
    (orderError.field === "supplier" ? supplierInputRef.current : amountInputRef.current)?.focus();
  }, [orderError]);

  /* Brana vzhled cte inert primo z [data-ui="app-content"] a namerila false.
     MUI portuje Paper dialogu do body, takze znehybneni mainu dialog
     nezasahne, ale zabrani fokusu a cteni pozadi. Inert se v puvodni
     hodnote obnovi pri zavreni; focus trap dialogu zustava nedotcen. */
  useEffect(() => {
    if (!orderOpen || typeof document === "undefined") return undefined;
    const obsah = document.querySelector('[data-ui="app-content"]');
    if (!obsah) return undefined;
    const puvodni = obsah.inert;
    obsah.inert = true;
    return () => { obsah.inert = puvodni; };
  }, [orderOpen]);

  /* Vzhled v preview/vzhled-test.js:1269 a :1279 overuje, ze se fokus po
     zavreni dialogu vraci na New order. MUI ho vraci uz v layout fazi, kdy
     je jeste app-content inertni, takze focus() neprojde a zustane na body.
     Pasivni efekt bezi az po obnoveni inertu, proto tlacitko (ref, pripadne
     selector) nastavime sami pri zavreni, ne pri otevreni ani pri chybe. */
  useEffect(() => {
    const byloOtevreno = predchoziOtevreni.current;
    predchoziOtevreni.current = orderOpen;
    if (!byloOtevreno || orderOpen) return;
    const cil = newOrderButtonRef.current
      || document.querySelector('[data-ui="app-content"] [data-order-new]');
    cil?.focus();
  }, [orderOpen]);

  const searchArchive = (event) => { event.preventDefault(); setSubmittedQuery(query.trim()); };

  const openOrder = () => { setSupplier(""); setAmount(""); setOrderError(null); setOrderOpen(true); };

  const issueOrder = (event) => {
    event.preventDefault();
    const supplierName = supplier.trim();
    if (!supplierName) {
      const message = "Name the supplier first.";
      setOrderError({ message, field: "supplier" });
      window.Etalon.zvuk?.cvak?.("chyba");
      window.Etalon.app?.rekni?.(message);
      return;
    }
    const id = documentsApi().pridejObjednavku({ dodavatel: supplierName, castka: amount });
    if (!id) {
      const message = "Enter a valid amount.";
      setOrderError({ message, field: "amount" });
      window.Etalon.zvuk?.cvak?.("chyba");
      window.Etalon.app?.rekni?.(message);
      return;
    }
    const order = documentsApi().objednavky().find((item) => item.id === id);
    window.Etalon.zvuk?.cvak?.("cedule");
    refresh();
    setOrderOpen(false);
    if (order) window.Etalon.app?.rekni?.(`Issued Order ${order.cislo}, ${window.Etalon.data.cislo(order.castka)} Kc`);
  };

  const exportAccounting = (format) => {
    const bundle = documentsApi().uctoBalicek();
    const csv = format === "csv";
    const blob = new window.Blob([csv ? bundle.csv : bundle.json], { type: "text/plain;charset=utf-8" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = csv ? "ucto.csv" : "ucto.json";
    document.body.appendChild(link); link.click(); document.body.removeChild(link);
    /* Safari zrusi stahovani, kdyz URL uvolnime hned po kliknuti. Odlozeni
       o jeden ukol necha prohlizeci dokoncit cteni blobu (audit 196 / G2). */
    window.setTimeout(() => window.URL.revokeObjectURL(url), 0);
    window.Etalon.zvuk?.cvak?.("cedule");
    window.Etalon.app?.rekni?.("Exported");
  };

  let archiveMessage;
  if (submittedQuery === null || !submittedQuery) {
    archiveMessage = <EmptyState title="Search the archive">Find invoices, orders and contracts by number, client or supplier.</EmptyState>;
  } else if (submittedQuery.length < 2) {
    archiveMessage = <EmptyState title="Keep typing">Enter at least two characters to search the archive.</EmptyState>;
  } else if (!archiveResults.length) {
    archiveMessage = <EmptyState title="No documents found">Try a different number, client, supplier or contract name.</EmptyState>;
  }

  return (
    <Box className="work-root documents-workspace" data-view="dokumenty" data-ui="vision-documents" data-p="dokumenty">
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Work · documents</p>
          <h1 className="work-title">Documents</h1>
          <p className="work-intro">Search the archive, issue orders and export the accounting bundle.</p>
        </div>
      </div>

      <Card className="work-card work-card-pad" data-documents-archive data-p="archiv">
        <div className="work-head">
          <div className="work-head-copy">
            <h2 className="work-card-title">Archive search</h2>
            <p className="work-card-sub">Invoices and deposits: {model.invoiceCount} · Contracts: {model.contractCount}</p>
          </div>
        </div>
        {/* D73 a tokens.css: MUI vrstva cerpa vyhradne --apa-* slovnik. Legacy
            --sN a --mat-separator patri staremu rendereru. --apa-s2/3 a
            --apa-touch maji stejne hodnoty 16/24/44 px, takze se geometrie
            zapsanych snimku nemeni; jen barva oddelovace se sjednocuje. */}
        <Box component="form" role="search" aria-label="Search documents" onSubmit={searchArchive} className="work-actions" style={{ marginBottom: "var(--apa-s2)" }}>
          <TextField type="search" fullWidth value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder="Number, client or supplier" inputProps={{ "aria-label": "Search invoices, orders and contracts", autoComplete: "off" }} />
          <Button type="submit" variant="outlined" sx={{ minHeight: "var(--apa-touch)" }}>Search</Button>
        </Box>
        <div aria-live="polite">
          {archiveMessage}
          {archiveResults.length > 0 && <ArchiveTable results={archiveResults} />}
        </div>
        <div className="work-actions" style={{ marginTop: "var(--apa-s3)", borderTop: "1px solid var(--apa-separator)", paddingTop: "var(--apa-s2)" }}>
          <div className="work-grow">
            <strong>Job checklists</strong>
            <p className="work-card-sub">Checklist lives on each job. Open a job to review its work-specific handover steps.</p>
            <Button component="a" href="#zakazky" data-go="zakazky" variant="outlined">Open jobs</Button>
          </div>
          <div>
            <strong>Accounting export</strong>
            <div className="work-actions" style={{ marginTop: "var(--apa-s1)" }}>
              <Button variant="outlined" data-format="json" aria-label="Export accounting bundle as JSON" onClick={() => exportAccounting("json")}>JSON</Button>
              <Button variant="outlined" data-format="csv" aria-label="Export accounting bundle as CSV" onClick={() => exportAccounting("csv")}>CSV</Button>
            </div>
          </div>
        </div>
      </Card>

      <Card className="work-card work-card-pad" data-documents-orders data-p="objednavky">
        <div className="work-head">
          <div className="work-head-copy">
            <h2 className="work-card-title">Orders ({model.orderCount})</h2>
            <p className="work-card-sub">Sorted by order number, newest first · showing {model.orders.length} of {model.orderCount}</p>
          </div>
          <Button ref={newOrderButtonRef} variant="contained" data-order-new onClick={openOrder} sx={{ minHeight: "var(--apa-touch)" }}>New order</Button>
        </div>
        {model.orders.length ? <OrdersTable orders={model.orders} /> : (
          <EmptyState title="No orders yet">Issue the first order to start the number range.</EmptyState>
        )}
      </Card>

      {/* MUI dava role="dialog" na Paper, aria-modal vsak na vnejsi Modal root.
          Brana vzhled cte obe z prvku s role="dialog" a namerila modal=null
          a title=:r2f:, proto je pres PaperProps a aria-labelledby prirazime
          na stejny Paper se stabilnim id z nadpisu. */}
      <Dialog open={orderOpen} onClose={() => setOrderOpen(false)} fullWidth maxWidth="sm" data-p="objednavka-form"
        aria-labelledby="plocha-nadpis"
        PaperProps={{ "aria-modal": "true", "aria-labelledby": "plocha-nadpis" }}>
        <DialogTitle id="plocha-nadpis">New order</DialogTitle>
        <DialogContent>
          <form className="work-form" onSubmit={issueOrder} id="documents-order-form">
            <TextField inputRef={supplierInputRef} id="documents-order-supplier" label="Supplier" value={supplier}
              onChange={(e) => { setSupplier(e.target.value); setOrderError((cur) => cur?.field === "supplier" ? null : cur); }}
              error={orderError?.field === "supplier"}
              inputProps={{
                maxLength: 80,
                autoComplete: "organization",
                "aria-invalid": orderError?.field === "supplier",
                "aria-describedby": orderError?.field === "supplier" ? ERROR_ID : undefined,
              }} autoFocus fullWidth />
            <TextField inputRef={amountInputRef} id="documents-order-amount" label="Amount, Kc" value={amount}
              onChange={(e) => { setAmount(e.target.value); setOrderError((cur) => cur?.field === "amount" ? null : cur); }}
              error={orderError?.field === "amount"}
              /* inputMode neni prop TextFieldu, ...rest ho odlozi na koren
                 FormControlu (TextField.js:182), takze se na input vubec
                 nedostal. Audit 196 / G3: chyba se navic vaze pres
                 aria-describedby k polozce, ne jen k dialogu. */
              inputProps={{
                inputMode: "decimal",
                "aria-invalid": orderError?.field === "amount",
                "aria-describedby": orderError?.field === "amount" ? ERROR_ID : undefined,
              }} fullWidth />
            {orderError && <p id={ERROR_ID} role="alert" className="work-notice work-notice-error">{orderError.message}</p>}
          </form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOrderOpen(false)}>Back</Button>
          <Button type="submit" form="documents-order-form" variant="contained">Issue order</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
