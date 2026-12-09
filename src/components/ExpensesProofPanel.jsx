/* M1 - Prehled nakladovych dokladu & proof audit pro TaxHub.
   Nacita prilohy z vaultu (papayai-blobs-v1), ukazuje pokryti doklady po
   kategoriich a umoznuje primo nahrat uctenku k nepodlozenym vydajum.
   Komentare cesky bez diakritiky (ASCII), UI anglicky. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, FileText, Upload } from "lucide-react";
import Button from "./ui/Button";
import Card from "./Card";
import EmptyState from "./EmptyState";
import { listAllAttachments, saveAttachment, validateAttachment } from "../data/vault";
import { summarizeExpenses } from "../data/expensesSummary";
import { money } from "../data/format";
import { localDate } from "../data/records";

const ACCEPTED_TYPES = ".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json";

export default function ExpensesProofPanel({ payments, userId, notify }) {
  const [attachments, setAttachments] = useState([]);
  const [uploadingId, setUploadingId] = useState(null);
  const targetPaymentRef = useRef(null);
  const fileInputRef = useRef(null);

  const year = useMemo(() => {
    const parsed = Number(localDate().slice(0, 4));
    return Number.isInteger(parsed) && parsed > 0 ? parsed : new Date().getFullYear();
  }, []);

  const vaultOpts = useMemo(
    () => ({ userId, accountScope: userId }),
    [userId]
  );

  const reloadAttachments = useCallback(async () => {
    const rows = await listAllAttachments(vaultOpts);
    return Array.isArray(rows) ? rows : [];
  }, [vaultOpts]);

  useEffect(() => {
    let active = true;
    reloadAttachments()
      .then((rows) => {
        if (active) setAttachments(rows);
      })
      .catch(() => {
        if (active) setAttachments([]);
      });
    return () => {
      active = false;
    };
  }, [reloadAttachments, payments]);

  const summary = useMemo(
    () => summarizeExpenses(payments, attachments, { year }),
    [payments, attachments, year]
  );

  const handleOpenCash = () => {
    if (typeof window !== "undefined") {
      window.location.hash = "#cash";
    }
  };

  const handlePickReceipt = (payment) => {
    targetPaymentRef.current = payment;
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleFileChange = async (event) => {
    const file = event.target.files && event.target.files[0];
    const target = targetPaymentRef.current;
    event.target.value = "";
    targetPaymentRef.current = null;
    if (!file || !target || !target.id) return;

    const check = validateAttachment(file);
    if (!check.ok) {
      if (notify) notify(check.error, "error");
      return;
    }

    setUploadingId(String(target.id));
    try {
      const res = await saveAttachment(
        { entityType: "payment", entityId: target.id, file },
        vaultOpts
      );
      const nextRows = await reloadAttachments();
      setAttachments(nextRows);
      if (res && res.ok) {
        if (notify) notify("Receipt attached to " + target.popis + ".", "success");
      } else {
        if (notify) notify((res && res.error) || "Could not save receipt.", "error");
      }
    } catch {
      if (notify) notify("Could not save receipt.", "error");
    } finally {
      setUploadingId(null);
    }
  };

  return (
    <section
      className="app-section"
      aria-labelledby="taxhub-expenses-proof-title"
      data-testid="expenses-proof-panel"
    >
      <div className="app-section-head">
        <h2 id="taxhub-expenses-proof-title">
          <FileText size={20} aria-hidden="true" /> Expense receipts &amp; proof audit
        </h2>
        <span className="app-kpi-hint">
          {summary.totalCount > 0
            ? String(summary.year) + " | " + summary.backedCount + "/" + summary.totalCount + " backed"
            : String(summary.year)}
        </span>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={ACCEPTED_TYPES}
        className="sr-only"
        aria-label="Upload receipt attachment"
        onChange={handleFileChange}
      />

      {summary.totalCount === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title={"No expenses in " + summary.year + "."}
            detail="Add your business expenses in Cash to track tax deductibility and receipt proof coverage."
            action={{ label: "Add receipt in Cash", onClick: handleOpenCash }}
          />
        </Card>
      ) : (
        <Card
          subtitle={
            summary.unbackedCount > 0
              ? summary.unbackedCount +
                " expense" +
                (summary.unbackedCount === 1 ? "" : "s") +
                " missing receipt proof in Vault"
              : "All expenses in " + summary.year + " are backed by receipts in Vault."
          }
        >
          <div className="form-stack">
            <div className="form-stats" aria-label="Expense proof summary">
              <div className="form-stat">
                <span className="form-stat__label">Total expenses</span>
                <span className="form-stat__value">{money(summary.totalCzk)}</span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">Tax deductible</span>
                <span className="form-stat__value">{money(summary.deductibleCzk)}</span>
              </div>
              <div className="form-stat">
                <span className="form-stat__label">Receipt proof coverage</span>
                <span
                  className="form-stat__value"
                  style={{
                    color: summary.unbackedCount > 0 ? "var(--warning)" : "var(--accent)",
                  }}
                >
                  {summary.coveragePct + "% (" + summary.backedCount + "/" + summary.totalCount + " backed)"}
                </span>
              </div>
            </div>

            {summary.categories.length > 0 && (
              <div className="expense-proof__categories" aria-label="Receipt coverage by category">
                {summary.categories.map((cat) => {
                  const barColor = cat.unbackedCount === 0 ? "var(--accent)" : "var(--warning)";
                  return (
                    <div className="expense-proof__cat-row" key={cat.category}>
                      <div className="expense-proof__cat-head">
                        <span className="expense-proof__cat-name">{cat.category}</span>
                        <span className="expense-proof__cat-meta">
                          {cat.backedCount + "/" + cat.count + " backed | " + money(cat.totalCzk)}
                          {cat.deductibleCzk !== cat.totalCzk
                            ? " (deductible " + money(cat.deductibleCzk) + ")"
                            : ""}
                        </span>
                      </div>
                      <div
                        className="progress-track"
                        role="progressbar"
                        aria-label={cat.category + " receipt coverage: " + cat.coveragePct + "%"}
                        aria-valuenow={cat.coveragePct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                      >
                        <div
                          className="progress-fill"
                          style={{
                            width: Math.min(100, cat.coveragePct) + "%",
                            background: barColor,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {summary.unbackedPayments.length > 0 && (
              <div className="expense-proof__missing" aria-label="Expenses missing receipts">
                <div className="expense-proof__missing-head">
                  <span className="app-kpi-hint">
                    Missing receipts for tax inspection ({summary.unbackedPayments.length})
                  </span>
                  <Button
                    variant="text"
                    className="expense-proof__btn"
                    endIcon={<ArrowUpRight size={15} />}
                    onClick={handleOpenCash}
                  >
                    Add receipt in Cash
                  </Button>
                </div>

                <div className="app-list">
                  {summary.unbackedPayments.map((p) => {
                    const isBusy = uploadingId === String(p.id);
                    return (
                      <div className="expense-proof__item" key={p.id || p.popis + "-" + p.date}>
                        <div className="expense-proof__item-info">
                          <div className="expense-proof__item-top">
                            <span className="expense-proof__item-name">{p.popis}</span>
                            <span className="record-badge record-badge--risk-tight">
                              Missing receipt
                            </span>
                          </div>
                          <span className="expense-proof__item-meta">
                            {p.date + " | " + p.category + " | "}
                            <span className="expense-proof__amount">{money(p.amountCzk)}</span>
                          </span>
                        </div>
                        <div className="expense-proof__item-actions">
                          <Button
                            variant="outlined"
                            className="expense-proof__btn"
                            startIcon={<Upload size={15} />}
                            disabled={!p.id || isBusy}
                            onClick={() => handlePickReceipt(p)}
                          >
                            {isBusy ? "Uploading..." : "Upload receipt"}
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </Card>
      )}
    </section>
  );
}
