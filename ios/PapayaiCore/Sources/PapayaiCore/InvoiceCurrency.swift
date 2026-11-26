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
