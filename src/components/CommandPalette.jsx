/* D98 - Globalni Apple Spotlight CommandPalette (Cmd+K / Ctrl+K).
   Prohledava obrazovky navigace, rychle akce a zive zaznamy (jobs, clients,
   open deadlines, invoices). Plna klavesova navigace, jen ASCII. */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  BriefcaseBusiness,
  CalendarClock,
  Coins,
  FileText,
  Moon,
  CalendarPlus, FilePlus2, FolderPlus, UserPlus,
  Search,
  Sun,
  Users,
  X,
} from "lucide-react";
import { formatPrice, money } from "../data/format";
import { useMarkets } from "../data/marketHooks";
import { lockScroll } from "../data/scrollLock";
import { SURFACE_OPTIONS, writeAppearance } from "../themeData";
import { SURFACE_ICONS } from "./SurfacePicker";
import { useModalFocus } from "./ui/modalFocus";

const PHASE_LABELS = [
  "Inquiry",
  "Call",
  "Proposal",
  "Deposit",
  "In build",
  "In delivery",
  "Paid",
  "Care",
];

function text(value) {
  return value === null || value === undefined ? "" : String(value);
}

function daySlice(value) {
  return value ? String(value).slice(0, 10) : "";
}

function safeAmount(row) {
  const n = Number(row && (row.castka != null ? row.castka : row.amount));
  return Number.isFinite(n) ? n : 0;
}

function isInvoicePaid(inv) {
  const s = text(inv && (inv.stav || inv.status)).toLowerCase();
  if (s === "paid" || s === "zaplaceno") return true;
  if (s === "unpaid" || s === "nezaplaceno") return false;
  return Boolean(inv && inv.zaplaceno);
}

export default function CommandPalette({
  open,
  onClose,
  screens = [],
  data = {},
  mode = "dark",
  surface,
  onNavigate,
  onToggleTheme,
}) {
  /* Trhy sdili poller s Markets view - bez nich by hledani bitcoin vracelo
     nulu prestoze sekce Markets data ma. Polling bezi jen pri otevrene
     palete, zavrena paleta odebirani ukonci. */
  const { markets } = useMarkets(60000, open);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const itemRefs = useRef([]);
  const dialogRef = useRef(null);

  useModalFocus({ open, rootRef: dialogRef, onEscape: onClose });

  useEffect(() => {
    if (!open) {
      setQuery("");
      setActiveIndex(0);
      return undefined;
    }

    const releaseScroll = lockScroll();

    if (inputRef.current && typeof inputRef.current.focus === "function") {
      inputRef.current.focus({ preventScroll: true });
    }

    return () => {
      releaseScroll();
    };
  }, [open]);

  const clientsById = useMemo(() => {
    const map = new Map();
    const list = Array.isArray(data && data.clients) ? data.clients : [];
    for (const c of list) {
      if (c && c.id != null) map.set(c.id, text(c.jmeno || c.name) || "Unnamed client");
    }
    return map;
  }, [data]);

  const jobsById = useMemo(() => {
    const map = new Map();
    const list = Array.isArray(data && data.jobs) ? data.jobs : [];
    for (const j of list) {
      if (j && j.id != null) map.set(j.id, text(j.nazev || j.title || j.name) || "Untitled job");
    }
    return map;
  }, [data]);

  const groups = useMemo(() => {
    if (!open) return [];
    const needle = query.trim().toLowerCase();
    const matches = (hay) => !needle || hay.toLowerCase().includes(needle);

    const out = [];

    /* 1. Rychle akce */
    const actions = [
      {
        id: "action-new-job",
        title: "New Job",
        subtitle: "Create a new client job in Jobs",
        meta: "Action",
        tone: "sky",
        icon: FolderPlus,
        search: "new job add create zakazka",
        run: () => onNavigate("jobs", { type: "newJob" }),
      },
      {
        id: "action-new-client",
        title: "New Client",
        subtitle: "Add a contact to Clients",
        meta: "Action",
        tone: "violet",
        icon: UserPlus,
        search: "new client add create contact klient",
        run: () => onNavigate("clients", { type: "newClient" }),
      },
      {
        id: "action-new-invoice",
        title: "New Invoice",
        subtitle: "Issue a new invoice in Cash",
        meta: "Action",
        tone: "sky",
        icon: FilePlus2,
        search: "new invoice add create faktura",
        run: () => onNavigate("cash", { type: "newInvoice" }),
      },
      {
        id: "action-new-task",
        title: "New Task",
        subtitle: "Add a deadline in Tasks",
        meta: "Action",
        tone: "amber",
        icon: CalendarPlus,
        search: "new task deadline add create ukol",
        run: () => onNavigate("tasks", { type: "newTask" }),
      },
      {
        id: "action-toggle-theme",
        title: "Toggle Dark / Light Theme",
        subtitle: mode === "light" ? "Switch to dark appearance" : "Switch to light appearance",
        meta: mode === "light" ? "Light" : "Dark",
        tone: "violet",
        icon: mode === "light" ? Moon : Sun,
        search: "toggle dark light theme appearance mode",
        run: () => onToggleTheme(),
      },
    ].filter((item) => matches(item.title + " " + item.subtitle + " " + item.search));

    if (actions.length > 0) {
      out.push({ key: "actions", label: "Quick Actions", items: actions });
    }

    /* Bez dotazu maji prednost pracovni akce a posledni zaznamy. */
    if (needle) {
      const materials = SURFACE_OPTIONS.filter((opt) =>
        matches("appearance theme surface material vzhled " + opt.label)
      ).map((opt) => ({
        id: "material-" + opt.id,
        title: opt.label,
        subtitle: opt.hint,
        meta: surface === opt.id ? "Active" : "Apply",
        icon: SURFACE_ICONS[opt.id],
        run: () => writeAppearance({ surface: opt.id }),
      }));
      if (materials.length) out.push({ key: "materials", label: "Surface material", items: materials });
    }

    /* 2. Obrazovky navigace */
    const screenItems = (screens || [])
      .filter((s) => matches(s.title + " " + (s.subtitle || "") + " " + (s.group || "") + " " + s.key))
      .slice(0, needle ? 8 : 6)
      .map((s) => ({
        id: "screen-" + s.key,
        title: s.title,
        subtitle: s.subtitle || s.group || "Screen",
        meta: s.group || "Go",
        tone: s.tone === "violet" || s.tone === "amber" || s.tone === "sky" ? s.tone : "sky",
        icon: s.icon || Search,
        run: () => onNavigate(s.key),
      }));

    if (screenItems.length > 0) {
      out.push({ key: "screens", label: "Screens", items: screenItems });
    }

    /* 3. Zakazky */
    const liveJobs = (Array.isArray(data && data.jobs) ? data.jobs : []).filter((j) => j && !j.smazano);
    const jobItems = liveJobs
      .filter((j) => {
        const name = text(j.nazev || j.title || j.name);
        const client = j.klient ? clientsById.get(j.klient) || "" : "";
        const phase = PHASE_LABELS[Number(j.faze)] || "";
        return matches([name, client, phase, j.dalsiKrok].join(" "));
      })
      .slice(0, needle ? 8 : 4)
      .map((j) => {
        const name = text(j.nazev || j.title || j.name).trim() || "Untitled job";
        const client = j.klient ? clientsById.get(j.klient) || "" : "Unassigned";
        const phase = PHASE_LABELS[Number(j.faze)] || "Inquiry";
        return {
          id: "job-" + j.id,
          title: name,
          subtitle: client + " - " + phase,
          meta: j.cena != null ? money(j.cena) : phase,
          tone: "sky",
          icon: BriefcaseBusiness,
          run: () => onNavigate("jobs", { type: "openJob", jobId: j.id }),
        };
      });

    if (jobItems.length > 0) {
      out.push({ key: "jobs", label: "Jobs", items: jobItems });
    }

    /* 4. Klienti */
    const liveClients = (Array.isArray(data && data.clients) ? data.clients : []).filter(
      (c) => c && !c.smazano
    );
    const clientItems = liveClients
      .filter((c) =>
        matches([c.jmeno, c.name, c.kontakt, c.contact, c.mesto, c.city].map(text).join(" "))
      )
      .slice(0, needle ? 8 : 4)
      .map((c) => {
        const name = text(c.jmeno || c.name).trim() || "Unnamed client";
        const sub = [text(c.mesto || c.city), text(c.kontakt || c.contact)]
          .filter(Boolean)
          .join(" - ") || "Client";
        return {
          id: "client-" + c.id,
          title: name,
          subtitle: sub,
          meta: "Client",
          tone: "violet",
          icon: Users,
          run: () => onNavigate("clients", { type: "openClient", clientId: c.id }),
        };
      });

    if (clientItems.length > 0) {
      out.push({ key: "clients", label: "Clients", items: clientItems });
    }

    /* 5. Otevrene ukoly / terminy */
    const openDeadlines = (Array.isArray(data && data.deadlines) ? data.deadlines : []).filter(
      (d) => d && !d.smazano && !d.hotovo
    );
    const taskItems = openDeadlines
      .filter((d) => {
        const title = text(d.text || d.nazev || d.title);
        const job = d.zakazka ? jobsById.get(d.zakazka) || "" : "";
        const client = d.klient ? clientsById.get(d.klient) || "" : "";
        return matches([title, job, client, d.deadline].join(" "));
      })
      .slice(0, needle ? 8 : 4)
      .map((d) => {
        const title = text(d.text || d.nazev || d.title).trim() || "Untitled deadline";
        const link =
          (d.zakazka && jobsById.get(d.zakazka)) ||
          (d.klient && clientsById.get(d.klient)) ||
          "Open task";
        const due = daySlice(d.deadline || d.termin);
        return {
          id: "task-" + d.id,
          title,
          subtitle: link,
          meta: due || "No date",
          tone: "amber",
          icon: CalendarClock,
          run: () => onNavigate("tasks", { type: "openTask", taskId: d.id }),
        };
      });

    if (taskItems.length > 0) {
      out.push({ key: "deadlines", label: "Open Tasks", items: taskItems });
    }

    /* 6. Faktury */
    const liveInvoices = (Array.isArray(data && data.invoices) ? data.invoices : []).filter(
      (inv) => inv && !inv.smazano
    );
    const invoiceItems = liveInvoices
      .filter((inv) => {
        const num = text(inv.cislo || inv.number);
        const desc = text((inv.data && inv.data.popis) || inv.popis || inv.description || inv.nazev);
        const client = inv.klient ? clientsById.get(inv.klient) || "" : "";
        return matches([num, desc, client, inv.stav].join(" "));
      })
      .slice(0, needle ? 8 : 3)
      .map((inv) => {
        const num = text(inv.cislo || inv.number).trim();
        const desc = text(
          (inv.data && inv.data.popis) || inv.popis || inv.description || inv.nazev
        ).trim();
        const title = num && desc ? num + " - " + desc : num || desc || "Invoice";
        const client = inv.klient ? clientsById.get(inv.klient) || "" : "Cash";
        const paid = isInvoicePaid(inv);
        return {
          id: "inv-" + inv.id,
          title,
          subtitle: client + " - " + (paid ? "Paid" : "Unpaid"),
          meta: money(Math.abs(safeAmount(inv))),
          tone: "sky",
          icon: FileText,
          run: () => onNavigate("cash", { type: "openInvoice", invoiceId: inv.id }),
        };
      });

    if (invoiceItems.length > 0) {
      out.push({ key: "invoices", label: "Invoices", items: invoiceItems });
    }

    /* 7. Mince z trznich dat jako deep-link karty na coin detail. */
    const coinItems = (Array.isArray(markets) ? markets : [])
      .filter((coin) => {
        if (!coin) return false;
        return matches(
          [coin.id, coin.symbol, coin.name].map((hodnota) => text(hodnota)).join(" ")
        );
      })
      .slice(0, needle ? 6 : 0)
      .map((coin) => {
        const name = text(coin.name).trim() || text(coin.id) || "Coin";
        const ticker = text(coin.symbol).toUpperCase();
        return {
          id: "coin-" + coin.id,
          title: name,
          subtitle: ticker || "Crypto asset",
          meta: formatPrice(coin.current_price),
          tone: "amber",
          icon: Coins,
          /* Detail mince se ridi hashem #coin/<id>, stejne jako z watchlistu. */
          run: () => {
            window.location.hash = "#coin/" + coin.id;
          },
        };
      });

    if (coinItems.length > 0) {
      out.push({ key: "coins", label: "Coins", items: coinItems });
    }

    return out;
  }, [open, query, screens, data, markets, mode, surface, clientsById, jobsById, onNavigate, onToggleTheme]);

  const flatItems = useMemo(() => {
    const list = [];
    for (const g of groups) {
      for (const item of g.items) list.push(item);
    }
    return list;
  }, [groups]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open || flatItems.length === 0) return;
    const clamped = Math.min(activeIndex, flatItems.length - 1);
    const el = itemRefs.current[clamped];
    if (el && typeof el.scrollIntoView === "function") {
      el.scrollIntoView({ block: "nearest" });
    }
  }, [activeIndex, flatItems.length, open]);

  if (!open) return null;

  const safeIndex = flatItems.length > 0 ? Math.min(activeIndex, flatItems.length - 1) : -1;
  const activeItem = safeIndex >= 0 ? flatItems[safeIndex] : null;

  const executeItem = (item) => {
    if (!item || typeof item.run !== "function") return;
    item.run();
    onClose();
  };

  const handleKeyDown = (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev + 1) % flatItems.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (flatItems.length === 0) return;
      setActiveIndex((prev) => (prev - 1 + flatItems.length) % flatItems.length);
      return;
    }
    const onControlBtn =
      event.target &&
      typeof event.target.closest === "function" &&
      event.target.closest(".cmdk-esc, .cmdk-bar__clear");
    if (event.key === "Enter" && activeItem && !onControlBtn) {
      event.preventDefault();
      executeItem(activeItem);
    }
  };

  let runningIndex = -1;

  return (
    <>
      <div className="cmdk-scrim" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Spotlight command palette"
        className="cmdk-dialog"
        onKeyDown={handleKeyDown}
        ref={dialogRef}
      >
        <div className="cmdk-bar">
          <Search size={18} className="cmdk-bar__icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-controls="cmdk-listbox"
            aria-autocomplete="list"
            aria-activedescendant={activeItem ? "cmdk-opt-" + activeItem.id : undefined}
            className="cmdk-bar__input"
            placeholder="Search screens, actions, jobs, clients..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            autoComplete="off"
          />
          {query ? (
            <button
              type="button"
              className="cmdk-bar__clear"
              aria-label="Clear search"
              onClick={() => {
                setQuery("");
                if (inputRef.current) inputRef.current.focus();
              }}
            >
              <X size={13} aria-hidden="true" />
            </button>
          ) : null}
          <button type="button" className="cmdk-esc" onClick={onClose}>
            Esc
          </button>
        </div>

        <div id="cmdk-listbox" role="listbox" className="cmdk-results">
          {flatItems.length === 0 ? (
            <div className="cmdk-empty">
              No matching screens, actions, or records for &quot;{query.trim()}&quot;.
            </div>
          ) : (
            groups.map((group) => (
              <div key={group.key} className="cmdk-group" role="group" aria-label={group.label}>
                <h3 className="cmdk-group__title">{group.label}</h3>
                {group.items.map((item) => {
                  runningIndex += 1;
                  const idx = runningIndex;
                  const isActive = idx === safeIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      id={"cmdk-opt-" + item.id}
                      ref={(el) => {
                        itemRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      tabIndex={-1}
                      aria-selected={isActive}
                      className={"cmdk-item" + (isActive ? " is-active" : "")}
                      onClick={() => executeItem(item)}
                    >
                      <span
                        className="cmdk-item__icon"
                        data-tone={item.tone || "sky"}
                        aria-hidden="true"
                      >
                        {Icon ? <Icon size={16} /> : null}
                      </span>
                      <span className="cmdk-item__main">
                        <span className="cmdk-item__title">{item.title}</span>
                        {item.subtitle ? (
                          <span className="cmdk-item__subtitle">{item.subtitle}</span>
                        ) : null}
                      </span>
                      {item.meta ? <span className="cmdk-item__meta">{item.meta}</span> : null}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <footer className="cmdk-footer">
          <div className="cmdk-footer__hints">
            <span>Up/Down Navigate</span>
            <span>Enter Open</span>
            <span>Esc Close</span>
          </div>
          <span className="cmdk-footer__count">
            {flatItems.length} {flatItems.length === 1 ? "result" : "results"}
          </span>
        </footer>
      </div>
    </>
  );
}
