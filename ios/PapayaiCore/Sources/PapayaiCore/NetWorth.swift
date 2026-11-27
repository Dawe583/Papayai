// D110 - unified net worth a mesicni cashflow 1:1 s networth.js (D101).
// Vsechna cisla jen ze skutecnych dat, zadne vymyslene hodnoty.
import Foundation

private let SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

private func jsonPole(_ row: [String: JSONValue], _ keys: [String]) -> JSONValue? {
    for key in keys {
        if let value = row[key], !value.isNullish { return value }
    }
    return nil
}

private func jsonCastka(_ row: [String: JSONValue]) -> Double {
    jsonPole(row, ["amount", "castka"])?.asNumber ?? 0
}

private func jsonDatum(_ row: [String: JSONValue]) -> String {
    guard let raw = jsonPole(row, ["date", "datum", "zaplaceno", "vystaveno", "paidAt"])?.asString else { return "" }
    return String(raw.prefix(10))
}

private func amountCzkJson(_ row: [String: JSONValue]) -> Double? {
    let data = row["data"]?.asObject ?? [:]
    return amountInCzk(
        castka: row["castka"]?.asNumber ?? row["amount"]?.asNumber,
        mena: row["mena"]?.asString ?? data["mena"]?.asString,
        kurzCzk: row["kurzCzk"]?.asNumber ?? data["kurzCzk"]?.asNumber,
        kurzDatum: row["kurzDatum"]?.asString ?? data["kurzDatum"]?.asString
    )
}

/* jeVydaj 1:1: explicitni typy vyhravaji, jinak znamenko castky. */
private func jeVydajJson(_ row: [String: JSONValue]) -> Bool {
    let dataTyp = row["data"]?.asObject?["typ"]?.asString
    let raw = (jsonPole(row, ["type", "typ", "kind", "druh"])?.asString ?? dataTyp ?? "").lowercased()
    if ["expense", "out", "vydaj", "naklad", "debit"].contains(raw) { return true }
    if ["income", "in", "prijem", "credit"].contains(raw) { return false }
    return jsonCastka(row) < 0
}

/* Hotovostni bilance: income minus expense, smazane a nep revoditelne radky preskocene. */
public func computeCashBalance(payments: [[String: JSONValue]]) -> Double {
    var balance = 0.0
    for p in payments {
        if p["smazano"]?.asBool == true { continue }
        guard let converted = amountCzkJson(p) else { continue }
        let n = abs(converted)
        if !n.isFinite || n == 0 { continue }
        balance += jeVydajJson(p) ? -n : n
    }
    return balance
}

public struct NetWorthSegment: Sendable, Equatable {
    public let key: String
    public let label: String
    public let amount: Double
    public let pct: Double
    public let color: String
}

public struct NetWorthResult: Sendable, Equatable {
    public let cash: Double
    public let openReceivables: Double
    public let cryptoValueCzk: Double
    public let totalNetWorth: Double
    public let segments: [NetWorthSegment]
    public let unpaidInvoiceCount: Int
    public let holdingsCount: Int
    public let pricedHoldingsCount: Int
    public let unpricedHoldingsCount: Int
}

public struct MarketCoinInput: Sendable {
    public let id: String?
    public let symbol: String?
    public let czk: Double?
    public let usd: Double?
    public init(id: String? = nil, symbol: String? = nil, czk: Double? = nil, usd: Double? = nil) {
        self.id = id
        self.symbol = symbol
        self.czk = czk
        self.usd = usd
    }
}

public struct PortfolioHoldingInput: Sendable {
    public let coinId: String?
    public let symbol: String?
    public let amount: Double
    public init(coinId: String? = nil, symbol: String? = nil, amount: Double) {
        self.coinId = coinId
        self.symbol = symbol
        self.amount = amount
    }
}

/* Ceny v CZK per coinId/symbol: preferuje primou CZK cenu, jinak USD * kurz. */
private func buildCzkPriceMaps(marketCoins: [MarketCoinInput], usdToCzk: Double?) -> (byId: [String: Double], bySymbol: [String: Double]) {
    var byId: [String: Double] = [:]
    var bySymbol: [String: Double] = [:]
    let validFx = (usdToCzk ?? 0) > 0 && (usdToCzk ?? 0).isFinite

    for coin in marketCoins {
        var czkPrice: Double? = nil
        if let rawCzk = coin.czk, rawCzk.isFinite && rawCzk >= 0 {
            czkPrice = rawCzk
        } else if validFx, let rawUsd = coin.usd, rawUsd.isFinite && rawUsd >= 0 {
            czkPrice = rawUsd * (usdToCzk ?? 0)
        }
        guard let price = czkPrice else { continue }
        if let id = coin.id, !id.isEmpty {
            let key = id.lowercased()
            if byId[key] == nil { byId[key] = price }
        }
        if let symbol = coin.symbol, !symbol.isEmpty {
            let key = symbol.lowercased()
            if bySymbol[key] == nil { bySymbol[key] = price }
        }
    }
    return (byId, bySymbol)
}

/* Sjednoceny net worth: hotovost + neuhrazene faktury + krypto portfolio v CZK. */
public func computeUnifiedNetWorth(
    cashBalance: Double,
    invoices: [[String: JSONValue]],
    payments: [[String: JSONValue]],
    portfolioHoldings: [PortfolioHoldingInput],
    marketCoins: [MarketCoinInput],
    usdToCzk: Double?
) -> NetWorthResult {
    let cash = cashBalance.isFinite ? cashBalance : 0

    var openReceivables = 0.0
    var unpaidInvoiceCount = 0
    for inv in invoices {
        if inv["smazano"]?.asBool == true { continue }
        if jeZaplacenaFakturaJson(inv) { continue }
        unpaidInvoiceCount += 1
        if let converted = outstandingInvoiceInCzkJson(invoice: inv, payments: payments), converted.isFinite, converted > 0 {
            openReceivables += converted
        }
    }

    let (byId, bySymbol) = buildCzkPriceMaps(marketCoins: marketCoins, usdToCzk: usdToCzk)
    var cryptoValueCzk = 0.0
    var holdingsCount = 0
    var pricedHoldingsCount = 0
    var unpricedHoldingsCount = 0

    for holding in portfolioHoldings {
        if !holding.amount.isFinite || holding.amount <= 0 { continue }
        holdingsCount += 1
        var priceCzk: Double? = nil
        if let coinId = holding.coinId, !coinId.isEmpty {
            priceCzk = byId[coinId.lowercased()]
        }
        if priceCzk == nil, let symbol = holding.symbol, !symbol.isEmpty {
            priceCzk = bySymbol[symbol.lowercased()]
        }
        if let price = priceCzk {
            cryptoValueCzk += holding.amount * price
            pricedHoldingsCount += 1
        } else {
            unpricedHoldingsCount += 1
        }
    }

    let totalNetWorth = cash + openReceivables + cryptoValueCzk
    let posCash = max(0, cash)
    let posRec = max(0, openReceivables)
    let posCrypto = max(0, cryptoValueCzk)
    let positiveTotal = posCash + posRec + posCrypto
    let pctOf: (Double) -> Double = { positiveTotal > 0 ? ($0 / positiveTotal) * 100 : 0 }

    return NetWorthResult(
        cash: cash,
        openReceivables: openReceivables,
        cryptoValueCzk: cryptoValueCzk,
        totalNetWorth: totalNetWorth,
        segments: [
            NetWorthSegment(key: "cash", label: "Cash", amount: cash, pct: pctOf(posCash), color: "var(--accent)"),
            NetWorthSegment(key: "receivables", label: "Receivables", amount: openReceivables, pct: pctOf(posRec), color: "var(--accent-2)"),
            NetWorthSegment(key: "crypto", label: "Crypto", amount: cryptoValueCzk, pct: pctOf(posCrypto), color: "var(--accent-violet)"),
        ],
        unpaidInvoiceCount: unpaidInvoiceCount,
        holdingsCount: holdingsCount,
        pricedHoldingsCount: pricedHoldingsCount,
        unpricedHoldingsCount: unpricedHoldingsCount
    )
}

public struct MonthlyCashEntry: Sendable, Equatable {
    public let month: String
    public let label: String
    public var inflow: Double
    public var outflow: Double
    public var net: Double
    public var cumulative: Double
}

/* Mesicni cashflow serie za poslednich N mesicu (max 36). Reference je UTC
   kalendarny mesic - web pouziva lokalni, ale mesicni granularity se lisi
   jen o hodiny, ne o mesice. */
public func computeMonthlyCashSeries(payments: [[String: JSONValue]], months: Int = 6, referenceDate: Date = Date()) -> [MonthlyCashEntry] {
    let count = months >= 1 ? min(36, months) : 6

    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    let refComponents = calendar.dateComponents([.year, .month], from: referenceDate)

    var series: [MonthlyCashEntry] = []
    var byMonth: [String: Int] = [:]
    for i in stride(from: count - 1, through: 0, by: -1) {
        var comps = DateComponents()
        comps.year = refComponents.year
        comps.month = refComponents.month
        comps.day = 1
        guard let baseDate = calendar.date(from: comps),
              let shifted = calendar.date(byAdding: .month, value: -i, to: baseDate) else { continue }
        let sc = calendar.dateComponents([.year, .month], from: shifted)
        let monthKey = String(format: "%04d-%02d", sc.year ?? 0, sc.month ?? 0)
        let label = SHORT_MONTHS[(sc.month ?? 1) - 1]
        byMonth[monthKey] = series.count
        series.append(MonthlyCashEntry(month: monthKey, label: label, inflow: 0, outflow: 0, net: 0, cumulative: 0))
    }

    for p in payments {
        if p["smazano"]?.asBool == true { continue }
        let mKey = String(jsonDatum(p).prefix(7))
        guard let idx = byMonth[mKey] else { continue }
        guard let converted = amountCzkJson(p) else { continue }
        let amt = abs(converted)
        if !amt.isFinite || amt == 0 { continue }
        if jeVydajJson(p) {
            series[idx].outflow += amt
        } else {
            series[idx].inflow += amt
        }
    }

    var running = 0.0
    for i in series.indices {
        series[i].net = series[i].inflow - series[i].outflow
        running += series[i].net
        series[i].cumulative = running
    }
    return series
}
