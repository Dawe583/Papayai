// D110 priprava - 13-week cash forecast 1:1 s src/data/cashForecast.js (E4).
// Oddelene menove lanes: zadny FX prevod, chybejici opening balance = nil.
import Foundation

public let FORECAST_WEEKS = 13
private let DAYS_PER_WEEK = 7

func isCalendarDateForecast(_ value: String) -> Bool {
    guard let comps = parseUtcDateComponents(value) else { return false }
    return utcTimestamp(y: comps.y, m: comps.m, d: comps.d) != nil
}

func dateOnlyForecast(_ value: String?) -> String? {
    guard let value = value else { return nil }
    let sliced = String(value.prefix(10))
    return isCalendarDateForecast(sliced) ? sliced : nil
}

func addDays(_ date: String, _ days: Int) -> String {
    let parts = date.split(separator: "-").map { Int($0) ?? 0 }
    var comps = DateComponents()
    comps.year = parts.count > 0 ? parts[0] : 0
    comps.month = parts.count > 1 ? parts[1] : 0
    comps.day = parts.count > 2 ? parts[2] : 0
    comps.timeZone = TimeZone(identifier: "UTC")
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(identifier: "UTC")!
    guard let base = cal.date(from: comps), let shifted = cal.date(byAdding: .day, value: days, to: base) else { return date }
    let out = cal.dateComponents([.year, .month, .day], from: shifted)
    return String(format: "%04d-%02d-%02d", out.year ?? 0, out.month ?? 0, out.day ?? 0)
}

func roundMoneyForecast(_ amount: Double) -> Double {
    ((amount + Double.ulpOfOne) * 100).rounded() / 100
}

func amountOrNullForecast(_ value: Double?) -> Double? {
    guard let value = value, value.isFinite else { return nil }
    return roundMoneyForecast(value)
}

func currencyOrNullForecast(_ value: String?) -> String? {
    let currency = (value ?? "").trimmingCharacters(in: .whitespaces).uppercased()
    return ["CZK", "EUR", "USD"].contains(currency) ? currency : nil
}

func dateIndexForecast(_ date: String, _ asOfDate: String) -> Int {
    guard let fc = parseUtcDateComponents(asOfDate), let tc = parseUtcDateComponents(date),
          let fts = utcTimestamp(y: fc.y, m: fc.m, d: fc.d),
          let tts = utcTimestamp(y: tc.y, m: tc.m, d: tc.d) else { return -1 }
    return Int((tts - fts) / 86400 / Double(DAYS_PER_WEEK))
}

/// advanceSubscriptionDate 1:1 s records.js: monthly +1 mesic, yearly +1 rok,
/// den clampnut na posledni den ciloveho mesice (Jan 31 -> Feb 28/29).
public func advanceSubscriptionDate(_ currentDate: String, cyklus: String = "monthly", fallbackToday: String) -> String {
    let base = isCalendarDateForecast(orez(currentDate)) ? orez(currentDate) : fallbackToday
    let parts = base.split(separator: "-").map { Int($0) ?? 0 }
    let year = parts.count > 0 ? parts[0] : 0
    let month = parts.count > 1 ? parts[1] : 0
    let day = parts.count > 2 ? parts[2] : 0
    let targetMonth = cyklus == "yearly" ? month : month + 1
    let targetYear = cyklus == "yearly" ? year + 1 : year
    // posledni den ciloveho mesice: month overflow normalizovat
    var normYear = targetYear
    var normMonth = targetMonth
    while normMonth > 12 { normMonth -= 12; normYear += 1 }
    while normMonth < 1 { normMonth += 12; normYear -= 1 }
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(identifier: "UTC")!
    var firstOfNext = DateComponents()
    firstOfNext.year = normMonth == 12 ? normYear + 1 : normYear
    firstOfNext.month = normMonth == 12 ? 1 : normMonth + 1
    firstOfNext.day = 1
    firstOfNext.timeZone = TimeZone(identifier: "UTC")
    guard let nextFirst = cal.date(from: firstOfNext),
          let lastDayDate = cal.date(byAdding: .day, value: -1, to: nextFirst) else { return base }
    let lastDay = cal.dateComponents([.day], from: lastDayDate).day ?? 28
    let clampedDay = min(day, lastDay)
    return String(format: "%04d-%02d-%02d", normYear, normMonth, clampedDay)
}

public struct ForecastInputRow: Sendable {
    public var id: String?
    public var smazano: Bool
    public var fields: [String: String]
    public var amounts: [String: Double]
    public init(id: String? = nil, smazano: Bool = false, fields: [String: String] = [:], amounts: [String: Double] = [:]) {
        self.id = id; self.smazano = smazano; self.fields = fields; self.amounts = amounts
    }
}

public struct ForecastItem: Sendable {
    public var id: String?
    public var date: String
    public var label: String
    public var amount: Double
    public var currency: String
    public var classification: String  // scheduled|estimate
    public var source: String          // invoice|subscription|assumption
}

public struct ForecastWeekTotal: Sendable {
    public var scheduled: Double
    public var estimate: Double
    public var netChange: Double
    public var balance: Double?
}

public struct ForecastWeek: Sendable {
    public var start: String
    public var end: String
    public var items: [ForecastItem]
    public var totals: [String: ForecastWeekTotal]
}

public struct ForecastWarning: Sendable {
    public var type: String
    public var id: String?
    public var currency: String?
}

public struct CashForecastResult: Sendable {
    public var asOfDate: String
    public var horizonEnd: String
    public var currencies: [String]
    public var openingBalances: [String: Double]
    public var weeks: [ForecastWeek]
    public var warnings: [ForecastWarning]
}

/// buildCashForecast 1:1 s cashForecast.js. Payments se pouziji jen pro warnings
/// (after-opening-balance, invalid-date); invoices jen unpaid v horizontu;
/// subscriptions expanduji occurrence do horizontu; estimates direction-gated.
public func buildCashForecast(asOfDate: String,
                              openingBalances: [String: Double?],
                              payments: [ForecastInputRow] = [],
                              invoices: [ForecastInputRow] = [],
                              subscriptions: [ForecastInputRow] = [],
                              estimates: [ForecastInputRow] = []) -> CashForecastResult {
    let horizonEnd = addDays(asOfDate, FORECAST_WEEKS * DAYS_PER_WEEK)
    var warnings: [ForecastWarning] = []
    var currencies = Set<String>()
    var opening: [String: Double] = [:]
    var weeks: [ForecastWeek] = (0..<FORECAST_WEEKS).map { index in
        ForecastWeek(start: addDays(asOfDate, index * DAYS_PER_WEEK),
                     end: addDays(asOfDate, (index + 1) * DAYS_PER_WEEK),
                     items: [], totals: [:])
    }

    for (rawCurrency, rawAmount) in openingBalances {
        guard let currency = currencyOrNullForecast(rawCurrency) else {
            warnings.append(ForecastWarning(type: "unsupported-currency", id: nil, currency: rawCurrency))
            continue
        }
        currencies.insert(currency)
        guard let rawAmount = rawAmount else { continue }
        guard let amount = amountOrNullForecast(rawAmount) else {
            warnings.append(ForecastWarning(type: "invalid-opening-balance", id: nil, currency: currency))
            continue
        }
        opening[currency] = amount
    }

    func addItem(_ item: ForecastItem) {
        let index = dateIndexForecast(item.date, asOfDate)
        if index < 0 || index >= FORECAST_WEEKS { return }
        currencies.insert(item.currency)
        weeks[index].items.append(item)
    }

    for payment in payments where !payment.smazano {
        let date = dateOnlyForecast(payment.fields["zaplaceno"] ?? payment.fields["date"] ?? payment.fields["datum"] ?? payment.fields["paidAt"])
        if date == nil {
            warnings.append(ForecastWarning(type: "payment-invalid-date", id: payment.id, currency: nil))
        } else if date! >= asOfDate {
            warnings.append(ForecastWarning(type: "payment-after-opening-balance", id: payment.id, currency: nil))
        }
    }

    for invoice in invoices where !invoice.smazano {
        // isUnpaidInvoice: paid/zaplaceno = false, unpaid/nezaplaceno = true, else !zaplaceno
        let status = (invoice.fields["status"] ?? invoice.fields["stav"] ?? "").lowercased()
        let isUnpaid: Bool
        if ["paid", "zaplaceno", "zaplacena"].contains(status) { isUnpaid = false }
        else if ["unpaid", "nezaplaceno", "nezaplacena"].contains(status) { isUnpaid = true }
        else { isUnpaid = (invoice.fields["zaplaceno"] ?? "").isEmpty }
        if !isUnpaid { continue }
        guard let date = dateOnlyForecast(invoice.fields["splatnost"] ?? invoice.fields["dueDate"] ?? invoice.fields["due"]) else {
            warnings.append(ForecastWarning(type: "invoice-missing-due-date", id: invoice.id, currency: nil))
            continue
        }
        if date < asOfDate {
            warnings.append(ForecastWarning(type: "overdue-invoice", id: invoice.id, currency: nil))
            continue
        }
        if date >= horizonEnd { continue }
        let amount = amountOrNullForecast(invoice.amounts["castka"])
        let currency = currencyOrNullForecast(invoice.fields["mena"] ?? invoice.fields["data.mena"] ?? "CZK")
        if amount == nil || amount == 0 {
            warnings.append(ForecastWarning(type: "invalid-invoice-amount", id: invoice.id, currency: currency))
            continue
        }
        guard let cur = currency else {
            warnings.append(ForecastWarning(type: "unsupported-currency", id: invoice.id, currency: invoice.fields["mena"] ?? invoice.fields["data.mena"]))
            continue
        }
        addItem(ForecastItem(
            id: invoice.id, date: date,
            label: invoice.fields["cislo"] ?? invoice.fields["popis"] ?? "Invoice",
            amount: abs(amount!), currency: cur, classification: "scheduled", source: "invoice"))
    }

    for subscription in subscriptions where !subscription.smazano {
        guard let date = dateOnlyForecast(subscription.fields["dalsi"]) else {
            warnings.append(ForecastWarning(type: "subscription-missing-date", id: subscription.id, currency: nil))
            continue
        }
        if date < asOfDate {
            warnings.append(ForecastWarning(type: "subscription-date-before-forecast", id: subscription.id, currency: nil))
            continue
        }
        let cycle = subscription.fields["cyklus"] ?? "monthly"
        if cycle != "monthly" && cycle != "yearly" {
            warnings.append(ForecastWarning(type: "subscription-invalid-cycle", id: subscription.id, currency: nil))
            continue
        }
        let amount = amountOrNullForecast(subscription.amounts["castka"])
        let currency = currencyOrNullForecast(subscription.fields["mena"] ?? "CZK")
        if amount == nil || amount == 0 {
            warnings.append(ForecastWarning(type: "invalid-subscription-amount", id: subscription.id, currency: currency))
            continue
        }
        guard let cur = currency else {
            warnings.append(ForecastWarning(type: "unsupported-currency", id: subscription.id, currency: subscription.fields["mena"]))
            continue
        }
        var occurrence = date
        while occurrence < horizonEnd {
            addItem(ForecastItem(
                id: subscription.id, date: occurrence,
                label: subscription.fields["nazev"] ?? "Subscription",
                amount: -abs(amount!), currency: cur, classification: "scheduled", source: "subscription"))
            occurrence = advanceSubscriptionDate(occurrence, cyklus: cycle, fallbackToday: asOfDate)
        }
    }

    for estimate in estimates where !estimate.smazano {
        let date = dateOnlyForecast(estimate.fields["date"])
        let currency = currencyOrNullForecast(estimate.fields["currency"])
        guard let validDate = date else {
            warnings.append(ForecastWarning(type: "estimate-invalid-date", id: estimate.id, currency: currency))
            continue
        }
        if validDate < asOfDate || validDate >= horizonEnd {
            warnings.append(ForecastWarning(type: "estimate-outside-horizon", id: estimate.id, currency: currency))
            continue
        }
        let amount = amountOrNullForecast(estimate.amounts["amount"])
        let direction = estimate.fields["direction"] ?? ""
        if amount == nil || amount! <= 0 || !["income", "expense"].contains(direction) {
            warnings.append(ForecastWarning(type: "invalid-estimate", id: estimate.id, currency: currency))
            continue
        }
        guard let cur = currency else {
            warnings.append(ForecastWarning(type: "unsupported-currency", id: estimate.id, currency: estimate.fields["currency"]))
            continue
        }
        addItem(ForecastItem(
            id: estimate.id, date: validDate,
            label: estimate.fields["label"] ?? "Estimate",
            amount: direction == "expense" ? -amount! : amount!,
            currency: cur, classification: "estimate", source: "assumption"))
    }

    let orderedCurrencies = currencies.sorted()
    for currency in orderedCurrencies where opening[currency] == nil {
        warnings.append(ForecastWarning(type: "missing-opening-balance", id: nil, currency: currency))
    }

    for i in weeks.indices {
        weeks[i].items.sort { a, b in
            if a.date != b.date { return a.date < b.date }
            if a.classification != b.classification { return a.classification < b.classification }
            return (a.id ?? "") < (b.id ?? "")
        }
    }

    var runningBalances: [String: Double?] = [:]
    for currency in orderedCurrencies {
        runningBalances[currency] = opening[currency]
    }
    for i in weeks.indices {
        for currency in orderedCurrencies {
            let scheduled = weeks[i].items
                .filter { $0.currency == currency && $0.classification == "scheduled" }
                .reduce(0.0) { $0 + ($1.amount * 100).rounded() } / 100
            let estimateSum = weeks[i].items
                .filter { $0.currency == currency && $0.classification == "estimate" }
                .reduce(0.0) { $0 + ($1.amount * 100).rounded() } / 100
            let netChange = roundMoneyForecast(scheduled + estimateSum)
            // JS: runningBalances[currency] === null (lane bez opening) => balance zustane null navzdy.
            // Pozor: slovnik lookup vraci Double?? - nil check by prosel i pro .some(nil).
            if let current = runningBalances[currency], let balance = current {
                let next = roundMoneyForecast(balance + netChange)
                runningBalances[currency] = next
                weeks[i].totals[currency] = ForecastWeekTotal(
                    scheduled: scheduled, estimate: estimateSum, netChange: netChange, balance: next)
            } else {
                weeks[i].totals[currency] = ForecastWeekTotal(
                    scheduled: scheduled, estimate: estimateSum, netChange: netChange, balance: nil)
            }
        }
    }

    return CashForecastResult(
        asOfDate: asOfDate, horizonEnd: horizonEnd, currencies: orderedCurrencies,
        openingBalances: opening, weeks: weeks, warnings: warnings)
}
