import { resolveRoute } from "./route-registry.mjs";
import { PIPELINE_PROPOSAL_TEMPLATES, vytvorPipelineRuntime } from "./pipeline-runtime.mjs";
import { vytvorInboxRuntime } from "./inbox-runtime.mjs";
import { vytvorGrowthRuntime } from "./growth-runtime.mjs";
import { vytvorFinanceRuntime } from "./finance-runtime.mjs";
import { vytvorDocumentsRuntime } from "./documents-runtime.mjs";
import { vytvorDriverRuntime } from "./driver-runtime.mjs";
import { vytvorOperationsRuntime } from "./operations-runtime.mjs";
import { vytvorWorkRuntime } from "./work-runtime.mjs";
import { vytvorGitHubRuntime } from "./github-runtime.mjs";
import { vytvorSettingsRuntime } from "./settings-runtime.mjs";

const SEARCH_COLLECTIONS = Object.freeze([
  Object.freeze({ label: "Jobs", key: "zakazky" }),
  Object.freeze({ label: "Clients", key: "klienti" }),
  Object.freeze({ label: "Capture", key: "zapisy" }),
  Object.freeze({ label: "Decisions", key: "rozhodnuti" }),
  Object.freeze({ label: "Proposals", key: "nabidky" }),
  Object.freeze({ label: "Invoices", key: "platby" }),
  Object.freeze({ label: "Tasks", key: "ukoly" }),
  Object.freeze({ label: "Promises", key: "sliby" }),
  Object.freeze({ label: "Contacts", key: "kontakty" }),
  Object.freeze({ label: "Costs", key: "naklady" }),
  Object.freeze({ label: "Subscriptions", key: "predplatne" }),
  Object.freeze({ label: "Contracts", key: "smlouvy" }),
  Object.freeze({ label: "Orders", key: "objednavky" }),
  Object.freeze({ label: "Assets", key: "majetek" }),
  Object.freeze({ label: "Trips", key: "cesty" })
]);

const DEADLINE_RANGES = Object.freeze([
  Object.freeze({ value: "all", label: "All dates" }),
  Object.freeze({ value: "overdue", label: "Overdue" }),
  Object.freeze({ value: "today", label: "Today" }),
  Object.freeze({ value: "upcoming", label: "Upcoming" })
]);

const EN_DAYS = Object.freeze(["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]);
const EN_MONTHS = Object.freeze(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]);


export function vytvorRuntime(Etalon) {
  if (!Etalon?.data || !Etalon?.ucet || !Etalon?.sklad) {
    throw new Error("Papayai data, account, and sync APIs must load before React");
  }

  const posluchaci = new Set();
  let snimek;
  let backupAvailable = false;
  let pripojeni;
  let odhlasData;
  let odhlasUcet;
  let casovac;
  let filtrNabidek = "all";
  let rozsahTerminu = "all";
  let hledaciDotaz = "";
  let hledaciRozsah = "";

  const inboxRuntime = vytvorInboxRuntime(Etalon, oznam);
  const growth = vytvorGrowthRuntime(Etalon);
  const finance = vytvorFinanceRuntime(Etalon, oznam);
  const documents = vytvorDocumentsRuntime(Etalon, oznam);
  const driver = vytvorDriverRuntime(Etalon);
  const operations = vytvorOperationsRuntime(Etalon);
  const work = vytvorWorkRuntime(Etalon, inboxRuntime, oznam);
  const pipeline = vytvorPipelineRuntime(Etalon);
  const github = vytvorGitHubRuntime(Etalon, { oznam });
  /* Nastavení a Data čtou synchronizaci i GitHub stav, ale ty dva
     runtime moduly vznikají výš; proto se předávají jako funkce, ne
     hodnoty, aby se snapshot nezmrazil nad stavem z doby startu. */
  const settings = vytvorSettingsRuntime(Etalon, {
    oznam,
    synchronizace: ctiSynchronizaci,
    github: github.cti
  });

  const FILTRY_NABIDEK = Object.freeze([
    Object.freeze({ id: "all", label: "All", stav: null }),
    Object.freeze({ id: "draft", label: "Drafts", stav: "rozepsaná" }),
    Object.freeze({ id: "sent", label: "Sent", stav: "odeslaná" }),
    Object.freeze({ id: "accepted", label: "Accepted", stav: "přijatá" }),
    Object.freeze({ id: "declined", label: "Declined", stav: "odmítnutá" })
  ]);

  function ctiSynchronizaci() {
    const stav = Etalon.sklad.stav();
    const fronta = Number(stav.fronta);
    return Object.freeze({
      vazany: Boolean(stav.vazany),
      fronta: Number.isFinite(fronta) ? fronta : 0,
      kdy: typeof stav.kdy === "string" ? stav.kdy : "",
      bezi: Boolean(stav.bezi),
    });
  }

  function ctiPrehled(financeSnapshot) {
    const D = Etalon.data;
    const financial = financeSnapshot?.overview;
    if (!financial) return null;

    const cash = financial.current;
    const today = D.dnes();
    const db = D.db || {};
    const runway = financial.runway;
    const cashView = financial.cash;
    const income = financial.income;
    const incomeTotal = financial.incomeTotal;
    const future = financial.forecast;
    let contributions = null;
    const grid = Etalon.mrizka;
    if (grid && typeof grid.snimek === "function" && typeof grid.prahy === "function" &&
        typeof grid.popisky === "function" && typeof grid.svg === "function") {
      const sample = grid.snimek();
      if (sample && Array.isArray(sample.pocty) && sample.pocty.length) {
        const thresholds = grid.prahy(sample.pocty);
        const labels = grid.popisky(thresholds);
        const sourceLabel = sample.zdroj === "kalendar" ? "contribution" : "commit";
        const total = sample.celkem || 0;
        const streak = typeof grid.serie === "function" ? grid.serie(sample.pocty) : 0;
        contributions = Object.freeze({
          svg: grid.svg(sample, thresholds),
          thresholds: Object.freeze(thresholds.slice()),
          labels: Object.freeze(labels.slice()),
          days: sample.pocty.length,
          total,
          totalText: D.cislo(total),
          totalLabel: D.kusy(total, sourceLabel),
          sourceLabel,
          streak,
          streakText: D.dnu(streak),
          alt: "Contribution calendar, " + sample.pocty.length + " recorded days, " + D.kusy(total, sourceLabel) + ", longest streak " + D.dnu(streak) + "."
        });
      }
    }
    const allEvents = typeof D.udalostiVse === "function" ? D.udalostiVse() || [] : [];
    const from = D.den(today);
    const through = D.den(new Date(today.getFullYear(), today.getMonth(), today.getDate() + 6));
    const allowedRoutes = new Set([
      "zakazky", "kasa", "cashflow", "vyhled", "klienti", "hromadka", "kalendar",
      "sliby", "nabidky", "pipeline", "radar", "github", "zapis",
      "provoz", "terminy", "nastaveni"
    ]);
    const translatedRoutes = { klient: "klienti", "klient-plus": "klienti", zakazka: "zakazky", faktura: "kasa" };
    const resolveRoute = route => {
      const candidate = translatedRoutes[route] || route;
      return allowedRoutes.has(candidate) ? candidate : "kalendar";
    };
    const days = Object.freeze(Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index);
      const day = D.den(date);
      const count = allEvents.filter(event => event && event.den === day).length;
      return Object.freeze({
        date: day,
        label: D.datum(day) + ", " + count + (count === 1 ? " event" : " events"),
        weekday: D.DNY[date.getDay()].slice(0, 2),
        dayOfMonth: date.getDate(),
        count,
        today: index === 0
      });
    }));
    const agenda = Object.freeze(allEvents.filter(event => event && event.den >= from && event.den <= through)
      .slice(0, 5).map(event => Object.freeze({
        title: event.nadpis,
        date: D.datumKratce(event.den),
        route: resolveRoute(event.kam)
      })));

    let radarCount = null;
    const external = Etalon.zvenku;
    if (external && typeof external.nalezy === "function") {
      try {
        const radar = D.radarStav();
        if (radar) radarCount = Math.max(0, (radar.pocet || 0) - (radar.prijatych || 0));
      } catch (error) {}
    }

    const promises = (db.sliby || []).filter(item => item && !item.splneno).length;
    const proposals = (db.nabidky || []).filter(item => item && item.stav !== "přijatá" && item.stav !== "odmítnutá").length;
    const pending = promises + proposals;
    const jobs = D.zive().length;
    const inbox = typeof D.nezarazene === "function" ? D.nezarazene().length : 0;
    const calls = typeof D.dnesObvolat === "function" ? D.dnesObvolat().length : 0;
    return Object.freeze({
      todayLabel: D.DNY[today.getDay()] + " " + D.datum(D.den(today)),
      paidCash: cash.zaplaceno,
      paidCashText: D.cislo(cash.zaplaceno),
      paidMonth: D.MESICE_1[today.getMonth()],
      jobsInProgress: jobs,
      jobsText: D.cislo(jobs),
      runway,
      cash: cashView,
      inbox,
      inboxText: D.cislo(inbox),
      pending,
      pendingText: D.cislo(pending),
      callsToday: calls,
      callsTodayText: D.cislo(calls),
      radarText: radarCount === null ? null : D.cislo(radarCount),
      callsLabel: calls === 0 ? "Nothing to call today." : calls === 1 ? "Client to call today" : "Clients to call today",
      radarCount,
      income,
      incomeTotal,
      incomeTotalText: D.cislo(incomeTotal),
      forecast: future,
      contributions,
      agenda: Object.freeze({ days, events: agenda, empty: agenda.length === 0 }),
    });
  }

  function mapJob(D, job, archived = false) {
    const phase = Math.max(0, Math.min(D.FAZE.length - 1, job.faze | 0));
    const label = D.FAZE[phase] || "unknown";
    return Object.freeze({
      id: job.id,
      number: job.cislo || "",
      title: job.nazev || "",
      phase,
      phaseLabel: label.charAt(0).toUpperCase() + label.slice(1),
      client: D.jmenoKlienta(job.klient) || "No client",
      ownerId: typeof job.kdo === "string" ? job.kdo : "",
      owner: D.jmenoCloveka(job.kdo) || "Anyone",
      deadline: job.termin ? D.zbyva(job.termin) : "No deadline",
      deadlineDate: job.termin || "",
      priceText: job.cena && (archived || job.faze < 6) ? D.cislo(job.cena) : "",
      priceInputText: job.cena ? D.cislo(job.cena) : "",
      estimateText: job.odhad ? String(job.odhad) : "",
      nextStep: job.dalsiKrok || ""
    });
  }

  function ctiZakazku(id) {
    const D = Etalon.data;
    if (typeof D.zakazka !== "function" || typeof D.jmenoKlienta !== "function" ||
        typeof D.jmenoCloveka !== "function" || typeof D.zbyva !== "function" ||
        typeof D.cislo !== "function" || !Array.isArray(D.FAZE) || !D.FAZE.length) return null;
    const job = D.zakazka(id);
    return job ? mapJob(D, job, job.faze === 6) : null;
  }

  function assignJobOwner(id, ownerId) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || typeof ownerId !== "string" ||
        typeof D.zakazka !== "function" || typeof D.prirad !== "function" || !D.zakazka(id)) return false;
    return Boolean(D.prirad("zakazky", id, ownerId));
  }

  function moveJobToPhase(id, targetPhase) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !Number.isInteger(targetPhase) ||
        !Array.isArray(D.FAZE) || targetPhase < 0 || targetPhase >= D.FAZE.length ||
        typeof D.zakazka !== "function" || typeof D.posunFazi !== "function") return false;
    const job = D.zakazka(id);
    if (!job || !Number.isInteger(job.faze) || job.faze < 0 || job.faze >= D.FAZE.length ||
        job.faze === targetPhase) return false;
    return Boolean(D.posunFazi(id, targetPhase - job.faze));
  }

  const EDITOVATELNA_POLE_ZAKAZKY = Object.freeze(["nazev", "cena", "odhad", "termin", "krok"]);

  function ulozPoleZakazky(id, pole, hodnota) {
    const D = Etalon.data;
    if (typeof id !== "string" || !id || !EDITOVATELNA_POLE_ZAKAZKY.includes(pole) ||
        typeof hodnota !== "string" || typeof D.zakazka !== "function" ||
        typeof D.zmen !== "function" || !D.zakazka(id)) return false;
    let amount;
    if (pole === "cena" || pole === "odhad") {
      if (hodnota.includes("-")) return false;
      const digits = hodnota.replace(/[^0-9]/g, "");
      amount = digits ? Number.parseInt(digits, 10) : 0;
    }
    return D.zmen(db => {
      const job = (db.zakazky || []).find(item => item && item.id === id);
      if (!job) return false;
      if (pole === "nazev") {
        const title = hodnota.trim();
        if (title) job.nazev = title;
      } else if (pole === "cena" || pole === "odhad") {
        job[pole] = amount;
      } else if (pole === "termin") {
        job.termin = hodnota || "";
      } else if (pole === "krok") {
        job.dalsiKrok = hodnota.trim();
      }
      return true;
    });
  }

  function ctiZakazky() {
    const D = Etalon.data;
    if (typeof D.zive !== "function" || typeof D.vPeci !== "function" ||
        typeof D.archiv !== "function" || typeof D.podleFiltru !== "function" ||
        typeof D.filtr !== "function" || typeof D.jsouCizi !== "function" ||
        typeof D.jmenoKlienta !== "function" || typeof D.jmenoCloveka !== "function" ||
        typeof D.lide !== "function" || typeof D.zbyva !== "function" || typeof D.cislo !== "function" ||
        !Array.isArray(D.FAZE) || !D.FAZE.length) return null;

    const allActive = (D.zive() || []).concat(D.vPeci() || []);
    const rows = D.podleFiltru("zakazky", allActive) || [];
    const phaseOf = job => Math.max(0, Math.min(D.FAZE.length - 1, job.faze | 0));
    const labelOf = phase => {
      const label = D.FAZE[phase] || "unknown";
      return label.charAt(0).toUpperCase() + label.slice(1);
    };
    const people = D.lide();
    const ownerOptions = [
      Object.freeze({ id: "", label: "Anyone" }),
      ...(Array.isArray(people) ? people : [])
        .filter(person => person && typeof person.id === "string" && person.id)
        .map(person => Object.freeze({ id: person.id, label: D.jmenoCloveka(person.id) || String(person.id) }))
    ];
    const rawCurrentOwnerId = typeof D.ja === "function" ? D.ja() : "";
    const currentOwnerId = typeof rawCurrentOwnerId === "string" ? rawCurrentOwnerId : "";
    if (currentOwnerId && !ownerOptions.some(option => option.id === currentOwnerId)) {
      ownerOptions.push(Object.freeze({ id: currentOwnerId, label: D.jmenoCloveka(currentOwnerId) || "Me" }));
    }
    const phaseOptions = D.FAZE.map((_label, phase) => Object.freeze({ phase, label: labelOf(phase) }));
    const counts = new Map();
    for (const job of rows) {
      const phase = phaseOf(job);
      counts.set(phase, (counts.get(phase) || 0) + 1);
    }
    return Object.freeze({
      ownerFilter: D.filtr("zakazky"),
      ownerFilterAvailable: Boolean(D.jsouCizi(allActive)),
      currentOwnerId,
      ownerOptions: Object.freeze(ownerOptions),
      phaseOptions: Object.freeze(phaseOptions),
      rows: Object.freeze(rows.map(job => mapJob(D, job))),
      phases: Object.freeze([...counts.entries()].sort((a, b) => a[0] - b[0]).map(([phase, count]) => Object.freeze({
        phase,
        label: labelOf(phase),
        count
      }))),
      archive: Object.freeze((D.archiv() || []).map(job => mapJob(D, job, true)))
    });
  }

  function nastavFiltrZakazek(value) {
    if (typeof Etalon.data.nastavFiltr !== "function") return null;
    Etalon.data.nastavFiltr("zakazky", value);
    oznam();
    return snimek.jobs;
  }

  function ctiKlienti() {
    const D = Etalon.data;
    if (!D.db || typeof D.souhrnyKlientu !== "function" ||
        typeof D.teplo !== "function" || typeof D.cislo !== "function" ||
        typeof D.datumKratce !== "function" || typeof D.predDny !== "function") return null;

    const souhrny = D.souhrnyKlientu();
    const podleId = souhrny?.podleId || {};
    const poctyZakazek = new Map();
    for (const job of Array.isArray(D.db.zakazky) ? D.db.zakazky : []) {
      if (!job || typeof job.klient !== "string") continue;
      poctyZakazek.set(job.klient, (poctyZakazek.get(job.klient) || 0) + 1);
    }

    const rows = (Array.isArray(D.db.klienti) ? D.db.klienti : [])
      .filter(client => client && typeof client.id === "string")
      .map(client => {
        const souhrn = podleId[client.id] || {};
        const utraceno = Number(souhrn.obrat) || 0;
        const kontakt = typeof souhrn.kdy === "string" ? souhrn.kdy : "";
        const teplo = D.teplo(client.id, souhrny.strop, souhrny) || {};
        const dnu = Number(teplo.dnu);
        return Object.freeze({
          id: client.id,
          name: typeof client.jmeno === "string" ? client.jmeno : "",
          contact: typeof client.kontakt === "string" ? client.kontakt : "",
          email: typeof client.mail === "string" ? client.mail : "",
          phone: typeof client.tel === "string" ? client.tel : "",
          web: typeof client.web === "string" ? client.web : "",
          city: typeof client.mesto === "string" ? client.mesto : "",
          tags: Object.freeze(Array.isArray(client.stitky) ? client.stitky.slice() : []),
          source: typeof client.odkud === "string" ? client.odkud : "",
          state: typeof client.stav === "string" ? client.stav : "klient",
          spent: utraceno,
          spentText: D.cislo(utraceno),
          jobCount: poctyZakazek.get(client.id) || 0,
          lastContact: kontakt,
          lastContactText: kontakt ? D.datumKratce(kontakt) : "",
          warmth: Number.isFinite(Number(teplo.teplo)) ? Number(teplo.teplo) : 0,
          warmthText: D.predDny(Number.isFinite(dnu) ? dnu : 0)
        });
      })
      .sort((a, b) => a.warmth - b.warmth || b.spent - a.spent);

    return Object.freeze({ rows: Object.freeze(rows) });
  }

  function ctiKlienta(id) {
    const D = Etalon.data;
    const history = Etalon.klientiPlus?.historie;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id ||
        typeof D.klient !== "function" || typeof D.profilKlienta !== "function" ||
        typeof history !== "function") return null;
    const client = D.klient(id);
    if (!client) return null;

    const profile = D.profilKlienta(id);
    const timeline = history(id);
    const activityById = new Map(
      (typeof D.aktivityKlienta === "function" ? D.aktivityKlienta(id) : [])
        .filter(activity => activity && typeof activity.id === "string")
        .map(activity => [activity.id, activity])
    );
    const axes = Array.isArray(profile?.osy) ? profile.osy.slice() : [];
    const values = Array.isArray(profile?.hodnoty) ? profile.hodnoty.slice() : [];
    const events = (Array.isArray(timeline) ? timeline : []).map(event => {
      const activity = event.druh === "aktivita" ? activityById.get(event.id) : null;
      const projection = {
        date: typeof event.kdy === "string" ? event.kdy : "",
        dateText: typeof event.kdy === "string" && typeof D.datumKratce === "function" ? D.datumKratce(event.kdy) : "",
        title: typeof event.co === "string" ? event.co : "",
        type: typeof event.druh === "string" ? event.druh : "",
        route: typeof event.kam === "string" ? event.kam : "",
        id: typeof event.id === "string" ? event.id : "",
        isContact: Boolean(event.kontakt),
        time: typeof event.cas === "string" ? event.cas : ""
      };
      if (activity && (activity.dalsiKrok || activity.dalsiKdy)) {
        projection.nextStep = typeof activity.dalsiKrok === "string" ? activity.dalsiKrok : "";
        projection.nextDate = typeof activity.dalsiKdy === "string" ? activity.dalsiKdy : "";
      }
      return Object.freeze(projection);
    });
    const rawPeople = Array.isArray(D.db?.kontakty) ? D.db.kontakty : null;
    const people = Array.isArray(rawPeople)
      ? rawPeople
        .filter(person => person && person.klient === id)
        .map(person => Object.freeze({
          id: typeof person.id === "string" ? person.id : "",
          name: typeof person.jmeno === "string" ? person.jmeno : "",
          role: typeof person.role === "string" ? person.role : "",
          email: typeof person.mail === "string" ? person.mail : "",
          phone: typeof person.tel === "string" ? person.tel : ""
        }))
      : null;

    const jobApiReady = typeof D.zive === "function" && typeof D.vPeci === "function" &&
      typeof D.archiv === "function" && typeof D.jmenoKlienta === "function" &&
      typeof D.jmenoCloveka === "function" && typeof D.zbyva === "function" &&
      typeof D.cislo === "function" && Array.isArray(D.FAZE);
    const relatedJobs = jobApiReady
      ? [
        ...(D.zive() || []).filter(job => job?.klient === id).map(job => mapJob(D, job)),
        ...(D.vPeci() || []).filter(job => job?.klient === id).map(job => mapJob(D, job)),
        ...(D.archiv() || []).filter(job => job?.klient === id).map(job => mapJob(D, job, true))
      ]
      : [];
    const ownedJobIds = new Set(
      (Array.isArray(D.db?.zakazky) ? D.db.zakazky : [])
        .filter(job => job && job.klient === id && typeof job.id === "string")
        .map(job => job.id)
    );
    const unpaidPayments = (Array.isArray(D.db?.platby) ? D.db.platby : [])
      .filter(payment => payment && ownedJobIds.has(payment.zakazka) && payment.vystaveno && !payment.zaplaceno);
    const today = typeof D.dnes === "function" ? D.dnes() : null;
    const overdueInvoices = typeof D.zDne === "function" && today
      ? unpaidPayments.filter(payment => payment.splatnost && D.zDne(payment.splatnost) < today).length
      : 0;
    const owed = unpaidPayments.reduce((sum, payment) => sum + (Number.isFinite(payment.castka) ? payment.castka : 0), 0);
    const openPromises = (Array.isArray(D.db?.sliby) ? D.db.sliby : [])
      .filter(promise => promise && !promise.splneno && promise.komu === id).length;
    const outgoingProposals = (Array.isArray(D.db?.nabidky) ? D.db.nabidky : [])
      .filter(proposal => proposal && proposal.klient === id && proposal.stav === "odeslaná");
    const proposalValue = outgoingProposals.reduce((sum, proposal) =>
      sum + (Number.isFinite(proposal.cena) ? proposal.cena : 0), 0);
    const openItems = Object.freeze({
      unpaidInvoices: unpaidPayments.length,
      overdueInvoices,
      owed,
      owedText: typeof D.cislo === "function" ? D.cislo(owed) : String(owed),
      openPromises,
      outgoingProposals: outgoingProposals.length,
      outgoingProposalValue: proposalValue,
      outgoingProposalValueText: typeof D.cislo === "function" ? D.cislo(proposalValue) : String(proposalValue)
    });


    return Object.freeze({
      id: client.id,
      name: typeof client.jmeno === "string" ? client.jmeno : "",
      contact: typeof client.kontakt === "string" ? client.kontakt : "",
      email: typeof client.mail === "string" ? client.mail : "",
      phone: typeof client.tel === "string" ? client.tel : "",
      web: typeof client.web === "string" ? client.web : "",
      city: typeof client.mesto === "string" ? client.mesto : "",
      tags: Object.freeze(Array.isArray(client.stitky) ? client.stitky.slice() : []),
      source: typeof client.odkud === "string" ? client.odkud : "",
      sourceText: typeof Etalon.slovnik?.odkud === "function"
        ? Etalon.slovnik.odkud(client.odkud)
        : typeof client.odkud === "string" ? client.odkud : "",
      state: typeof client.stav === "string" ? client.stav : "klient",
      sla: typeof client.sla === "string" ? client.sla : "",
      rating: Number.isInteger(client.hodnoceni) && client.hodnoceni >= 0 && client.hodnoceni <= 5
        ? client.hodnoceni
        : 0,
      firstDate: typeof client.prvni === "string" ? client.prvni : "",
      profile: profile ? Object.freeze({ axes: Object.freeze(axes), values: Object.freeze(values) }) : null,
      timeline: Object.freeze(events),
      people: people ? Object.freeze(people) : null,
      jobs: Object.freeze(relatedJobs),
      openItems,
    });
  }

  function vytvorKlienta(fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof D.novyKlient !== "function") return null;
    return D.novyKlient(fields);
  }
  function ulozKlienta(id, fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !fields ||
        typeof fields !== "object" || Array.isArray(fields) ||
        typeof D.klient !== "function" || typeof D.zmen !== "function" ||
        !Array.isArray(D.db?.klienti) || !D.klient(id)) return false;
    const updates = {};
    const limits = { jmeno: 60, kontakt: 120, mail: 254, tel: 80, mesto: 80 };
    const keys = Object.keys(fields);
    if (!keys.length || keys.some(key => !["jmeno", "kontakt", "mail", "tel", "web", "mesto", "stitky"].includes(key))) return false;
    for (const key of keys) {
      const value = fields[key];
      if (key === "stitky") {
        if (!Array.isArray(value) || value.some(tag => typeof tag !== "string")) return false;
        const tags = [];
        const seen = new Set();
        for (const tag of value) {
          const normalized = tag.trim().slice(0, 30);
          if (normalized && !seen.has(normalized)) {
            seen.add(normalized);
            tags.push(normalized);
          }
        }
        updates.stitky = tags;
        continue;
      }
      if (typeof value !== "string") return false;
      if (key === "web") {
        if (typeof D.webKlienta !== "function") return false;
        const trimmed = value.trim();
        const normalized = trimmed ? D.webKlienta(trimmed) : "";
        if (trimmed && !normalized) return false;
        updates.web = normalized;
        continue;
      }
      const trimmed = value.trim();
      if (trimmed.length > limits[key] || (key === "jmeno" && !trimmed)) return false;
      updates[key] = trimmed;
    }
    const current = D.klient(id);
    if (!current) return false;
    for (const key of Object.keys(updates)) {
      if (key === "stitky") {
        const currentTags = Array.isArray(current.stitky) ? current.stitky : null;
        if (currentTags && currentTags.length === updates.stitky.length &&
            currentTags.every((tag, index) => tag === updates.stitky[index])) delete updates[key];
      } else if ((current[key] || "") === updates[key]) {
        delete updates[key];
      }
    }
    if (!Object.keys(updates).length) return true;
    return D.zmen(db => {
      const client = db.klienti.find(item => item && item.id === id);
      if (!client) return false;
      Object.keys(updates).forEach(key => { client[key] = updates[key]; });
      return true;
    }) === true;
  }

  function ulozDohoduKlienta(id, fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !fields ||
        typeof fields !== "object" || Array.isArray(fields) ||
        Object.keys(fields).length !== 2 || !Object.hasOwn(fields, "sla") || !Object.hasOwn(fields, "hodnoceni") ||
        typeof fields.sla !== "string" || fields.sla.trim().length > 120 ||
        !Number.isInteger(fields.hodnoceni) || fields.hodnoceni < 0 || fields.hodnoceni > 5 ||
        typeof D.klient !== "function" || typeof D.zmen !== "function" ||
        !Array.isArray(D.db?.klienti) || !D.klient(id)) return false;
    const sla = fields.sla.trim();
    const rating = fields.hodnoceni;
    const current = D.klient(id);
    if (current.sla === sla && current.hodnoceni === rating) return true;
    return D.zmen(db => {
      const client = db.klienti.find(item => item && item.id === id);
      if (!client) return false;
      client.sla = sla;
      client.hodnoceni = rating;
      return true;
    }) === true;
  }


  function zapisAktivituKlienta(id, note, fields = {}) {
    const D = Etalon.data;
    const text = typeof note === "string" ? note.trim() : "";
    const types = { note: "poznamka", call: "hovor", meeting: "schuzka", email: "mail" };
    const type = fields?.type === undefined ? "note" : fields.type;
    const nextStep = fields?.nextStep === undefined ? "" : fields.nextStep;
    const dueDate = fields?.dueDate === undefined ? "" : fields.dueDate;
    const date = typeof dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
      ? new Date(`${dueDate}T00:00:00Z`)
      : null;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !text || text.length > 500 ||
        !fields || typeof fields !== "object" || Array.isArray(fields) ||
        Object.keys(fields).some(key => !["type", "nextStep", "dueDate"].includes(key)) ||
        !Object.hasOwn(types, type) || typeof nextStep !== "string" || nextStep.trim().length > 120 ||
        typeof dueDate !== "string" || (dueDate && (!date || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== dueDate)) ||
        typeof D.klient !== "function" || typeof D.novaAktivita !== "function" || !D.klient(id)) return null;
    return D.novaAktivita({
      klient: id,
      druh: types[type],
      text,
      dalsiKrok: nextStep.trim(),
      dalsiKdy: dueDate
    });
  }

  function vytvorKontaktKlienta(id, fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id ||
        !fields || typeof fields !== "object" || Array.isArray(fields) ||
        typeof D.klient !== "function" || typeof D.novyKontakt !== "function" ||
        !Array.isArray(D.db?.kontakty) || !D.klient(id)) return null;
    const limits = { jmeno: 80, role: 80, mail: 120, tel: 40 };
    const keys = Object.keys(fields);
    if (!keys.length || keys.some(key => !Object.hasOwn(limits, key))) return null;
    const contact = {};
    for (const key of keys) {
      const value = fields[key];
      if (typeof value !== "string") return null;
      const trimmed = value.trim();
      if (trimmed.length > limits[key] || (key === "jmeno" && !trimmed)) return null;
      contact[key] = trimmed;
    }
    if (!contact.jmeno) return null;
    const contactId = D.novyKontakt({ klient: id, ...contact });
    return typeof contactId === "string" && contactId ? contactId : null;
  }

  function ulozKontaktKlienta(clientId, contactId, fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof clientId !== "string" || !clientId ||
        typeof contactId !== "string" || !contactId ||
        !fields || typeof fields !== "object" || Array.isArray(fields) ||
        typeof D.klient !== "function" || typeof D.ulozKontakt !== "function" ||
        !Array.isArray(D.db?.kontakty) || !D.klient(clientId) ||
        !D.db.kontakty.some(person => person && person.id === contactId && person.klient === clientId)) return false;
    const limits = { jmeno: 80, role: 80, mail: 120, tel: 40 };
    const keys = Object.keys(fields);
    if (keys.length !== 4 || keys.some(key => !Object.hasOwn(limits, key))) return false;
    const contact = {};
    for (const key of keys) {
      const value = fields[key];
      if (typeof value !== "string") return false;
      const trimmed = value.trim();
      if (trimmed.length > limits[key] || (key === "jmeno" && !trimmed)) return false;
      contact[key] = trimmed;
    }
    if (!contact.jmeno) return false;
    return D.ulozKontakt(contactId, clientId, contact) === true;
  }

  function smazKontaktKlienta(clientId, contactId) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof clientId !== "string" || !clientId ||
        typeof contactId !== "string" || !contactId ||
        typeof D.klient !== "function" || typeof D.smazKontakt !== "function" ||
        !Array.isArray(D.db?.kontakty) || !D.klient(clientId) ||
        !D.db.kontakty.some(person => person && person.id === contactId && person.klient === clientId)) return false;
    return D.smazKontakt(contactId, clientId) === true;
  }




  function vytvorZakazku(fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || !fields || typeof fields !== "object" || Array.isArray(fields) ||
        typeof fields.klient !== "string" || !fields.klient || typeof D.klient !== "function" ||
        typeof D.novaZakazka !== "function" || !D.klient(fields.klient)) return null;
    if (fields.nabidkaId !== undefined && fields.nabidkaId !== null) {
      if (typeof fields.nabidkaId !== "string" || !fields.nabidkaId ||
          !Array.isArray(D.db?.nabidky) || !Array.isArray(D.db?.zakazky)) return null;
      const proposal = D.db.nabidky.find(item => item && item.id === fields.nabidkaId);
      if (!proposal || proposal.stav !== "přijatá" || proposal.zakazka || proposal.klient !== fields.klient) return null;
    }
    const rawCurrentOwnerId = typeof D.ja === "function" ? D.ja() : "";
    const currentOwnerId = typeof rawCurrentOwnerId === "string" ? rawCurrentOwnerId : "";
    const ownerId = typeof fields.kdo === "string" ? fields.kdo : currentOwnerId;
    if (ownerId !== currentOwnerId && typeof D.prirad !== "function") return null;
    if (ownerId && ownerId !== currentOwnerId &&
        (typeof D.lide !== "function" || !(D.lide() || []).some(person => person && person.id === ownerId))) return null;
    const createdId = D.novaZakazka(fields);
    if (typeof createdId !== "string" || !createdId) return null;
    if (ownerId !== currentOwnerId) D.prirad("zakazky", createdId, ownerId);
    return createdId;
  }

  function ctiFrontuDnes(D) {
    const calls = typeof D.dnesObvolat === "function" ? D.dnesObvolat() || [] : [];
    let diary = null;
    if (typeof Etalon.denik?.dnes === "function") {
      try { diary = Etalon.denik.dnes(); } catch (error) { diary = null; }
    }
    const byClient = new Map(calls.filter(row => row && typeof row.klient === "string").map(row => [row.klient, row]));
    const ordered = Array.isArray(diary?.radky)
      ? diary.radky.map(row => ({ row, item: byClient.get(row?.klic) })).filter(item => item.item)
      : calls.filter(row => row && typeof row.klient === "string").map(item => ({
        item,
        row: { klic: item.klient, kos: (item.duvody || []).some(reason => reason && reason.duvod !== "cold" && reason.kdy && reason.kdy < D.den(D.dnes())) ? "proslo" : "dnes" }
      }));
    const rows = ordered.map(({ row, item }) => {
      const reasons = Array.isArray(item.duvody) ? item.duvody : [];
      const firstReason = reasons[0]?.proc || "Follow up";
      const more = reasons.length > 1 ? ", and " + (reasons.length - 1) + " more" : "";
      return Object.freeze({
        clientId: row.klic,
        clientName: item.jmeno || D.jmenoKlienta?.(row.klic) || "Unknown client",
        statusLabel: row.kos === "proslo" ? "Overdue" : "Today",
        reasonText: firstReason + more
      });
    });
    const counts = diary?.kose || {};
    const buckets = [
      ["Overdue", counts.proslo],
      ["Today", counts.dnes],
      ["This week", counts.tyden],
      ["Later", counts.pozdeji]
    ].map(([label, count]) => Object.freeze({ label, valueText: D.cislo(Number(count) || 0) }));
    const nextSteps = (Array.isArray(diary?.pristi) ? diary.pristi : []).map(step => Object.freeze({
      clientId: step.klient,
      clientName: step.jmeno || D.jmenoKlienta?.(step.klient) || "Unknown client",
      stepText: step.krok || "Next step",
      dueLabel: step.kdy ? D.zbyva(step.kdy) : ""
    }));
    return Object.freeze({
      rows: Object.freeze(rows),
      buckets: Object.freeze(buckets),
      nextSteps: Object.freeze(nextSteps),
      emptyText: "No follow-ups due today.",
      emptyNextStepsText: "No next step scheduled."
    });
  }

  function mapPromise(D, promise, today) {
    const completed = Boolean(promise.splneno);
    const clientId = typeof promise.komu === "string" && promise.komu ? promise.komu : null;
    const clientName = clientId ? D.jmenoKlienta(clientId) || "Unknown client" : "No linked client";
    const deadline = typeof promise.termin === "string" ? promise.termin : "";
    let days = null;
    if (deadline) {
      const dueDate = new Date(D.zDne(deadline)).getTime();
      const baseDate = new Date(today).getTime();
      if (Number.isFinite(dueDate) && Number.isFinite(baseDate)) days = Math.round((dueDate - baseDate) / (D.DEN || 86400000));
    }
    const dueLabel = completed ? "Done"
      : !deadline ? "No deadline"
        : days !== null && days < 0 ? D.dnu(-days) + " late"
          : D.zbyva(deadline);
    const dueTone = completed ? "success"
      : !deadline ? "attention"
        : days !== null && days < 0 ? "danger"
          : days !== null && days <= 1 ? "attention" : "neutral";
    const ownerId = typeof promise.kdo === "string" ? promise.kdo : "";
    const ownerLabel = ownerId ? D.jmenoCloveka(ownerId) || "Unknown owner" : "Nobody";
    const liveJobCount = clientId && Array.isArray(D.db?.zakazky)
      ? D.db.zakazky.filter(job => job && job.klient === clientId && job.faze < 6).length
      : 0;
    return Object.freeze({
      id: promise.id,
      text: typeof promise.text === "string" ? promise.text : "",
      clientId,
      clientName,
      liveJobCount,
      dueDate: deadline,
      dueLabel,
      dueTone,
      ownerId,
      ownerLabel,
      completed
    });
  }
  function platneDatum(D, value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        typeof D.zDne !== "function" || typeof D.den !== "function") return false;
    try {
      const parsed = D.zDne(value);
      return parsed instanceof Date && Number.isFinite(parsed.getTime()) && D.den(parsed) === value;
    } catch {
      return false;
    }
  }


  function ctiNabidky() {
    const D = Etalon.data;
    if (!D.db || !Array.isArray(D.db.nabidky) || !Array.isArray(D.db.klienti) ||
        typeof D.dnes !== "function" || typeof D.den !== "function" || typeof D.zDne !== "function" ||
        !Number.isFinite(D.DEN) || D.DEN <= 0 || typeof D.dnu !== "function" ||
        typeof D.cislo !== "function" || typeof D.kusy !== "function" ||
        typeof D.jmenoKlienta !== "function" || typeof D.datumKratce !== "function" ||
        typeof D.konverze !== "function") return null;

    const today = D.dnes();
    const records = D.db.nabidky.filter(Boolean);
    const counts = { accepted: 0, declined: 0, sent: 0 };
    let awaitingAmount = 0;
    let longestSilence = 0;
    const dated = records.map(record => {
      const state = record.stav;
      const amount = Number(record.cena);
      const safeAmount = Number.isFinite(amount) ? amount : 0;
      let days = 0;
      if (state === "odeslaná" && typeof record.odeslano === "string" && record.odeslano) {
        const sentAt = D.zDne(record.odeslano);
        const elapsed = Math.round((today - sentAt) / D.DEN);
        if (Number.isFinite(elapsed)) days = Math.max(0, elapsed);
      }
      if (state === "odeslaná") {
        awaitingAmount += safeAmount;
        counts.sent++;
        longestSilence = Math.max(longestSilence, days);
      } else if (state === "přijatá") {
        counts.accepted++;
        counts.sent++;
      } else if (state === "odmítnutá") {
        counts.declined++;
        counts.sent++;
      }
      let rank = 3;
      if (state === "odeslaná" && days >= 7) rank = 0;
      else if (state === "rozepsaná") rank = 1;
      else if (state === "odeslaná") rank = 2;
      return { record, state, amount: safeAmount, days, rank };
    }).sort((a, b) => {
      if (a.rank !== b.rank) return a.rank - b.rank;
      if (a.rank === 0 && a.days !== b.days) return b.days - a.days;
      return b.amount - a.amount;
    });

    const filter = FILTRY_NABIDEK.find(item => item.id === filtrNabidek) || FILTRY_NABIDEK[0];
    const stateLabels = {
      "rozepsaná": "Draft",
      "odeslaná": "Sent",
      "přijatá": "Accepted",
      "odmítnutá": "Declined"
    };
    const uiStates = {
      "rozepsaná": "draft",
      "odeslaná": "sent",
      "přijatá": "accepted",
      "odmítnutá": "declined"
    };
    const rows = dated
      .filter(item => !filter.stav || item.state === filter.stav)
      .map(({ record, state, amount, days }) => {
        const clientId = typeof record.klient === "string" ? record.klient : "";
        const client = D.db.klienti.find(item => item && item.id === clientId);
        const clientName = D.jmenoKlienta(clientId) || client?.jmeno || "No client";
        const sentLabel = state === "rozepsaná"
          ? "Not sent"
          : typeof record.odeslano === "string" && record.odeslano
            ? D.datumKratce(record.odeslano) || "Unknown date"
            : "Unknown date";
        const silenceLabel = state !== "odeslaná"
          ? ""
          : days >= 7
            ? "Silent " + D.dnu(days)
            : days > 0
              ? "Waiting " + D.dnu(days)
              : "Sent today";
        const silenceTone = state !== "odeslaná" || days < 7
          ? ""
          : days >= 14 ? "critical" : "warning";
        return Object.freeze({
          id: typeof record.id === "string" ? record.id : "",
          clientId,
          clientName,
          amountText: D.cislo(amount) + " Kč",
          amount,
          status: uiStates[state] || "unknown",
          statusLabel: stateLabels[state] || "Unknown",
          sentLabel,
          silenceLabel,
          silenceTone,
          reason: state === "odmítnutá" && typeof record.duvod === "string" ? record.duvod : "",
          jobId: typeof record.zakazka === "string" ? record.zakazka : "",
          canStartJob: state === "přijatá" && Boolean(clientId && client) && !record.zakazka
        });
      });

    const decided = counts.accepted + counts.declined;
    const conversion = D.konverze();
    const rawSample = Array.isArray(conversion) ? conversion[2] : null;
    const weight = Number(rawSample?.vaha);
    const forecastSample = rawSample && Number.isFinite(weight)
      ? Object.freeze({
          answered: decided,
          required: 5,
          weightPercent: Math.round(weight * 100),
          usesOwnWeight: Boolean(rawSample.vlastni),
          description: rawSample.vlastni
            ? "Runway uses your own " + Math.round(weight * 100) + " %, from " + D.kusy(decided, "reply") + "."
            : "Borrowed " + Math.round(weight * 100) + " % until five replies, " + D.kusy(Math.max(0, 5 - decided), "reply") + " to go."
        })
      : null;
    const metrics = [
      Object.freeze({ label: "Awaiting reply", valueText: D.cislo(awaitingAmount) + " Kč" }),
      Object.freeze({ label: "Win rate", valueText: decided ? D.cislo(Math.round(counts.accepted / decided * 100)) + "%" : "none" }),
      Object.freeze({ label: "Longest silence", valueText: longestSilence ? D.dnu(longestSilence) : "none" })
    ];
    const clients = D.db.klienti
      .filter(client => client && typeof client.id === "string" && client.id.trim())
      .map(client => Object.freeze({ id: client.id, label: D.jmenoKlienta(client.id) || client.jmeno || "Unknown client" }));

    return Object.freeze({
      activeFilter: filter.id,
      filters: FILTRY_NABIDEK,
      metrics: Object.freeze(metrics),
      responseBalanceText: counts.sent ? D.cislo(counts.accepted) + " / " + D.cislo(counts.sent) : "none",
      forecastSample,
      clients: Object.freeze(clients),
      rows: Object.freeze(rows),
      emptyText: filter.id === "all" ? "No proposals yet." : "No proposals in this filter.",
      noClientsText: "Add a client before you log a proposal."
    });
  }

  function nastavFiltrNabidek(value) {
    if (!FILTRY_NABIDEK.some(filter => filter.id === value)) return null;
    filtrNabidek = value;
    oznam();
    return snimek.proposals;
  }

  function vytvorNabidku(fields) {
    const D = Etalon.data;
    const template = fields?.templateId === undefined
      ? null
      : PIPELINE_PROPOSAL_TEMPLATES.find(item => item.id === fields.templateId);
    if (fields?.templateId !== undefined && !template) return null;
    if (!Etalon.ucet.mam() || !fields || typeof fields !== "object" || Array.isArray(fields) ||
        typeof fields.clientId !== "string" || !fields.clientId ||
        !Number.isSafeInteger(fields.amount) || fields.amount <= 0 ||
        typeof D.zmen !== "function" || typeof D.ja !== "function" ||
        !Array.isArray(D.db?.klienti) || !Array.isArray(D.db?.nabidky)) return null;
    if (!D.db.klienti.some(client => client && client.id === fields.clientId)) return null;
    const id = "n" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
    return D.zmen(db => {
      db.nabidky.push({
        id,
        klient: fields.clientId,
        zakazka: null,
        cena: fields.amount,
        stav: "rozepsaná",
        odeslano: "",
        odpoved: null,
        duvod: "",
        polozky: template ? [{ text: template.text, castka: fields.amount }] : [],
        ...(template ? { sablona: template.id, followup: "" } : {}),
        kdo: D.ja()
      });
      return id;
    });
  }

  function nastavStavNabidky(id, status) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id ||
        !["sent", "accepted"].includes(status) || typeof D.zmen !== "function" ||
        typeof D.dnes !== "function" || typeof D.den !== "function" ||
        !Array.isArray(D.db?.nabidky)) return false;
    const allowed = status === "sent" ? ["rozepsaná", "odeslaná"] : ["odeslaná"];
    const proposal = D.db.nabidky.find(item => item && item.id === id);
    if (!proposal || !allowed.includes(proposal.stav)) return false;
    const nextState = status === "sent" ? "odeslaná" : "přijatá";
    const today = D.den(D.dnes());
    return D.zmen(db => {
      const target = db.nabidky.find(item => item && item.id === id);
      if (!target || !allowed.includes(target.stav)) return false;
      target.stav = nextState;
      if (status === "sent") {
        target.odeslano = today;
        target.odpoved = null;
        target.duvod = "";
      } else {
        target.odpoved = today;
      }
      return true;
    }) === true;
  }

  function odmitniNabidku(id, reason) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id ||
        typeof D.zmen !== "function" || typeof D.dnes !== "function" || typeof D.den !== "function" ||
        !Array.isArray(D.db?.nabidky)) return false;
    const proposal = D.db.nabidky.find(item => item && item.id === id);
    if (!proposal || proposal.stav !== "odeslaná") return false;
    const cleanedReason = String(reason || "").split(/\r\n|\n|\r/, 1)[0].trim().slice(0, 24).trim().toLowerCase();
    const today = D.den(D.dnes());
    return D.zmen(db => {
      const target = db.nabidky.find(item => item && item.id === id);
      if (!target || target.stav !== "odeslaná") return false;
      target.stav = "odmítnutá";
      target.odpoved = today;
      target.duvod = cleanedReason;
      return true;
    }) === true;
  }

  function akcePrijateNabidky(id, action) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id ||
        !["just-looking", "start-job", "open-job"].includes(action) ||
        !Array.isArray(D.db?.nabidky)) return false;
    const proposal = D.db.nabidky.find(item => item && item.id === id);
    if (!proposal || proposal.stav !== "přijatá") return false;
    if (action === "just-looking") return true;
    const linkedJobId = typeof proposal.zakazka === "string" ? proposal.zakazka : "";
    if (action === "open-job") {
      return linkedJobId && Array.isArray(D.db.zakazky) && D.db.zakazky.some(job => job && job.id === linkedJobId)
        ? Object.freeze({ jobId: linkedJobId })
        : false;
    }
    if (linkedJobId || !Array.isArray(D.db.klienti)) return false;
    const client = D.db.klienti.find(item => item && item.id === proposal.klient);
    if (!client) return false;
    const clientName = (typeof D.jmenoKlienta === "function" ? D.jmenoKlienta(proposal.klient) : "") || client.jmeno || "proposal";
    const amount = Number(proposal.cena);
    return Object.freeze({
      clientId: client.id,
      clientName,
      sourceText: "the proposal for " + clientName,
      amount: Number.isSafeInteger(amount) && amount >= 0 ? amount : 0,
      ownerId: typeof proposal.kdo === "string" ? proposal.kdo : null,
      proposalId: id
    });
  }

  function ctiPromises() {
    const D = Etalon.data;
    if (!D.db || !Array.isArray(D.db.sliby) || typeof D.dnes !== "function" || typeof D.den !== "function" ||
        typeof D.posun !== "function" || typeof D.zDne !== "function" || typeof D.zbyva !== "function" ||
        typeof D.dnu !== "function" || typeof D.jmenoKlienta !== "function" || typeof D.jmenoCloveka !== "function" ||
        typeof D.cislo !== "function" || typeof D.podleFiltru !== "function" || typeof D.filtr !== "function" ||
        typeof D.jsouCizi !== "function" || typeof D.lide !== "function") return null;
    const today = D.dnes();
    const all = D.db.sliby.filter(Boolean).slice().sort((a, b) => {
      if (Boolean(a.splneno) !== Boolean(b.splneno)) return a.splneno ? 1 : -1;
      const aDeadline = typeof a.termin === "string" ? a.termin : "";
      const bDeadline = typeof b.termin === "string" ? b.termin : "";
      if (aDeadline === bDeadline) return 0;
      return a.splneno ? (aDeadline < bDeadline ? 1 : -1) : (aDeadline < bDeadline ? -1 : 1);
    });
    const visible = D.podleFiltru("sliby", all) || [];
    const open = visible.filter(promise => !promise.splneno);
    const completed = all.filter(promise => promise.splneno);
    let overdue = 0;
    let dueToday = 0;
    let thisWeek = 0;
    for (const promise of open) {
      if (!promise.termin) continue;
      const days = Math.round((new Date(D.zDne(promise.termin)).getTime() - new Date(today).getTime()) / (D.DEN || 86400000));
      if (days < 0) overdue++;
      else if (days === 0) dueToday++;
      else if (days <= 7) thisWeek++;
    }
    const people = D.lide();
    const owners = (Array.isArray(people) ? people : []).filter(person => person && typeof person.id === "string" && person.id)
      .map(person => Object.freeze({ id: person.id, label: D.jmenoCloveka(person.id) || person.jm || "Unknown owner" }));
    const clients = (Array.isArray(D.db.klienti) ? D.db.klienti : []).filter(client => client && typeof client.id === "string" && client.id)
      .map(client => Object.freeze({ id: client.id, label: D.jmenoKlienta(client.id) || client.jmeno || "Unknown client" }));
    const dateOptions = [
      [0, "Today"], [1, "Tomorrow"], [3, "In three days"], [7, "In a week"]
    ].map(([offset, label]) => Object.freeze({ value: D.den(D.posun(today, offset)), label }));
    const rows = open.concat(visible.filter(promise => promise.splneno).slice(0, 4)).map(promise => mapPromise(D, promise, today));
    const metrics = [
      ["Overdue", overdue], ["Due today", dueToday], ["This week", thisWeek], ["Completed", completed.length]
    ].map(([label, count]) => Object.freeze({ label, valueText: D.cislo(count) }));
    const diaryFilter = D.filtr("sliby");
    return Object.freeze({
      ownerFilter: diaryFilter === "vsichni" ? "everyone" : "mine",
      canFilterEveryone: Boolean(D.jsouCizi(D.db.sliby)),
      owners: Object.freeze(owners),
      clients: Object.freeze(clients),
      dateOptions: Object.freeze(dateOptions),
      metrics: Object.freeze(metrics),
      rows: Object.freeze(rows),
      todayQueue: ctiFrontuDnes(D)
    });
  }

  function nastavFiltrSlibu(value) {
    const D = Etalon.data;
    if (typeof D.nastavFiltr !== "function") return null;
    D.nastavFiltr("sliby", value === "everyone" ? "vsichni" : "ja");
    oznam();
    return snimek.promises;
  }

  function togglePromise(id) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || typeof D.splnSlib !== "function" ||
        !Array.isArray(D.db?.sliby) || !D.db.sliby.some(promise => promise && promise.id === id)) return false;
    D.splnSlib(id);
    return true;
  }

  function assignPromiseOwner(id, ownerId) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || typeof ownerId !== "string" ||
        typeof D.prirad !== "function" || !Array.isArray(D.db?.sliby) ||
        !D.db.sliby.some(promise => promise && promise.id === id)) return false;
    const owners = typeof D.lide === "function" ? D.lide() || [] : [];
    if (ownerId && !owners.some(owner => owner && owner.id === ownerId)) return false;
    return Boolean(D.prirad("sliby", id, ownerId));
  }
  function nastavTerminSlibu(id, dueDate) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id || !platneDatum(D, dueDate) ||
        typeof D.zmen !== "function" || !Array.isArray(D.db?.sliby)) return false;
    const promise = D.db.sliby.find(item => item && item.id === id);
    if (!promise || promise.splneno) return false;
    return D.zmen(db => {
      const target = db.sliby.find(item => item && item.id === id);
      if (!target || target.splneno) return false;
      target.termin = dueDate;
      return true;
    }) === true;
  }


  function vytvorSlib(fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || !fields || typeof fields !== "object" || Array.isArray(fields) ||
        typeof fields.text !== "string" || typeof fields.dueDate !== "string" || typeof D.zmen !== "function" ||
        !Array.isArray(D.db?.sliby) || typeof D.dnes !== "function" || typeof D.den !== "function" ||
        typeof D.posun !== "function") return null;
    const text = fields.text.split(/\r?\n/)[0].trim().slice(0, 90).trim();
    const today = D.dnes();
    const validDates = [0, 1, 3, 7].map(offset => D.den(D.posun(today, offset)));
    if (!text || !validDates.includes(fields.dueDate)) return null;
    const clientId = fields.clientId === undefined || fields.clientId === null || fields.clientId === "" ? null : fields.clientId;
    if (clientId !== null && (typeof clientId !== "string" || typeof D.klient !== "function" || !D.klient(clientId))) return null;
    const id = "s" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100);
    return D.zmen(db => {
      db.sliby.unshift({ id, text, komu: clientId, termin: fields.dueDate, splneno: false, kdo: D.ja?.() || "" });
      return id;
    });
  }

  function ctiZachyty() {
    const D = Etalon.data;
    const ownerId = typeof D.ja === "function" ? D.ja() : "";
    const rows = (Array.isArray(D.db?.zapisy) ? D.db.zapisy : [])
      .filter(note => note && typeof note.id === "string" &&
        ((!note.kdo || (ownerId && note.kdo === ownerId)) &&
          ((typeof note.prepis === "string" && note.prepis) || (typeof note.text === "string" && note.text))))
      .sort((a, b) => (Number(b.cas) || 0) - (Number(a.cas) || 0))
      .slice(0, 4)
      .map(note => {
        const timestamp = Number(note.cas);
        const capturedLabel = Number.isFinite(timestamp) && typeof D.den === "function" && typeof D.datumKratce === "function"
          ? D.datumKratce(D.den(new Date(timestamp)))
          : "";
        const text = typeof note.prepis === "string" && note.prepis ? note.prepis : note.text || "";
        return Object.freeze({ id: note.id, text, capturedLabel: typeof capturedLabel === "string" ? capturedLabel : "" });
      });
    return Object.freeze({
      recentNotes: Object.freeze(rows),
      microphoneEnabled: D.db?.nastaveni?.mikrofon === true
    });
  }

  function vytvorZapis(text) {
    const D = Etalon.data;
    const value = typeof text === "string" ? text.trim() : "";
    if (!Etalon.ucet.mam() || !value || typeof D.novyZapis !== "function") return null;
    return D.novyZapis(value, "psaní") || null;
  }
  function nastavMikrofon(enabled) {
    const D = Etalon.data;
    if (typeof enabled !== "boolean" || typeof D.nastav !== "function" || !D.db?.nastaveni) return false;
    D.nastav("mikrofon", enabled);
    return D.db.nastaveni.mikrofon === enabled;
  }

  function ctiHledani() {
    const D = Etalon.data;
    const signedIn = Boolean(Etalon.ucet.mam());
    const query = hledaciDotaz;
    if (!signedIn || typeof D.hledej !== "function") {
      const available = signedIn && typeof D.hledej === "function";
      return Object.freeze({
        query,
        scope: signedIn ? hledaciRozsah : "",
        commands: Object.freeze([]),
        scopeOptions: Object.freeze(signedIn ? [Object.freeze({ value: "", label: "All", count: 0 })] : []),
        groups: Object.freeze([]),
        collections: Object.freeze(SEARCH_COLLECTIONS.map(collection => Object.freeze({
          label: collection.label,
          count: signedIn && Array.isArray(D.db?.[collection.key]) ? D.db[collection.key].length : 0
        }))),
        coverageText: available ? "Search covers 15 Papayai collections." : "",
        emptyState: signedIn && !available ? Object.freeze({
          title: "Search unavailable",
          description: "The existing Papayai Search API is not available."
        }) : null
      });
    }
    const sourceRows = query.trim()
      ? D.hledej(query)
      : (Array.isArray(D.db?.zakazky) ? D.db.zakazky.slice().sort((a, b) =>
          String(b?.cislo || "").localeCompare(String(a?.cislo || ""))).slice(0, 6).map(job => {
            const client = typeof D.jmenoKlienta === "function" ? D.jmenoKlienta(job?.klient) : "";
            const title = [job?.cislo, client || job?.nazev].filter(Boolean).join(" ");
            return {
              skupina: "Recent jobs",
              nadpis: title,
              pod: typeof D.popisZakazky === "function" ? D.popisZakazky(job) : "",
              strana: job?.cena && typeof D.cislo === "function" ? D.cislo(job.cena) : "",
              kam: "zakazka",
              id: job?.id
            };
          }) : []);
    const rows = Array.isArray(sourceRows) ? sourceRows : [];
    const groupMap = new Map();

    for (const row of rows) {
      if (!row || typeof row.id !== "string" || typeof row.skupina !== "string" ||
          typeof row.nadpis !== "string" || !row.nadpis.trim()) continue;
      let group = groupMap.get(row.skupina);
      if (!group) {
        group = { name: row.skupina, rows: [] };
        groupMap.set(row.skupina, group);
      }
      const route = typeof row.kam === "string" ? row.kam : "";
      const disabled = resolveRoute(route).status === "unavailable";
      group.rows.push(Object.freeze({
        id: row.id,
        title: row.nadpis,
        detail: typeof row.pod === "string" ? row.pod : "",
        valueText: typeof row.strana === "string" ? row.strana : "",
        route,
        disabled,
        disabledText: disabled ? "This destination is unavailable in this build." : ""
      }));
    }

    const allGroups = [...groupMap.values()].map(group => Object.freeze({
      name: group.name,
      count: group.rows.length,
      results: Object.freeze(group.rows.slice(0, 5))
    }));
    const total = allGroups.reduce((count, group) => count + group.count, 0);
    const scopeOptions = [Object.freeze({ value: "", label: "All", count: total })];
    if (query.trim()) {
      for (const collection of SEARCH_COLLECTIONS) {
        const group = groupMap.get(collection.label);
        if (group) scopeOptions.push(Object.freeze({ value: group.name, label: group.name, count: group.rows.length }));
      }
      if (hledaciRozsah && !scopeOptions.some(option => option.value === hledaciRozsah)) {
        scopeOptions.push(Object.freeze({ value: hledaciRozsah, label: hledaciRozsah, count: 0 }));
      }
    }
    const visibleGroups = hledaciRozsah
      ? allGroups.filter(group => group.name === hledaciRozsah)
      : allGroups;
    const emptyState = visibleGroups.length ? null : Object.freeze({
      title: query.trim() ? "No matches" : "No recent jobs",
      description: query.trim()
        ? (hledaciRozsah ? `No ${hledaciRozsah.toLowerCase()} records match this query.` : "No Papayai records match this query.")
        : "Recent jobs will appear here when available."
    });

    return Object.freeze({
      query,
      scope: hledaciRozsah,
      commands: Object.freeze([]),
      scopeOptions: Object.freeze(scopeOptions),
      groups: Object.freeze(visibleGroups),
      collections: Object.freeze(SEARCH_COLLECTIONS.map(collection => Object.freeze({
        label: collection.label,
        count: Array.isArray(D.db?.[collection.key]) ? D.db[collection.key].length : 0
      }))),
      coverageText: "Search covers 15 Papayai collections. Commands are not connected in this Vision UI build.",
      emptyState
    });
  }

  function nastavDotazHledani(value) {
    const query = typeof value === "string" ? value : "";
    if (query === hledaciDotaz) return;
    hledaciDotaz = query;
    if (!query.trim()) hledaciRozsah = "";
    oznam();
  }

  function nastavRozsahHledani(value) {
    const requested = typeof value === "string" ? value : "";
    const scope = SEARCH_COLLECTIONS.some(collection => collection.label === requested) ? requested : "";
    if (scope === hledaciRozsah) return;
    hledaciRozsah = scope;
    oznam();
  }

  function textSlibuPovinnosti(item) {
    const source = item.stav === "daleko"
      ? "Look at " + String(item.co || "")
      : "Offer: " + String(item.prodam || "").trim().replace(/\.$/, "");
    return source.slice(0, 90).trim();
  }

  function ctiPlanovaciUdalosti(D) {
    const rawEvents = [];
    const append = events => {
      if (Array.isArray(events)) rawEvents.push(...events.filter(Boolean));
    };
    if (typeof D.udalostiVse === "function") append(D.udalostiVse());
    if (typeof Etalon.kalendarPlus?.vse === "function") {
      append(Etalon.kalendarPlus.vse());
    } else {
      for (const task of Array.isArray(D.db?.ukoly) ? D.db.ukoly : []) {
        if (task && !task.hotovo && task.deadline) {
          append([{
            id: task.id,
            den: task.deadline,
            druh: "ukol",
            nadpis: String(task.text || "").slice(0, 80),
            pod: "Priority " + task.priorita,
            kam: "terminy"
          }]);
        }
      }
      const today = typeof D.den === "function" && typeof D.dnes === "function" ? D.den(D.dnes()) : "";
      const through = today && typeof D.zDne === "function"
        ? D.den(new Date(D.zDne(today).getFullYear(), D.zDne(today).getMonth(), D.zDne(today).getDate() + 30))
        : "";
      for (const contract of Array.isArray(D.db?.smlouvy) ? D.db.smlouvy : []) {
        if (contract && contract.konec >= today && contract.konec <= through && platneDatum(D, contract.konec)) {
          append([{
            id: contract.id,
            den: contract.konec,
            druh: "smlouva",
            nadpis: "Contract ends, " + String(contract.dodavatel || "").slice(0, 60),
            pod: typeof D.zbyva === "function" ? D.zbyva(contract.konec) : "",
            kam: "terminy"
          }]);
        }
      }
    }
    if (typeof D.mojeTerminy === "function") append(D.mojeTerminy(365));
    const obligations = typeof D.terminovnik === "function" ? D.terminovnik() || [] : [];
    append(obligations.filter(item => item && item.dnu >= 0).map(item => ({
      id: item.kdy,
      den: item.kdy,
      druh: "povinnost",
      nadpis: String(item.co || "").slice(0, 80),
      pod: "Statutory, " + String(item.koho || ""),
      kam: "terminy"
    })));
    if (typeof D.followup === "function" && typeof D.zDne === "function" && typeof D.den === "function") {
      let followups;
      try { followups = D.followup() || {}; } catch { followups = {}; }
      for (const [bucket, offset] of [["sedm", 7], ["ctrnact", 14], ["tricet", 30]]) {
        for (const row of Array.isArray(followups[bucket]) ? followups[bucket] : []) {
          const proposal = row?.nabidka;
          if (!proposal?.odeslano) continue;
          const sent = D.zDne(proposal.odeslano);
          const due = D.den(new Date(sent.getFullYear(), sent.getMonth(), sent.getDate() + offset));
          append([{
            id: proposal.id,
            den: due,
            druh: "followup",
            nadpis: "Follow up, " + String(D.jmenoKlienta?.(proposal.klient) || "proposal").slice(0, 60),
            pod: "Sent " + row.dnu + " days ago, no reply",
            kam: "nabidky"
          }]);
        }
      }
    }

    const labels = {
      zakazka: "Job milestone",
      faktura: "Invoice",
      slib: "Promise",
      nalez: "Lead",
      schuzka: "Meeting",
      ukol: "Task",
      smlouva: "Contract",
      moje: "Personal deadline",
      povinnost: "Statutory obligation",
      followup: "Proposal follow-up"
    };
    const routeByKind = {
      zakazka: "zakazka",
      faktura: "kasa",
      slib: "sliby",
      nalez: "radar",
      schuzka: "kalendar",
      ukol: "terminy",
      smlouva: "terminy",
      moje: "terminy",
      povinnost: "terminy",
      followup: "nabidky"
    };
    const seen = new Set();
    const events = [];
    for (let index = 0; index < rawEvents.length; index++) {
      const item = rawEvents[index];
      if (!item || !platneDatum(D, item.den)) continue;
      const kind = typeof item.druh === "string" && item.druh ? item.druh : "deadline";
      const id = typeof item.id === "string" && item.id ? item.id : kind + "-" + item.den + "-" + index;
      const key = kind + ":" + id + ":" + item.den;
      if (seen.has(key)) continue;
      seen.add(key);
      let route = routeByKind[kind] || (typeof item.kam === "string" ? item.kam : "");
      if (route === "faktura") route = "kasa";
      if (route === "klient" || route === "klient-plus") route = "klienti";
      if (!route || resolveRoute(route).status === "unavailable") route = "terminy";
      const task = kind === "ukol" && Array.isArray(D.db?.ukoly)
        ? D.db.ukoly.find(row => row && row.id === id && !row.hotovo)
        : null;
      events.push(Object.freeze({
        id,
        key,
        dateKey: item.den,
        date: formatPlannerDate(D, item.den),
        title: typeof item.nadpis === "string" ? item.nadpis : "",
        detail: typeof item.pod === "string" ? item.pod : "",
        kind,
        kindLabel: labels[kind] || "Deadline",
        route,
        routeId: typeof item.id === "string" ? item.id : "",
        taskId: task ? task.id : ""
      }));
    }
    events.sort((a, b) => a.dateKey < b.dateKey ? -1 : a.dateKey > b.dateKey ? 1 : a.title < b.title ? -1 : a.title > b.title ? 1 : 0);
    return events;
  }

  function formatPlannerDate(D, value) {
    if (!platneDatum(D, value)) return "";
    const date = D.zDne(value);
    return EN_MONTHS[date.getMonth()] + " " + date.getDate() + ", " + date.getFullYear();
  }

  function ctiKalendar() {
    const D = Etalon.data;
    if (typeof D.dnes !== "function" || typeof D.den !== "function" || typeof D.zDne !== "function") return null;
    const today = D.dnes();
    const events = ctiPlanovaciUdalosti(D);
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index, 12);
      const dateKey = D.den(date);
      const count = events.filter(event => event.dateKey === dateKey).length;
      return Object.freeze({
        date: dateKey,
        label: EN_DAYS[date.getDay()] + ", " + formatPlannerDate(D, dateKey),
        weekday: EN_DAYS[date.getDay()],
        dayOfMonth: date.getDate(),
        count,
        today: index === 0
      });
    });
    const from = days[0].date;
    const through = days[days.length - 1].date;
    const agendaEvents = Object.freeze(events.filter(event => event.dateKey >= from && event.dateKey <= through));
    return Object.freeze({
      rangeLabel: days[0].label + " - " + days[days.length - 1].label,
      days: Object.freeze(days),
      events: agendaEvents,
      empty: agendaEvents.length === 0
    });
  }

  function ctiDeadlines() {
    const D = Etalon.data;
    if (!D.db || typeof D.dnes !== "function" || typeof D.den !== "function" || typeof D.zDne !== "function") return null;
    const today = D.den(D.dnes());
    const weekThrough = D.den(new Date(D.dnes().getFullYear(), D.dnes().getMonth(), D.dnes().getDate() + 7));
    const duties = typeof D.terminovnik === "function" ? D.terminovnik() || [] : [];
    const promises = Array.isArray(D.db.sliby) ? D.db.sliby : [];
    const obligations = duties.map(item => {
      const text = textSlibuPovinnosti(item);
      const promise = promises.find(row => row && !row.splneno && row.text === text);
      return Object.freeze({
        id: String(item.kdy || ""),
        title: String(item.co || ""),
        dateLabel: formatPlannerDate(D, item.kdy),
        appliesTo: String(item.koho || ""),
        supervisor: String(item.dozor || ""),
        offer: String(item.prodam || ""),
        statusLabel: item.plati ? "In force" : item.blizi ? "Due soon" : "Later",
        promise: promise ? Object.freeze({
          id: promise.id,
          text: String(promise.text || ""),
          dueDate: typeof promise.termin === "string" ? promise.termin : "",
          dueLabel: promise.termin && typeof D.zbyva === "function" ? D.zbyva(promise.termin) : "No deadline"
        }) : null,
        promiseActionLabel: "Create promise"
      });
    });
    const linkedPromises = new Set(obligations.map(item => item.promise?.id).filter(Boolean));
    const datedEvents = ctiPlanovaciUdalosti(D).filter(event => {
      if (event.kind === "povinnost") return false;
      if (event.kind === "slib") {
        const promise = promises.find(row => row && row.id === event.id);
        if (linkedPromises.has(event.id) || promise?.splneno) return false;
      }
      if (event.taskId) {
        const task = (D.db.ukoly || []).find(row => row && row.id === event.taskId);
        if (!task || task.hotovo) return false;
      }
      return true;
    }).map(event => {
      const due = event.dateKey < today
        ? (() => {
            const days = Math.round((new Date(D.zDne(today)).getTime() - new Date(D.zDne(event.dateKey)).getTime()) / (D.DEN || 86400000));
            return typeof D.dnu === "function" ? D.dnu(days) + " late" : days + " days late";
          })()
        : typeof D.zbyva === "function" ? D.zbyva(event.dateKey) : "";
      return Object.freeze({
        ...event,
        dateLabel: event.date,
        dueLabel: due
      });
    });
    const groupRules = [
      { label: "Overdue", includes: event => event.dateKey < today },
      { label: "Today", includes: event => event.dateKey === today },
      { label: "Next 7 days", includes: event => event.dateKey > today && event.dateKey <= weekThrough },
      { label: "Later", includes: event => event.dateKey > weekThrough }
    ];
    const include = event => {
      if (rozsahTerminu === "overdue") return event.dateKey < today;
      if (rozsahTerminu === "today") return event.dateKey === today;
      if (rozsahTerminu === "upcoming") return event.dateKey > today;
      return true;
    };
    const dueGroups = groupRules.map(rule => Object.freeze({
      label: rule.label,
      items: Object.freeze(datedEvents.filter(event => include(event) && rule.includes(event)))
    })).filter(group => group.items.length);
    const inForce = obligations.filter(item => item.statusLabel === "In force").length;
    const withPromise = obligations.filter(item => item.promise).length;
    const thisWeek = datedEvents.filter(event => event.dateKey >= today && event.dateKey <= weekThrough).length;
    const later = datedEvents.filter(event => event.dateKey > weekThrough).length;
    const countText = count => typeof D.cislo === "function" ? D.cislo(count) : String(count);
    return Object.freeze({
      range: rozsahTerminu,
      ranges: DEADLINE_RANGES,
      obligations: Object.freeze(obligations),
      dueGroups: Object.freeze(dueGroups),
      summary: Object.freeze([
        Object.freeze({ label: "Obligations in force", valueText: countText(inForce) }),
        Object.freeze({ label: "Without promise", valueText: countText(obligations.length - withPromise) }),
        Object.freeze({ label: "This week", valueText: countText(thisWeek) }),
        Object.freeze({ label: "Promised", valueText: countText(withPromise) }),
        Object.freeze({ label: "Later", valueText: countText(later) })
      ]),
      emptyDueText: "No dated work in this range."
    });
  }

  function nastavRozsahTerminu(value) {
    if (!DEADLINE_RANGES.some(range => range.value === value)) return null;
    rozsahTerminu = value;
    oznam();
    return snimek.deadlines;
  }

  function vytvorSlibZPovinnosti(id) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id ||
        typeof D.zmen !== "function" || !Array.isArray(D.db?.sliby) ||
        typeof D.terminovnik !== "function") return null;
    const obligation = (D.terminovnik() || []).find(item => item && item.kdy === id);
    if (!obligation || !platneDatum(D, obligation.kdy)) return null;
    const text = textSlibuPovinnosti(obligation);
    const existing = D.db.sliby.find(item => item && !item.splneno && item.text === text);
    if (existing) return existing.id;
    const promise = {
      id: "s" + Date.now().toString(36) + Math.floor(Math.random() * 900 + 100),
      text,
      komu: null,
      termin: obligation.kdy,
      splneno: false,
      kdo: typeof D.ja === "function" ? D.ja() || "" : ""
    };
    return D.zmen(db => {
      db.sliby = Array.isArray(db.sliby) ? db.sliby : [];
      const current = db.sliby.find(item => item && !item.splneno && item.text === text);
      if (current) return current.id;
      db.sliby.unshift(promise);
      return promise.id;
    });
  }

  function dokonciUkol(id) {
    const D = Etalon.data;
    const U = Etalon.ukoly;
    if (!Etalon.ucet.mam() || typeof id !== "string" || !id ||
        !Array.isArray(D.db?.ukoly) || typeof U?.spln !== "function") return false;
    const task = D.db.ukoly.find(item => item && item.id === id && !item.hotovo);
    if (!task) return false;
    U.spln(id);
    return true;
  }

  function vytvorUkol(fields) {
    const D = Etalon.data;
    const U = Etalon.ukoly;
    if (!Etalon.ucet.mam() || !fields || typeof fields !== "object" || Array.isArray(fields) ||
        typeof U?.pridej !== "function" || typeof fields.text !== "string") return null;
    const text = fields.text.trim().slice(0, 200);
    const deadline = typeof fields.deadline === "string" ? fields.deadline : "";
    const priority = Number(fields.priority);
    if (!text || (deadline && !platneDatum(D, deadline)) ||
        (fields.priority !== undefined && (!Number.isInteger(priority) || priority < 1 || priority > 3))) return null;
    return U.pridej(text, fields.priority === undefined ? 2 : priority, deadline, {});
  }

  function ctiStav() {
    const uzivatel = Etalon.ucet.kdo();
    const recovery = typeof Etalon.ucet.zOdkazu === "function" ? Etalon.ucet.zOdkazu() : null;
    const financeSnapshot = finance.cti();
    return Object.freeze({
      data: Etalon.data.db,
      pripraveno: Boolean(Etalon.data.usazeno()),
      ucet: Object.freeze({
        prihlasen: Boolean(Etalon.ucet.mam()),
        uzivatel: Object.freeze({
          mail: typeof uzivatel.mail === "string" ? uzivatel.mail : "",
          uid: typeof uzivatel.uid === "string" ? uzivatel.uid : "",
          kdy: typeof uzivatel.kdy === "string" ? uzivatel.kdy : "",
        }),
        recovery: Object.freeze({
          required: recovery?.heslo === true,
          message: typeof recovery?.veta === "string" ? recovery.veta : "",
        }),
      }),
      synchronizace: ctiSynchronizaci(),
      finance: financeSnapshot,
      documents: documents.cti(),
      driver: driver.cti(),
      operations: operations.cti(),
      overview: ctiPrehled(financeSnapshot),
      jobs: ctiZakazky(),
      clients: ctiKlienti(),
      proposals: ctiNabidky(),
      promises: ctiPromises(),
      calendar: ctiKalendar(),
      deadlines: ctiDeadlines(),
      capture: ctiZachyty(),
      search: ctiHledani(),
      inbox: inboxRuntime.cti(),
      board: work.ctiBoard(),
      pipeline: pipeline.ctiPipeline(),
      report: work.ctiReport(),
      actions: work.ctiActions(),
      github: github.cti(),
      nastaveni: settings.cti(),
      uvod: settings.ctiUvod(),
    });
  }

  function oznam() {
    const previousUid = snimek.ucet.uzivatel.uid;
    github.reconcileAccount();
    snimek = ctiStav();
    if (previousUid !== snimek.ucet.uzivatel.uid) backupAvailable = false;
    for (const posluchac of [...posluchaci]) posluchac();
  }

  function zkontrolujSynchronizaci() {
    const sync = ctiSynchronizaci();
    const stara = snimek.synchronizace;
    if (sync.vazany === stara.vazany && sync.fronta === stara.fronta &&
        sync.kdy === stara.kdy && sync.bezi === stara.bezi) return;
    snimek = Object.freeze({ ...snimek, synchronizace: sync });
    for (const posluchac of [...posluchaci]) posluchac();
  }

  function zastavOdbery() {
    if (odhlasData) odhlasData();
    if (odhlasUcet) odhlasUcet();
    odhlasData = null;
    odhlasUcet = null;
    if (casovac) clearInterval(casovac);
    casovac = null;
  }

  function odber(posluchac) {
    if (typeof posluchac !== "function") throw new TypeError("subscriber must be a function");
    const prvni = posluchaci.size === 0;
    posluchaci.add(posluchac);
    if (prvni) {
      snimek = ctiStav();
      try {
        odhlasData = Etalon.data.pri(oznam);
        odhlasUcet = Etalon.ucet.priRelaci(oznam);
        if (typeof odhlasData !== "function" || typeof odhlasUcet !== "function") {
          throw new Error("Papayai listeners must return unsubscribe functions");
        }
        casovac = setInterval(zkontrolujSynchronizaci, 1000);
      } catch (chyba) {
        posluchaci.delete(posluchac);
        zastavOdbery();
        throw chyba;
      }
    }
    let aktivni = true;
    return () => {
      if (!aktivni) return;
      aktivni = false;
      posluchaci.delete(posluchac);
      if (posluchaci.size === 0) zastavOdbery();
    };
  }

  function spust() {
    if (pripojeni) return pripojeni;
    pripojeni = new Promise((vyres, odmitni) => {
      try {
        Etalon.data.pripoj(() => {
          oznam();
          if (!Etalon.ucet.mam()) {
            vyres("ticho");
            return;
          }
          Promise.resolve().then(() => Etalon.ucet.obnov()).then(
            vysledek => { oznam(); vyres(vysledek); },
            chyba => { oznam(); odmitni(chyba); },
          );
        });
      } catch (chyba) {
        odmitni(chyba);
      }
    });
    return pripojeni;
  }

  snimek = ctiStav();

  const auth = Object.freeze({
    signIn: (email, password) => Etalon.ucet.prihlas(email, password),
    recover: email => Etalon.ucet.posliObnovu(email),
    changePassword: password => Etalon.ucet.zmenHeslo(password).catch(error => {
      oznam();
      throw error;
    }),
    cancelRecovery: () => {
      const result = Etalon.ucet.zahodOdkaz();
      oznam();
      return result;
    },
    signOut: () => Etalon.ucet.odhlas(),
    resendConfirmation: email => Etalon.ucet.posliPotvrzeni(email),
    passwordMinimum: () => Etalon.ucet.delkaHesla(),
  });
  const sync = Object.freeze({
    firstOffer: () => Etalon.sklad.prvniNabidka(),
    sendAll: () => Etalon.sklad.odesliVse(),
    downloadAll: async () => {
      const result = await Etalon.sklad.stahniVse();
      backupAvailable = !result?.veta;
      return result;
    },
    leaveUnsynced: () => Etalon.sklad.nechejByt(),
    hasBackup: () => backupAvailable,
    restoreBackup: () => {
      if (!backupAvailable) return false;
      const backup = Etalon.sklad.zaloha();
      if (!backup?.text) {
        backupAvailable = false;
        return false;
      }
      Etalon.data.import(backup.text);
      return true;
    },
  });


  return Object.freeze({
    work,
    github,
    sync,
    auth,
    nastavReportPeriod: work.nastavObdobi,
    openWorkAction: work.openAction,
    confirmWorkInbox: work.confirmFileInbox,
    undoWorkInbox: work.undoFileInbox,
    growth,
    finance,
    documents,
    driver,
    operations,
    settings,
    cti: () => snimek,
    ctiZakazku,
    ulozPoleZakazky,
    assignJobOwner,
    moveJobToPhase,
    movePipelineJob: pipeline.moveJob,
    schedulePipelineFollowup: pipeline.scheduleFollowup,
    recordPipelineOutcome: pipeline.recordOutcome,
    setPipelineLeadSource: pipeline.setLeadSource,
    odber,
    spust,
    nastavFiltrZakazek,
    ctiKlienta,
    vytvorKlienta,
    ulozKlienta,
    ulozDohoduKlienta,
    vytvorKontaktKlienta,
    ulozKontaktKlienta,
    smazKontaktKlienta,
    zapisAktivituKlienta,

    vytvorZakazku,
    ctiNabidky,
    nastavFiltrNabidek,
    vytvorNabidku,
    nastavStavNabidky,
    odmitniNabidku,
    akcePrijateNabidky,
    ctiPromises,
    nastavFiltrSlibu,
    togglePromise,
    assignPromiseOwner,
    nastavTerminSlibu,
    vytvorSlib,
    nastavRozsahTerminu,
    vytvorSlibZPovinnosti,
    dokonciUkol,
    vytvorUkol,
    vytvorZapis,
    nastavMikrofon,
    ctiInbox: inboxRuntime.cti,
    nastavFiltrInbox: inboxRuntime.nastavFiltr,
    toggleInboxManualNote: inboxRuntime.toggleComposer,
    nastavInboxDraft: inboxRuntime.nastavDraft,
    nastavInboxOwner: inboxRuntime.nastavMajitele,
    vytvorInboxZapis: inboxRuntime.vytvorZapis,
    openInboxNote: inboxRuntime.otevriZapis,
    fileInboxNoteToJob: inboxRuntime.ulozZarazeni,
    fileInboxSuggestion: inboxRuntime.ulozNavrh,
    clearInboxNote: inboxRuntime.uklidZapis,
    confirmInboxNotes: inboxRuntime.potvrditViditelne,
    assignInboxOwner: inboxRuntime.priradMajitele,
    undoInbox: inboxRuntime.vratZmenu,
    nastavDotazHledani,
    nastavRozsahHledani,
  });
}
