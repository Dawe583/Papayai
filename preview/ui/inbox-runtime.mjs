const SOURCE_LABELS = Object.freeze({
  hlas: "Voice",
  "psaní": "Typed",
  "sdílení": "Shared",
  hovor: "Call"
});

export function vytvorInboxRuntime(Etalon, oznam) {
  const D = Etalon.data;
  let manualNoteOpen = false;
  let manualNoteDraft = "";
  let manualNoteOwnerId = null;
  let openNoteId = "";
  let undoState = null;
  let toast = null;

  function prihlasen() {
    return Boolean(Etalon.ucet.mam());
  }

  function zapis(id) {
    return (Array.isArray(D.db?.zapisy) ? D.db.zapisy : []).find(note => note && note.id === id) || null;
  }

  function jmenoCloveka(id) {
    if (!id) return "Nobody";
    const value = typeof D.jmenoCloveka === "function" ? D.jmenoCloveka(id) : "";
    return typeof value === "string" && value.trim() ? value.trim() : String(id);
  }

  function volbyMajitele() {
    const people = typeof D.lide === "function" ? D.lide() || [] : [];
    return [
      Object.freeze({ id: "", label: "Nobody" }),
      ...people.filter(person => person && typeof person.id === "string" && person.id)
        .map(person => Object.freeze({ id: person.id, label: jmenoCloveka(person.id) }))
    ];
  }

  function aktivniZakazky() {
    const live = typeof D.zive === "function" ? D.zive() || [] : [];
    const care = typeof D.vPeci === "function" ? D.vPeci() || [] : [];
    const seen = new Set();
    return live.concat(care).filter(job => {
      if (!job || typeof job.id !== "string" || !job.id || seen.has(job.id)) return false;
      seen.add(job.id);
      return true;
    });
  }

  function stitekZakazky(job) {
    if (!job) return "";
    const client = typeof D.jmenoKlienta === "function" ? D.jmenoKlienta(job.klient) : "";
    return [job.cislo, client || job.nazev || "Job"].filter(Boolean).join(" ");
  }

  function ulozUndo(notes, text) {
    undoState = notes.map(note => ({
      id: note.id,
      vazba: note.vazba,
      zarazeno: Boolean(note.zarazeno),
      nazev: String(note.text || "").trim()
    }));
    toast = Object.freeze({ text, undoable: true });
  }

  function oznamZmenu() {
    if (typeof oznam === "function") oznam();
  }

  function seskup(rows, klic) {
    const counts = new Map();
    for (const row of rows) {
      const label = klic(row) || "Other";
      counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Object.freeze([...counts].map(([label, count]) => Object.freeze({
      key: label,
      label,
      valueText: String(count)
    })));
  }

  function datumZachytu(note) {
    const timestamp = Number(note?.cas);
    if (!Number.isFinite(timestamp) || typeof D.den !== "function" || typeof D.datumKratce !== "function") return "";
    const value = D.datumKratce(D.den(new Date(timestamp)));
    return typeof value === "string" ? value : "";
  }

  function cti() {
    const all = prihlasen() && typeof D.nezarazene === "function" ? D.nezarazene() || [] : [];
    const currentFilter = typeof D.filtr === "function" && D.filtr("hromadka") === "vsichni" ? "everyone" : "me";
    const visible = prihlasen() && typeof D.podleFiltru === "function"
      ? D.podleFiltru("hromadka", all) || []
      : [];
    const jobs = aktivniZakazky();
    const ownerOptions = volbyMajitele();
    const destinationOptions = Object.freeze(jobs.map(job => Object.freeze({ id: job.id, label: stitekZakazky(job) })));
    const items = visible.slice().sort((a, b) => (Number(b?.cas) || 0) - (Number(a?.cas) || 0)).map(note => {
      const ownerName = note.kdo ? jmenoCloveka(note.kdo) : "";
      const sourceLabel = SOURCE_LABELS[note.zdroj] || (note.zdroj ? String(note.zdroj) : "Other");
      const suggestedJob = note.navrh && typeof D.zakazka === "function" ? D.zakazka(note.navrh) : null;
      const detail = [
        suggestedJob ? `Suggested: ${stitekZakazky(suggestedJob)}` : "",
        datumZachytu(note) ? `Captured ${datumZachytu(note)}` : "",
        ownerName ? `Captured by ${ownerName}` : ""
      ].filter(Boolean).join(" · ");
      return Object.freeze({
        id: note.id,
        title: String(note.text || note.prepis || "Untitled note"),
        body: String(note.prepis || note.text || ""),
        detail,
        sourceLabel,
        ownerName,
        ownerInitial: ownerName ? ownerName.slice(0, 1).toUpperCase() : "",
        suggestionId: suggestedJob ? suggestedJob.id : "",
        canFileSuggestion: Boolean(suggestedJob),
        suggestionLabel: suggestedJob ? stitekZakazky(suggestedJob) : ""
      });
    });
    const selectedNote = openNoteId ? zapis(openNoteId) : null;
    const openNote = selectedNote ? Object.freeze({
      id: selectedNote.id,
      title: String(selectedNote.text || selectedNote.prepis || "Untitled note"),
      body: String(selectedNote.prepis || selectedNote.text || ""),
      detail: selectedNote.zarazeno ? "Filed" : "Waiting in Inbox",
      ownerId: String(selectedNote.kdo || ""),
      ownerLabel: jmenoCloveka(selectedNote.kdo),
      ownerOptions
    }) : null;
    const sourceRows = seskup(visible, note => SOURCE_LABELS[note.zdroj] || (note.zdroj ? String(note.zdroj) : "Other"));
    const destinationRows = seskup(visible, note => {
      const job = note.navrh && typeof D.zakazka === "function" ? D.zakazka(note.navrh) : null;
      return job ? stitekZakazky(job) : "No suggestion";
    });
    const peopleRows = seskup(visible, note => jmenoCloveka(note.kdo));
    const hasOthers = typeof D.jsouCizi === "function" && D.jsouCizi(all);
    const suggestedCount = visible.filter(note => note.navrh && (typeof D.zakazka !== "function" || D.zakazka(note.navrh))).length;
    const emptyState = items.length ? null : all.length
      ? Object.freeze({ title: "Nothing under Me", description: "Switch to Everyone to see notes captured by others." })
      : Object.freeze({ title: "All clear", description: "Capture a thought or write a note. It will stay here until you file it." });
    const ownerId = manualNoteOwnerId === null
      ? (typeof D.ja === "function" ? D.ja() || "" : "")
      : manualNoteOwnerId;
    return Object.freeze({
      activeFilter: currentFilter,
      filterOptions: Object.freeze(hasOthers ? [
        Object.freeze({ value: "me", label: "Me" }),
        Object.freeze({ value: "everyone", label: "Everyone" })
      ] : []),
      metrics: Object.freeze([
        Object.freeze({ label: "Waiting", valueText: String(all.length) }),
        Object.freeze({ label: "With a suggestion", valueText: String(suggestedCount) })
      ]),
      items: Object.freeze(items),
      emptyState,
      sourceSummary: Object.freeze({ rows: sourceRows, emptyText: "No captured notes." }),
      destinationSummary: Object.freeze({ rows: destinationRows, emptyText: "No destinations yet." }),
      peopleSummary: Object.freeze({ rows: peopleRows, emptyText: "Nobody has captured a note yet." }),
      destinationOptions,
      openNote,
      manualNote: Object.freeze({
        open: manualNoteOpen,
        draft: manualNoteDraft,
        ownerId,
        ownerOptions
      }),
      canConfirmAll: items.length > 0,
      toast,
      hasUndo: Boolean(undoState?.length)
    });
  }

  function nastavFiltr(value) {
    if (!prihlasen() || typeof D.nastavFiltr !== "function") return false;
    D.nastavFiltr("hromadka", value === "everyone" ? "vsichni" : "ja");
    oznamZmenu();
    return true;
  }

  function toggleComposer() {
    if (!prihlasen()) return false;
    manualNoteOpen = !manualNoteOpen;
    if (manualNoteOpen && manualNoteOwnerId === null) manualNoteOwnerId = typeof D.ja === "function" ? D.ja() || "" : "";
    oznamZmenu();
    return true;
  }

  function nastavDraft(value) {
    if (!prihlasen()) return false;
    manualNoteDraft = typeof value === "string" ? value : "";
    oznamZmenu();
    return true;
  }

  function nastavMajitele(value) {
    if (!prihlasen()) return false;
    const id = typeof value === "string" ? value : "";
    if (id && !volbyMajitele().some(option => option.id === id)) return false;
    manualNoteOwnerId = id;
    oznamZmenu();
    return true;
  }

  function vytvorZapis(fields) {
    const text = typeof fields?.text === "string" ? fields.text.split(/\r?\n/)[0].trim().slice(0, 200).trim() : "";
    const ownerId = typeof fields?.ownerId === "string" ? fields.ownerId : "";
    if (!prihlasen() || !text || typeof D.novyZapis !== "function") return null;
    if (ownerId && !volbyMajitele().some(option => option.id === ownerId)) return null;
    const id = D.novyZapis(text, "psaní");
    if (!id) return null;
    const currentOwner = typeof D.ja === "function" ? D.ja() || "" : "";
    if (ownerId !== currentOwner) {
      if (typeof D.prirad !== "function" || !D.prirad("zapisy", id, ownerId)) return null;
    }
    manualNoteDraft = "";
    manualNoteOpen = false;
    manualNoteOwnerId = null;
    undoState = null;
    toast = Object.freeze({ text: "Saved in Inbox.", undoable: false });
    oznamZmenu();
    return id;
  }

  function otevriZapis(id) {
    if (!prihlasen() || !zapis(id)) return false;
    openNoteId = id;
    oznamZmenu();
    return true;
  }

  function ulozZarazeni(id, jobId) {
    const note = zapis(id);
    const job = aktivniZakazky().find(item => item.id === jobId);
    if (!prihlasen() || !note || note.zarazeno || !job || typeof D.zarad !== "function") return false;
    ulozUndo([note], `Filed to ${stitekZakazky(job)}.`);
    D.zarad(note.id, job.id);
    openNoteId = "";
    oznamZmenu();
    return true;
  }

  function ulozNavrh(id) {
    const note = zapis(id);
    const job = note?.navrh && typeof D.zakazka === "function" ? D.zakazka(note.navrh) : null;
    if (!prihlasen() || !note || note.zarazeno || !job || typeof D.zarad !== "function") return false;
    ulozUndo([note], `Filed to ${stitekZakazky(job)}.`);
    D.zarad(note.id, job.id);
    openNoteId = "";
    oznamZmenu();
    return true;
  }

  function uklidZapis(id) {
    const note = zapis(id);
    if (!prihlasen() || !note || note.zarazeno || typeof D.zmen !== "function") return false;
    ulozUndo([note], "Cleared from Inbox without a job.");
    D.zmen(db => {
      const target = (db.zapisy || []).find(item => item && item.id === id);
      if (!target) return false;
      target.zarazeno = true;
      target.vazba = null;
      return true;
    });
    if (openNoteId === id) openNoteId = "";
    oznamZmenu();
    return true;
  }

  function potvrditViditelne(ids) {
    if (!prihlasen() || !Array.isArray(ids) || typeof D.zaradVse !== "function") return 0;
    const visible = typeof D.podleFiltru === "function" && typeof D.nezarazene === "function"
      ? D.podleFiltru("hromadka", D.nezarazene()) || []
      : [];
    const visibleIds = new Set(visible.map(note => note?.id).filter(id => typeof id === "string" && id));
    const safeIds = [...new Set(ids.filter(id => typeof id === "string" && visibleIds.has(id)))];
    if (!safeIds.length) return 0;
    const notes = safeIds.map(zapis).filter(Boolean);
    const previous = notes.map(note => ({
      id: note.id,
      vazba: note.vazba,
      zarazeno: Boolean(note.zarazeno),
      nazev: String(note.text || "").trim()
    }));
    const withoutSuggestion = notes.filter(note => !note.navrh || (typeof D.zakazka === "function" && !D.zakazka(note.navrh))).length;
    const count = D.zaradVse(safeIds);
    if (!count) return 0;
    undoState = previous;
    toast = Object.freeze({ text: withoutSuggestion
      ? `Filed ${count}; ${withoutSuggestion} without a job.`
      : `Filed ${count} notes.`, undoable: true });
    openNoteId = "";
    oznamZmenu();
    return count;
  }

  function priradMajitele(id, ownerId) {
    const note = zapis(id);
    const value = typeof ownerId === "string" ? ownerId : "";
    if (!prihlasen() || !note || typeof D.prirad !== "function" ||
        !volbyMajitele().some(option => option.id === value)) return false;
    const assigned = D.prirad("zapisy", id, value);
    if (!assigned) return false;
    undoState = null;
    toast = Object.freeze({ text: `Owner changed to ${jmenoCloveka(value)}.`, undoable: false });
    oznamZmenu();
    return true;
  }

  function vratZmenu() {
    if (!prihlasen() || !undoState?.length || typeof D.zmen !== "function") return false;
    const saved = undoState;
    D.zmen(db => {
      for (const note of db.zapisy || []) {
        const previous = saved.find(item => item.id === note?.id);
        if (!previous) continue;
        note.zarazeno = previous.zarazeno;
        note.vazba = previous.vazba;
      }
    });
    undoState = null;
    toast = Object.freeze({ text: saved.length === 1 && saved[0].nazev
      ? `Note ${saved[0].nazev} back in Inbox.`
      : "Back in Inbox.", undoable: false });
    oznamZmenu();
    return true;
  }

  return Object.freeze({
    cti,
    nastavFiltr,
    toggleComposer,
    nastavDraft,
    nastavMajitele,
    vytvorZapis,
    otevriZapis,
    ulozZarazeni,
    ulozNavrh,
    uklidZapis,
    potvrditViditelne,
    priradMajitele,
    vratZmenu
  });
}
