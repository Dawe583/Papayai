// D110 - testy net worth 1:1 s networth.js.
import Foundation
@testable import PapayaiCore

func runNetWorthTests() -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0

    func check(_ condition: Bool, _ label: String) {
        if condition { passes += 1 } else { failures += 1; print("  FAIL: " + label) }
    }

    // -- computeCashBalance -----------------------------------------------------
    do {
        let payments: [[String: JSONValue]] = [
            ["castka": .number(1000), "data": .object(["typ": .string("income")])],
            ["castka": .number(400), "data": .object(["typ": .string("out")])],
            ["castka": .number(100), "smazano": .bool(true), "data": .object(["typ": .string("income")])],
        ]
        check(computeCashBalance(payments: payments) == 600, "cash balance income minus expense bez smazanych")
    }
    do {
        /* nep revoditelna mena (USD bez kurzu) se preskoci */
        let payments: [[String: JSONValue]] = [
            ["castka": .number(100), "data": .object(["typ": .string("income"), "mena": .string("USD")])],
        ]
        check(computeCashBalance(payments: payments) == 0, "neprevoditelna mena se preskoci")
    }

    // -- computeUnifiedNetWorth -----------------------------------------------------
    do {
        let invoices: [[String: JSONValue]] = [
            ["id": .string("inv1"), "castka": .number(10000), "stav": .string("unpaid"), "mena": .string("CZK")],
            ["id": .string("inv2"), "castka": .number(5000), "stav": .string("paid"), "mena": .string("CZK")],
        ]
        let result = computeUnifiedNetWorth(
            cashBalance: 2000,
            invoices: invoices,
            payments: [],
            portfolioHoldings: [PortfolioHoldingInput(coinId: "bitcoin", symbol: "btc", amount: 0.5)],
            marketCoins: [MarketCoinInput(id: "bitcoin", symbol: "btc", czk: 2_000_000)],
            usdToCzk: nil
        )
        check(result.cash == 2000, "cash passthrough")
        check(result.openReceivables == 10000, "unpaid faktura pocita, paid ne")
        check(result.unpaidInvoiceCount == 1, "unpaid count")
        check(result.cryptoValueCzk == 1_000_000, "crypto value pres coin id")
        check(result.totalNetWorth == 2000 + 10000 + 1_000_000, "total soucet")
        check(result.pricedHoldingsCount == 1 && result.unpricedHoldingsCount == 0, "priced counts")
    }
    do {
        /* castecne zaplacena faktura: 10000 - 3000 platba = 7000 outstanding */
        let invoices: [[String: JSONValue]] = [
            ["id": .string("inv1"), "castka": .number(10000), "stav": .string("unpaid"), "mena": .string("CZK")],
        ]
        let payments: [[String: JSONValue]] = [
            ["castka": .number(3000), "data": .object(["faktura": .string("inv1")])],
        ]
        let result = computeUnifiedNetWorth(
            cashBalance: 0, invoices: invoices, payments: payments,
            portfolioHoldings: [], marketCoins: [], usdToCzk: nil
        )
        check(result.openReceivables == 7000, "outstanding po castecne platbe")
    }
    do {
        /* neoceneny holding: pocita se do unpriced, ne do value */
        let result = computeUnifiedNetWorth(
            cashBalance: 0, invoices: [], payments: [],
            portfolioHoldings: [PortfolioHoldingInput(coinId: "unknown-coin", amount: 5)],
            marketCoins: [], usdToCzk: nil
        )
        check(result.cryptoValueCzk == 0 && result.unpricedHoldingsCount == 1, "unpriced holding")
    }
    do {
        /* USD cena * kurz fallback */
        let result = computeUnifiedNetWorth(
            cashBalance: 0, invoices: [], payments: [],
            portfolioHoldings: [PortfolioHoldingInput(coinId: "bitcoin", amount: 1)],
            marketCoins: [MarketCoinInput(id: "bitcoin", usd: 50_000)],
            usdToCzk: 25
        )
        check(result.cryptoValueCzk == 1_250_000, "usd krat kurz fallback")
    }
    do {
        /* segments pct: soucet pozitivnich podilu 100 */
        let result = computeUnifiedNetWorth(
            cashBalance: 1000, invoices: [], payments: [],
            portfolioHoldings: [PortfolioHoldingInput(coinId: "bitcoin", amount: 1)],
            marketCoins: [MarketCoinInput(id: "bitcoin", czk: 1000)],
            usdToCzk: nil
        )
        let totalPct = result.segments.reduce(0.0) { $0 + $1.pct }
        check(abs(totalPct - 100) < 0.01, "segments pct souctem 100")
    }

    // -- computeMonthlyCashSeries -----------------------------------------------------
    do {
        let ref = ISO8601DateFormatter()
        ref.formatOptions = [.withInternetDateTime]
        let now = ref.date(from: "2026-06-15T12:00:00Z")!
        let payments: [[String: JSONValue]] = [
            ["castka": .number(1000), "zaplaceno": .string("2026-06-05"), "data": .object(["typ": .string("income")])],
            ["castka": .number(300), "zaplaceno": .string("2026-06-10"), "data": .object(["typ": .string("out")])],
            ["castka": .number(2000), "zaplaceno": .string("2026-04-20"), "data": .object(["typ": .string("income")])],
        ]
        let series = computeMonthlyCashSeries(payments: payments, months: 3, referenceDate: now)
        check(series.count == 3, "serie 3 mesice")
        let june = series.last
        check(june?.month == "2026-06" && june?.label == "Jun", "june je posledni")
        check(june?.inflow == 1000 && june?.outflow == 300, "june inflow/outflow")
        check(june?.net == 700, "june net")
        let april = series.first
        check(april?.month == "2026-04" && april?.inflow == 2000, "april prvni")
        check(june?.cumulative == 2700, "kumulativni soucet pres mesice")
    }
    do {
        /* platby mimo casove okno se nezapocitaji */
        let ref = ISO8601DateFormatter()
        ref.formatOptions = [.withInternetDateTime]
        let now = ref.date(from: "2026-06-15T12:00:00Z")!
        let payments: [[String: JSONValue]] = [
            ["castka": .number(9999), "zaplaceno": .string("2020-01-01"), "data": .object(["typ": .string("income")])],
        ]
        let series = computeMonthlyCashSeries(payments: payments, months: 6, referenceDate: now)
        check(series.allSatisfy { $0.inflow == 0 }, "stare platby mimo okno")
    }

    return (passes, failures)
}
