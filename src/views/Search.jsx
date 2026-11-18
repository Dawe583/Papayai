/* D87 - hledani napric realnimi kolekcemi z store.data. Zadna data se nevymysli.
   UI anglicky, komentare cesky, zakazane pomlcky se neobjevi. */
import React, { useMemo, useState } from "react";
import { Search as SearchIcon, X } from "lucide-react";
import EmptyState from "../components/EmptyState";
import { useStore } from "../data/store";
import { useDebounced } from "../data/hooks";

const LIMIT = 30;

/* Nazvy poli odpovidaji sloupcum v Supabase, title/text/name pokryvaji nove radky. */
const GROUPS = [
  { key: "jobs", label: "Jobs", fields: ["title", "name", "nazev", "cislo"] },
  { key: "clients", label: "Clients", fields: ["name", "title", "jmeno", "kontakt"] },
  { key: "notes", label: "Notes", fields: ["text", "title", "nazev", "prepis"] },
  { key: "invoices", label: "Invoices", fields: ["title", "text", "name", "cislo"] },
  { key: "promises", label: "Promises", fields: ["text", "title", "name", "komu"] },
  { key: "deadlines", label: "Deadlines", fields: ["title", "text", "name", "nazev"] },
];

function textOf(row, fields) {
  return fields
    .map((field) => (typeof row[field] === "string" ? row[field] : ""))
    .join(" ")
    .trim();
}

export default function Search() {
  const { data } = useStore();
  const [query, setQuery] = useState("");
  /* Vysledky se spousti az po 200 ms od posledniho stisku, pole reaguje hned. */
  const debounced = useDebounced(query, 200);
  const needle = debounced.trim().toLowerCase();

  const groups = useMemo(() => {
    if (!needle) return [];
    const found = [];
    let total = 0;
    for (const group of GROUPS) {
      if (total >= LIMIT) break;
      const rows = Array.isArray(data[group.key]) ? data[group.key] : [];
      const items = [];
      for (let i = 0; i < rows.length && total + items.length < LIMIT; i += 1) {
        const row = rows[i];
        if (!row || typeof row !== "object") continue;
        const text = textOf(row, group.fields);
        if (!text || !text.toLowerCase().includes(needle)) continue;
        items.push({ key: String(row.id ?? i), text });
      }
      if (items.length) {
        found.push({ key: group.key, label: group.label, items });
        total += items.length;
      }
    }
    return found;
  }, [data, needle]);

  const count = groups.reduce((sum, group) => sum + group.items.length, 0);
  const clear = () => setQuery("");

  return (
    <div className="app-section">
      <div className="app-list">
        <div className="app-list-item">
          <SearchIcon size={20} aria-hidden="true" />
          <div className="app-list-main">
            <label className="app-kpi-label" htmlFor="search-query">Search</label>
            <input
              id="search-query"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Escape") clear();
              }}
              autoComplete="off"
              style={{ width: "100%" }}
            />
          </div>
          <button
            type="button"
            className="app-icon-btn"
            aria-label="Clear search"
            onClick={clear}
            disabled={!query}
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
      <p className="app-kpi-label" role="status" aria-live="polite">
        {needle ? String(count) + " results" : ""}
      </p>

      {!needle ? (
        <EmptyState title="Start typing to search." />
      ) : count === 0 ? (
        <EmptyState title="Nothing found." />
      ) : (
        groups.map((group) => (
          <section className="app-section" key={group.key} aria-label={group.label}>
            <div className="app-section-head">
              <h2>{group.label}</h2>
            </div>
            <div className="app-list">
              {group.items.map((item) => (
                <div className="app-list-item" key={item.key}>
                  <div className="app-list-main">{item.text}</div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
