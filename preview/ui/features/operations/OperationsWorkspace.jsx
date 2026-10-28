import React, { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";
import OperationsRegister from "./OperationsRegister.jsx";

const TOUCH_TARGET = { minWidth: 44, minHeight: 44 };
const PAGE_INFO = {
  provoz: { label: "Operations workspace" },
  dokumenty: { label: "Documents workspace" },
  ridic: { label: "Driver overview workspace" }
};

function items(value) {
  return Array.isArray(value) ? value : [];
}

function Surface({ label, title, children }) {
  return (
    <VuiBox
      component="section"
      role="region"
      aria-label={label}
      variant="gradient"
      bgColor="dark"
      borderRadius="xl"
      p={{ xs: 2, sm: 3 }}
      minWidth={0}
      display="grid"
      gap={1.5}
    >
      <VuiTypography component="h2" variant="button" color="white" fontWeight="bold">
        {title}
      </VuiTypography>
      {children}
    </VuiBox>
  );
}

function Summary({ label, items: values }) {
  if (!values.length) return null;

  return (
    <VuiBox component="ul" aria-label={label} display="grid" gap={1.5} sx={{ m: 0, p: 0, listStyle: "none", gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))", xl: `repeat(${Math.min(values.length, 6)}, minmax(0, 1fr))` } }}>
      {values.map(metric => (
        <VuiBox component="li" key={metric.label} minWidth={0}>
          <VuiBox variant="gradient" bgColor="dark" borderRadius="md" p={2} minHeight={84} sx={{ border: "1px solid rgba(255, 255, 255, 0.12)" }}>
            <VuiTypography variant="caption" color="text" display="block" mb={0.75} sx={{ overflowWrap: "anywhere" }}>
              {metric.label}
            </VuiTypography>
            <VuiTypography variant="h5" color="white" fontWeight="bold" sx={{ overflowWrap: "anywhere" }}>
              {metric.valueText}
            </VuiTypography>
          </VuiBox>
        </VuiBox>
      ))}
    </VuiBox>
  );
}

function Empty({ children }) {
  return <VuiTypography role="status" variant="body2" color="text">{children}</VuiTypography>;
}


function DataRow({ title, detail, value, action }) {
  return (
    <VuiBox component="li" display="flex" flexWrap="wrap" alignItems="center" justifyContent="space-between" gap={1.5} minWidth={0} py={1.25} sx={{ listStyle: "none", borderBottom: "1px solid rgba(255, 255, 255, 0.12)" }}>
      <VuiBox minWidth={0} flex="1 1 12rem">
        <VuiTypography variant="body2" color="white" fontWeight="medium" sx={{ overflowWrap: "anywhere" }}>
          {title}
        </VuiTypography>
        {detail && <VuiTypography variant="caption" color="text" display="block" sx={{ overflowWrap: "anywhere" }}>{detail}</VuiTypography>}
      </VuiBox>
      {value && <VuiTypography variant="caption" color="white" sx={{ flexShrink: 0, overflowWrap: "anywhere" }}>{value}</VuiTypography>}
      {action}
    </VuiBox>
  );
}


function Archive({ rows, onSearch, onNavigate }) {
  const [query, setQuery] = useState("");
  return (
    <Surface label="Archive search" title="Archive search">
      {onSearch && (
        <VuiBox component="form" role="search" aria-label="Archive search" display="flex" flexWrap="wrap" gap={1} onSubmit={event => { event.preventDefault(); onSearch(query); }}>
          <VuiInput
            type="search"
            value={query}
            onChange={event => setQuery(event.target.value)}
            inputProps={{ "aria-label": "Search invoices, orders and contracts", autoComplete: "off", inputMode: "search" }}
            sx={{ flex: "1 1 14rem", minWidth: 0, minHeight: 48 }}
          />
          <VuiButton type="submit" variant="outlined" color="info" sx={TOUCH_TARGET}>Search</VuiButton>
        </VuiBox>
      )}
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => {
            const canNavigate = Boolean(onNavigate && row.route && row.route !== "dokumenty");
            const action = canNavigate ? (
              <VuiButton type="button" variant="outlined" color="info" aria-label={`Open ${row.title}`} onClick={() => onNavigate(row.route, row.routeId || row.id)} sx={TOUCH_TARGET}>
                Open
              </VuiButton>
            ) : null;
            return <DataRow key={row.id} title={row.title} detail={row.detail} value={row.valueText} action={action} />;
          })}
        </VuiBox>
      ) : <Empty>Search invoices, orders and contracts by number, client or supplier.</Empty>}
    </Surface>
  );
}

function Orders({ rows, onCreate }) {
  return (
    <Surface label="Orders" title="Orders">
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => <DataRow key={row.id} title={`${row.number} ${row.supplier}`} detail={row.detail} value={row.amountText} />)}
        </VuiBox>
      ) : <Empty>No orders yet. Issue the first order to start the number range.</Empty>}
      {onCreate && <VuiButton type="button" variant="outlined" color="info" onClick={onCreate} sx={{ ...TOUCH_TARGET, justifySelf: "start" }}>New order</VuiButton>}
    </Surface>
  );
}
function OrderDialog({ open, onClose, onCreate }) {
  const [supplier, setSupplier] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState("");

  const close = () => {
    setSupplier("");
    setAmount("");
    setError("");
    onClose();
  };
  const submit = event => {
    event.preventDefault();
    const id = onCreate?.({ dodavatel: supplier, castka: amount });
    if (!id) {
      setError("Enter a supplier and a positive amount.");
      return;
    }
    close();
  };

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="sm" aria-labelledby="new-order-title">
      <form onSubmit={submit}>
        <DialogTitle id="new-order-title">New order</DialogTitle>
        <DialogContent>
          <Stack spacing={2} pt={1}>
            <TextField
              label="Supplier"
              value={supplier}
              onChange={event => setSupplier(event.target.value)}
              inputProps={{ maxLength: 80 }}
              required
              autoFocus
              fullWidth
            />
            <TextField
              label="Amount (CZK)"
              type="number"
              value={amount}
              onChange={event => setAmount(event.target.value)}
              inputProps={{ min: 1, step: 1 }}
              required
              fullWidth
            />
            {error && <VuiTypography role="alert" variant="caption" color="error">{error}</VuiTypography>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button type="button" onClick={close}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={!supplier.trim() || !(Number(amount) > 0)}>Issue order</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

function DocumentsPage({ model, onSearchArchive, onNavigate, onCreateOrder, onExportAccounting }) {
  const [orderOpen, setOrderOpen] = useState(false);
  const data = model.documents || {};
  return (
    <>
      <Summary label="Documents summary" items={items(model.summary)} />
      <VuiBox display="grid" gap={2} minWidth={0} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.5fr) minmax(17rem, 1fr)" }, alignItems: "start" }}>
        <VuiBox display="grid" gap={2} minWidth={0}>
          <Archive rows={items(data.archiveResults)} onSearch={onSearchArchive} onNavigate={onNavigate} />
          <Orders rows={items(data.orders)} onCreate={onCreateOrder ? () => setOrderOpen(true) : null} />
        </VuiBox>
        <VuiBox display="grid" gap={2} minWidth={0}>
          <Surface label="Job checklists" title="Job checklists">
            <VuiTypography variant="body2" color="text" sx={{ overflowWrap: "anywhere" }}>
              Checklist lives on each job. Open a job to review its work-specific handover steps.
            </VuiTypography>
            {onNavigate && <VuiButton type="button" variant="outlined" color="info" onClick={() => onNavigate("zakazky")} sx={{ ...TOUCH_TARGET, justifySelf: "start" }}>Open jobs</VuiButton>}
          </Surface>
          <Surface label="Accounting export" title="Accounting export">
            {onExportAccounting ? (
              <VuiBox display="flex" flexWrap="wrap" gap={1}>
                <VuiButton type="button" variant="outlined" color="info" onClick={() => onExportAccounting("json")} sx={TOUCH_TARGET}>JSON</VuiButton>
                <VuiButton type="button" variant="outlined" color="info" onClick={() => onExportAccounting("csv")} sx={TOUCH_TARGET}>CSV</VuiButton>
              </VuiBox>
            ) : <Empty>Export is unavailable.</Empty>}
          </Surface>
        </VuiBox>
      </VuiBox>
      <OrderDialog open={orderOpen} onClose={() => setOrderOpen(false)} onCreate={onCreateOrder} />
    </>
  );
}

function Alerts({ rows }) {
  return (
    <Surface label="Alert center" title="Alert center">
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => <DataRow key={row.id || row.text} title={row.text} detail={row.severityLabel} />)}
        </VuiBox>
      ) : <Empty>No alerts. Nothing burns.</Empty>}
    </Surface>
  );
}

function Today({ rows }) {
  return (
    <Surface label="Today" title="Today">
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => <DataRow key={row.id || row.label} title={row.label} value={row.valueText} detail={row.detail} />)}
        </VuiBox>
      ) : <Empty>No items for today.</Empty>}
    </Surface>
  );
}

function WeeklyReport({ text }) {
  return (
    <Surface label="Weekly report" title="Weekly report">
      {text ? (
        <VuiTypography component="pre" variant="body2" color="white" sx={{ m: 0, whiteSpace: "pre-wrap", overflowWrap: "anywhere", fontFamily: "inherit" }}>
          {text}
        </VuiTypography>
      ) : <Empty>No weekly report available.</Empty>}
    </Surface>
  );
}

function DriverPage({ model }) {
  const data = model.driver || {};
  return (
    <>
      <Summary label="Driver overview metrics" items={items(model.summary)} />
      <VuiBox display="grid" gap={2} minWidth={0} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.6fr) minmax(17rem, 1fr)" }, alignItems: "start" }}>
        <VuiBox display="grid" gap={2} minWidth={0}>
          <Alerts rows={items(data.alerts)} />
          <WeeklyReport text={data.reportText} />
        </VuiBox>
        <Today rows={items(data.today)} />
      </VuiBox>
    </>
  );
}

export default function OperationsWorkspace({
  model,
  actions,
  onNavigate,
  onSearchArchive,
  onCreateOrder,
  onExportAccounting
}) {
  const page = PAGE_INFO[model?.route];
  if (!page) {
    return (
      <VuiBox component="section" role="region" aria-label="Operations workspace" minWidth={0}>
        <Empty>Operations data is unavailable.</Empty>
      </VuiBox>
    );
  }

  return (
    <VuiBox component="section" role="region" aria-label={page.label} display="grid" gap={2} minWidth={0}>
      {model.route === "provoz" && <OperationsRegister model={model} actions={actions} />}
      {model.route === "dokumenty" && <DocumentsPage model={model} onSearchArchive={onSearchArchive} onNavigate={onNavigate} onCreateOrder={onCreateOrder} onExportAccounting={onExportAccounting} />}
      {model.route === "ridic" && <DriverPage model={model} />}
    </VuiBox>
  );
}
