// D110 - sync orchestrace 1:1 se supabaseSync.js flushOutbox/pullAllCollections.
// Topologicke poradi cizich klicu, pri chybe fronta nikdy nic nezahazuje,
// identita se overuje pred kazdou davkou (session theft ochrana).
import Foundation

public enum SyncStopReason: String, Sendable {
    case empty
    case synced
    case partialFailure = "partial_failure"
    case unconfigured
    case userUnverified = "user-unverified"
    case unauthenticated
    case userMismatch = "user-mismatch"
}

public struct FlushResult: Sendable {
    public let ok: Bool
    public let reason: SyncStopReason
    public let flushedCount: Int
    public let remaining: [OutboxItem]
    public let errors: [String]
}

/* Verifikace identity oddelena od klienta: produkce overuje supabase session,
   testy vraci primo stav. Nil = identita sedi, jinak duvod odmitnuti. */
public struct SyncEngine: Sendable {
    public typealias IdentityCheck = @Sendable () async -> SyncStopReason?
    /* Mapper je vazba na RowMapping (toDbRow). Injektovany, aby SyncEngine
       kompiloval nezavisle na poradovem portu mapovani. */
    public typealias RowMapper = @Sendable (String, OutboxItem) throws -> [String: JSONValue]

    private let client: PostgrestClient
    private let identityCheck: IdentityCheck
    private let mapRow: RowMapper

    public init(client: PostgrestClient, identityCheck: @escaping IdentityCheck, mapRow: @escaping RowMapper) {
        self.client = client
        self.identityCheck = identityCheck
        self.mapRow = mapRow
    }

    /* flushOutbox: davky ve striktnim SYNC_ORDER poradi. Pri identity selhani
       se fronta zastavi a zbytek zustava v remaining - nikdy se nezahazuje. */
    public func flushOutbox(_ outbox: [OutboxItem]) async -> FlushResult {
        let queue = coalesceOutbox(outbox)
        if queue.isEmpty {
            return FlushResult(ok: true, reason: .empty, flushedCount: 0, remaining: [], errors: [])
        }

        if let initial = await identityCheck() {
            return FlushResult(ok: false, reason: initial, flushedCount: 0, remaining: queue, errors: [])
        }

        var byCollection: [String: [OutboxItem]] = [:]
        for col in SYNC_ORDER { byCollection[col] = [] }
        for item in queue where byCollection[item.collection] != nil {
            byCollection[item.collection, default: []].append(item)
        }

        var flushedCount = 0
        var remaining: [OutboxItem] = []
        var errors: [String] = []
        var stopReason: SyncStopReason? = nil

        for (index, col) in SYNC_ORDER.enumerated() {
            let items = byCollection[col] ?? []
            if items.isEmpty { continue }

            if let identityError = await identityCheck() {
                stopReason = identityError
                for pendingCol in SYNC_ORDER[index...] {
                    remaining.append(contentsOf: byCollection[pendingCol] ?? [])
                }
                break
            }

            let table = SYNC_TABLES[col] ?? col
            do {
                let rows = try items.map { try mapRow(col, $0) }
                try await client.upsert(table: table, rows: rows)
                flushedCount += items.count
            } catch {
                let message = (error as? PostgrestClient.Failure)?.message ?? error.localizedDescription
                errors.append(table + ": " + message)
                remaining.append(contentsOf: items)
            }
        }

        return FlushResult(
            ok: remaining.isEmpty && errors.isEmpty,
            reason: stopReason ?? (remaining.isEmpty ? .synced : .partialFailure),
            flushedCount: flushedCount,
            remaining: remaining,
            errors: errors
        )
    }

    /* pullAllCollections: vsechny sync tabulky, chyby se sbiraji per collection. */
    public func pullAllCollections() async -> (ok: Bool, collections: [String: [[String: JSONValue]]?], errors: [String]) {
        var collections: [String: [[String: JSONValue]]?] = [:]
        var errors: [String] = []
        for col in SYNC_ORDER {
            let table = SYNC_TABLES[col] ?? col
            do {
                collections[col] = try await client.selectAll(table: table)
            } catch {
                collections[col] = nil
                let message = (error as? PostgrestClient.Failure)?.message ?? error.localizedDescription
                errors.append(table + ": " + message)
            }
        }
        return (ok: errors.isEmpty, collections: collections, errors: errors)
    }
}
