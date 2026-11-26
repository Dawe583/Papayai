// D110 priprava - Last-Write-Wins merge kolekci 1:1 s src/data/records.js mergeCollection.
// Paruje se podle id, radek jen v lokalu zustava na zacatku (nejnovejsi zapisy),
// pri shode id vyhrava novejsi zmeneno (pri rovnosti server).
// server == nil znamena selhani nacteni: lokal zustava beze zmeny.
import Foundation

/// Zaznam syncovany s Postgres: textove id, ISO-8601 zmeneno, mekke mazani, JSON data.
public protocol SyncRecord: Sendable {
    var id: String? { get }
    var zmeneno: String? { get }
}

/// casZmeny() z records.js: nevalidni/chybejici cas je -infinity (prohrava vzdy).
public func casZmeny<T: SyncRecord>(_ row: T) -> Double {
    guard let zmeneno = row.zmeneno else { return -.infinity }
    return iso8601Millis(zmeneno) ?? -.infinity
}

/// Parsuje ISO-8601 s milisekundami i bez, vcetne koncoveho Z a offsetu.
/// Vraci epoch millis, nil pri nevalidnim retezci (Date.parse ekvivalent).
public func iso8601Millis(_ text: String) -> Double? {
    let withFractional = ISO8601DateFormatter()
    withFractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let date = withFractional.date(from: text) {
        return date.timeIntervalSince1970 * 1000
    }
    let plain = ISO8601DateFormatter()
    plain.formatOptions = [.withInternetDateTime]
    return plain.date(from: text).map { $0.timeIntervalSince1970 * 1000 }
}

/// mergeCollection() z records.js: LWW merge lokalni a serverove kolekce.
public func mergeCollection<T: SyncRecord>(local: [T], server: [T]?) -> [T] {
    let mistni = local
    guard let server else { return mistni }

    var podleId: [String: T] = [:]
    for row in mistni where row.id != nil {
        podleId[row.id!] = row
    }

    var naServeru: Set<String> = []
    let slouceno: [T] = server.map { row in
        guard let id = row.id else { return row }
        naServeru.insert(id)
        if let muj = podleId[id], casZmeny(muj) > casZmeny(row) {
            return muj
        }
        return row
    }

    let jenMistni = mistni.filter { row in
        guard let id = row.id else { return true }
        return !naServeru.contains(id)
    }
    return jenMistni + slouceno
}
