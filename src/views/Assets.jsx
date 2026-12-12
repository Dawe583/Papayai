/* Assets view - registr hmotneho majetku s odpisovym prehledem pro OSVC.
   Rovnomerne odpisy (schema-mandated): cena/let, rok porizeni pocita jako
   rok 1, vyrazeni zastavi odpisovani v roce vyrazeni. Pod 80 000 Kc lze
   rozpustit do nakladu rovnou - view na to upozorni.
   UI anglicky, komentare cesky ASCII. */
import { useMemo, useState } from "react";
import { HardDrive, Plus, FileDown, ChevronDown } from "lucide-react";
import { useStore } from "../data/store";
import { money } from "../data/format";
import { localDate } from "../data/records";
import { downloadText, toCSV } from "../data/export";
import EmptyState from "../components/EmptyState";
import AssetForm from "../components/AssetForm";
import {
  depreciationSchedule,
  doubleDeductionRisk,
  depreciationStatus,
  assetRegisterSummary,
  assetRegisterRows,
  ASSET_REGISTER_COLUMNS,
  isBelowThreshold,
} from "../data/assets";

/* Jedna polozka registru: hlavni radek s klicovymi cisly + rozepsany
   odpisovy plan po letech po kliknuti. Editace pres detailni tlacitko. */
function AssetRow({ asset, status, payments, onEdit }) {
  const [open, setOpen] = useState(false);
  const schedule = useMemo(() => depreciationSchedule(asset), [asset]);
  const dedupRisk = useMemo(() => doubleDeductionRisk(asset, payments), [asset, payments]);
  const d = asset.data || {};
  const pct = Math.round((status.progress || 0) * 100);
  const disposed = Boolean(status.vyrazeno);

  return (
    <li className="app-list-item record-row asset-row">
      <div className="asset-row__line">
      <button
        type="button"
        className="app-list-main record-row__grid asset-row__grid asset-row__main"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span className="app-kpi-hint record-row__date">{asset.porizeno || "—"}</span>
        <span className="record-row__name">
          {asset.nazev}
          {disposed ? <span className="asset-badge asset-badge--disposed">disposed</span> : null}
          {!disposed && status.fullyDepreciated ? (
            <span className="asset-badge asset-badge--done">fully depreciated</span>
          ) : null}
        </span>
        <span className="app-kpi-hint record-row__meta">
          cost {money(asset.cena)} · {status.yearsIn}/{schedule.length} yrs
          {status.vyrazeno ? " · disposed " + status.vyrazeno : ""}
        </span>
        <span className="record-row__amount asset-row__book">{money(status.zustatkova)}</span>
        <span className={"asset-row__chevron" + (open ? " asset-row__chevron--open" : "")} aria-hidden="true">
          <ChevronDown size={16} />
        </span>
      </button>
      <div className="asset-row__actions">
        <button type="button" className="app-nav-btn" onClick={() => onEdit(asset)}>
          Edit
        </button>
      </div>
      </div>
      {open ? (
        <div className="asset-row__detail">
          <div className="asset-progress" role="img" aria-label={"Depreciated " + pct + " percent"}>
            <div className="asset-progress__bar" style={{ width: pct + "%" }} />
          </div>
          {dedupRisk.length > 0 ? (
            <p className="asset-warning" role="alert">
              Possible double deduction: an expense payment of{" "}
              {dedupRisk.map((r) => money(r.castka)).join(", ")} in {String(asset.porizeno || "").slice(0, 4)}{" "}
              matches this asset's cost. If you depreciate this asset, delete the expense - deducting both is a tax error.
            </p>
          ) : null}
          <dl className="asset-facts">
            <div>
              <dt>Book value</dt>
              <dd>{money(status.zustatkova)}</dd>
            </div>
            <div>
              <dt>Depreciated so far</dt>
              <dd>{money(status.odepsano)}</dd>
            </div>
            <div>
              <dt>This year's deduction</dt>
              <dd>{money(status.rocnikOdpis)}</dd>
            </div>
            <div>
              <dt>Annual depreciation</dt>
              <dd>{money(status.rok1)}</dd>
            </div>
          </dl>
          {d.poznamka ? <p className="app-kpi-hint asset-note">{d.poznamka}</p> : null}
          <table className="asset-schedule">
            <thead>
              <tr>
                <th>Year</th>
                <th>Depreciation</th>
                <th>Remaining</th>
              </tr>
            </thead>
            <tbody>
              {schedule.map((row) => (
                <tr key={row.rok} className={status.yearsIn >= row.rok - Number((asset.porizeno || "").slice(0, 4)) + 1 ? "asset-schedule__past" : ""}>
                  <td>{row.rok}</td>
                  <td>{money(row.odpis)}</td>
                  <td>{money(row.zaklad)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </li>
  );
}

export default function Assets() {
  const { data, addRecord, updateRecord, removeRecord, notify } = useStore();
  const [form, setForm] = useState(null); // null zavreno, "new" nebo asset objekt

  const assets = useMemo(
    () => (data && Array.isArray(data.assets) ? data.assets : []).filter((a) => a && !a.smazano),
    [data]
  );

  const payments = useMemo(
    () => (data && Array.isArray(data.payments) ? data.payments : []),
    [data]
  );

  const summary = useMemo(() => assetRegisterSummary(assets), [assets]);

  /* Rozdeleni: aktivni (i plne odepsane, porad v evidenci) vs vyrazene. */
  const rows = useMemo(() => {
    const enriched = assets
      .map((a) => ({ asset: a, status: depreciationStatus(a) }))
      .sort((x, y) => {
        /* Vyrazene az na konec, jinak podle data porizeni sestupne. */
        const vx = x.status.vyrazeno ? 1 : 0;
        const vy = y.status.vyrazeno ? 1 : 0;
        if (vx !== vy) return vx - vy;
        return String(y.asset.porizeno || "").localeCompare(String(x.asset.porizeno || ""));
      });
    return enriched;
  }, [assets]);

  const hasAny = rows.length > 0;
  const belowCount = assets.filter((a) => isBelowThreshold(a) && !(depreciationStatus(a).vyrazeno)).length;

  const exportCsv = () => {
    if (!hasAny) {
      notify("No assets to export");
      return;
    }
    const csv = toCSV(assetRegisterRows(assets), ASSET_REGISTER_COLUMNS);
    downloadText(csv, "papayai-assets-" + localDate() + ".csv", "text/csv;charset=utf-8");
    notify("Asset register exported", "success");
  };

  const save = (fields) => {
    if (form && form !== "new" && form.id) {
      updateRecord("assets", form.id, fields);
    } else {
      addRecord("assets", fields);
    }
    setForm(null);
  };

  const del = (asset) => {
    removeRecord("assets", asset.id);
    setForm(null);
  };

  return (
    <div className="assets-view">
      <header className="app-view-header">
        <p className="app-kicker">Finance</p>
        <h1>Assets</h1>
        <p className="app-subtitle">
          Tangible asset register with straight-line depreciation - your tax deduction evidence.
        </p>
      </header>

      {!hasAny ? (
        <EmptyState
          icon={HardDrive}
          title="No assets in the register yet"
          detail="Track equipment over CZK 80,000 - laptops, cameras, machines - and see exactly how much you can deduct each year."
          action={{ onClick: () => setForm("new"), label: "Add first asset" }}
        />
      ) : (
        <>
          <section className="app-section" aria-labelledby="assets-summary-heading">
            <div className="app-section-head record-head">
              <div>
                <h2 id="assets-summary-heading">Register summary</h2>
                {belowCount > 0 ? (
                  <p className="app-kpi-hint">
                    {belowCount} {belowCount === 1 ? "asset is" : "assets are"} below CZK 80,000 - they can be
                    expensed immediately instead of depreciated.
                  </p>
                ) : null}
              </div>
              <div className="record-head__tools">
                <button type="button" className="app-nav-btn" onClick={exportCsv}>
                  <FileDown size={15} aria-hidden="true" /> Export CSV
                </button>
                <button type="button" className="app-cta-btn app-cta-btn--primary" onClick={() => setForm("new")}>
                  <Plus size={15} aria-hidden="true" /> Add asset
                </button>
              </div>
            </div>
            <div className="form-stats" aria-label="Asset totals">
              <div className="form-stat">
                <span className="form-stat__label">Active assets</span>
                <span className="form-stat__value">{summary.aktivni}</span>
                <span className="app-kpi-hint">
                  {summary.plneOdepsane > 0 ? summary.plneOdepsane + " fully depreciated" : "in depreciation"}
                </span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">Total book value</span>
                <span className="form-stat__value">{money(summary.zustatkovaCelkem)}</span>
                <span className="app-kpi-hint">undepreciated remainder</span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">This year's deduction</span>
                <span className="form-stat__value">{money(summary.rocniOdpisLetos)}</span>
                <span className="app-kpi-hint">tax-deductible expense</span>
              </div>
            </div>
          </section>

          <section className="app-section" aria-labelledby="assets-list-heading">
            <h2 id="assets-list-heading">Asset register</h2>
            <ul className="app-list">
              {rows.map(({ asset, status }) => (
                <AssetRow key={asset.id} asset={asset} status={status} payments={payments} onEdit={(a) => setForm(a)} />
              ))}
            </ul>
          </section>
        </>
      )}

      {form !== null ? (
        <AssetForm
          asset={form === "new" ? null : form}
          onClose={() => setForm(null)}
          onSave={save}
          onDelete={del}
        />
      ) : null}
    </div>
  );
}
