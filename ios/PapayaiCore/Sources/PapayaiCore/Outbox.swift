// D110 priprava - outbox write-path semantika 1:1 s src/data/supabaseSync.js.
// enqueueOutbox: replace-by-key, coalesceOutbox: idempotentni dedupe,
// remove op nuti smazano=true v ulozenem zaznamu.
import Foundation

/// Mapovani kolekci na DB tabulky 1:1 s SYNC_TABLES.
public let SYNC_TABLES: [String: String] = [
    "clients": "klienti",
    "jobs": "zakazky",
    "invoices": "faktury",
    "payments": "platby",
    "deadlines": "ukoly",
    "promises": "sliby",
    "notes": "zapisy",
    "subscriptions": "predplatne",
    "activities": "aktivity",
    "proposals": "nabidky",
    "contracts": "smlouvy",
]

/// Topologicke poradi flush 1:1 se SYNC_ORDER.
public let SYNC_ORDER = [
    "clients", "jobs", "invoices", "payments", "deadlines", "promises",
    "notes", "subscriptions", "activities", "proposals", "contracts",
]

public struct OutboxRecord: Sendable, Codable {
    public var id: String?
    public var smazano: Bool?
    public init(id: String? = nil, smazano: Bool? = nil) {
        self.id = id; self.smazano = smazano
    }
}

public struct OutboxItem: Sendable, Codable {
    public var key: String
    public var collection: String
    public var id: String
    public var op: String              // create|update|remove
    public var record: OutboxRecord
    public var queuedAt: String?
}

public struct OutboxEntry: Sendable {
    public var collection: String
    public var id: String?
    public var op: String
    public var record: OutboxRecord?
    public init(collection: String, id: String?, op: String, record: OutboxRecord? = nil) {
        self.collection = collection; self.id = id; self.op = op; self.record = record
    }
}

/// enqueueOutbox 1:1 s supabaseSync.js:
/// - neplatne vstupy (bez collection/id, neznama kolekce) vraci beze zmeny,
/// - op normalize na create|update|remove (default update),
/// - remove op nese smazano=true v zaznamu,
/// - stejne collection+id nahrazuje existujici polozku (posledni zapis vyhrava).
public func enqueueOutbox(_ outbox: [OutboxItem], entry: OutboxEntry, now: Date = Date()) -> [OutboxItem] {
    var list = outbox
    guard !entry.collection.isEmpty, let entryId = entry.id, !entryId.isEmpty,
          SYNC_TABLES[entry.collection] != nil else { return list }
    let collection = entry.collection
    let id = entryId
    let key = collection + ":" + id
    let op = entry.op == "remove" ? "remove" : entry.op == "create" ? "create" : "update"

    var record: OutboxRecord
    if op == "remove", let existing = entry.record {
        record = OutboxRecord(id: id, smazano: true)
        _ = existing
    } else if entry.record != nil {
        record = OutboxRecord(id: id, smazano: entry.record?.smazano)
    } else {
        record = OutboxRecord(id: id, smazano: op == "remove")
    }

    let formatter = ISO8601DateFormatter()
    formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    let item = OutboxItem(
        key: key, collection: collection, id: id, op: op, record: record,
        queuedAt: formatter.string(from: now)
    )

    if let idx = list.firstIndex(where: { $0.collection == collection && $0.id == id }) {
        list[idx] = item
        return list
    }
    list.append(item)
    return list
}

/// coalesceOutbox 1:1: opakovane prehrani cele fronty = stejny vysledek (idempotentni dedupe).
public func coalesceOutbox(_ outbox: [OutboxItem]) -> [OutboxItem] {
    var acc: [OutboxItem] = []
    for item in outbox {
        acc = enqueueOutbox(acc, entry: OutboxEntry(collection: item.collection, id: item.id, op: item.op, record: item.record))
    }
    return acc
}
