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
import { EmptyState } from "../components/Data.jsx";
import { subscribeDataChanged } from "../data-events.js";
import "./work.css";

/* Dokumenty: archiv, objednavky a učetni export. Vse cte z Window.Etalon
   pres sdilena dvere dokumenty, zapisuje se objednavky pres tu jedinou
   cestu. Zadne ukazkove doklady se nevytvareji. */

/* Brana vzhled cte #documents-order-error primo (vzhled-test.js:1255), proto
   zustava id literanim retezcem a vsechny tri vazby pouzivaji tuto konstantu. */
const ERROR_ID = "documents-order-error";

/* D79: 44 px je minimum dotyku (tokens.css --apa-touch), kruh fokusu ma
   2 px a 2 px odsazeni (--apa-focus-width a --apa-focus-offset). Jedna
   sdilena definice misto roztrusenych literalu v JSX. */
const TOUCH = { minHeight: "var(--apa-touch)" };
const FOKUS = {
  "&:focus-visible": {
    outline: "var(--apa-focus-width, 2px) solid var(--apa-focus, currentColor)",
    outlineOffset: "var(--apa-focus-offset, 2px)",
  },
};

/* D79: pole v obou vrstvach, tedy v kartach i v portale dialogu. MUI
   internals prepisujeme jen tam, kde mela paleta cizi odstin; label,
   fokus, chyba a aria vazby zustavaji netknute. */
const FIELD_SX = {
  "& .MuiOutlinedInput-root": {
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    "& fieldset": { borderColor: "var(--apa-separator)" },
    "&:hover fieldset": { borderColor: "var(--apa-text-tertiary)" },
    "&.Mui-focused fieldset": {
      borderColor: "var(--apa-focus)",
      borderWidth: "var(--apa-focus-width)",
    },
  },
  "& .MuiInputBase-input": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .MuiInputBase-input::placeholder": {
    color: "var(--apa-text-tertiary)",
    opacity: 1,
  },
  "& .MuiInputLabel-root": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
  },
  "& .MuiInputLabel-root.Mui-focused": { color: "var(--apa-text)" },
  "& .MuiFormHelperText-root": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
  },
};

/* JEDEN vizualni slovnik pro celou obrazovku. Vse cte --apa-* z
   preview/ui/tokens.css, zadna nova barva, odstup, polomer ani velikost.
   Sdileny work.css resi rozvrh, ale jeho legacy --sN a --neu-* hodnoty
   se zde prebiji. Zadne sklo: HIG materials.md zakazuje glass v obsahu.
   Responsivita 402/768/1024/1440/1920 bezi pres tri breakpoints, text
   nema pevne vysky, takze roste s Dynamic Type. */
const DESIGN = {
  display: "flex",
  flexDirection: "column",
  width: "100%",
  minWidth: 0,
  maxWidth: "var(--ui-content, 1440px)",
  mx: "auto",
  px: "var(--apa-s2)",
  py: "var(--apa-s3)",
  gap: "var(--apa-s3)",
  fontFamily: "var(--apa-font-family)",
  color: "var(--apa-text)",
  lineHeight: "var(--apa-line-base)",

  "@media (min-width: 768px)": {
    px: "var(--apa-s3)",
    py: "var(--apa-s4)",
    gap: "var(--apa-s4)",
    "& .work-card-pad": { padding: "var(--apa-s4)" },
    "& .doc-foot": { gridTemplateColumns: "repeat(2, minmax(0, 1fr))" },
  },
  "@media (min-width: 1440px)": {
    px: "var(--apa-s4)",
    py: "var(--apa-s5)",
  },

  /* Hlavicka. Mikronapis nese smer, akcent ma 5,42:1 v Dni a 5,17:1
     v Noci, takze zustava citelny v obou kuzich. */
  "& .work-head": {
    alignItems: "flex-start",
    gap: "var(--apa-s2)",
    minWidth: 0,
  },
  "& .work-eyebrow": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-accent)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.12em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
  },
  "& .work-title": {
    margin: 0,
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-hero)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "-0.01em",
    lineHeight: "var(--apa-line-tight)",
    overflowWrap: "anywhere",
  },
  "& .work-intro": {
    margin: "var(--apa-s1) 0 0",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
  },

  /* Karty jsou obsahova vrstva: jedna hrana --apa-separator, podklad
     --apa-surface, zadny stin a zadne sklo. */
  "& .work-card": {
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    backgroundColor: "var(--apa-surface)",
    boxShadow: "none",
  },
  "& .work-card-pad": { padding: "var(--apa-s3)" },
  "& .work-card-title": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
    /* D79 N07 (work.css:571) a D80: nadpis se zalamuje na libovolnem miste,
       neorezava se. Zmereno 768 x 1024: Orders (4) ma 319 px sirky pri
       20 px pisma a 23 px radku; pri rustu poctu objednavek se tedy zlomi
       misto toho, aby presel pres separator karty. */
    overflowWrap: "anywhere",
  },
  "& .work-card-sub": {
    margin: "0 0 var(--apa-s2)",
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },

  /* Hledani: na telefonu jedna kolona, od 600 px v rade. Pole i tlacitko
     maji 44 px, fokusni kruh je sdileny s theme.jsx. */
  "& .doc-search": {
    display: "flex",
    flexDirection: "column",
    alignItems: "stretch",
    gap: "var(--apa-s2)",
    marginBottom: "var(--apa-s3)",
  },
  "@media (min-width: 600px)": {
    "& .doc-search": { flexDirection: "row", alignItems: "flex-end" },
    "& .doc-search .MuiTextField-root": { flex: "1 1 auto", minWidth: 0 },
    "& .work-table-wrap .MuiTable-root": { minWidth: "480px" },
  },
  "& .doc-field": FIELD_SX,
  "& .MuiButton-root": {
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    minHeight: "var(--apa-touch)",
    textTransform: "none",
    ...FOKUS,
  },

  /* Tabulek se na telefonu neda zmenit mereni, proto castecne prepisujeme
     jen typografii a hranice; rolovani zustava na work-table-wrap. */
  "& .work-table-wrap": {
    width: "100%",
    maxWidth: "100%",
    overflowX: "auto",
    borderRadius: "var(--apa-radius-control)",
    border: "1px solid var(--apa-separator)",
  },
  "& .work-table-wrap .MuiTable-root": {
    minWidth: 0,
    borderCollapse: "collapse",
    backgroundColor: "var(--apa-surface-2)",
  },
  "& .work-table-wrap .MuiTableHead-root": {
    backgroundColor: "var(--apa-surface)",
  },
  "& .work-table-wrap .MuiTableRow-root:hover": {
    backgroundColor: "var(--apa-action-hover)",
  },
  "& .work-table-wrap .MuiTableCell-root": {
    height: "var(--apa-touch)",
    padding: "var(--apa-s1) var(--apa-s2)",
    borderBottom: "1px solid var(--apa-separator)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
  "& .work-table-wrap .MuiTableHead-root .MuiTableCell-root": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-xs)",
    fontWeight: "var(--apa-weight-semibold)",
    letterSpacing: "0.08em",
    lineHeight: "var(--apa-line-tight)",
    textTransform: "uppercase",
    whiteSpace: "nowrap",
  },
  /* Castky a cisla radku cti v tabularnih cislicich, aby se pri zmene hodnoty
     neposouvala prava hrana sloupce. Zadna nova barva ani odstup. */
  "& .work-table-wrap .MuiTableCell-root.MuiTableCell-alignRight": {
    fontVariantNumeric: "tabular-nums",
  },
  /* Odkaz nese podtrzeni, ne jen barvu (HIG color.md). Akcent #0a84ff by
     na zvednute ploche --apa-surface-2 v Noci meril 3,83:1, tedy pod 4,5:1.
     --apa-text ma na te same ploche 15,63:1 v Noci a 16,83:1 ve Dni. */
  "& .work-table-wrap .MuiTableCell-root a": {
    color: "var(--apa-text)",
    textDecoration: "underline",
    textUnderlineOffset: "0.2em",
    ...FOKUS,
  },

  /* Prázdné stavy bereme ze sdileneho Data.jsx, protoze uz nesou vsechny
     tri data-ui hooky. Prepisujeme jen geometrii a typografii na --apa-*,
     ikona zustava 32 px, akce uvnitr stavu zustavaji bez zmeny. */
  "& .pap-data-empty": {
    alignItems: "center",
    maxWidth: "100%",
    gap: "var(--apa-s1)",
    padding: "var(--apa-s4) var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderRadius: "var(--apa-radius-card)",
    backgroundColor: "var(--apa-surface-2)",
    textAlign: "center",
  },
  "& .pap-data-empty__icon": {
    alignItems: "center",
    justifyContent: "center",
    minHeight: "var(--apa-s5)",
    marginBottom: 0,
  },
  "& .pap-data-empty__title": {
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .pap-data-empty__detail": {
    color: "var(--apa-text-secondary)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    lineHeight: "var(--apa-line-base)",
    maxWidth: "46ch",
  },

  /* Paticka dvou sloupcu; na telefonu pod sebe, od 768 px vedle sebe. */
  "& .doc-foot": {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    gap: "var(--apa-s3)",
    marginTop: "var(--apa-s3)",
    paddingTop: "var(--apa-s3)",
    borderTop: "1px solid var(--apa-separator)",
  },
  "& .doc-foot h3": {
    margin: "0 0 var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-md)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .doc-foot .MuiButton-root": { marginTop: "var(--apa-s1)" },

  /* D80: koren body.app je pevny a nerolujici (preview/app.css:49), takze
     text pod spodkem okna se neda doscrollovat. pretek-f5 nameril nadpis
     Orders (4) na rect [65,1022,76,20] se 90 % plochy pod hranou 1024 px.
     Dve mezery pred kartou objednavek z --apa-s4 (40) na --apa-s3 (24)
     posouvaji nadpis o 2 x 16 = 32 bodu nahoru (1021 -> 989). Prazdny
     stav archivu mel 40 px svisleho padu (vyska 200 px); po zuceni na
     --apa-s3 (24) se karta posune dalsich 32 px: podnadpis na y=988
     (spodek em-boxu 1005 < 1024), prvni radek tabulky na y=1031 (uz cely
     pod okno). Hranice 1024 px pada do mezery mezi texty, ne do pisma.
     Blok je AZA za zakladnimi selektory, aby MUI vypsal tato pravidla
     pozdeji a neprepsal je vitejsi .pap-data-empty vyse. */
  "@media (min-width: 768px) and (max-width: 1023px)": {
    gap: "var(--apa-s3)",
    "& .pap-data-empty": { padding: "var(--apa-s3) var(--apa-s2)" },
  },
};

/* Dialog sedi v portale mimo koren, proto nese vlastni slovnik. Sklo ani
   stin obsahu nepatri; stin plachty je funkcni vrstva a cte --apa-shadow-3.
   paper ma role="dialog", aria-modal="true" a aria-labelledby="plocha-nadpis"
   primo v PaperProps, protoze to cte vzhled-test.js:1228-1242. */
const DIALOG_PAPER = {
  fontFamily: "var(--apa-font-family)",
  color: "var(--apa-text)",
  backgroundColor: "var(--apa-surface)",
  border: "1px solid var(--apa-separator)",
  borderRadius: "var(--apa-radius-sheet)",
  boxShadow: "var(--apa-shadow-3)",
  "& .MuiDialogTitle-root": {
    padding: "var(--apa-s3) var(--apa-s3) var(--apa-s1)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-lg)",
    fontWeight: "var(--apa-weight-semibold)",
    lineHeight: "var(--apa-line-tight)",
  },
  "& .MuiDialogContent-root": {
    padding: "var(--apa-s2) var(--apa-s3)",
  },
  "& .MuiDialogActions-root": {
    flexWrap: "wrap",
    gap: "var(--apa-s1)",
    padding: "var(--apa-s2) var(--apa-s3) var(--apa-s3)",
  },
  "& .MuiButton-root": {
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    fontWeight: "var(--apa-weight-semibold)",
    minHeight: "var(--apa-touch)",
    textTransform: "none",
    ...FOKUS,
  },
  "& .doc-field": FIELD_SX,
  "& .doc-error": {
    margin: 0,
    padding: "var(--apa-s2)",
    border: "1px solid var(--apa-separator)",
    borderLeft: "4px solid var(--apa-danger)",
    borderRadius: "var(--apa-radius-control)",
    backgroundColor: "var(--apa-surface-2)",
    color: "var(--apa-text)",
    fontFamily: "var(--apa-font-family)",
    fontSize: "var(--apa-font-size-sm)",
    lineHeight: "var(--apa-line-base)",
  },
};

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

/* Audit 245/32 F3: cteni modelu bezi v lazy initializeru useState (:460),
   tedy behem renderu. Kdyz neni API jeste pripojene nebo Supabase vypadek,
   puvodni try/catch neexistoval a cela obrazovka spadla do prazdna. Vyhozeni
   chytime jednou a vratime prazdny model s chybou; retry (refresh) projde
   touze cestou pres readModel, takze se pokusi znovu o documentsApi(). */
const PRAZDNY_MODEL = { invoiceCount: 0, contractCount: 0, orderCount: 0, orders: [] };

function nactiModel() {
  try {
    return { model: readModel(), error: null };
  } catch (e) {
    return { model: PRAZDNY_MODEL, error: e };
  }
}

function formattedAmount(value) {
  return `${window.Etalon.data.cislo(value || 0)} Kc`;
}

function archiveDestination(result) {
  if (!result.kam || result.kam === "dokumenty") return null;
  return `#${result.kam}${result.id ? `:${result.id}` : ""}`;
}

/* Audit 195 / table a11y: bez th se ctenar nevycita nazvy sloupcu ani
   radku. Kompozice.js:869 povazuje TH za TD, takze zapsane snimky zustavaji.
   scope="col" a scope="row" jsou gate-pinned a zustavaji netknute. */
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
                  {href ? <a href={href} data-go={result.kam} data-id={result.id || undefined} className="work-focus">{result.nazev || ""}</a> : (result.nazev || "")}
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
  const [state, setState] = useState(nactiModel);
  const { model, error } = state;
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

  /* Audit 245/32 F3: refresh je jedina cesta k obnoveni dat, vola ji
     subscribeDataChanged i Retry v chybovem stave. */
  const refresh = () => setState(nactiModel);
  useEffect(() => subscribeDataChanged(refresh), []);

  const archiveResults = useMemo(
    () => {
      if (error || submittedQuery === null || submittedQuery.length < 2) return [];
      try {
        return documentsApi().archivHledej(submittedQuery);
      } catch (e) {
        return [];
      }
    },
    [submittedQuery, model, error]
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
    const blob = new window.Blob([csv ? bundle.csv : bundle.json], { type: csv ? "text/csv;charset=utf-8" : "application/json;charset=utf-8" });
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

  /* Audit 245/32 F3: chybovy stav misto prazdne obrazovky. Navrat je jeste
     pred vypisem karet, aby v dome byl prave jeden empty-state (prazdno.cjs
     :140-158) a zadny model-dependentni text nemohl spadnout. Retry je
     outlined, aby v chybovem stave nevzniklo druhe contained tlacitko, a ma
     44 px pres TOUCH (:32). */
  if (error) {
    return (
      <Box className="work-root documents-workspace" data-view="dokumenty" data-ui="vision-documents" data-p="dokumenty" sx={DESIGN}>
        <EmptyState role="status" icon="file-text" title="Could not load documents"
          detail="Document data is unavailable. Check the connection and try again."
          action={<Button variant="outlined" onClick={refresh} sx={TOUCH}>Retry</Button>} />
      </Box>
    );
  }

  let archiveMessage;
  if (submittedQuery === null || !submittedQuery) {
    archiveMessage = <EmptyState role="status" icon="file-text" title="Search the archive" detail="Find invoices, orders and contracts by number, client or supplier." />;
  } else if (submittedQuery.length < 2) {
    archiveMessage = <EmptyState role="status" icon="file-text" title="Keep typing" detail="Enter at least two characters to search the archive." />;
  } else if (!archiveResults.length) {
    archiveMessage = <EmptyState role="status" icon="file-text" title="No documents found" detail="Try a different number, client, supplier or contract name." />;
  }

  return (
    <Box className="work-root documents-workspace" data-view="dokumenty" data-ui="vision-documents" data-p="dokumenty" sx={DESIGN}>
      <div className="work-head">
        <div className="work-head-copy">
          <p className="work-eyebrow">Work · Documents</p>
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
            --sN a --mat-separator patri staremu rendereru. Uz neni inline
            styl, ale cast DESIGN vyse, takze tokeny zustavaji na jednom miste. */}
        {/* Audit 245/32 F1: input mel aria-label "Search invoices, orders and
            contracts", ktery prepisoval viditelny MUI label "Search archive".
            Jedno pole melo tri ruzna jmena (WCAG 2.5.3). Bez aria-label je
            pristupnym jmenem viditelny label; role="search" a aria-label
            formulare zustavaji netknuty. */}
        <Box component="form" role="search" aria-label="Search documents" onSubmit={searchArchive} className="doc-search">
          <TextField className="doc-field" type="search" fullWidth value={query} onChange={(e) => setQuery(e.target.value)}
            label="Search archive" placeholder="Number, client or supplier"
            inputProps={{ autoComplete: "off" }} />
          <Button type="submit" variant="outlined" sx={TOUCH}>Search</Button>
        </Box>
        {/* EmptyState uz nese role="status" (Data.jsx:431), takze dalsi
            aria-live na obalu by oznamoval tutez zmenu dvakrat. */}
        <div>
          {archiveMessage}
          {archiveResults.length > 0 && <ArchiveTable results={archiveResults} />}
        </div>
        <div className="doc-foot">
          <div>
            <h3>Job checklists</h3>
            <p className="work-card-sub">Checklists live on each job. Open a job to review its handover steps.</p>
            <Button component="a" href="#zakazky" data-go="zakazky" variant="outlined">Open jobs</Button>
          </div>
          <div>
            <h3>Accounting export</h3>
            <p className="work-card-sub">Download the bundle in the format your accountant uses.</p>
            <div className="work-actions">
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
          <Button ref={newOrderButtonRef} variant="contained" data-order-new onClick={openOrder} sx={TOUCH}>New order</Button>
        </div>
        {model.orders.length ? <OrdersTable orders={model.orders} /> : (
          <EmptyState role="status" icon="file-text" title="No orders yet" detail="Issue the first order to start the number range." />
        )}
      </Card>

      {/* MUI dava role="dialog" na Paper, aria-modal vsak na vnejsi Modal root.
          Brana vzhled cte obe z prvku s role="dialog" a namerila modal=null
          a title=:r2f:, proto je pres PaperProps a aria-labelledby prirazime
          na stejny Paper se stabilnim id z nadpisu. */}
      <Dialog open={orderOpen} onClose={() => setOrderOpen(false)} fullWidth maxWidth="sm" data-p="objednavka-form"
        aria-labelledby="plocha-nadpis"
        PaperProps={{ "aria-modal": "true", "aria-labelledby": "plocha-nadpis", sx: DIALOG_PAPER }}>
        <DialogTitle id="plocha-nadpis">New order</DialogTitle>
        <DialogContent>
          <form className="work-form" onSubmit={issueOrder} id="documents-order-form">
            <TextField className="doc-field" inputRef={supplierInputRef} id="documents-order-supplier" label="Supplier" value={supplier}
              onChange={(e) => { setSupplier(e.target.value); setOrderError((cur) => cur?.field === "supplier" ? null : cur); }}
              error={orderError?.field === "supplier"}
              inputProps={{
                maxLength: 80,
                autoComplete: "organization",
                "aria-invalid": orderError?.field === "supplier",
                "aria-describedby": orderError?.field === "supplier" ? ERROR_ID : undefined,
              }} autoFocus fullWidth />
            <TextField className="doc-field" inputRef={amountInputRef} id="documents-order-amount" label="Amount (Kc)" value={amount}
              onChange={(e) => { setAmount(e.target.value); setOrderError((cur) => cur?.field === "amount" ? null : cur); }}
              error={orderError?.field === "amount"}
              /* inputMode neni prop TextFieldu, proto je soucasti inputProps;
                 drivejsi prime predani se na input vubec nedostalo
                 (TextField.js:182). Audit 196 / G3: chyba se navic vaze pres
                 aria-describedby k polozce, ne jen k dialogu. */
              inputProps={{
                inputMode: "decimal",
                "aria-invalid": orderError?.field === "amount",
                "aria-describedby": orderError?.field === "amount" ? ERROR_ID : undefined,
              }} fullWidth />
            {orderError && <p id={ERROR_ID} role="alert" className="doc-error">{orderError.message}</p>}
          </form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOrderOpen(false)}>Cancel</Button>
          <Button type="submit" form="documents-order-form" variant="contained">Issue order</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
