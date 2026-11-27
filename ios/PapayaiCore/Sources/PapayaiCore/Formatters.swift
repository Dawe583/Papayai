// D110 - formatovaci helpery 1:1 s format.js (D87). Vystup je vzdy text pro UI,
// neplatny vstup "Not recorded" - nikdy NaN ani nekonecno.
import Foundation

public let NOT_RECORDED = "Not recorded"

/* Penize pres NumberFormatter en-US currency, maximumFractionDigits 0.
   Apple formatter produkuje identicky vystup jako Intl (overeno NBSP v AttentionFeed). */
public func money(_ value: Double?, currency: String = "CZK") -> String {
    guard let n = value, n.isFinite else { return NOT_RECORDED }
    let formatter = NumberFormatter()
    formatter.numberStyle = .currency
    formatter.currencyCode = currency
    formatter.locale = Locale(identifier: "en-US")
    formatter.maximumFractionDigits = 0
    return formatter.string(from: NSNumber(value: n)) ?? String(n)
}

/* Zkraceni velkych cisel: 1200 -> 1.2k, 3400000 -> 3.4M.
   Zaokrouhleni na 1000 jednotek posouva o stupen vys. */
public func compact(_ value: Double?) -> String {
    guard let n = value, n.isFinite else { return NOT_RECORDED }
    let abs = Swift.abs(n)
    let steps: [(Double, String)] = [(1e9, "B"), (1e6, "M"), (1e3, "k")]
    for (index, step) in steps.enumerated() {
        let (limit, suffix) = step
        if abs >= limit {
            let scaled = (n / limit * 10).rounded() / 10
            if index > 0 && Swift.abs(scaled) >= 1000 {
                return "\(formatCompactNumber(scaled / 1000))\(steps[index - 1].1)"
            }
            return "\(formatCompactNumber(scaled))\(suffix)"
        }
    }
    return formatCompactNumber(n)
}

/* Cislo bez trailing .0 - JS Number toString semantika: 1.0 -> "1", 1.5 -> "1.5". */
private func formatCompactNumber(_ n: Double) -> String {
    if n == n.rounded() && Swift.abs(n) < 1e15 {
        return String(Int(n))
    }
    var s = String(n)
    if s.hasSuffix(".0") { s = String(s.dropLast(2)) }
    return s
}

/* Kalendarni den parsing: RRRR-MM-DD je lokalni den, ne pulnoc v UTC. */
private func parseDateLocal(_ iso: String?) -> Date? {
    guard let iso else { return nil }
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone.current
    if iso.range(of: #"^\d{4}-\d{2}-\d{2}$"#, options: .regularExpression) != nil {
        let parts = iso.split(separator: "-").compactMap { Int($0) }
        if parts.count == 3 {
            var comps = DateComponents()
            comps.year = parts[0]
            comps.month = parts[1]
            comps.day = parts[2]
            return calendar.date(from: comps)
        }
    }
    let iso8601 = ISO8601DateFormatter()
    iso8601.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let date = iso8601.date(from: iso) { return date }
    iso8601.formatOptions = [.withInternetDateTime]
    return iso8601.date(from: iso)
}

/* Kratke datum en-US: Nov 19, 2026. */
public func dateLabel(_ iso: String?) -> String {
    guard let date = parseDateLocal(iso) else { return NOT_RECORDED }
    let formatter = DateFormatter()
    formatter.locale = Locale(identifier: "en-US")
    formatter.dateFormat = "MMM d, yyyy"
    return formatter.string(from: date)
}

public func percent(_ value: Double?, digits: Int = 0) -> String {
    guard let n = value, n.isFinite else { return NOT_RECORDED }
    return String(format: "%.\(digits)f%%", n)
}

/* Dnes a vcera podle kalendarnich dnu v lokalnim pasme, jinak kratke datum. */
public func relativeDay(_ iso: String?, referenceDate: Date = Date()) -> String {
    guard let date = parseDateLocal(iso) else { return NOT_RECORDED }
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone.current
    let today = calendar.startOfDay(for: referenceDate)
    let thatDay = calendar.startOfDay(for: date)
    let diff = calendar.dateComponents([.day], from: thatDay, to: today).day ?? Int.max
    if diff == 0 { return "Today" }
    if diff == 1 { return "Yesterday" }
    return dateLabel(iso)
}

public func signed(_ value: Double?) -> String {
    guard let n = value, n.isFinite else { return NOT_RECORDED }
    let prefix = n > 0 ? "+" : ""
    return prefix + formatCompactNumber(n)
}

private func abbreviate(_ value: Double?) -> String? {
    guard let n = value, n.isFinite else { return nil }
    let abs = Swift.abs(n)
    let steps: [(Double, String)] = [(1e12, "T"), (1e9, "B"), (1e6, "M"), (1e3, "K")]
    for (index, step) in steps.enumerated() {
        let (limit, suffix) = step
        if abs >= limit {
            let scaled = (n / limit * 10).rounded() / 10
            if index > 0 && Swift.abs(scaled) >= 1000 {
                return formatCompactNumber(scaled / 1000) + steps[index - 1].1
            }
            return formatCompactNumber(scaled) + suffix
        }
    }
    return formatCompactNumber(n)
}

/* Cena s prizpusobivym poctem desetin: <1 na 4, <100 na 2, jinak cele. */
public func formatPrice(_ value: Double?) -> String {
    guard let n = value, n.isFinite else { return NOT_RECORDED }
    let abs = Swift.abs(n)
    let digits = abs < 1 ? 4 : abs < 100 ? 2 : 0
    return "$" + String(format: "%.\(digits)f", n)
}

public func formatMarketCap(_ value: Double?) -> String {
    guard let out = abbreviate(value) else { return NOT_RECORDED }
    return out
}

public func formatVolume(_ value: Double?) -> String {
    guard let out = abbreviate(value) else { return NOT_RECORDED }
    return "$" + out
}

public func formatPercent(_ value: Double?, digits: Int = 2) -> String {
    guard let n = value, n.isFinite else { return NOT_RECORDED }
    let prefix = n > 0 ? "+" : ""
    return prefix + String(format: "%.\(digits)f%%", n)
}

public func formatSupply(_ value: Double?, symbol: String?) -> String {
    guard let out = abbreviate(value) else { return NOT_RECORDED }
    if let symbol, !symbol.isEmpty { return out + " " + symbol }
    return out
}
