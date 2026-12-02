/* Onboarding checklist pro prazdny workspace: ciste funkce nad store.data.
   Kroky: prvni klient, prvni zakazka, prvni faktura, prvni income platba.
   Komentare cesky bez diakritiky, pouze ASCII. */

function seznam(arr) {
  return Array.isArray(arr) ? arr : [];
}

function aktivni(arr) {
  return seznam(arr).filter((row) => row && !row.smazano);
}

/* onboardingProgress(data, options)
   data: objekt workspace dat (data.clients, data.jobs, data.invoices, data.payments)
   options: { dismissed: boolean, profile: object } - dismissed true = uzivatel
   zavrel kartu; profile je company profile z localStorage (cte ho view,
   modul zustava cisty). Vlna 30 R5#8: krok company-profile je blokujici
   pro QR platbu i PDF fakturu (bez ICO/IBAN nejde vystavit kompletni
   fakturu), proto stoji v checklistu hned po prvnim klientovi.
   Vraci kroky, completedCount, totalCount, percentDone, nextStep, isVisible. */
export function onboardingProgress(data, options = {}) {
  const zdroj = data && typeof data === "object" ? data : {};
  const clients = aktivni(zdroj.clients);
  const jobs = aktivni(zdroj.jobs);
  const invoices = aktivni(zdroj.invoices);
  const payments = aktivni(zdroj.payments);
  /* Kompletni profil pro vystaveni faktury: ICO + IBAN jsou povinne na
     ceske fakture/QR platbe, nazev dodavatele doporuceny. DIČ povinne jen
     pro platce DPH - neni blokujici pro neplatce. */
  const profil = options && typeof options.profile === "object" && options.profile ? options.profile : {};
  const profilHotovy =
    String(profil.ico || "").trim() !== "" &&
    String(profil.iban || "").trim() !== "" &&
    (String(profil.companyName || "").trim() !== "" || String(profil.ownerName || "").trim() !== "");

  /* Platba se pocita pouze jako income: vydaj neni dukaz hotoveho obchodu. */
  const incomeCount = payments.filter(
    (row) => String(row.druh || "") === "income"
  ).length;

  const steps = [
    {
      id: "client",
      label: "Create your first client",
      done: clients.length > 0,
      count: clients.length,
    },
    {
      id: "company-profile",
      label: "Fill in company profile (ICO + IBAN)",
      done: profilHotovy,
      count: profilHotovy ? 1 : 0,
    },
    {
      id: "job",
      label: "Create your first job",
      done: jobs.length > 0,
      count: jobs.length,
    },
    {
      id: "invoice",
      label: "Create your first invoice",
      done: invoices.length > 0,
      count: invoices.length,
    },
    {
      id: "payment",
      label: "Record your first income payment",
      done: incomeCount > 0,
      count: incomeCount,
    },
  ];

  const totalCount = steps.length;
  const completedCount = steps.filter((step) => step.done).length;
  const percentDone = totalCount === 0
    ? 0
    : Math.round((completedCount / totalCount) * 100);
  const nextStep = steps.find((step) => !step.done) || null;
  const dismissed = options && options.dismissed === true;

  return {
    steps,
    completedCount,
    totalCount,
    percentDone,
    nextStep,
    dismissed,
    /* Karta je viditelna jen kdyz neni hotovo na 100% a uzivatel ji nezavrel. */
    isVisible: !dismissed && percentDone < 100,
  };
}
