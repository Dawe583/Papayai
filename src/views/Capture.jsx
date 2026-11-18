/* D86 - Capture: rychle poznamky. Text, ktery uzivatel napise, je skutecna data. */
import React, { useRef, useState } from "react";
import { Button, TextField } from "@mui/material";
import { StickyNote } from "lucide-react";
import { useStore } from "../data/store";

/* Prazdny stav pouziva stejne tridy jako ostatni obrazovky (app-empty). */
function EmptyState() {
  return (
    <div className="app-empty">
      <StickyNote size={32} aria-hidden="true" />
      <h3 className="app-empty-title">No notes yet. Capture your first thought.</h3>
    </div>
  );
}

/* Poznamka muze z databaze prijit pod nekolika nazvy sloupcu.
   Nic se nedoplnuje, cte se jen to, co opravdu prislo. */
function textPoznamky(note) {
  if (!note || typeof note !== "object") return "";
  for (const key of ["text", "poznamka", "note", "content"]) {
    if (typeof note[key] === "string") return note[key];
  }
  return "";
}

export default function Capture() {
  const store = useStore();
  const [text, setText] = useState("");
  const [localNotes, setLocalNotes] = useState([]);
  const dalsiId = useRef(1);

  const ulozit = (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;

    /* Zapis do Supabase, pokud je klient vystaveny na window.
       Offline zustava poznamka v mistnim seznamu teto obrazovky. */
    try {
      const sb = window.__SUPABASE__;
      if (sb && typeof sb.from === "function") {
        Promise.resolve(sb.from("zapisky").insert({ text: value })).catch(() => {
          /* offline - data zustavaji v mistnim seznamu */
        });
      }
    } catch {
      /* window.__SUPABASE__ neni klient, pouzijeme mistni seznam */
    }

    /* Okamzita odezva: text, ktery uzivatel napsal, je jedina data. */
    setLocalNotes((pred) => [
      { id: "local-" + dalsiId.current++, text: value },
      ...pred,
    ]);
    setText("");
    store.notify("Note saved");
  };

  const zDatabaze = Array.isArray(store.data.notes) ? store.data.notes : [];
  const notes = [...localNotes, ...zDatabaze].filter((note) => textPoznamky(note));

  return (
    <div>
      <form className="app-card" onSubmit={ulozit}>
        <TextField
          label="Note"
          value={text}
          onChange={(event) => setText(event.target.value)}
          multiline
          minRows={3}
          autoComplete="off"
        />
        <div style={{ marginTop: "var(--s2)", display: "flex", justifyContent: "flex-end" }}>
          <Button type="submit" variant="contained" disabled={!text.trim()}>
            Save note
          </Button>
        </div>
      </form>

      <section className="app-section">
        <div className="app-section-head">
          <h2>
            <StickyNote size={20} aria-hidden="true" /> Recent notes
          </h2>
        </div>

        {notes.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="app-list">
            {notes.map((note, index) => (
              <div className="app-list-item" key={note.id || "note-" + index}>
                <div className="app-list-main">{textPoznamky(note)}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
