import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Card } from "@mui/material";
import Table from "examples/Tables/Table";
import VuiBox from "components/VuiBox";
import VuiButton from "components/VuiButton";
import VuiInput from "components/VuiInput";
import VuiTypography from "components/VuiTypography";
import { subscribeDataChanged } from "./data-events.js";
import AppIcon from "./AppIcon.jsx";
const TABLE_STYLES = {
  "& th": {
    borderBottom: ({ borders: { borderWidth }, palette: { grey } }) =>
      `${borderWidth[1]} solid ${grey[700]}`,
  },
  "& .MuiTableRow-root:not(:last-child)": {
    "& td": {
      borderBottom: ({ borders: { borderWidth }, palette: { grey } }) =>
        `${borderWidth[1]} solid ${grey[700]}`,
    },
  },
};


function sheetApi() {
  const api = window.Etalon?.app;
  if (!api || typeof api.plachta !== "function" || typeof api.zavriPlochu !== "function") {
    throw new Error("Papayai shared sheet actions are unavailable");
  }
  return api;
}

const ARCHIVE_COLUMNS = [
  { name: "Document", align: "left", width: "42%" },
  { name: "Type", align: "left", width: "23%" },
  { name: "Details", align: "right", width: "35%" },
];

const ORDER_COLUMNS = [
  { name: "Order", align: "left", width: "30%" },
  { name: "Supplier", align: "left", width: "42%" },
  { name: "Amount", align: "right", width: "28%" },
];

function documentsApi() {
  const api = window.Etalon?.dokumenty;
  if (
    !api ||
    typeof api.objednavky !== "function" ||
    typeof api.archivHledej !== "function" ||
    typeof api.pridejObjednavku !== "function" ||
    typeof api.uctoBalicek !== "function"
  ) {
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
  return `${window.Etalon.data.cislo(value || 0)} Kč`;
}

function archiveDestination(result) {
  if (!result.kam || result.kam === "dokumenty") return null;
  return `#${result.kam}${result.id ? `:${result.id}` : ""}`;
}

function ArchiveTable({ results }) {
  const rows = useMemo(
    () => results.map((result, index) => {
      const href = archiveDestination(result);
      const title = (
        <VuiBox
          component={href ? "a" : "span"}
          href={href || undefined}
          data-go={href ? result.kam : undefined}
          data-id={href ? result.id || undefined : undefined}
          display="inline-block"
          sx={{ color: "white", textDecoration: "none", overflowWrap: "anywhere" }}
        >
          {result.nazev || ""}
        </VuiBox>
      );
      return {
        id: result.id || `${result.druh}-${index}`,
        Document: title,
        Type: result.pod ? `${result.druh}, ${result.pod}` : result.druh,
        Details: result.strana || "",
        hasBorder: true,
      };
    }),
    [results]
  );

  return <Table columns={ARCHIVE_COLUMNS} rows={rows} />;
}

function OrdersTable({ orders }) {
  const rows = useMemo(
    () => orders.map((order) => ({
      id: order.id,
      Order: order.cislo || "",
      Supplier: order.dodavatel || "",
      Amount: formattedAmount(order.castka),
      hasBorder: true,
    })),
    [orders]
  );

  return <Table columns={ORDER_COLUMNS} rows={rows} />;
}


function EmptyState({ title, children }) {
  return (
    <VuiBox
      role="status"
      sx={{
        border: ({ borders: { borderWidth }, palette: { grey } }) =>
          `${borderWidth[1]} solid ${grey[700]}`,
        borderRadius: ({ borders: { borderRadius } }) => borderRadius.md,
        p: 2,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 1,
      }}
    >
      <AppIcon name="file-text" size={32} barva="var(--neu-ink-2)" aria-hidden="true" />
      <VuiTypography variant="button" color="white" fontWeight="bold" display="block" mb={0.5}>
        {title}
      </VuiTypography>
      <VuiTypography variant="caption" color="text" display="block">
        {children}
      </VuiTypography>
    </VuiBox>
  );
}


export default function DocumentsWorkspace() {
  const [model, setModel] = useState(readModel);
  const [query, setQuery] = useState("");
  const [submittedQuery, setSubmittedQuery] = useState(null);
  const [orderSheetContainer, setOrderSheetContainer] = useState(null);
  const orderSheetContainerRef = useRef(null);
  const [supplier, setSupplier] = useState("");
  const [amount, setAmount] = useState("");
  const supplierInputRef = useRef(null);
  const amountInputRef = useRef(null);
  const [orderError, setOrderError] = useState(null);

  const refresh = () => setModel(readModel());

  useEffect(() => subscribeDataChanged(refresh), []);
  useEffect(() => {
    const host = document.getElementById("plocha");
    if (!host) return undefined;

    const observer = typeof window.MutationObserver === "function"
      ? new window.MutationObserver(() => {
          const container = orderSheetContainerRef.current;
          if (container && (!host.classList.contains("on") || !host.contains(container))) {
            orderSheetContainerRef.current = null;
            setOrderSheetContainer(null);
            setOrderError(null);
          }
        })
      : null;
    if (observer) observer.observe(host, {
      attributes: true,
      attributeFilter: ["class"],
      childList: true,
      subtree: true,
    });
    return () => {
      observer?.disconnect();
      const container = orderSheetContainerRef.current;
      if (container && host.classList.contains("on") && host.contains(container)) {
        sheetApi().zavriPlochu();
      }
    };
  }, []);
  useEffect(() => {
    if (!orderError) return;
    const input = orderError.field === "supplier" ? supplierInputRef.current : amountInputRef.current;
    input?.focus();
  }, [orderError]);


  const archiveResults = useMemo(
    () => submittedQuery !== null && submittedQuery.length >= 2
      ? documentsApi().archivHledej(submittedQuery)
      : [],
    [submittedQuery, model]
  );

  function searchArchive(event) {
    event.preventDefault();
    setSubmittedQuery(query.trim());
  }

  function openOrderSheet() {
    const container = sheetApi().plachta("New order", "");
    orderSheetContainerRef.current = container;
    setOrderSheetContainer(container);
    if (!container) return;
    setSupplier("");
    setAmount("");
    setOrderError(null);
  }

  function closeOrderSheet() {
    sheetApi().zavriPlochu();
    orderSheetContainerRef.current = null;
    setOrderSheetContainer(null);
    setOrderError(null);
  }

  function backFromOrderSheet() {
    window.Etalon.zvuk?.cvak?.("guma");
    closeOrderSheet();
  }

  function issueOrder(event) {
    event.preventDefault();
    const supplierName = supplier.trim();
    if (!supplierName) {
      const message = "Name the supplier first.";
      setOrderError({ message, field: "supplier" });
      window.Etalon.zvuk?.cvak?.("chyba");
      window.Etalon.app?.rekni?.(message);
      return;
    }

    const api = documentsApi();
    const id = api.pridejObjednavku({ dodavatel: supplierName, castka: amount });
    if (!id) {
      const message = "Enter a valid amount.";
      setOrderError({ message, field: "amount" });
      window.Etalon.zvuk?.cvak?.("chyba");
      window.Etalon.app?.rekni?.(message);
      return;
    }

    const order = api.objednavky().find((item) => item.id === id);
    window.Etalon.zvuk?.cvak?.("cedule");
    refresh();
    closeOrderSheet();
    if (order) {
      window.Etalon.app?.rekni?.(`Issued Order ${order.cislo}, ${window.Etalon.data.cislo(order.castka)} Kc`);
    }
  }


  function exportAccounting(format) {
    const bundle = documentsApi().uctoBalicek();
    const csv = format === "csv";
    const blob = new window.Blob([csv ? bundle.csv : bundle.json], {
      type: "text/plain;charset=utf-8",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = csv ? "ucto.csv" : "ucto.json";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
    window.Etalon.zvuk?.cvak?.("cedule");
    window.Etalon.app?.rekni?.("Exported");
  }

  let archiveMessage;
  if (submittedQuery === null || !submittedQuery) {
    archiveMessage = (
      <EmptyState title="Search the archive">
        Find invoices, orders and contracts by number, client or supplier.
      </EmptyState>
    );
  } else if (submittedQuery.length < 2) {
    archiveMessage = (
      <EmptyState title="Keep typing">
        Enter at least two characters to search the archive.
      </EmptyState>
    );
  } else if (!archiveResults.length) {
    archiveMessage = (
      <EmptyState title="No documents found">
        Try a different number, client, supplier or contract name.
      </EmptyState>
    );
  }

  const orderSheet = orderSheetContainer
    ? createPortal(
        <VuiBox
          component="form"
          onSubmit={issueOrder}
          aria-labelledby="plocha-nadpis"
          sx={{ width: "min(100%, 560px)", mx: "auto", p: 3, pb: "max(24px, env(safe-area-inset-bottom))" }}
        >
          <VuiBox mb={2}>
            <VuiTypography component="label" htmlFor="documents-order-supplier" variant="caption" color="text" display="block" mb={1}>
              Supplier
            </VuiTypography>
            <VuiInput
              id="documents-order-supplier"
              inputRef={supplierInputRef}
              type="text"
              value={supplier}
              onChange={(event) => {
                setSupplier(event.target.value);
                setOrderError((current) => current?.field === "supplier" ? null : current);
              }}
              inputProps={{
                maxLength: 80,
                autoComplete: "organization",
                "aria-invalid": orderError?.field === "supplier",
                "aria-describedby": orderError?.field === "supplier" ? "documents-order-error" : undefined,
              }}
              autoFocus
              fullWidth
            />
          </VuiBox>
          <VuiBox mb={2}>
            <VuiTypography component="label" htmlFor="documents-order-amount" variant="caption" color="text" display="block" mb={1}>
              Amount, Kc
            </VuiTypography>
            <VuiInput
              id="documents-order-amount"
              inputRef={amountInputRef}
              type="text"
              inputMode="decimal"
              value={amount}
              onChange={(event) => {
                setAmount(event.target.value);
                setOrderError((current) => current?.field === "amount" ? null : current);
              }}
              inputProps={{
                "aria-invalid": orderError?.field === "amount",
                "aria-describedby": orderError?.field === "amount" ? "documents-order-error" : undefined,
              }}
              fullWidth
            />
          </VuiBox>
          {orderError && (
            <VuiTypography id="documents-order-error" role="alert" variant="caption" color="error" display="block" mb={2}>
              {orderError.message}
            </VuiTypography>
          )}
          <VuiBox display="flex" flexDirection={{ xs: "column", sm: "row" }} gap={1}>
            <VuiButton type="submit" variant="contained" color="info">
              Issue order
            </VuiButton>
            <VuiButton type="button" variant="text" color="white" onClick={backFromOrderSheet}>
              Back
            </VuiButton>
          </VuiBox>
        </VuiBox>,
        orderSheetContainer
      )
    : null;

  return (
    <VuiBox className="vision-react-surface documents-workspace" data-ui="vision-documents" minWidth={0}>
      <VuiBox mb={3}>
        <Card data-documents-archive sx={{ minWidth: 0 }}>
          <VuiBox display="flex" flexWrap="wrap" justifyContent="space-between" alignItems="center" gap={1} mb={2}>
            <VuiBox>
              <VuiTypography variant="lg" color="white" fontWeight="bold">
                Archive search
              </VuiTypography>
              <VuiTypography variant="caption" color="text" display="block">
                Search invoices, orders and contracts.
              </VuiTypography>
            </VuiBox>
            <VuiTypography variant="caption" color="text">
              Invoices and deposits: {model.invoiceCount} · Contracts: {model.contractCount}
            </VuiTypography>
          </VuiBox>
          <VuiBox component="form" role="search" aria-label="Search documents" onSubmit={searchArchive} display="flex" gap={1} mb={2}>
            <VuiInput
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Number, client or supplier"
              inputProps={{ "aria-label": "Search invoices, orders and contracts", autoComplete: "off" }}
              fullWidth
            />
            <VuiButton type="submit" variant="outlined" color="white">
              Search
            </VuiButton>
          </VuiBox>
          <VuiBox aria-live="polite" sx={{ minWidth: 0, overflowX: "auto" }}>
            {archiveMessage}
            <VuiBox sx={{ mt: archiveMessage ? 2 : 0 }}>
              <VuiBox sx={TABLE_STYLES}>
                <ArchiveTable results={archiveResults} />
              </VuiBox>
            </VuiBox>
          </VuiBox>
          <VuiBox
            display="flex"
            flexDirection={{ xs: "column", md: "row" }}
            justifyContent="space-between"
            gap={2}
            mt={3}
            pt={2}
            sx={{
              borderTop: ({ borders: { borderWidth }, palette: { grey } }) =>
                `${borderWidth[1]} solid ${grey[700]}`,
            }}
          >
            <VuiBox>
              <VuiTypography variant="button" color="white" display="block" mb={0.5}>
                Job checklists
              </VuiTypography>
              <VuiTypography variant="caption" color="text" display="block" mb={1}>
                Checklist lives on each job. Open a job to review its work-specific handover steps.
              </VuiTypography>
              <VuiButton component="a" href="#zakazky" data-go="zakazky" variant="outlined" color="white">
                Open jobs
              </VuiButton>
            </VuiBox>
            <VuiBox>
              <VuiTypography variant="button" color="white" display="block" mb={1}>
                Accounting export
              </VuiTypography>
              <VuiBox display="flex" flexWrap="wrap" gap={1}>
                <VuiButton variant="outlined" color="white" onClick={() => exportAccounting("json")}>
                  JSON
                </VuiButton>
                <VuiButton variant="outlined" color="white" onClick={() => exportAccounting("csv")}>
                  CSV
                </VuiButton>
              </VuiBox>
            </VuiBox>
          </VuiBox>
        </Card>
      </VuiBox>

      <Card data-documents-orders sx={{ minWidth: 0 }}>
        <VuiBox display="flex" justifyContent="space-between" alignItems="center" gap={2} mb={2}>
          <VuiBox>
            <VuiTypography variant="lg" color="white" fontWeight="bold">
              Orders ({model.orderCount})
            </VuiTypography>
            <VuiTypography variant="caption" color="text" display="block" mt={0.5}>
              Sorted by order number, newest first · showing {model.orders.length} of {model.orderCount}
            </VuiTypography>
          </VuiBox>
          <VuiButton variant="contained" color="info" onClick={openOrderSheet}>
            New order
          </VuiButton>
        </VuiBox>
        <VuiBox sx={{ minWidth: 0, overflowX: "auto" }}>
          <VuiBox sx={TABLE_STYLES}>
            <OrdersTable orders={model.orders} />
          </VuiBox>
        </VuiBox>
        {!model.orders.length && (
          <VuiBox mt={2}>
            <EmptyState title="No orders yet">
              Issue the first order to start the number range.
            </EmptyState>
          </VuiBox>
        )}
      </Card>

      {orderSheet}
    </VuiBox>
  );
}
