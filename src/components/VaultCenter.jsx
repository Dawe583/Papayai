/* M2 - centralni Document Vault panel v Settings. Zobrazuje vsechny prilohy
   z IndexedDB trezoru na jednom miste s filtrem podle entity, nahledem
   obrazku/PDF v Dialogu (s poctivym URL.revokeObjectURL), stazenim,
   smazanim a hromadnym cistenim osirelych priloh. UI anglicky, komentare
   cesky bez diakritiky, pouze ASCII. */
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Eye,
  File,
  FileText,
  FolderOpen,
  Search,
  Image as ImageIcon,
  Trash2,
} from "lucide-react";
import Button from "./ui/Button";
import { Dialog, DialogActions, DialogContent, DialogTitle } from "./ui/Dialog";
import Card from "./Card";
import EmptyState from "./EmptyState";
import {
  cleanupOrphanAttachments,
  deleteAttachment,
  formatFileSize,
  getAttachment,
  isImageMime,
  isPdfMime,
  isPreviewableMime,
  listAllAttachments,
} from "../data/vault";
import { buildVaultItems, filterVaultItems, searchVaultItems } from "../data/vaultSummary";
import { dateLabel } from "../data/format";

function shortTypeLabel(mime, name) {
  const m = String(mime || "").toLowerCase();
  if (m === "application/pdf") return "PDF";
  if (m === "image/png") return "PNG";
  if (m === "image/jpeg") return "JPG";
  if (m === "image/webp") return "WEBP";
  if (m === "text/csv") return "CSV";
  if (m === "application/json") return "JSON";
  if (m === "text/plain") return "TXT";
  const ext = String(name || "").split(".").pop();
  return ext ? ext.toUpperCase().slice(0, 6) : "FILE";
}

function toBlob(record) {
  if (!record || !record.blob) return null;
  if (typeof Blob !== "undefined" && record.blob instanceof Blob) {
    return record.blob;
  }
  return new Blob([record.blob], { type: record.mime || "application/octet-stream" });
}

export default function VaultCenter({ data, userId, notify }) {
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [preview, setPreview] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [cleanupBusy, setCleanupBusy] = useState(false);

  /* vault.js cte opts.userId pro accountScope; predavame oba klice pro shodu. */
  const vaultOpts = useMemo(
    () => ({ userId, accountScope: userId }),
    [userId]
  );

  const loadAttachments = useCallback(async () => {
    const rows = await listAllAttachments(vaultOpts);
    return Array.isArray(rows) ? rows : [];
  }, [vaultOpts]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadAttachments()
      .then((rows) => {
        if (!active) return;
        setAttachments(rows);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setAttachments([]);
        setLoading(false);
      });

    const onStorage = () => {
      loadAttachments()
        .then((rows) => {
          if (active) setAttachments(rows);
        })
        .catch(() => {
          /* ignore */
        });
    };
    window.addEventListener("storage", onStorage);
    return () => {
      active = false;
      window.removeEventListener("storage", onStorage);
    };
  }, [loadAttachments, data]);

  /* Poctive uvolneni blob URL pri zavreni nahledu, prepnuti nebo unmountu. */
  useEffect(() => {
    const url = preview && preview.url;
    if (!url) return undefined;
    return () => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    };
  }, [preview]);

  const summary = useMemo(
    () => buildVaultItems(attachments, data),
    [attachments, data]
  );

  const { items, counts, totalBytes } = summary;

  /* Pokud aktivni filtr po smazani nebo uklidu osiri, prepneme zpet na All. */
  useEffect(() => {
    if (filter !== "all" && (!counts[filter] || counts[filter] === 0)) {
      setFilter("all");
    }
  }, [filter, counts]);

  const [search, setSearch] = useState("");
  const visibleItems = useMemo(
    () => searchVaultItems(filterVaultItems(items, filter), search),
    [items, filter, search]
  );

  /* Hlavni kategorie + nenulove doplnkove (Invoices, Orphaned). */
  const filterTabs = useMemo(() => {
    const tabs = [
      { id: "all", label: "All", count: counts.all },
      { id: "payment", label: "Payments", count: counts.payment },
      { id: "job", label: "Jobs", count: counts.job },
      { id: "client", label: "Clients", count: counts.client },
    ];
    if (counts.invoice > 0) {
      tabs.push({ id: "invoice", label: "Invoices", count: counts.invoice });
    }
    if (counts.orphaned > 0) {
      tabs.push({
        id: "orphaned",
        label: "Orphaned",
        count: counts.orphaned,
        warning: true,
      });
    }
    return tabs;
  }, [counts]);

  const sendNotice = (msg, tone = "info") => {
    if (typeof notify === "function") notify(msg, tone);
  };

  const handlePreview = async (item) => {
    if (!item || !isPreviewableMime(item.mime)) return;
    let source = item;
    if (!source.blob) {
      source = (await getAttachment(item.id, vaultOpts)) || item;
    }
    const blob = toBlob(source);
    if (!blob) {
      sendNotice("Attachment file data is unavailable.", "error");
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreview({ item: source, url });
  };

  const handleDownload = async (item) => {
    if (!item) return;
    let source = item;
    if (!source.blob) {
      source = (await getAttachment(item.id, vaultOpts)) || item;
    }
    const blob = toBlob(source);
    if (!blob) {
      sendNotice("Attachment file data is unavailable.", "error");
      return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = source.name || "attachment";
    document.body.appendChild(anchor);
    anchor.click();
    window.setTimeout(() => {
      anchor.remove();
      try {
        URL.revokeObjectURL(url);
      } catch {
        /* ignore */
      }
    }, 1000);
  };

  const handleDelete = async (item) => {
    if (!item || !item.id || busyId) return;
    setBusyId(item.id);
    try {
      if (preview && preview.item && preview.item.id === item.id) {
        setPreview(null);
      }
      const ok = await deleteAttachment(item.id, vaultOpts);
      setConfirmDeleteId(null);
      if (ok) {
        const nextRows = await loadAttachments();
        setAttachments(nextRows);
        sendNotice("Attachment deleted.", "info");
      } else {
        sendNotice("Could not delete attachment.", "error");
      }
    } catch {
      sendNotice("Could not delete attachment.", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleCleanupOrphans = async () => {
    if (cleanupBusy) return;
    setCleanupBusy(true);
    try {
      const res = await cleanupOrphanAttachments(data, vaultOpts);
      const nextRows = await loadAttachments();
      setAttachments(nextRows);
      setConfirmDeleteId(null);
      const msg =
        res.removed > 0
          ? "Removed " + res.removed + " orphaned attachment" + (res.removed === 1 ? "" : "s") + "."
          : "No cleanable orphaned attachments were removed.";
      sendNotice(msg, res.errors && res.errors.length > 0 ? "error" : res.removed > 0 ? "success" : "info");
    } catch {
      sendNotice("Cleanup failed - try again.", "error");
    } finally {
      setCleanupBusy(false);
    }
  };

  return (
    <Card className="vault-center">
      <div className="vault-center__header">
        <div className="vault-center__summary" role="status">
          <span className="vault-center__count">
            {loading
              ? "Scanning vault..."
              : counts.all + " " + (counts.all === 1 ? "file" : "files")}
          </span>
          {!loading ? (
            <span className="vault-center__size">{formatFileSize(totalBytes)}</span>
          ) : null}
        </div>
        {counts.orphaned > 0 ? (
          <Button
            variant="outlined"
            size="small"
            disabled={cleanupBusy}
            startIcon={<Trash2 size={15} aria-hidden="true" />}
            onClick={handleCleanupOrphans}
          >
            {cleanupBusy
              ? "Cleaning..."
              : "Clean up orphaned (" + counts.orphaned + ")"}
          </Button>
        ) : null}
      </div>

      {counts.all > 0 ? (
        <div className="vault-center__toolbar">
          <label className="app-nav-btn app-search-field vault-center__search">
            <Search size={16} aria-hidden="true" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search documents"
              placeholder="Search documents"
            />
          </label>
        </div>
      ) : null}

      {counts.all > 0 ? (
        <div
          className="vault-center__filters"
          role="group"
          aria-label="Filter vault attachments"
        >
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={
                "vault-center__chip" +
                (tab.warning ? " vault-center__chip--warning" : "")
              }
              aria-pressed={filter === tab.id}
              onClick={() => {
                setFilter(tab.id);
                setConfirmDeleteId(null);
              }}
            >
              <span>{tab.label}</span>
              <span className="vault-center__chip-count">{tab.count}</span>
            </button>
          ))}
        </div>
      ) : null}

      {loading ? (
        <p className="vault-center__loading" role="status">
          Loading stored documents...
        </p>
      ) : counts.all === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No documents in vault"
          detail="Receipts, PDFs, and files attached to payments, jobs, or clients appear here for offline preview and cleanup."
        />
      ) : visibleItems.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No matching documents"
          detail="No attachments belong to the selected category."
          action={{ label: "Show all", onClick: () => setFilter("all") }}
        />
      ) : (
        <ul className="vault-center__list" aria-label="Stored vault attachments">
          {visibleItems.map((item) => {
            const typeBadge = shortTypeLabel(item.mime, item.name);
            const canPreview = isPreviewableMime(item.mime);
            const isConfirming = confirmDeleteId === item.id;
            const isBusy = busyId === item.id;
            const Icon = isImageMime(item.mime)
              ? ImageIcon
              : isPdfMime(item.mime)
                ? FileText
                : File;
            const created = item.createdAt ? dateLabel(item.createdAt) : "";
            return (
              <li className="vault-center__item" key={item.id}>
                <div className="vault-center__icon" aria-hidden="true">
                  <Icon size={18} />
                </div>
                <div className="vault-center__meta">
                  <span className="vault-center__name" title={item.name}>
                    {item.name}
                  </span>
                  <div className="vault-center__sub">
                    <span className="vault-center__type">{typeBadge}</span>
                    <span>{formatFileSize(item.size)}</span>
                    {created && created !== "Not recorded" ? (
                      <span>{created}</span>
                    ) : null}
                  </div>
                  <div className="vault-center__parent-row">
                    {item.orphaned ? (
                      <span className="vault-center__badge vault-center__badge--orphan">
                        Orphaned
                      </span>
                    ) : item.parentRoute ? (
                      <a
                        className="vault-center__parent-link"
                        href={item.parentRoute}
                      >
                        {item.entityLabel}: {item.parentLabel}
                      </a>
                    ) : (
                      <span className="vault-center__parent-text">
                        {item.entityLabel}: {item.parentLabel}
                      </span>
                    )}
                  </div>
                </div>
                <div className="vault-center__actions">
                  {isConfirming ? (
                    <div className="vault-center__confirm">
                      <Button
                        color="error"
                        variant="contained"
                        size="small"
                        disabled={isBusy}
                        onClick={() => handleDelete(item)}
                      >
                        {isBusy ? "Deleting..." : "Delete"}
                      </Button>
                      <Button
                        variant="outlined"
                        size="small"
                        disabled={isBusy}
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      {canPreview ? (
                        <button
                          type="button"
                          className="vault-center__action-btn"
                          aria-label={"Preview " + item.name}
                          title="Preview"
                          onClick={() => handlePreview(item)}
                        >
                          <Eye size={16} aria-hidden="true" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        className="vault-center__action-btn"
                        aria-label={"Download " + item.name}
                        title="Download"
                        onClick={() => handleDownload(item)}
                      >
                        <Download size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="vault-center__action-btn vault-center__action-btn--danger"
                        aria-label={"Delete " + item.name}
                        title="Delete"
                        onClick={() => setConfirmDeleteId(item.id)}
                      >
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {preview ? (
        <Dialog
          open
          onClose={() => setPreview(null)}
          maxWidth="md"
          fullWidth
          aria-labelledby="vault-preview-title"
        >
          <DialogTitle id="vault-preview-title">
            {preview.item.name}
          </DialogTitle>
          <DialogContent>
            <div className="vault-center__preview-body">
              {isImageMime(preview.item.mime) ? (
                <img
                  src={preview.url}
                  alt={preview.item.name}
                  className="vault-center__preview-img"
                />
              ) : isPdfMime(preview.item.mime) ? (
                <div className="vault-center__preview-pdf-wrap">
                  <iframe
                    src={preview.url}
                    title={preview.item.name}
                    className="vault-center__preview-pdf"
                  />
                  <p className="vault-center__preview-hint">
                    PDF not showing?{" "}
                    <a
                      href={preview.url}
                      download={preview.item.name || "document.pdf"}
                    >
                      Download the file
                    </a>{" "}
                    instead.
                  </p>
                </div>
              ) : null}
            </div>
          </DialogContent>
          <DialogActions>
            <Button
              variant="outlined"
              startIcon={<Download size={16} aria-hidden="true" />}
              onClick={() => handleDownload(preview.item)}
            >
              Download
            </Button>
            <Button variant="contained" onClick={() => setPreview(null)}>
              Close
            </Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </Card>
  );
}
