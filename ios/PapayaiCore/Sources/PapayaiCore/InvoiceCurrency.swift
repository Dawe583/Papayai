// D110 priprava - multi-currency FX logika 1:1 s src/data/invoiceCurrency.js (D109).
// Zachova dolozeny kurz k datu faktury; nezamenuje chybejici kurz za nulu.
import Foundation

public let SUPPORTED_CURRENCIES: Set<String> = ["CZK", "EUR", "USD"]

/// normalizeInvoiceCurrency(): neznama/prazdna mena pada na CZK.
public func normalizeInvoiceCurrency(_ value: String?) -> String {
    let code = (value ?? "CZK").trimmingCharacters(in: .whitespaces).uppercased()
    return SUPPORTED_CURRENCIES.contains(code) ? code : "CZK"
}

func validFxDate(_ value: String) -> Bool { jeDatum(value) }

/// lockInvoiceFx() z invoiceCurrency.js: vysledek nil pri nevalidni castce/kurzu/datach;
/// pro CZK musi byt kurz presne 1 jinak nil.
public struct LockedFx: Sendable, Equatable {
    public var mena: String
    public var kurzDatum: String
    public var kurzProDatum: String
    public var kurzCzk: Double
    public var castkaCzk: Double
}

public func lockInvoiceFx(castka: Double, mena: String, rate: Double, date: String, forDate: String?) -> LockedFx? {
    let currency = mena.trimmingCharacters(in: .whitespaces).uppercased()
    guard SUPPORTED_CURRENCIES.contains(currency) else { return nil }
    // JS: quote.forDate || quote.date - prazdny string je falsy a fallbackne.
    let forD = (forDate != nil && !forDate!.isEmpty) ? forDate! : date
    guard castka.isFinite, castka > 0, rate.isFinite, rate > 0,
          validFxDate(date), validFxDate(forD) else { return nil }
    if currency == "CZK" && rate != 1 { return nil }
    // JS: Math.round((amount * rate + Number.EPSILON) * 100) / 100
    // Double.ulpOfOne je presny ekvivalent Number.EPSILON.
    let rounded = ((castka * rate + Double.ulpOfOne) * 100).rounded() / 100
    guard rounded.isFinite else { return nil }
    return LockedFx(mena: currency, kurzDatum: date, kurzProDatum: forD, kurzCzk: rate, castkaCzk: rounded)
}

/// amountInCzk() z invoiceCurrency.js: nil kdyz chybi validni kurz - nikdy nula.
/// Zachovava znaminko (refundy).
public func amountInCzk(castka: Double?, mena: String?, kurzCzk: Double?, kurzDatum: String?) -> Double? {
    guard let raw = castka, raw.isFinite else { return nil }
    if let m = mena, !m.trimmingCharacters(in: .whitespaces).isEmpty,
       !SUPPORTED_CURRENCIES.contains(m.trimmingCharacters(in: .whitespaces).uppercased()) {
        return nil
    }
    let currency = normalizeInvoiceCurrency(mena)
    if currency == "CZK" { return raw }
    guard let rate = kurzCzk, rate.isFinite, rate > 0,
          let date = kurzDatum, validFxDate(date) else { return nil }
    let converted = ((abs(raw) * rate + Double.ulpOfOne) * 100).rounded() / 100
    guard converted.isFinite else { return nil }
    return (raw < 0 ? -1 : 1) * converted
}

/* jeZaplacenaFaktura 1:1 s webem: stav paid/zaplaceno vyhrava, unpaid prohrava,
   jinak zaplaceno/paidAt rozhoduje. Radek je netypovy slovnik. */
public func jeZaplacenaFakturaJson(_ row: [String: JSONValue]) -> Bool {
    let stav = (row["stav"]?.asString ?? row["status"]?.asString ?? "").lowercased()
    if ["paid", "zaplaceno"].contains(stav) { return true }
    if stav == "unpaid" { return false }
    let zaplaceno = row["zaplaceno"]?.asString ?? row["paidAt"]?.asString ?? row["data"]?.asObject?["zaplaceno"]?.asString ?? ""
    return !zaplaceno.isEmpty
}

/* outstandingInvoiceInCzk 1:1 s invoiceCurrency.js: hruba castka faktury minus
   propojene platby. Propojeni pres data.faktura=id, fallback cislo=cislo.
   Stejnomerna platba nasobi sazbou faktury, cross-currency pres amountInCzk. */
public func outstandingInvoiceInCzkJson(invoice: [String: JSONValue], payments: [[String: JSONValue]]) -> Double? {
    let invCastka = invoice["castka"]?.asNumber ?? invoice["amount"]?.asNumber
    let invData = invoice["data"]?.asObject ?? [:]
    let invMena = invoice["mena"]?.asString ?? invData["mena"]?.asString
    let invKurz = invoice["kurzCzk"]?.asNumber ?? invData["kurzCzk"]?.asNumber
    let invKurzDatum = invoice["kurzDatum"]?.asString ?? invData["kurzDatum"]?.asString
    guard let gross = amountInCzk(castka: invCastka, mena: invMena, kurzCzk: invKurz, kurzDatum: invKurzDatum) else { return nil }
    if gross <= 0 { return gross }

    let invoiceId = invoice["id"]?.asString ?? ""
    let invoiceNumber = invoice["cislo"]?.asString ?? ""
    let invoiceCurrency = normalizeInvoiceCurrency(invMena)
    let invoiceRate = invKurz ?? 0

    var linked = 0.0
    for payment in payments {
        if payment["smazano"]?.asBool == true { continue }
        let paymentData = payment["data"]?.asObject ?? [:]
        let fakturaRef = paymentData["faktura"]?.asString ?? ""
        let matches: Bool
        if !fakturaRef.isEmpty {
            matches = !invoiceId.isEmpty && fakturaRef == invoiceId
        } else {
            matches = !invoiceNumber.isEmpty && (payment["cislo"]?.asString ?? "") == invoiceNumber
        }
        if !matches { continue }

        let paymentCurrency = normalizeInvoiceCurrency(paymentData["mena"]?.asString ?? payment["mena"]?.asString)
        let rawAmount = payment["castka"]?.asNumber ?? payment["amount"]?.asNumber ?? 0
        let amount = abs(rawAmount)
        if paymentCurrency == invoiceCurrency {
            let rate = invoiceCurrency == "CZK" ? 1.0 : invoiceRate
            if rate.isFinite && rate > 0 {
                linked += amount * rate
            }
        } else {
            let pKurz = payment["kurzCzk"]?.asNumber ?? paymentData["kurzCzk"]?.asNumber
            let pDatum = payment["kurzDatum"]?.asString ?? paymentData["kurzDatum"]?.asString
            if let converted = amountInCzk(castka: rawAmount, mena: paymentData["mena"]?.asString ?? payment["mena"]?.asString, kurzCzk: pKurz, kurzDatum: pDatum) {
                linked += abs(converted)
            }
        }
    }
    let remaining = gross - min(gross, linked) + Double.ulpOfOne
    return max(0, (remaining * 100).rounded() / 100)
}
