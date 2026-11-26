// D110 priprava - attention feed 1:1 s src/data/scenarios.js buildAttentionFeed.
// Sestavi serazeny seznam akcnich upozorneni ze zivych dat: prosla deadliny,
// faktury po splatnosti, sliby, krypto alerty. Jadro morning brief obsahu.
import Foundation

public struct AttentionInputRow: Sendable {
    public var id: String?
    public var smazano: Bool
    public var fields: [String: String]     // textove hodnoty (text, nazev, cislo, komu, stav, splatnost, deadline, termin...)
    public var numbers: [String: Double]    // castka, target, triggeredPrice...
    public var flags: [String: Bool]        // hotovo, triggered, splneno...

    public init(id: String? = nil, smazano: Bool = false,
                fields: [String: String] = [:], numbers: [String: Double] = [:], flags: [String: Bool] = [:]) {
        self.id = id; self.smazano = smazano; self.fields = fields; self.numbers = numbers; self.flags = flags
    }
}

public struct AttentionItem: Sendable {
    public var id: String
    public var type: String
    public var severity: String   // high|medium (low nevznikne z feedu)
    public var title: String
    public var detail: String
    public var date: String
    public var daysOverdue: Int
    public var route: String
}

/// pole() z scenarios.js: prvni neprazdny klic vyhrava.
func poleValue(_ row: AttentionInputRow, _ keys: [String]) -> String {
    for key in keys {
        if let v = row.fields[key], !v.isEmpty { return v }
    }
    return ""
}

func parseUtcDateComponents(_ ymd: String) -> (y: Int, m: Int, d: Int)? {
    let sliced = String(ymd.prefix(10))
    guard let match = try? NSRegularExpression(pattern: #"^(\d{4})-(\d{2})-(\d{2})$"#)
        .firstMatch(in: sliced, range: NSRange(sliced.startIndex..., in: sliced)),
          match.numberOfRanges == 4,
          let ry = Range(match.range(at: 1), in: sliced),
          let rm = Range(match.range(at: 2), in: sliced),
          let rd = Range(match.range(at: 3), in: sliced) else { return nil }
    return (Int(sliced[ry]) ?? 0, Int(sliced[rm]) ?? 0, Int(sliced[rd]) ?? 0)
}

func utcTimestamp(y: Int, m: Int, d: Int) -> Double? {
    var comps = DateComponents()
    comps.year = y; comps.month = m; comps.day = d
    comps.timeZone = TimeZone(identifier: "UTC")
    guard let date = Calendar(identifier: .gregorian).date(from: comps) else { return nil }
    // validita jako JS: datum musi existovat (feb 30 pretek do brezna zamitnout)
    guard date.timeIntervalSince1970 >= 0 || y < 1970 else { return nil }
    var roundtrip = DateComponents()
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone(identifier: "UTC")!
    roundtrip = cal.dateComponents([.year, .month, .day], from: date)
    if roundtrip.year != y || roundtrip.month != m || roundtrip.day != d { return nil }
    return date.timeIntervalSince1970
}

/// diffCalendarDays(from, to): cele kalendarni dny v UTC.
func diffCalendarDays(_ from: String, _ to: String) -> Int? {
    guard let fc = parseUtcDateComponents(from), let tc = parseUtcDateComponents(to),
          let fts = utcTimestamp(y: fc.y, m: fc.m, d: fc.d),
          let tts = utcTimestamp(y: tc.y, m: tc.m, d: tc.d) else { return nil }
    return Int(((tts - fts) / 86400).rounded())
}

func isPaidInvoice(_ row: AttentionInputRow) -> Bool {
    let status = poleValue(row, ["stav", "status"]).lowercased()
    if status == "paid" || status == "zaplaceno" || status == "zaplacena" { return true }
    if status == "unpaid" || status == "nezaplaceno" || status == "nezaplacena" { return false }
    return !poleValue(row, ["zaplaceno", "paidAt"]).isEmpty
}

func dueDateOf(_ row: AttentionInputRow) -> String {
    String(poleValue(row, ["splatnost", "dueDate", "due"]).prefix(10))
}

/// money() z format.js: Intl en-US CZK bez desetinnych mist = "CZK 25,000".
func moneyText(_ amount: Double) -> String {
    let formatter = NumberFormatter()
    formatter.numberStyle = .currency
    formatter.currencyCode = "CZK"
    formatter.locale = Locale(identifier: "en-US")
    formatter.maximumFractionDigits = 0
    if let rendered = formatter.string(from: NSNumber(value: amount)) {
        return rendered
    }
    return String(amount)
}

/// buildAttentionFeed 1:1. Input sekce: deadlines/invoices/promises/marketAlerts.
public func buildAttentionFeed(deadlines: [AttentionInputRow], invoices: [AttentionInputRow],
                               promises: [AttentionInputRow], marketAlerts: [AttentionInputRow],
                               today: String) -> [AttentionItem] {
    let todayStr = String(today.prefix(10))
    var items: [AttentionItem] = []

    // 1. prosle terminy a terminy dnes
    for d in deadlines where !d.smazano && !(d.flags["hotovo"] ?? false) {
        let due = String(poleValue(d, ["deadline", "termin"]).prefix(10))
        guard !due.isEmpty, parseUtcDateComponents(due) != nil,
              let daysOverdue = diffCalendarDays(due, todayStr), daysOverdue >= 0 else { continue }
        let titleRaw = poleValue(d, ["text", "nazev", "title", "ukol"]).trimmingCharacters(in: .whitespaces)
        let title = titleRaw.isEmpty ? "Untitled deadline" : titleRaw
        let id = "deadline-" + (d.id ?? title + due)
        if daysOverdue > 0 {
            items.append(AttentionItem(
                id: id, type: "deadline_overdue", severity: "high", title: title,
                detail: "\(daysOverdue)d overdue (due \(due))", date: due, daysOverdue: daysOverdue, route: "tasks"))
        } else {
            items.append(AttentionItem(
                id: id, type: "deadline_today", severity: "medium", title: title,
                detail: "Due today", date: due, daysOverdue: 0, route: "tasks"))
        }
    }

    // 2. faktury po splatnosti
    for inv in invoices where !inv.smazano && !isPaidInvoice(inv) {
        let due = dueDateOf(inv)
        guard !due.isEmpty, parseUtcDateComponents(due) != nil,
              let daysOverdue = diffCalendarDays(due, todayStr), daysOverdue > 0 else { continue }
        let cislo = poleValue(inv, ["cislo", "number"]).trimmingCharacters(in: .whitespaces)
        let popis = poleValue(inv, ["popis", "description"])
        let titlePart = !cislo.isEmpty ? cislo : (!popis.isEmpty ? popis : "Overdue invoice")
        let amt = abs(inv.numbers["castka"] ?? inv.numbers["amount"] ?? 0)
        items.append(AttentionItem(
            id: "invoice-" + (inv.id ?? titlePart + due),
            type: "invoice_overdue", severity: "high", title: "Invoice \(titlePart)",
            detail: "\(daysOverdue)d overdue - \(moneyText(amt))", date: due, daysOverdue: daysOverdue, route: "cash"))
    }

    // 3. otevrene sliby po terminu
    for p in promises where !p.smazano && (p.flags["splneno"] ?? false) == false && poleValue(p, ["splneno"]).isEmpty {
        let due = String(poleValue(p, ["termin", "deadline"]).prefix(10))
        guard !due.isEmpty, parseUtcDateComponents(due) != nil,
              let daysOverdue = diffCalendarDays(due, todayStr), daysOverdue > 0 else { continue }
        let titleRaw = poleValue(p, ["text", "nazev"]).trimmingCharacters(in: .whitespaces)
        let title = titleRaw.isEmpty ? "Open promise" : titleRaw
        let who = poleValue(p, ["komu"]).trimmingCharacters(in: .whitespaces)
        items.append(AttentionItem(
            id: "promise-" + (p.id ?? title + due),
            type: "promise_overdue", severity: daysOverdue >= 7 ? "high" : "medium", title: title,
            detail: (who.isEmpty ? "" : "To \(who) - ") + "\(daysOverdue)d overdue",
            date: due, daysOverdue: daysOverdue, route: "tasks"))
    }

    // 4. aktivovane krypto alerty
    for alert in marketAlerts where alert.flags["triggered"] ?? false {
        let symbol = poleValue(alert, ["symbol", "coinId"]).uppercased()
        let sym = symbol.isEmpty ? "CRYPTO" : symbol
        let dir = poleValue(alert, ["direction"]) == "below" ? "below" : "above"
        let target = alert.numbers["target"].map { "$\($0.truncatingRemainder(dividingBy: 1) == 0 ? String(Int($0)) : String($0))" } ?? ""
        let hit = alert.numbers["triggeredPrice"].map { " (hit $\($0.truncatingRemainder(dividingBy: 1) == 0 ? String(Int($0)) : String($0)))" } ?? ""
        let date = String(poleValue(alert, ["triggeredAt", "created"]).prefix(10))
        items.append(AttentionItem(
            id: "alert-" + (alert.id ?? sym + dir + target),
            type: "market_alert", severity: "medium", title: "\(sym) alert triggered",
            detail: "Price \(dir) \(target)\(hit)", date: date, daysOverdue: 0, route: "watchlist"))
    }

    // sort 1:1: severity rank, daysOverdue desc, date asc, title
    items.sort { a, b in
        let rankA = a.severity == "high" ? 0 : 1
        let rankB = b.severity == "high" ? 0 : 1
        if rankA != rankB { return rankA < rankB }
        if a.daysOverdue != b.daysOverdue { return a.daysOverdue > b.daysOverdue }
        if a.date != b.date { return a.date < b.date }
        return a.title < b.title
    }
    return items
}

/// computeAttentionCount 1:1 s idb.js: jen overdue deadlines + overdue unpaid invoices.
public func computeAttentionCount(deadlines: [AttentionInputRow], invoices: [AttentionInputRow], today: String) -> Int {
    let todayStr = String(today.prefix(10))
    guard parseUtcDateComponents(todayStr) != nil else { return 0 }
    var count = 0
    for d in deadlines where !d.smazano && !(d.flags["hotovo"] ?? false) {
        let due = String(poleValue(d, ["deadline"]).prefix(10))
        guard !due.isEmpty, parseUtcDateComponents(due) != nil, let diff = diffCalendarDays(due, todayStr), diff > 0 else { continue }
        count += 1
    }
    for inv in invoices where !inv.smazano {
        let status = poleValue(inv, ["stav", "status"]).lowercased()
        guard status == "unpaid" || status == "nezaplaceno" else { continue }
        let due = String(poleValue(inv, ["splatnost", "dueDate"]).prefix(10))
        guard !due.isEmpty, parseUtcDateComponents(due) != nil, let diff = diffCalendarDays(due, todayStr), diff > 0 else { continue }
        count += 1
    }
    return count
}
