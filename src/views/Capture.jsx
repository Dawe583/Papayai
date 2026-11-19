/* D87 - Capture: budování streakyu z vlastních poznámek.
   Text, který uživatel napíše, je jediná skutečná data. */
import React, { useRef, useState } from "react";
import { Button, TextField } from "@mui/material";
import { CalendarDays, StickyNote } from "lucide-react";
import { useStore } from "../data/store";
import StreakCard from "../components/StreakCard";
import EmptyState from "../components/EmptyState";
import { heatDays } from "../data/streaks";

/* Poznámka z databáze může mít text pod několika názvy sloupců.
   Nic se nedoplňuje, čte se jen to, co opravdu přišlo. */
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

  /* D87 - vsechny poznamky vcetne mistnich z localStorage. Streak
     i heatstrip cti jen skutecna data se skutecnym datem. */
  const dbNotes = Array.isArray(store.data.notes) ? store.data.notes : [];
  const heat = heatDays(dbNotes, 28);

  const ulozit = (event) => {
    event.preventDefault();
    const value = text.trim();
    if (!value) return;
    store.addNote(value);
    setText("");
  };

  const notes = dbNotes.filter((note) => textPoznamky(note));

  return (
    <div>
      <section className="app-section">
        <StreakCard notes={dbNotes} />
      </section>

      <form className="app-card" onSubmit={ulozit} style={{ marginTop: "var(--s4)" }}>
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
            <CalendarDays size={20} aria-hidden="true" /> Last 28 days
          </h2>
        </div>
        <div className="heatstrip" role="img" aria-label="Activity in the last 28 days">
          {heat.map((day) => (
            <div
              key={day.date}
              className={"cell" + (day.active ? " on" : "")}
              title={day.date + (day.active ? " active" : "")}
            />
          ))}
        </div>
      </section>

      <section className="app-section">
        <div className="app-section-head">
          <h2>
            <StickyNote size={20} aria-hidden="true" /> Recent notes
          </h2>
        </div>

        {notes.length === 0 ? (
          <EmptyState title="No notes yet. Capture your first thought." />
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
