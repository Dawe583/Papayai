// D110 - end-to-end sync pipeline 1:1 s web syncNow flow (store.js).
// flush outbox -> pull all -> mergeCollection LWW -> persist snapshot.
// Identity check: access token se overi pres /auth/v1/user pred kazdou davkou.
import Foundation

public struct SyncPipeline: Sendable {
    private let engine: SyncEngine
    private let persistence: PersistenceStore

    public init(engine: SyncEngine, persistence: PersistenceStore) {
        self.engine = engine
        self.persistence = persistence
    }

    public struct Outcome: Sendable {
        public let ok: Bool
        public let flushedCount: Int
        public let errors: [String]
        public let reason: SyncStopReason
    }

    /* Ulozeni stavu kolekce jako snapshot: rows serializovane do JSON.
       Web si drzi data v pameti + cache; kernel uklada primo rows. */
    private func collectionKey(_ collection: String, userId: String?) -> String {
        PersistenceStore.scopedKey("papayai-collection-" + collection, userId: userId)
    }

    public func readCollection(_ collection: String, userId: String?) throws -> [[String: JSONValue]] {
        guard let data = try persistence.read(key: collectionKey(collection, userId: userId)) else { return [] }
        let decoded = try? JSONDecoder().decode([JSONValue].self, from: data)
        return decoded?.compactMap { $0.asObject } ?? []
    }

    public func writeCollection(_ collection: String, rows: [[String: JSONValue]], userId: String?) throws {
        let data = try JSONEncoder().encode(rows.map { JSONValue.object($0) })
        try persistence.write(key: collectionKey(collection, userId: userId), data: data)
    }

    /* Kompletni cyklus: flush -> pull -> merge -> persist.
       Vraci merged data pro UI. Pri flush selhani stejne probiha pull,
       protoze lokalni zmeny zustaly ve fronte (web se chova stejne). */
    public func syncNow(userId: String) async throws -> (outcome: Outcome, merged: [String: [[String: JSONValue]]]) {
        let outbox = (try? persistence.readOutbox(userId: userId)) ?? []
        let flushResult = await engine.flushOutbox(outbox)

        /* Zbylou frontu zapsat zpet - nic se neztrati ani pri crashi. */
        try? persistence.writeOutbox(flushResult.remaining, userId: userId)

        let pull = await engine.pullAllCollections()
        var merged: [String: [[String: JSONValue]]] = [:]

        for col in SYNC_ORDER {
            let localRows = (try? readCollection(col, userId: userId)) ?? []
            let serverRows = pull.collections[col] ?? nil
            /* mergeCollection potrebuje typed rows; JSONValue rows jdou pres
               JSONRecord adapter definovany nize. */
            merged[col] = mergeJSONRows(local: localRows, server: serverRows)
            if let mergedRows = merged[col] {
                try? writeCollection(col, rows: mergedRows, userId: userId)
            }
        }

        let outcome = Outcome(
            ok: flushResult.ok && pull.ok,
            flushedCount: flushResult.flushedCount,
            errors: flushResult.errors + pull.errors,
            reason: flushResult.reason
        )
        return (outcome, merged)
    }
}

/* SyncRecord adapter pro JSONValue rows: mergeCollection pracuje s id/zmeneno
   poli presne podle web kontraktu. */
public struct JSONRecord: SyncRecord {
    public let backing: [String: JSONValue]
    public var id: String? { backing["id"]?.asString }
    public var zmeneno: String? { backing["zmeneno"]?.asString }
}

/* LWW merge pro JSON rows presne podle records.js mergeCollection semantiky. */
public func mergeJSONRows(local: [[String: JSONValue]], server: [[String: JSONValue]]?) -> [[String: JSONValue]] {
    let localRecords = local.map { JSONRecord(backing: $0) }
    let serverRecords = server?.map { JSONRecord(backing: $0) }
    let merged = mergeCollection(local: localRecords, server: serverRecords)
    return merged.map { $0.backing }
}
