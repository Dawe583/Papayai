/* D106 - Offline Document & Receipt Vault tray: Apple dropzone, 1-klik nahled
   obrazku/PDF s radnym revokeObjectURL, stazeni a smazani. Jen ASCII a tokeny. */
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Download,
  Eye,
  File,
  FileText,
  Image as ImageIcon,
  Paperclip,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  deleteAttachment,
  formatFileSize,
  getAttachment,
  isImageMime,
  isPdfMime,
  listAttachments,
  saveAttachment,
} from "../data/vault";
import { attachmentPreviewKind, canInlinePreview, isPreviewableAttachment } from "../data/attachments.js";
import { extractAmountFromFilename } from "../data/finance.js";
import { useStore } from "../data/store";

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

/* Miniatura radku pro obrazkove prilohy, ktere uz maji binarni obsah v pameti.
   objectUrl se uklada do sdilene cache (useRef mapa podle item.id) v rodici,
   revoke probiha pri zmene polozky nebo unmountu traye. Pri chybe nacteni
   obrazku fallback na generickou ikonu. Lazy zaznamy bez blobu thumb nemaji
   - nespoustime kvuli kazde radce fetch z DB. */
function AttachmentThumb({ item, thumbUrl, FallbackIcon }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [thumbUrl]);
  if (thumbUrl && !failed) {
    return (
      <img
        src={thumbUrl}
        alt=""
        className="attachment-thumb"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }
  return (
    <span className="attachment-thumb-icon" aria-hidden="true">
      <FallbackIcon size={16} style={{ color: "var(--accent)" }} />
    </span>
  );
}

export default function AttachmentTray(props) {
  const { user } = useStore();
  const userId = user?.id || null;
  return (
    <AttachmentTrayForAccount
      key={userId ? "user:" + userId : "guest"}
      {...props}
      userId={userId}
    />
  );
}

function AttachmentTrayForAccount({ entityType, entityId, onNotify, userId, expectedAmount }) {
  const inputRef = useRef(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState(null);
  const [textState, setTextState] = useState(null);

  /* Cache objectUrl miniatur: klic item.id, hodnota { url, source }. Kdyz se
     blob polozky zmeni (reload po novem ulozeni), stary url revokneme a
     vytvorime novy; pri unmountu traye revokneme vsechny najednou. */
  const thumbCacheRef = useRef(new Map());
  useEffect(() => {
    const cache = thumbCacheRef.current;
    return () => {
      for (const entry of cache.values()) {
        try {
          URL.revokeObjectURL(entry.url);
        } catch {
          /* ignore */
        }
      }
      cache.clear();
    };
  }, []);

  const thumbUrlFor = (item) => {
    if (!canInlinePreview(item)) return null;
    const cache = thumbCacheRef.current;
    const source = item.blob || item.data;
    const cached = cache.get(item.id);
    if (cached && cached.source === source) return cached.url;
    if (cached) {
      try {
        URL.revokeObjectURL(cached.url);
      } catch {
        /* ignore */
      }
      cache.delete(item.id);
    }
    const blob = toBlob(item);
    if (!blob) return null;
    try {
      const url = URL.createObjectURL(blob);
      cache.set(item.id, { url, source });
      return url;
    } catch {
      return null;
    }
  };

  const reload = useCallback(async () => {
    if (!entityType || !entityId) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const list = await listAttachments(entityType, entityId, { userId });
      setItems(list);
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId, userId]);

  useEffect(() => {
    setError("");
    setPreview(null);
    reload();
  }, [reload]);

  /* Radne uvolneni blob URL pri zavreni nahledu nebo unmountu komponenty. */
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

  /* Zavreni nahledu klavesou Escape bez zavreni nadrazeneho inspektoru. */
  useEffect(() => {
    if (!preview) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        setPreview(null);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [preview]);

  /* Nacteni textoveho obsahu pro .txt/.md nahledy. Limit ~100 KB
     (orientacni), delsi soubory zobrazime zkracene s poznamkou "truncated". */
  const TEXT_PREVIEW_LIMIT = 100 * 1024;
  useEffect(() => {
    if (!preview || attachmentPreviewKind(preview.item) !== "text") {
      setTextState(null);
      return undefined;
    }
    let cancelled = false;
    setTextState({ loading: true, text: "", truncated: false });
    fetch(preview.url)
      .then((res) => res.text())
      .then((full) => {
        if (cancelled) return;
        const truncated = full.length > TEXT_PREVIEW_LIMIT;
        setTextState({
          loading: false,
          text: truncated ? full.slice(0, TEXT_PREVIEW_LIMIT) : full,
          truncated,
        });
      })
      .catch(() => {
        if (!cancelled) setTextState({ loading: false, text: "", truncated: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [preview]);

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setError("");

    let added = 0;
    let lastError = "";
    for (const file of files) {
      const res = await saveAttachment({ entityType, entityId, file }, { userId });
      if (res.ok) {
        added += 1;
      } else {
        lastError = res.error || "Could not attach file.";
      }
    }

    if (lastError) setError(lastError);
    if (added > 0) {
      await reload();
      if (typeof onNotify === "function") {
        onNotify(added === 1 ? "Attachment saved offline" : added + " attachments saved", "success");
        /* Receipt hint: filename s castkou muze naznacit preklep pri zadavani.
           Jen informace, zadny blok - castka v dokumentu ma prednost pred nazvem. */
        if (typeof expectedAmount === "number" && expectedAmount > 0) {
          for (const file of files) {
            const detected = extractAmountFromFilename(file && file.name);
            if (detected !== null && Math.abs(detected - expectedAmount) / expectedAmount > 0.02) {
              onNotify("Note: filename suggests " + detected + " but payment is " + expectedAmount + " - worth checking.", "info");
              break;
            }
          }
        }
      }
    } else if (lastError && typeof onNotify === "function") {
      onNotify(lastError, "error");
    }
  };

  const openPreview = async (item) => {
    if (!item || !isPreviewableAttachment(item)) return;
    let source = item;
    if (!source.blob) {
      source = (await getAttachment(item.id, { userId })) || item;
    }
    const blob = toBlob(source);
    if (!blob) {
      setError("Attachment binary is unavailable.");
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreview({ item: source, url });
  };

  const handleDownload = async (item) => {
    if (!item) return;
    let source = item;
    if (!source.blob) {
      source = (await getAttachment(item.id, { userId })) || item;
    }
    const blob = toBlob(source);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = source.name || "attachment";
    document.body.appendChild(anchor);
    anchor.click();
    /* Zruseni blob URL az po pevnem timeoutu: requestAnimationFrame bezel
       jeste pred tim, nez Firefox vubec zacal stahovat, a revoke pak
       stazeni zabil (review low). Stejny mechanizmus jako export.js. */
    window.setTimeout(() => {
      anchor.remove();
      URL.revokeObjectURL(url);
    }, 1000);
  };

  const handleDelete = async (item) => {
    if (!item || !item.id) return;
    if (preview && preview.item && preview.item.id === item.id) {
      setPreview(null);
    }
    const ok = await deleteAttachment(item.id, { userId });
    if (ok) {
      await reload();
      if (typeof onNotify === "function") onNotify("Attachment removed", "info");
    }
  };

  if (!entityType || !entityId) return null;

  return (
    <section className="inspector-section" aria-labelledby="vault-attachments-heading">
      <div className="inspector-section__head">
        <div className="inspector-section__title-wrap">
          <h3 id="vault-attachments-heading" className="inspector-section__title">
            Documents &amp; Receipts
          </h3>
          <span className="inspector-section__count">{items.length}</span>
        </div>
        <div className="inspector-section__actions">
          <button
            type="button"
            className="inspector-btn inspector-btn--subtle"
            onClick={() => inputRef.current && inputRef.current.click()}
          >
            <Paperclip size={13} aria-hidden="true" />
            <span>Attach PDF / Receipt</span>
          </button>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.csv,.json,application/pdf,image/png,image/jpeg,image/webp,text/plain,text/csv,application/json"
        style={{ display: "none" }}
        aria-label="Attach PDF or receipt file"
        onChange={(event) => {
          handleFiles(event.target.files);
          event.target.value = "";
        }}
      />

      <div
        className={"vault-dropzone" + (dragging ? " is-dragging" : "")}
        onDragOver={(event) => {
          event.preventDefault();
          if (!dragging) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          handleFiles(event.dataTransfer && event.dataTransfer.files);
        }}
        onClick={() => inputRef.current && inputRef.current.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (inputRef.current) inputRef.current.click();
          }
        }}
        aria-label="Drop PDF, receipt image, CSV or JSON here, or click to browse"
      >
        <Upload size={16} aria-hidden="true" className="vault-dropzone__icon" />
        <div className="vault-dropzone__text">
          <span className="vault-dropzone__title">
            Drop receipt or PDF here, or tap to attach
          </span>
          <span className="vault-dropzone__hint">
            Stored offline on this device - max 8 MB (PDF, PNG, JPG, WebP, CSV, TXT, JSON)
          </span>
        </div>
      </div>

      {error ? (
        <p className="form-error" role="alert" style={{ margin: 0 }}>
          {error}
        </p>
      ) : null}

      {loading && items.length === 0 ? (
        <div className="inspector-empty">Loading offline vault...</div>
      ) : items.length === 0 ? null : (
        <div className="inspector-list">
          {items.map((item) => {
            const typeBadge = shortTypeLabel(item.mime, item.name);
            const canPreview = isPreviewableAttachment(item);
            const Icon = isImageMime(item.mime)
              ? ImageIcon
              : isPdfMime(item.mime)
                ? FileText
                : File;
            return (
              <div className="inspector-list-row inspector-list-row--padded" key={item.id}>
                <AttachmentThumb
                  item={item}
                  thumbUrl={thumbUrlFor(item)}
                  FallbackIcon={Icon}
                />
                <div className="inspector-row-main">
                  <span className="inspector-row-title">{item.name}</span>
                  <span className="inspector-row-sub">
                    {typeBadge} - {formatFileSize(item.size)}
                  </span>
                </div>
                <div className="vault-row-actions">
                  {canPreview ? (
                    <button
                      type="button"
                      className="vault-icon-btn"
                      aria-label={"Preview " + item.name}
                      title="Preview"
                      onClick={() => openPreview(item)}
                    >
                      <Eye size={15} aria-hidden="true" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="vault-icon-btn"
                    aria-label={"Download " + item.name}
                    title="Download"
                    onClick={() => handleDownload(item)}
                  >
                    <Download size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="vault-icon-btn vault-icon-btn--danger"
                    aria-label={"Delete " + item.name}
                    title="Delete"
                    onClick={() => handleDelete(item)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {preview ? (
        <>
          <div
            className="vault-modal-scrim"
            onClick={() => setPreview(null)}
            aria-hidden="true"
          />
          <div
            className="vault-modal"
            role="dialog"
            aria-modal="true"
            aria-label={"Preview " + preview.item.name}
          >
            <div className="vault-modal__head">
              <div className="vault-modal__title-wrap">
                <span className="inspector-eyebrow">Offline Vault Preview</span>
                <h4 className="vault-modal__title">{preview.item.name}</h4>
              </div>
              <div className="vault-modal__actions">
                <button
                  type="button"
                  className="inspector-btn inspector-btn--subtle"
                  onClick={() => handleDownload(preview.item)}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  className="inspector-close"
                  aria-label="Close preview"
                  onClick={() => setPreview(null)}
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
            </div>
            <div className="vault-modal__body">
              {(() => {
                const kind = attachmentPreviewKind(preview.item);
                if (kind === "image") {
                  return (
                    <img
                      src={preview.url}
                      alt={preview.item.name}
                      className="vault-modal__image"
                    />
                  );
                }
                if (kind === "pdf") {
                  /* Prohlizece bez PDF vieweru (starsi mobilni) iframe
                     nezobrazi - pod nim proto vzdy nabizime download link. */
                  return (
                    <div className="vault-modal__pdf-wrap">
                      <iframe
                        src={preview.url}
                        title={preview.item.name}
                        className="vault-modal__pdf"
                      />
                      <p className="vault-modal__hint">
                        PDF not showing?{" "}
                        <a href={preview.url} download={preview.item.name || "document.pdf"}>
                          Download the file
                        </a>{" "}
                        instead.
                      </p>
                    </div>
                  );
                }
                if (kind === "text") {
                  if (!textState || textState.loading) {
                    return <p className="vault-modal__hint">Loading text preview...</p>;
                  }
                  if (textState.error) {
                    return (
                      <p className="vault-modal__hint">
                        Could not read the text.{" "}
                        <a href={preview.url} download={preview.item.name || "notes.txt"}>
                          Download the file
                        </a>{" "}
                        instead.
                      </p>
                    );
                  }
                  return (
                    <div className="vault-modal__text-wrap">
                      <pre className="vault-modal__text">{textState.text}</pre>
                      {textState.truncated ? (
                        <p className="vault-modal__hint">
                          Preview truncated at 100 KB -{" "}
                          <a href={preview.url} download={preview.item.name || "notes.txt"}>
                            download
                          </a>{" "}
                          for the full file.
                        </p>
                      ) : null}
                    </div>
                  );
                }
                /* Ostatni typy: zadny inline nahled, jen download. */
                return (
                  <p className="vault-modal__hint">
                    No inline preview for this file type.{" "}
                    <a href={preview.url} download={preview.item.name || "attachment"}>
                      Download the file
                    </a>
                    .
                  </p>
                );
              })()}
            </div>
          </div>
        </>
      ) : null}
    </section>
  );
}
