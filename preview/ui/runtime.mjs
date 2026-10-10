export function vytvorRuntime(Etalon) {
  if (!Etalon?.data || !Etalon?.ucet || !Etalon?.sklad) {
    throw new Error("Papayai data, account, and sync APIs must load before React");
  }

  const posluchaci = new Set();
  let snimek;
  let pripojeni;
  let odhlasData;
  let odhlasUcet;
  let casovac;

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

  function ctiPrehled() {
    const D = Etalon.data;
    if (typeof D.penize !== "function" || typeof D.vyhled !== "function" ||
        typeof D.rok !== "function" || typeof D.zive !== "function") return null;

    const cash = D.penize();
    const forecast = D.vyhled();
    const today = D.dnes();
    const db = D.db || {};
    const runway = !forecast.maZustatek
      ? { value: "Unknown", label: "Runway needs a balance" }
      : forecast.runwayTydnu === null || forecast.runwayTydnu === undefined
        ? { value: "Over a year", label: "Runway" }
        : { value: D.cislo(forecast.runwayTydnu), label: (forecast.runwayTydnu === 1 ? "week" : "weeks") + " of runway" };
    const income = D.rok().slice(-6).map(month => Object.freeze({
      label: month.nazev + " " + month.mesic.getFullYear(),
      shortLabel: month.popisek,
      amount: month.castka,
      amountText: D.cislo(month.castka)
    }));
    const incomeTotal = income.reduce((total, month) => total + month.amount, 0);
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
    const future = forecast.maZustatek && Array.isArray(forecast.mesice) ? forecast.mesice.slice(0, 6).map(month => Object.freeze({
      label: month.nazev + " " + month.mesic.getFullYear(),
      shortLabel: month.popisek,
      balance: month.zustatek,
      balanceText: D.cislo(month.zustatek)
    })) : null;
    const allEvents = typeof D.udalostiVse === "function" ? D.udalostiVse() || [] : [];
    const from = D.den(today);
    const through = D.den(new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000));
    const allowedRoutes = new Set([
      "zakazky", "kasa", "vyhled", "klienti", "hromadka", "kalendar",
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
        label: D.datum(day) + ", " + count + " events",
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
    let team = null;
    const external = Etalon.zvenku;
    if (external && typeof external.nalezy === "function") {
      try {
        const radar = D.radarStav();
        if (radar) radarCount = Math.max(0, (radar.pocet || 0) - (radar.prijatych || 0));
      } catch (error) {}
    }
    if (external && typeof external.tym === "function") {
      try {
        const status = external.tym() || {};
        team = Object.freeze({
          label: status.kdy
            ? D.kusy((status.lide || []).length, "member") + " in team file dated " + D.datumKratce(status.kdy)
            : "No team file yet.",
          available: Boolean(status.kdy),
          date: status.kdy || "",
          members: (status.lide || []).length
        });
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
      inbox,
      inboxText: D.cislo(inbox),
      pending,
      pendingText: D.cislo(pending),
      callsToday: calls,
      callsTodayText: D.cislo(calls),
      radarText: radarCount === null ? null : D.cislo(radarCount),
      callsLabel: calls === 0 ? "Nothing to call today." : calls === 1 ? "Client to call today" : "Clients to call today",
      radarCount,
      income: Object.freeze(income),
      incomeTotal,
      incomeTotalText: D.cislo(incomeTotal),
      forecast: future && Object.freeze(future),
      contributions,
      agenda: Object.freeze({ days, events: agenda, empty: agenda.length === 0 }),
      team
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

  const EDITOVATELNA_POLE_ZAKAZKY = Object.freeze(["nazev", "cena", "odhad", "termin", "krok"]);

  function ulozPoleZakazky(id, pole, hodnota) {
    const D = Etalon.data;
    if (typeof id !== "string" || !id || !EDITOVATELNA_POLE_ZAKAZKY.includes(pole) ||
        typeof hodnota !== "string" || typeof D.zakazka !== "function" ||
        typeof D.zmen !== "function" || !D.zakazka(id)) return false;
    return D.zmen(db => {
      const job = (db.zakazky || []).find(item => item && item.id === id);
      if (!job) return false;
      if (pole === "nazev") {
        const title = hodnota.trim();
        if (title) job.nazev = title;
      } else if (pole === "cena" || pole === "odhad") {
        const digits = hodnota.replace(/[^0-9]/g, "");
        job[pole] = digits ? Number.parseInt(digits, 10) : 0;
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
        typeof D.zbyva !== "function" || typeof D.cislo !== "function" ||
        !Array.isArray(D.FAZE) || !D.FAZE.length) return null;

    const allActive = (D.zive() || []).concat(D.vPeci() || []);
    const rows = D.podleFiltru("zakazky", allActive) || [];
    const phaseOf = job => Math.max(0, Math.min(D.FAZE.length - 1, job.faze | 0));
    const labelOf = phase => {
      const label = D.FAZE[phase] || "unknown";
      return label.charAt(0).toUpperCase() + label.slice(1);
    };
    const counts = new Map();
    for (const job of rows) {
      const phase = phaseOf(job);
      counts.set(phase, (counts.get(phase) || 0) + 1);
    }
    return Object.freeze({
      ownerFilter: D.filtr("zakazky"),
      ownerFilterAvailable: Boolean(D.jsouCizi(allActive)),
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

  function vytvorKlienta(fields) {
    const D = Etalon.data;
    if (!Etalon.ucet.mam() || typeof D.novyKlient !== "function") return null;
    return D.novyKlient(fields);
  }

  function ctiStav() {
    const uzivatel = Etalon.ucet.kdo();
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
      }),
      synchronizace: ctiSynchronizaci(),
      overview: ctiPrehled(),
      jobs: ctiZakazky(),
      clients: ctiKlienti(),
    });
  }

  function oznam() {
    snimek = ctiStav();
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

  if (typeof Etalon.gh?.pripojRelaci === "function") Etalon.gh.pripojRelaci();
  snimek = ctiStav();

  return Object.freeze({
    cti: () => snimek,
    ctiZakazku,
    ulozPoleZakazky,
    odber,
    spust,
    nastavFiltrZakazek,
    vytvorKlienta,
  });
}
