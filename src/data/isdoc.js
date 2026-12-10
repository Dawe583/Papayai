/* D110 B4 - ISDOC 6.0.2 export faktur (cesky de-facto standard elektronicke
   fakturace). Scope: tuzemske faktury neplatce DPH i platce s 0/21% sazbou
   podle evidence, jednoladkove doklady (Papayai faktura = castka + popis).
   FX faktury exportuji zamcenou castkaCzk, kdyz existuje; jinak nominal je
   povazovan za CZK. Viceladkove doklady a zalohove rozpisy zatim mimo scope. */

const NS = "http://isdoc.cz/namespace/2013";

function esc(value) {
  return String(value === null || value === undefined ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function amount2(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return "0.00";
  return num.toFixed(2);
}

function text(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function date10(value) {
  const s = text(value);
  return s.slice(0, 10);
}

/* Rozpad adresy company profilu "Ulice 1, 120 00 Praha" na strukturu.
   Format je volny - parsovani je best-effort, cele jde do street/city. */
function parseAddress(address) {
  const raw = text(address);
  if (!raw) return { street: "", city: "", zip: "" };
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const zipMatch = /(\d{3})\s*(\d{2})/.exec(last);
  return {
    street: parts.length > 1 ? parts.slice(0, -1).join(", ") : raw,
    city: zipMatch ? last.replace(zipMatch[0], "").trim() : last || raw,
    zip: zipMatch ? zipMatch[1] + " " + zipMatch[2] : "",
  };
}

function partyXml(role, { name, ico, dic, address }) {
  const addr = parseAddress(address);
  const addrLines = [];
  if (addr.street) addrLines.push("            <StreetName>" + esc(addr.street) + "</StreetName>");
  if (addr.city) addrLines.push("            <CityName>" + esc(addr.city) + "</CityName>");
  if (addr.zip) addrLines.push("            <PostalZone>" + esc(addr.zip) + "</PostalZone>");
  addrLines.push('            <Country><IdentificationCode>CZ</IdentificationCode></Country>');
  const taxScheme = text(dic)
    ? "\n          <PartyTaxScheme>\n            <CompanyID>" + esc(dic) + "</CompanyID>\n            <TaxScheme>VAT</TaxScheme>\n          </PartyTaxScheme>"
    : "";
  return (
    "    <" + role + ">\n" +
    "      <Party>\n" +
    (text(ico)
      ? "        <PartyIdentification>\n          <ID>" + esc(ico) + "</ID>\n        </PartyIdentification>\n"
      : "") +
    "        <PartyName>\n          <Name>" + esc(name) + "</Name>\n        </PartyName>\n" +
    "        <PostalAddress>\n" +
    addrLines.join("\n") + "\n" +
    "        </PostalAddress>" + taxScheme + "\n" +
    "      </Party>\n" +
    "    </" + role + ">"
  );
}

/* Variabilni symbol z cisla faktury: jen cislice, max 10. */
function variableSymbol(cislo) {
  const digits = String(cislo || "").replace(/\D/g, "");
  return digits.slice(-10) || "0";
}

/* CZK castka faktury: FX faktura se zamcenym kurzem pouzije castkaCzk. */
export function invoiceAmountCzk(invoice) {
  const data = invoice && invoice.data;
  /* Zaporne castky jsou legitimni - dobropisy. Zero check je az ve validaci,
     tady projde jakakoli konecna nenulova hodnota se znamenkem. */
  if (data && typeof data.castkaCzk === "number" && Number.isFinite(data.castkaCzk) && data.castkaCzk !== 0) {
    return Math.round(data.castkaCzk * 100) / 100;
  }
  const n = Number(invoice && invoice.castka);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
}

/* ISDOC XML jedne faktury.
   invoice: lokalni radek; profile: company profile (dodavatel);
   buyer: { name, ico, dic, address } klienta nebo null.
   Vraci { ok, xml, error } - chybejici povinne minimum = error, ne tiche
   XML, ktere by ucetni system odmitl. */
export function buildIsdocInvoice(invoice, profile = {}, buyer = null) {
  if (!invoice || typeof invoice !== "object") return { ok: false, error: "Invoice is missing." };
  const cislo = text(invoice.cislo);
  if (!cislo) return { ok: false, error: "Invoice has no number - assign one before ISDOC export." };
  const vystaveno = date10(invoice.vystaveno);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(vystaveno)) {
    return { ok: false, error: "Invoice issue date is missing." };
  }
  const amount = invoiceAmountCzk(invoice);
  /* ISDOC zapornou fakturu povoluje - cesky dobropis se exportuje jako
     faktura se zapornymi castkami (Money/Pohoda konvence). Nulova castka
     je porad nesmyslny doklad. */
  if (!Number.isFinite(amount) || amount === 0) return { ok: false, error: "Invoice amount is zero or missing - ISDOC needs a non-zero amount." };

  const splatnost = date10(invoice.splatnost) || vystaveno;
  let popis = text((invoice.data && invoice.data.popis) || invoice.popis) || "Invoice " + cislo;
  /* Dobropis: reference na puvodni fakturu v popisu, aby ji ucetni system
     i clovek spojil - ISDOC basic nema strukturovane pole pro vazbu. */
  const creditFor = text((invoice.data && invoice.data.creditNoteFor) || invoice.creditNoteFor);
  if (amount < 0 && creditFor && !popis.includes(creditFor)) {
    popis = "Credit note for " + creditFor + " - " + popis;
  }
  const vatPayer = Boolean(profile && profile.vatPayer);
  /* Neplatce: 0% vsude. Platce: Papayai zatim neeviduje sazby na fakturach,
     proto exportujeme 21% jen kdyz to profil explicitne rika pres
     data.dphSazba - jinak bezpecne 0 a do poznamky upozorneni. */
  const vatRate = vatPayer && invoice.data && Number(invoice.data.dphSazba) > 0 ? Number(invoice.data.dphSazba) : 0;
  const taxable = vatRate > 0 ? Math.round((amount / (1 + vatRate / 100)) * 100) / 100 : amount;
  const taxAmount = Math.round((amount - taxable) * 100) / 100;

  const supplierName = text(profile && (profile.companyName || profile.ownerName));
  if (!supplierName) return { ok: false, error: "Company profile is missing a name - set it in Settings first." };

  const buyerXml = buyer && text(buyer.name)
    ? partyXml("AccountingCustomerParty", buyer)
    : "    <AccountingCustomerParty>\n      <Party>\n        <PartyName>\n          <Name>Unnamed customer</Name>\n        </PartyName>\n      </Party>\n    </AccountingCustomerParty>";

  const iban = text(profile && profile.iban);
  const unitQty = invoice.data && Number(invoice.data.hours) > 0 ? Number(invoice.data.hours) : 1;
  const unitCode = invoice.data && Number(invoice.data.hours) > 0 ? "HUR" : "NAR";
  const unitPrice = Math.round((taxable / unitQty) * 100) / 100;

  const xml =
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<Invoice xmlns="' + NS + '" version="6.0.2">\n' +
    "  <DocumentType>1</DocumentType>\n" +
    "  <ID>" + esc(cislo) + "</ID>\n" +
    "  <IssueDate>" + esc(vystaveno) + "</IssueDate>\n" +
    "  <TaxPointDate>" + esc(vystaveno) + "</TaxPointDate>\n" +
    "  <VATApplicable>" + (vatRate > 0 ? "true" : "false") + "</VATApplicable>\n" +
    "  <ElectronicPossibilityAgreementReference>0</ElectronicPossibilityAgreementReference>\n" +
    partyXml("AccountingSupplierParty", {
      name: supplierName,
      ico: profile.ico,
      dic: profile.dic,
      address: profile.address,
    }) + "\n" +
    buyerXml + "\n" +
    "  <InvoiceLines>\n" +
    "    <InvoiceLine>\n" +
    "      <ID>1</ID>\n" +
    '      <InvoicedQuantity unitCode="' + unitCode + '">' + unitQty + "</InvoicedQuantity>\n" +
    "      <LineExtensionAmount>" + amount2(taxable) + "</LineExtensionAmount>\n" +
    "      <LineExtensionAmountTaxInclusive>" + amount2(amount) + "</LineExtensionAmountTaxInclusive>\n" +
    "      <LineExtensionTaxAmount>" + amount2(taxAmount) + "</LineExtensionTaxAmount>\n" +
    "      <UnitPrice>" + amount2(unitPrice) + "</UnitPrice>\n" +
    "      <UnitPriceTaxInclusive>" + amount2(unitQty > 0 ? Math.round((amount / unitQty) * 100) / 100 : amount) + "</UnitPriceTaxInclusive>\n" +
    "      <ClassifiedTaxCategory>\n" +
    "        <VATApplicable>" + (vatRate > 0 ? "true" : "false") + "</VATApplicable>\n" +
    "        <PercentInvoiced>" + amount2(vatRate) + "</PercentInvoiced>\n" +
    "      </ClassifiedTaxCategory>\n" +
    "      <Item>\n        <Description>" + esc(popis) + "</Description>\n      </Item>\n" +
    "    </InvoiceLine>\n" +
    "  </InvoiceLines>\n" +
    "  <TaxTotal>\n" +
    "    <TaxSubTotal>\n" +
    "      <TaxableAmount>" + amount2(taxable) + "</TaxableAmount>\n" +
    "      <TaxAmount>" + amount2(taxAmount) + "</TaxAmount>\n" +
    "      <TaxInclusiveAmount>" + amount2(amount) + "</TaxInclusiveAmount>\n" +
    "      <AlreadyClaimedTaxableAmount>0</AlreadyClaimedTaxableAmount>\n" +
    "      <AlreadyClaimedTaxAmount>0</AlreadyClaimedTaxAmount>\n" +
    "      <AlreadyClaimedTaxInclusiveAmount>0</AlreadyClaimedTaxInclusiveAmount>\n" +
    "      <DifferenceTaxableAmount>" + amount2(taxable) + "</DifferenceTaxableAmount>\n" +
    "      <DifferenceTaxAmount>" + amount2(taxAmount) + "</DifferenceTaxAmount>\n" +
    "      <DifferenceTaxInclusiveAmount>" + amount2(amount) + "</DifferenceTaxInclusiveAmount>\n" +
    "      <TaxCategory>\n        <Percent>" + amount2(vatRate) + "</Percent>\n      </TaxCategory>\n" +
    "    </TaxSubTotal>\n" +
    "    <TaxAmount>" + amount2(taxAmount) + "</TaxAmount>\n" +
    "  </TaxTotal>\n" +
    "  <LegalMonetaryTotal>\n" +
    "    <TaxExclusiveAmount>" + amount2(taxable) + "</TaxExclusiveAmount>\n" +
    "    <TaxInclusiveAmount>" + amount2(amount) + "</TaxInclusiveAmount>\n" +
    "    <AlreadyClaimedTaxExclusiveAmount>0</AlreadyClaimedTaxExclusiveAmount>\n" +
    "    <AlreadyClaimedTaxInclusiveAmount>0</AlreadyClaimedTaxInclusiveAmount>\n" +
    "    <DifferenceTaxExclusiveAmount>" + amount2(taxable) + "</DifferenceTaxExclusiveAmount>\n" +
    "    <DifferenceTaxInclusiveAmount>" + amount2(amount) + "</DifferenceTaxInclusiveAmount>\n" +
    "    <PayableRoundingAmount>0</PayableRoundingAmount>\n" +
    "    <PaidDepositsAmount>0</PaidDepositsAmount>\n" +
    "    <PayableAmount>" + amount2(amount) + "</PayableAmount>\n" +
    "  </LegalMonetaryTotal>\n" +
    "  <PaymentMeans>\n" +
    "    <Payment>\n" +
    "      <PaidAmount>0</PaidAmount>\n" +
    "      <PaymentMeansCode>42</PaymentMeansCode>\n" +
    "      <Details>\n" +
    "        <PaymentDueDate>" + esc(splatnost) + "</PaymentDueDate>\n" +
    (iban ? "        <ID>" + esc(iban) + "</ID>\n" : "") +
    "        <VariableSymbol>" + esc(variableSymbol(cislo)) + "</VariableSymbol>\n" +
    "      </Details>\n" +
    "    </Payment>\n" +
    "  </PaymentMeans>\n" +
    "</Invoice>\n";
  return { ok: true, xml };
}
