import React, { useState } from "react";
import VuiBox from "../../vendor/vision-ui/src/components/VuiBox";
import VuiButton from "../../vendor/vision-ui/src/components/VuiButton";
import VuiInput from "../../vendor/vision-ui/src/components/VuiInput";
import VuiTypography from "../../vendor/vision-ui/src/components/VuiTypography";

const TOUCH_TARGET = { minWidth: 44, minHeight: 44 };
const PAGE_INFO = {
  provoz: { label: "Operations workspace", title: "Operations" },
  dokumenty: { label: "Documents workspace", title: "Documents" },
  ridic: { label: "Driver overview workspace", title: "Driver overview" }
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
      borderRadius="lg"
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

function DeleteButton({ label, onClick }) {
  return (
    <VuiButton type="button" variant="outlined" color="error" aria-label={label} onClick={onClick} sx={TOUCH_TARGET}>
      Delete
    </VuiButton>
  );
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

function EndingContracts({ rows }) {
  return (
    <Surface label="Contracts ending soon" title="Ending soon">
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => <DataRow key={row.id} title={row.title} value={row.dueLabel} />)}
        </VuiBox>
      ) : <Empty>Nothing ends soon.</Empty>}
    </Surface>
  );
}

function Contracts({ rows, monthlyTotalText, onDelete }) {
  return (
    <Surface label="Contracts" title="Contracts">
      {monthlyTotalText && (
        <VuiBox display="flex" justifyContent="space-between" gap={1}>
          <VuiTypography variant="caption" color="text">Monthly total</VuiTypography>
          <VuiTypography variant="caption" color="white">{monthlyTotalText}</VuiTypography>
        </VuiBox>
      )}
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => (
            <DataRow
              key={row.id}
              title={row.title}
              detail={row.kindLabel}
              value={row.amountText}
              action={onDelete && <DeleteButton label={`Delete ${row.title}`} onClick={() => onDelete(row.id)} />}
            />
          ))}
        </VuiBox>
      ) : <Empty>No contracts yet. No supplier, insurance or inspection is on file, so there is nothing to watch here.</Empty>}
    </Surface>
  );
}

function Mileage({ mileage, rows, onDelete }) {
  return (
    <Surface label="Mileage" title="Mileage">
      {mileage.costThisMonthText && (
        <VuiBox display="flex" justifyContent="space-between" gap={1}>
          <VuiTypography variant="caption" color="text">This month</VuiTypography>
          <VuiTypography variant="caption" color="white">{mileage.costThisMonthText}</VuiTypography>
        </VuiBox>
      )}
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => (
            <DataRow
              key={row.id}
              title={row.title}
              detail={row.dateLabel}
              value={row.distanceText}
              action={onDelete && <DeleteButton label={`Delete ${row.title}`} onClick={() => onDelete(row.id)} />}
            />
          ))}
        </VuiBox>
      ) : <Empty>No trips yet. Log the first ride to start the mileage book.</Empty>}
    </Surface>
  );
}

function Assets({ assets, rows, onDelete }) {
  return (
    <Surface label="Assets" title="Assets">
      <VuiBox display="grid" gap={0.5}>
        <VuiBox display="flex" justifyContent="space-between" gap={1}>
          <VuiTypography variant="caption" color="text">Purchase price</VuiTypography>
          <VuiTypography variant="caption" color="white">{assets.purchasePriceText}</VuiTypography>
        </VuiBox>
        <VuiBox display="flex" justifyContent="space-between" gap={1}>
          <VuiTypography variant="caption" color="text">Left to depreciate</VuiTypography>
          <VuiTypography variant="caption" color="white">{assets.remainingText}</VuiTypography>
        </VuiBox>
      </VuiBox>
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => (
            <DataRow
              key={row.id}
              title={row.title}
              detail={row.detail}
              value={row.annualText}
              action={onDelete && <DeleteButton label={`Delete ${row.title}`} onClick={() => onDelete(row.id)} />}
            />
          ))}
        </VuiBox>
      ) : <Empty>No assets yet. What the company owns and how it depreciates.</Empty>}
    </Surface>
  );
}

function Tasks({ rows, onComplete }) {
  return (
    <Surface label="Operations tasks" title="Tasks">
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => (
            <DataRow
              key={row.id}
              title={row.title}
              detail={[row.priorityLabel, row.dueLabel].filter(Boolean).join(" · ")}
              action={onComplete && (
                <VuiButton type="button" variant="outlined" color="info" aria-label="Mark task complete" onClick={() => onComplete(row.id)} sx={TOUCH_TARGET}>
                  Done
                </VuiButton>
              )}
            />
          ))}
        </VuiBox>
      ) : <Empty>No tasks. A clear desk. Add the next job when it lands.</Empty>}
    </Surface>
  );
}

function Outflow({ outflow }) {
  const rows = items(outflow.items);
  return (
    <Surface label="Monthly outflow" title="Monthly outflow">
      {outflow.totalText && <VuiTypography variant="h5" color="white" fontWeight="bold">{outflow.totalText}</VuiTypography>}
      {rows.length ? (
        <VuiBox component="ul" role="list" sx={{ m: 0, p: 0 }}>
          {rows.map(row => <DataRow key={row.id || row.label} title={row.label} value={row.valueText} detail={row.detail} />)}
        </VuiBox>
      ) : <Empty>Nothing flows out yet.</Empty>}
    </Surface>
  );
}

function OperationsPage({ model, onCompleteTask, onDeleteContract, onDeleteAsset, onDeleteTrip }) {
  const data = model.operations || {};
  const contracts = items(data.contracts);
  const contractsEnding = items(data.contractsEnding);
  const assets = data.assets || {};
  const mileage = data.mileage || {};
  const tasks = items(data.tasks);
  return (
    <>
      <Summary label="Operations summary" items={items(model.summary)} />
      <VuiBox display="grid" gap={2} minWidth={0} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.4fr) minmax(18rem, 1fr)" }, alignItems: "start" }}>
        <VuiBox display="grid" gap={2} minWidth={0}>
          <EndingContracts rows={contractsEnding} />
          <Contracts rows={contracts} monthlyTotalText={data.monthlyContractsText} onDelete={onDeleteContract} />
          <Mileage mileage={mileage} rows={items(mileage.rows)} onDelete={onDeleteTrip} />
        </VuiBox>
        <VuiBox display="grid" gap={2} minWidth={0}>
          <Tasks rows={tasks} onComplete={onCompleteTask} />
          <Assets assets={assets} rows={items(assets.rows)} onDelete={onDeleteAsset} />
          {data.outflow && <Outflow outflow={data.outflow} />}
        </VuiBox>
      </VuiBox>
    </>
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
          {rows.map(row => <DataRow key={row.id} title={`${row.number} ${row.supplier}`} value={row.amountText} />)}
        </VuiBox>
      ) : <Empty>No orders yet. Issue the first order to start the number range.</Empty>}
      {onCreate && <VuiButton type="button" variant="outlined" color="info" onClick={onCreate} sx={{ ...TOUCH_TARGET, justifySelf: "start" }}>New order</VuiButton>}
    </Surface>
  );
}

function DocumentsPage({ model, onSearchArchive, onNavigate, onCreateOrder, onExportAccounting }) {
  const data = model.documents || {};
  return (
    <>
      <Summary label="Documents summary" items={items(model.summary)} />
      <VuiBox display="grid" gap={2} minWidth={0} sx={{ gridTemplateColumns: { xs: "minmax(0, 1fr)", lg: "minmax(0, 1.5fr) minmax(17rem, 1fr)" }, alignItems: "start" }}>
        <VuiBox display="grid" gap={2} minWidth={0}>
          <Archive rows={items(data.archiveResults)} onSearch={onSearchArchive} onNavigate={onNavigate} />
          <Orders rows={items(data.orders)} onCreate={onCreateOrder} />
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
  onNavigate,
  onCompleteTask,
  onDeleteContract,
  onDeleteAsset,
  onDeleteTrip,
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
      <VuiTypography component="h1" variant="h4" color="white" fontWeight="bold">
        {page.title}
      </VuiTypography>
      {model.route === "provoz" && <OperationsPage model={model} onCompleteTask={onCompleteTask} onDeleteContract={onDeleteContract} onDeleteAsset={onDeleteAsset} onDeleteTrip={onDeleteTrip} />}
      {model.route === "dokumenty" && <DocumentsPage model={model} onSearchArchive={onSearchArchive} onNavigate={onNavigate} onCreateOrder={onCreateOrder} onExportAccounting={onExportAccounting} />}
      {model.route === "ridic" && <DriverPage model={model} />}
    </VuiBox>
  );
}
