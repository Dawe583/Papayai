// D110 priprava - Whoop-style metriky 1:1 s src/data/metrics.js (D87).
// focus/strain/runway scoring; null (nil) kdyz neni z ceho pocitat, nikdy nula z cizich dat.
import Foundation

public struct MetricsPayment: Sendable {
    public var castka: Double
    public var mena: String?
    public var kurzCzk: Double?
    public var kurzDatum: String?
    public var typ: String?
    public var date: String?
    public var smazano: Bool

    public init(castka: Double, mena: String? = nil, kurzCzk: Double? = nil,
                kurzDatum: String? = nil, typ: String? = nil, date: String? = nil, smazano: Bool = false) {
        self.castka = castka; self.mena = mena; self.kurzCzk = kurzCzk; self.kurzDatum = kurzDatum
        self.typ = typ; self.date = date; self.smazano = smazano
    }
}

public struct MetricsJob: Sendable {
    public var faze: Int?
    public var hotovo: Bool
    public var smazano: Bool
    public init(faze: Int? = nil, hotovo: Bool = false, smazano: Bool = false) {
        self.faze = faze; self.hotovo = hotovo; self.smazano = smazano
    }
}

public struct MetricsDeadline: Sendable {
    public var hotovo: Bool
    public var smazano: Bool
    public init(hotovo: Bool = false, smazano: Bool = false) {
        self.hotovo = hotovo; self.smazano = smazano
    }
}

/// penizniTok 1:1: balance global, income/expense jen aktualni mesic (mesic predan deterministicky).
func penizniTok(_ payments: [MetricsPayment], currentMonth: String) -> (balance: Double, income: Double, expense: Double) {
    var balance = 0.0
    var income = 0.0
    var expense = 0.0
    for p in payments where !p.smazano {
        guard let converted = amountInCzk(castka: p.castka, mena: p.mena, kurzCzk: p.kurzCzk, kurzDatum: p.kurzDatum) else { continue }
        let n = abs(converted)
        // jeVydaj: explicitni typ, jinak znamenko
        let typText = (p.typ ?? "").lowercased()
        let vydaj: Bool
        if ["expense", "out", "vydaj", "naklad", "debit"].contains(typText) {
            vydaj = true
        } else if ["income", "in", "prijem", "credit"].contains(typText) {
            vydaj = false
        } else {
            vydaj = p.castka < 0
        }
        balance += vydaj ? -n : n
        let monthKey = String((p.date ?? "").prefix(7))
        if monthKey == currentMonth {
            if vydaj { expense += n } else { income += n }
        }
    }
    return (balance, income, expense)
}

/// focusScore 1:1: podil dokoncenych (faze >= 5 nebo hotovo) na vsech zivych. Nil bez zaznamu.
public func focusScore(jobs: [MetricsJob], deadlines: [MetricsDeadline]) -> Int? {
    let liveJobs = jobs.filter { !$0.smazano }
    let liveDeadlines = deadlines.filter { !$0.smazano }
    let universe = liveJobs.count + liveDeadlines.count
    guard universe > 0 else { return nil }
    let doneJobs = liveJobs.filter { ($0.faze ?? 0) >= 5 || $0.hotovo }.count
    let doneTasks = liveDeadlines.filter { $0.hotovo }.count
    return Int((100.0 * Double(doneJobs + doneTasks) / Double(universe)).rounded())
}

/// strainScore 1:1: podil vydaju na mesicnim toku. Nil bez toku.
public func strainScore(payments: [MetricsPayment], currentMonth: String) -> Int? {
    let (_, income, expense) = penizniTok(payments, currentMonth: currentMonth)
    let total = income + expense
    guard total > 0 else { return nil }
    return Int((100.0 * expense / total).rounded())
}

/// runwayScore 1:1: mesice pokryti na ring 0-100 (12 mesicu plny). Nil bez vypalu/zustatku.
public func runwayScore(payments: [MetricsPayment], currentMonth: String) -> Int? {
    let (balance, _, burn) = penizniTok(payments, currentMonth: currentMonth)
    guard burn > 0, balance > 0 else { return nil }
    let months = balance / burn
    return min(100, Int((months / 12.0 * 100.0).rounded()))
}

public struct MetricBand: Sendable {
    public var hint: String
    public var color: String
}

func focusBand(_ value: Int?) -> MetricBand {
    guard let value else { return MetricBand(hint: "No data", color: "var(--track)") }
    if value >= 67 { return MetricBand(hint: "Most work delivered", color: "var(--accent-lime)") }
    if value >= 34 { return MetricBand(hint: "Work in progress", color: "var(--warning)") }
    return MetricBand(hint: "Pipeline loading", color: "var(--danger)")
}

func strainBand(_ value: Int?) -> MetricBand {
    guard let value else { return MetricBand(hint: "No data", color: "var(--track)") }
    if value >= 67 { return MetricBand(hint: "Heavy outflow", color: "var(--danger)") }
    if value >= 34 { return MetricBand(hint: "Steady load", color: "var(--accent-violet)") }
    return MetricBand(hint: "Light load", color: "var(--accent-cyan)")
}

func runwayBand(_ value: Int?) -> MetricBand {
    guard let value else { return MetricBand(hint: "No data", color: "var(--track)") }
    if value >= 50 { return MetricBand(hint: "Runway healthy", color: "var(--accent-lime)") }
    if value >= 25 { return MetricBand(hint: "Runway watch", color: "var(--warning)") }
    return MetricBand(hint: "Runway short", color: "var(--danger)")
}

public struct MetricResult: Sendable {
    public var value: Int?
    public var label: String
    public var hint: String
    public var color: String
}

/// deriveMetrics 1:1: tri ringy pro ScoreHero.
public func deriveMetrics(jobs: [MetricsJob], deadlines: [MetricsDeadline],
                          payments: [MetricsPayment], currentMonth: String) -> (focus: MetricResult, strain: MetricResult, runway: MetricResult) {
    let focusValue = focusScore(jobs: jobs, deadlines: deadlines)
    let focusB = focusBand(focusValue)
    let strainValue = strainScore(payments: payments, currentMonth: currentMonth)
    let strainB = strainBand(strainValue)
    let runwayValue = runwayScore(payments: payments, currentMonth: currentMonth)
    let runwayB = runwayBand(runwayValue)
    return (
        MetricResult(value: focusValue, label: "Focus", hint: focusB.hint, color: focusB.color),
        MetricResult(value: strainValue, label: "Strain", hint: strainB.hint, color: strainB.color),
        MetricResult(value: runwayValue, label: "Runway", hint: runwayB.hint, color: runwayB.color)
    )
}
