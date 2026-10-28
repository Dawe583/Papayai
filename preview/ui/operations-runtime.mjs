const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const CONTRACT_KIND_LABELS = Object.freeze({
  contract: "Contract",
  insurance: "Insurance",
  inspection: "Inspection"
});
const TASK_PRIORITY_LABELS = Object.freeze({
  1: "Today",
  2: "This week",
  3: "Someday"
});

function freezeRows(rows) {
  return Object.freeze(rows.map(row => Object.freeze(row)));
}

function numberValue(value) {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" && typeof value !== "string") return null;
  try {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  } catch {
    return null;
  }
}

export function vytvorOperationsRuntime(Etalon) {
  const D = Etalon?.data;

  function prihlasen() {
    try {
      return typeof Etalon?.ucet?.mam === "function" && Boolean(Etalon.ucet.mam());
    } catch {
      return false;
    }
  }

  function apiReady() {
    const zazemi = Etalon?.zazemi;
    const ukoly = Etalon?.ukoly;
    const dataMethods = ["cislo", "datum", "zbyva", "den", "zDne", "odtok"];
    const zazemiMethods = [
      "smlouvy", "smlouvyKonci", "smlouvyMesicne", "pridejSmlouvu", "upravSmlouvu", "smazSmlouvu",
      "majetek", "majetekSouhrn", "odpis", "pridejMajetek", "upravMajetek", "smazMajetek",
      "cesty", "cestyMesic", "pridejCestu", "upravCestu", "smazCestu"
    ];
    const taskMethods = ["seznam", "pridej", "uprav", "spln", "smaz"];
    return !!D && dataMethods.every(method => typeof D[method] === "function") &&
      zazemiMethods.every(method => typeof zazemi?.[method] === "function") &&
      taskMethods.every(method => typeof ukoly?.[method] === "function");
  }

  function cisloText(value) {
    const number = numberValue(value);
    if (number === null) return "";
    try {
      const formatted = D.cislo(number);
      return typeof formatted === "string" ? formatted : "";
    } catch {
      return "";
    }
  }

  function castkaText(value) {
    const formatted = cisloText(value);
    return formatted ? `${formatted} Kč` : "";
  }

  function soucetHodnot(values) {
    const numbers = values.map(numberValue);
    if (numbers.some(value => value === null)) return null;
    const total = numbers.reduce((sum, value) => sum + value, 0);
    return Number.isFinite(total) ? total : null;
  }

  function platneDatum(value) {
    if (typeof value !== "string" || !ISO_DATE.test(value)) return "";
    try {
      const parsed = D.zDne(value);
      return parsed instanceof Date && Number.isFinite(parsed.getTime()) && D.den(parsed) === value ? value : "";
    } catch {
      return "";
    }
  }

  function datumText(value, formatter) {
    const date = platneDatum(value);
    if (!date) return "";
    try {
      const formatted = D[formatter](date);
      return typeof formatted === "string" ? formatted : "";
    } catch {
      return "";
    }
  }

  function zaznamText(value) {
    return typeof value === "string" ? value.trim() : "";
  }
  function idValue(value) {
    return typeof value === "string" && value.trim() ? value : null;
  }

  function linkedLabel(id, lookup) {
    if (!id || typeof D?.[lookup] !== "function") return "";
    try {
      const label = zaznamText(D[lookup](id));
      return label && label !== id ? label : "";
    } catch {
      return "";
    }
  }

  function jobLabel(id) {
    if (!id || typeof D?.zakazka !== "function") return "";
    try {
      const job = D.zakazka(id);
      if (!job || typeof job !== "object" || !zaznamText(job.nazev)) return "";
      const label = typeof D.popisZakazky === "function" ? D.popisZakazky(job) : job.nazev;
      const text = zaznamText(label);
      return text && text !== id ? text : "";
    } catch {
      return "";
    }
  }

  function smlouvaName(smlouva) {
    return zaznamText(smlouva.nazev);
  }

  function smlouvaSupplier(smlouva) {
    return zaznamText(smlouva.dodavatel);
  }

  function smlouvaTitle(smlouva) {
    return smlouvaName(smlouva) || smlouvaSupplier(smlouva);
  }

  function formatContracts(records) {
    return records.filter(record => record && typeof record === "object" &&
      typeof record.id === "string" && record.id && smlouvaTitle(record)).map(record => {
      const kind = zaznamText(record.druh);
      const supplier = smlouvaSupplier(record);
      const name = smlouvaName(record);
      const price = numberValue(record.cena);
      const startDate = platneDatum(record.zacatek);
      const endDate = platneDatum(record.konec);
      const noticeDays = numberValue(record.vypoved);
      const note = zaznamText(record.poznamka);
      const edit = Object.freeze({
        druh: kind,
        dodavatel: supplier,
        nazev: name,
        cena: price,
        zacatek: startDate,
        konec: endDate,
        vypoved: noticeDays,
        poznamka: note
      });
      return {
        id: record.id,
        title: name || supplier,
        kind,
        kindLabel: CONTRACT_KIND_LABELS[kind] || "",
        supplier,
        name,
        price,
        startDate,
        startDateLabel: datumText(record.zacatek, "datum"),
        endDate,
        endDateLabel: datumText(record.konec, "datum"),
        noticeDays,
        note,
        amountText: castkaText(price),
        edit
      };
    });
  }

  function formatEndingContracts(records) {
    return records.filter(record => record && typeof record === "object" &&
      typeof record.id === "string" && record.id && smlouvaTitle(record)).map(record => {
      const kind = zaznamText(record.druh);
      const supplier = smlouvaSupplier(record);
      const name = smlouvaName(record);
      const endDate = platneDatum(record.konec);
      return {
        id: record.id,
        title: name || supplier,
        supplier,
        name,
        kind,
        kindLabel: CONTRACT_KIND_LABELS[kind] || "",
        endDate,
        endDateLabel: datumText(record.konec, "datum"),
        dueLabel: datumText(record.konec, "zbyva")
      };
    });
  }

  function formatAssets(records, summary, zazemi) {
    const rows = records.filter(record => record && typeof record === "object" &&
      typeof record.id === "string" && record.id && zaznamText(record.nazev)).map(record => {
      let depreciation = null;
      try {
        depreciation = zazemi.odpis(record);
      } catch {
        depreciation = null;
      }
      const name = zaznamText(record.nazev);
      const price = numberValue(record.cena);
      const purchaseDate = platneDatum(record.porizeno);
      const depreciationYears = numberValue(record.let);
      const remaining = numberValue(depreciation?.zustatek);
      const annual = numberValue(depreciation?.rocne);
      const detail = [
        price !== null ? `Purchase ${castkaText(price)}` : "",
        remaining !== null ? `Left ${castkaText(remaining)}` : ""
      ].filter(Boolean).join(" · ");
      const annualText = annual !== null ? `${castkaText(annual)} / year` : "";
      const edit = Object.freeze({
        nazev: name,
        cena: price,
        porizeno: purchaseDate,
        let: depreciationYears
      });
      return {
        id: record.id,
        title: name,
        name,
        price,
        purchaseDate,
        purchaseDateLabel: datumText(record.porizeno, "datum"),
        depreciationYears,
        detail,
        annualText,
        edit
      };
    });
    return Object.freeze({
      purchasePriceText: castkaText(summary.cena),
      remainingText: castkaText(summary.zustatek),
      rows: freezeRows(rows)
    });
  }

  function formatMileage(records, monthly) {
    const rows = records.filter(record => record && typeof record === "object" &&
      typeof record.id === "string" && record.id && zaznamText(record.odkud) && zaznamText(record.kam)).map(record => {
      const date = platneDatum(record.datum);
      const from = zaznamText(record.odkud);
      const to = zaznamText(record.kam);
      const purpose = zaznamText(record.ucel);
      const distance = numberValue(record.km);
      const rate = numberValue(record.sazba);
      const edit = Object.freeze({
        datum: date,
        odkud: from,
        kam: to,
        ucel: purpose,
        km: distance,
        sazba: rate
      });
      return {
        id: record.id,
        title: `${from} to ${to}`,
        date,
        from,
        to,
        purpose,
        distance,
        rate,
        dateLabel: datumText(record.datum, "datum"),
        distanceText: distance === null ? "" : `${cisloText(distance)} km`,
        edit
      };
    });
    return Object.freeze({
      costThisMonthText: castkaText(monthly.naklad),
      rows: freezeRows(rows)
    });
  }

  function formatTasks(records) {
    return records.filter(record => record && typeof record === "object" &&
      typeof record.id === "string" && record.id && zaznamText(record.text)).map(record => {
      const text = zaznamText(record.text);
      const priority = numberValue(record.priorita);
      const deadline = platneDatum(record.deadline);
      const jobId = idValue(record.zakazka);
      const clientId = idValue(record.klient);
      const ownerId = idValue(record.kdo);
      const edit = Object.freeze({
        text,
        priorita: priority,
        deadline,
        zakazka: jobId,
        klient: clientId
      });
      return {
        id: record.id,
        title: text,
        priority,
        priorityLabel: TASK_PRIORITY_LABELS[priority] || "",
        deadline,
        dueLabel: datumText(record.deadline, "zbyva"),
        jobId,
        jobLabel: jobLabel(jobId),
        clientId,
        clientLabel: linkedLabel(clientId, "jmenoKlienta"),
        ownerId,
        ownerLabel: linkedLabel(ownerId, "jmenoCloveka"),
        edit
      };
    });
  }

  function outflowItems(outflow) {
    const operationsAmount = soucetHodnot([outflow.naklady, outflow.predplatne, outflow.smlouvy]);
    const taxAmount = soucetHodnot([outflow.dan, outflow.dph]);
    const detailAmount = (label, value) => {
      const amount = numberValue(value);
      return amount !== null && amount > 0 ? `${label} ${castkaText(amount)}` : "";
    };
    const operationDetail = [
      detailAmount("Costs", outflow.naklady),
      detailAmount("Subscriptions", outflow.predplatne),
      detailAmount("Contracts", outflow.smlouvy)
    ].filter(Boolean).join(" · ");
    const taxDetail = [
      detailAmount("Income tax", outflow.dan),
      detailAmount("VAT", outflow.dph)
    ].filter(Boolean).join(" · ");
    return [
      { id: "operations", label: "Operations", amount: operationsAmount, detail: operationDetail },
      { id: "personal", label: "Personal draw", amount: outflow.odber, detail: "" },
      { id: "tax", label: "Tax", amount: taxAmount, detail: taxDetail }
    ].map(item => ({ ...item, amount: numberValue(item.amount) }))
      .filter(item => item.amount !== null && item.amount > 0)
      .map(item => ({
        id: item.id,
        label: item.label,
        valueText: castkaText(item.amount),
        detail: item.detail
      }));
  }

  function cti() {
    if (!prihlasen() || !apiReady()) return null;
    const zazemi = Etalon.zazemi;
    const ukoly = Etalon.ukoly;
    try {
      const contractRecords = zazemi.smlouvy();
      const endingRecords = zazemi.smlouvyKonci();
      const monthlyContracts = zazemi.smlouvyMesicne();
      const assetRecords = zazemi.majetek();
      const assetSummary = zazemi.majetekSouhrn();
      const tripRecords = zazemi.cesty();
      const monthlyMileage = zazemi.cestyMesic();
      const taskRecords = ukoly.seznam();
      const outflow = D.odtok();
      if (!Array.isArray(contractRecords) || !Array.isArray(endingRecords) ||
          !Array.isArray(assetRecords) || !assetSummary || typeof assetSummary !== "object" ||
          !Array.isArray(tripRecords) || !monthlyMileage || typeof monthlyMileage !== "object" ||
          !Array.isArray(taskRecords) || !outflow || typeof outflow !== "object") return null;

      const operations = Object.freeze({
        contracts: freezeRows(formatContracts(contractRecords)),
        contractsEnding: freezeRows(formatEndingContracts(endingRecords)),
        monthlyContractsText: castkaText(monthlyContracts),
        assets: formatAssets(assetRecords, assetSummary, zazemi),
        mileage: formatMileage(tripRecords, monthlyMileage),
        tasks: freezeRows(formatTasks(taskRecords)),
        outflow: Object.freeze({
          totalText: numberValue(outflow.celkem) > 0 ? castkaText(outflow.celkem) : "",
          items: freezeRows(outflowItems(outflow))
        })
      });
      return Object.freeze({
        route: "provoz",
        summary: Object.freeze([]),
        operations
      });
    } catch {
      return null;
    }
  }

  function guarded(ownerName, methodName) {
    return (...args) => {
      if (!prihlasen()) return null;
      const owner = Etalon?.[ownerName];
      if (typeof owner?.[methodName] !== "function") return null;
      try {
        return owner[methodName](...args);
      } catch {
        return null;
      }
    };
  }

  function upravUkol(id, text, priority, deadline, vazba) {
    if (!prihlasen()) return null;
    const owner = Etalon?.ukoly;
    if (typeof owner?.uprav !== "function") return null;
    try {
      return vazba === undefined
        ? owner.uprav(id, text, priority, deadline)
        : owner.uprav(id, text, priority, deadline, vazba);
    } catch {
      return null;
    }
  }

  return Object.freeze({
    cti,
    pridejSmlouvu: guarded("zazemi", "pridejSmlouvu"),
    upravSmlouvu: guarded("zazemi", "upravSmlouvu"),
    smazSmlouvu: guarded("zazemi", "smazSmlouvu"),
    pridejMajetek: guarded("zazemi", "pridejMajetek"),
    upravMajetek: guarded("zazemi", "upravMajetek"),
    smazMajetek: guarded("zazemi", "smazMajetek"),
    pridejCestu: guarded("zazemi", "pridejCestu"),
    upravCestu: guarded("zazemi", "upravCestu"),
    smazCestu: guarded("zazemi", "smazCestu"),
    pridejUkol: guarded("ukoly", "pridej"),
    upravUkol,
    splnUkol: guarded("ukoly", "spln"),
    smazUkol: guarded("ukoly", "smaz")
  });
}
