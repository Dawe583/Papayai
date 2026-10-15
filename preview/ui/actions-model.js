function teamData() {
  try {
    const source = window.Etalon?.zvenku;
    return source && typeof source.tym === "function" ? source.tym() || {} : {};
  } catch {
    return {};
  }
}

function ownerName(data, id) {
  if (!id) return "Unassigned";
  try {
    return data.jmenoCloveka(id) || "Unassigned";
  } catch {
    return "Unassigned";
  }
}

function workLabel(work) {
  if (!work) return "Untitled";
  return `${work.cislo ? `${work.cislo} ` : ""}${work.nazev || "Untitled"}`;
}

function dateRange(data, range) {
  if (!range.od || !range.do) return "";
  const start = data.zDne(range.od);
  const end = data.zDne(range.do);
  return start.getMonth() === end.getMonth()
    ? `${data.datumKratce(range.od)} to ${end.getDate()}`
    : `${data.datumKratce(range.od)} to ${data.datumKratce(range.do)}`;
}

function sharedDataLabel(data, team) {
  if (!(team.lide?.length || team.kdy)) return "Shared data missing";
  if (!team.kdy) return "Shared data missing";
  try {
    const day = 24 * 60 * 60 * 1000;
    const age = Math.max(0, Math.round((data.zDne(data.den(data.dnes())) - data.zDne(team.kdy)) / day));
    const status = age <= 1 ? "Shared data fresh" : age <= 4 ? "Shared data ageing" : "Shared data stale";
    return `${status}, collected ${data.datum(team.kdy)}`;
  } catch {
    return "Shared data missing";
  }
}

function githubActor(data, login) {
  if (!login) return "Unknown account";
  try {
    return data.clovekPodleGh(login)?.jm || login;
  } catch {
    return login;
  }
}

function activityModel(data, team) {
  const items = [];
  try {
    const today = data.den(data.dnes());
    const from = data.den(new Date(data.zDne(today).getTime() - 29 * 86400000));
    const report = data.report(from, today, "");
    (report.faze || []).forEach((phase) => {
      let owner = "Unassigned";
      try {
        const job = data.zakazka(phase.id);
        if (job) owner = ownerName(data, job.kdo);
      } catch {}
      items.push({
        kind: "phase",
        date: phase.kdy || "",
        actor: owner,
        text: `moved ${phase.cislo ? `${phase.cislo} ` : ""}${phase.nazev || "Untitled"} to ${phase.faze || ""}`,
        estimated: false,
      });
    });
    (report.sliby || []).forEach((promise) => {
      const record = (data.db.sliby || []).find((item) => item?.id === promise.id);
      items.push({
        kind: "promise",
        date: promise.kdy || "",
        actor: ownerName(data, record?.kdo),
        text: `kept promise ${promise.text || "promise"}`,
        estimated: !!promise.odhad,
      });
    });
  } catch {}

  (team.sloucene || []).forEach((item) => {
    if (!item) return;
    items.push({
      kind: "merge",
      date: item.kdy || "",
      actor: githubActor(data, item.kdo),
      text: `merged ${item.repo ? `${item.repo} ` : ""}${item.nadpis || "pull request"}`,
      estimated: false,
    });
  });
  (team.pr || []).forEach((item) => {
    if (!item) return;
    items.push({
      kind: "pull-request",
      date: "",
      actor: githubActor(data, item.kdo),
      text: `open ${item.repo ? `${item.repo} ` : ""}${item.nadpis || "pull request"}${item.dnu ? `, open ${data.dnu(item.dnu)}` : ""}`,
      estimated: false,
    });
  });
  (team.issues || []).forEach((item) => {
    if (!item) return;
    items.push({
      kind: "issue",
      date: "",
      actor: githubActor(data, item.kdo),
      text: `issue ${item.repo ? `${item.repo} ` : ""}${item.nadpis || "issue"}${item.dnu ? `, open ${data.dnu(item.dnu)}` : ""}`,
      estimated: false,
    });
  });

  items.sort((a, b) => {
    if (!!a.date !== !!b.date) return a.date ? -1 : 1;
    return a.date === b.date ? 0 : a.date < b.date ? 1 : -1;
  });
  return items.slice(0, 8).map((item) => {
    let date = "";
    try {
      date = item.date ? data.datumKratce(item.date) : "";
    } catch {}
    if (item.estimated && date) date += " estimated";
    return { ...item, dateLabel: date };
  });
}

export function readActionsModel() {
  const data = window.Etalon.data;
  const route = window.Etalon.obrazovky?.ukony;
  if (!route || typeof route.ctiModel !== "function") throw new Error("Papayai Actions data is unavailable");

  const model = route.ctiModel();
  const team = teamData();
  const allInbox = data.podleFiltru("hromadka", data.nezarazene());
  const period = data.obdobi("tyden");
  const report = data.report(period.od, period.do, data.lide().length > 1 ? data.ja() : "");
  const hasCommits = (team.lide || []).some((person) => person?.commitu);
  let work = { lide: [], radky: [] };
  try {
    work = data.rozdelovnik() || work;
  } catch {}

  const ownerId = data.ja();
  const ownerRow = (work.lide || []).find((person) => person?.id === ownerId);
  const allTasks = window.Etalon.ukoly?.seznam?.() || [];
  const blockers = (work.radky || []).filter((row) => row?.stav === "hori");
  let upcoming = [];
  try {
    const today = data.den(data.dnes());
    upcoming = data.udalostiVse()
      .filter((event) => event && event.den >= today)
      .slice(0, 5)
      .map((event) => {
        let owner = "";
        if (event.kam === "zakazka" && event.id) {
          const job = data.zakazka(event.id);
          owner = job ? ownerName(data, job.kdo) : "";
        } else if (event.kam === "sliby" && event.id) {
          const promise = (data.db.sliby || []).find((item) => item?.id === event.id);
          owner = promise ? ownerName(data, promise.kdo) : "";
        }
        return {
          title: String(event.nadpis || "Untitled"),
          owner,
          date: event.den ? data.datumKratce(event.den) : "",
        };
      });
  } catch {}

  return {
    ...model,
    inbox: {
      ...model.inbox,
      items: allInbox.slice(0, 4).map((note) => ({
        label: String(note.text || "Untitled"),
        detail: data.pred(note.cas),
      })),
      remaining: Math.max(0, allInbox.length - 4),
    },
    week: {
      range: dateRange(data, period),
      empty: !!report.prazdny && !hasCommits,
      phaseMoves: (report.faze || []).length,
      promisesKept: (report.sliby || []).length,
      invoicesIssued: (report.faktury || []).length,
      invoiced: report.fakturovano || 0,
    },
    acting: {
      name: ownerName(data, ownerId),
      workItems: ownerRow?.kolik || 0,
      tasks: allTasks.filter((task) => task?.kdo === ownerId).length,
    },
    blockers: {
      count: blockers.length,
      items: blockers.slice(0, 6).map((row) => ({
        label: workLabel(row),
        detail: `${ownerName(data, row.kdo)}${row.kdy ? `, ${row.kdy}` : ""}`,
      })),
    },
    upcoming: { items: upcoming },
    activity: {
      shared: sharedDataLabel(data, team),
      items: activityModel(data, team),
    },
  };
}
