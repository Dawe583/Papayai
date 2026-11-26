// D110 priprava - morning brief kompozice 1:1 s src/data/brief.js buildMorningBrief.
// Pouziva ji iOS widget/klient pro lokalni oznameni; serverova varianta digestu
// z digest-core.mjs (overdue faktury) je zvlastni, protoze zije jen na serveru.
import Foundation

/// Jedna polozka attention feedu tak, jak ji dodava store.
public struct BriefItem: Sendable, Equatable {
    public var id: String
    public var title: String
    public var detail: String
    public var severity: String
    public var route: String

    public init(id: String = "", title: String = "", detail: String = "", severity: String = "low", route: String = "") {
        self.id = id
        self.title = title
        self.detail = detail
        self.severity = severity
        self.route = route
    }
}

public struct MorningBrief: Sendable, Equatable {
    public var count: Int
    public var high: Int
    public var title: String
    public var body: String
    public var items: [BriefItem]
}

func safeSeverity(_ value: String) -> String {
    value == "high" || value == "medium" ? value : "low"
}

func safeLimit(_ value: Int?) -> Int {
    if let v = value, (1...10).contains(v) { return v }
    return 3
}

/// buildMorningBrief() z brief.js: titulek podle poctu urgentnich,
/// body s max `limit` polozkami, prazdny feed = "No open items for today."
public func buildMorningBrief(feed: [BriefItem], limit: Int? = nil) -> MorningBrief {
    let clean = feed.map { item in
        BriefItem(
            id: item.id,
            title: item.title.isEmpty ? "Untitled" : item.title,
            detail: item.detail,
            severity: safeSeverity(item.severity),
            route: item.route
        )
    }
    let lim = safeLimit(limit)
    let high = clean.filter { $0.severity == "high" }.count
    let title = high > 0
        ? "Papayai: \(high) urgent \(high == 1 ? "item" : "items")"
        : "Papayai morning brief"
    let lines = clean.prefix(lim).map { item in
        item.detail.isEmpty ? "- \(item.title)" : "- \(item.title) (\(item.detail))"
    }
    let body: String
    if clean.isEmpty {
        body = "No open items for today."
    } else {
        body = "\(clean.count) open items.\n" + lines.joined(separator: "\n")
    }
    return MorningBrief(
        count: clean.count,
        high: high,
        title: title,
        body: body,
        items: Array(clean.prefix(lim))
    )
}

/// nextBriefAt() z brief.js: uz ivany cas se presune na dalsi den.
public func nextBriefAt(now: Date = Date(), hour: Int = 8, minute: Int = 0) -> Date {
    let h = (0...23).contains(hour) ? hour : 8
    let m = (0...59).contains(minute) ? minute : 0
    var calendar = Calendar.current
    var comps = calendar.dateComponents([.year, .month, .day], from: now)
    comps.hour = h
    comps.minute = m
    comps.second = 0
    var target = calendar.date(from: comps) ?? now
    if target <= now {
        target = calendar.date(byAdding: .day, value: 1, to: target) ?? target
    }
    return target
}
