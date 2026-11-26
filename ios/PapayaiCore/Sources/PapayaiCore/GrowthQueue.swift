// D110 priprava - follow-up queue 1:1 s src/data/growth.js (E3).
// Bucket overdue/due/upcoming, sort date asc, type, id. Lead won/lost/li-import vypadava,
// proposals jen draft/sent.
import Foundation

public struct GrowthRow: Sendable {
    public var id: String?
    public var smazano: Bool
    public var stav: String?
    public var jmeno: String?
    public var firma: String?
    public var nazev: String?
    public var nextContactAt: String?
    public var sourceTable: String?

    public init(id: String? = nil, smazano: Bool = false, stav: String? = nil,
                jmeno: String? = nil, firma: String? = nil, nazev: String? = nil,
                nextContactAt: String? = nil, sourceTable: String? = nil) {
        self.id = id; self.smazano = smazano; self.stav = stav; self.jmeno = jmeno
        self.firma = firma; self.nazev = nazev; self.nextContactAt = nextContactAt
        self.sourceTable = sourceTable
    }
}

public struct FollowUpQueueItem: Sendable {
    public var type: String       // lead|proposal
    public var id: String
    public var date: String
    public var days: Int
    public var bucket: String     // overdue|due|upcoming
    public var title: String
}

/// daysUntilDate 1:1: cele kalendarni dny v UTC, nil pro neplatne datum.
public func daysUntilDate(_ dateStr: String, today: String) -> Int? {
    guard let tc = parseUtcDateComponents(String(dateStr.trimmingCharacters(in: .whitespaces).prefix(10))),
          let yc = parseUtcDateComponents(String(today.trimmingCharacters(in: .whitespaces).prefix(10))),
          let tts = utcTimestamp(y: tc.y, m: tc.m, d: tc.d),
          let yts = utcTimestamp(y: yc.y, m: yc.m, d: yc.d) else { return nil }
    return Int(((tts - yts) / 86400).rounded())
}

/// buildFollowUpQueue 1:1 s growth.js. Leady won/lost/li-import a smazane vypadavaji;
/// proposals jen draft/sent; null id nebo invalidni datum vypadne.
public func buildFollowUpQueue(leads: [GrowthRow], proposals: [GrowthRow], today: String) -> [FollowUpQueueItem] {
    var queue: [FollowUpQueueItem] = []

    func add(type: String, row: GrowthRow) {
        guard let id = row.id, let date = row.nextContactAt,
              let days = daysUntilDate(date, today: today) else { return }
        let bucket = days < 0 ? "overdue" : days == 0 ? "due" : "upcoming"
        let title: String
        if type == "lead" {
            title = (row.jmeno != nil && !row.jmeno!.isEmpty) ? row.jmeno!
                : ((row.firma != nil && !row.firma!.isEmpty) ? row.firma! : "Lead")
        } else {
            title = (row.nazev != nil && !row.nazev!.isEmpty) ? row.nazev! : "Proposal"
        }
        let dateOnly = String(date.trimmingCharacters(in: .whitespaces).prefix(10))
        queue.append(FollowUpQueueItem(type: type, id: id, date: dateOnly, days: days, bucket: bucket, title: title))
    }

    for lead in leads {
        if lead.smazano || lead.sourceTable == "li_leads" { continue }
        if lead.stav == "won" || lead.stav == "lost" { continue }
        add(type: "lead", row: lead)
    }
    for proposal in proposals {
        if proposal.smazano { continue }
        guard let stav = proposal.stav, ["draft", "sent"].contains(stav) else { continue }
        add(type: "proposal", row: proposal)
    }

    queue.sort { a, b in
        if a.date != b.date { return a.date < b.date }
        if a.type != b.type { return a.type < b.type }
        return a.id < b.id
    }
    return queue
}

/// snoozeFollowUpDate 1:1: budouci naplanovane datum se zachova, jinak today; vzdy +7 dni.
public func snoozeFollowUpDate(today: String, scheduledDate: String) -> String {
    let base = isCalendarDateForecast(scheduledDate) && scheduledDate > today ? scheduledDate : today
    return addDays(base, 7)
}
