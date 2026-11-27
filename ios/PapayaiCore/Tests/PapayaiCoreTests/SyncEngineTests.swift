// D110 - testy PostgREST klienta a sync enginu. Transport/identity injektovane,
// zadna sit ani server. Vraci (passes, failures) jako ostatni kernel testy.
import Foundation
@testable import PapayaiCore

func runSyncEngineTests() async -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0

    func check(_ condition: Bool, _ label: String) {
        if condition { passes += 1 } else { failures += 1; print("  FAIL: " + label) }
    }

    let baseURL = URL(string: "https://test.supabase.co")!
    let encoder = JSONEncoder()

    // -- PostgrestClient selectAll: 200 rows --------------------------
    do {
        let rows: [[String: JSONValue]] = [["id": .string("1"), "castka": .number(100.0)], ["id": .string("2"), "castka": .number(50.0)]]
        let payload = try! encoder.encode(rows)
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            return (status: 200, data: payload)
        })
        let result = try! await client.selectAll(table: "platby")
        check(result.count == 2, "selectAll vrati vsechny radky")
        check(result[0]["castka"]?.asNumber == 100.0, "selectAll numericke hodnoty")
    }

    // -- selectAll: chybovy status vyhodi Failure se zpravou ----------
    do {
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { _ in
            (status: 401, data: Data("unauthorized".utf8))
        })
        var caught: PostgrestClient.Failure? = nil
        do {
            _ = try await client.selectAll(table: "platby")
        } catch let error as PostgrestClient.Failure {
            caught = error
        } catch {}
        check(caught?.status == 401, "selectAll chyba propaguje status")
    }

    // -- upsert: hlavicky a metoda -------------------------------------
    do {
        let captured = CaptureBox<URLRequest?>(nil)
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon-key", accessToken: "tok", transport: { request in
            captured.mutate { $0 = request }
            return (status: 201, data: Data())
        })
        try! await client.upsert(table: "platby", rows: [["id": .string("x1")]])
        check(captured.read()?.httpMethod == "POST", "upsert je POST")
        check(captured.read()?.value(forHTTPHeaderField: "Prefer") == "resolution=merge-duplicates", "upsert merge-duplicates prefer")
        check(captured.read()?.value(forHTTPHeaderField: "Authorization") == "Bearer tok", "upsert bearer token z access tokenu")
        check(captured.read()?.url?.path.hasSuffix("rest/v1/platby") == true, "upsert cesta rest/v1/tabulka")
    }

    // -- upsert bez access tokenu pada na anon key ----------------------
    do {
        let captured = CaptureBox<URLRequest?>(nil)
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon-key", transport: { request in
            captured.mutate { $0 = request }
            return (status: 201, data: Data())
        })
        try! await client.upsert(table: "platby", rows: [["id": .string("x1")]])
        check(captured.read()?.value(forHTTPHeaderField: "Authorization") == "Bearer anon-key", "bez session bearer = anon key")
    }

    // -- flushOutbox: topologicke poradi a uspech ------------------------
    do {
        let tablesBox = CaptureBox<[String]>([])
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            let path = request.url?.path ?? ""
            tablesBox.mutate { $0.append(String(path.split(separator: "/").last ?? "")) }
            return (status: 201, data: Data())
        })
        let engine = SyncEngine(client: client, identityCheck: { nil }, mapRow: { col, item in
            return ["id": .string(item.id), "smazano": .bool(false)]
        })
        let items = [
            OutboxItem(key: "jobs:j1", collection: "jobs", id: "j1", op: "create", record: OutboxRecord(id: "j1"), queuedAt: "2026-01-01T00:00:00Z"),
            OutboxItem(key: "clients:c1", collection: "clients", id: "c1", op: "create", record: OutboxRecord(id: "c1"), queuedAt: "2026-01-01T00:00:00Z"),
        ]
        let result = await engine.flushOutbox(items)
        check(result.ok && result.reason == .synced, "flush ok pri vsem uspesnem")
        check(result.flushedCount == 2, "flush count secte vsechny polozky")
        check(tablesBox.read() == ["klienti", "zakazky"], "topologicke poradi: klienti pred zakazky")
    }

    // -- flushOutbox: chyba jedne tabulky nezahazuje zbytek --------------
    do {
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            let path = request.url?.path ?? ""
            if path.contains("klienti") {
                return (status: 500, data: Data("db error".utf8))
            }
            return (status: 201, data: Data())
        })
        let engine = SyncEngine(client: client, identityCheck: { nil }, mapRow: { col, item in
            ["id": .string(item.id)]
        })
        let items = [
            OutboxItem(key: "clients:c1", collection: "clients", id: "c1", op: "create", record: OutboxRecord(id: "c1"), queuedAt: "2026-01-01T00:00:00Z"),
            OutboxItem(key: "jobs:j1", collection: "jobs", id: "j1", op: "create", record: OutboxRecord(id: "j1"), queuedAt: "2026-01-01T00:00:00Z"),
        ]
        let result = await engine.flushOutbox(items)
        check(!result.ok && result.reason == .partialFailure, "partial failure pri chybe tabulky")
        check(result.remaining.count == 1 && result.remaining[0].id == "c1", "zbytek fronty obsahuje jen selhavsou polozku")
        check(result.errors.count == 1 && result.errors[0].hasPrefix("klienti:"), "chyba je prefixovana tabulkou")
    }

    // -- flushOutbox: identity mismatch zastavi celou davku ---------------
    do {
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { _ in
            (status: 201, data: Data())
        })
        let engine = SyncEngine(client: client, identityCheck: { .userMismatch }, mapRow: { col, item in
            ["id": .string(item.id)]
        })
        let items = [
            OutboxItem(key: "clients:c1", collection: "clients", id: "c1", op: "create", record: OutboxRecord(id: "c1"), queuedAt: "2026-01-01T00:00:00Z"),
        ]
        let result = await engine.flushOutbox(items)
        check(result.reason == .userMismatch && result.flushedCount == 0, "identity mismatch neflushuje nic")
        check(result.remaining.count == 1, "fronta se zachova cela")
    }

    // -- flushOutbox: prazdna fronta --------------------------------------
    do {
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { _ in
            (status: 201, data: Data())
        })
        let engine = SyncEngine(client: client, identityCheck: { nil }, mapRow: { col, item in [:] })
        let result = await engine.flushOutbox([])
        check(result.ok && result.reason == .empty, "prazdna fronta ok empty")
    }

    // -- pullAllCollections: kolekce se mapuji na SYNC_ORDER ---------------
    do {
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            let path = request.url?.path ?? ""
            if path.contains("klienti") {
                return (status: 200, data: Data(#"[{"id":"c1","jmeno":"Acme"}]"#.utf8))
            }
            return (status: 200, data: Data("[]".utf8))
        })
        let engine = SyncEngine(client: client, identityCheck: { nil }, mapRow: { col, item in [:] })
        let result = await engine.pullAllCollections()
        check(result.ok, "pull ok bez chyb")
        /* dvojity optional: outer = klic ve slovniku, inner = nil pri chybe tabulky */
        let clients = (result.collections["clients"] ?? nil).flatMap { $0 }
        check(clients?.count == 1, "pull clients ma 1 radek")
        let jobs = (result.collections["jobs"] ?? nil).flatMap { $0 }
        check(jobs != nil && jobs?.isEmpty == true, "pull jobs prazdne ale ne nil")
    }

    return (passes, failures)
}

/* Testovaci capture box: bezpecny pro @Sendable transport closures.
   Lock chrani hodnotu, hodit se da jen v single-threaded test runneru. */
final class CaptureBox<T>: @unchecked Sendable {
    private var storage: T
    private let lock = NSLock()
    init(_ initial: T) { storage = initial }
    func mutate(_ body: (inout T) -> Void) {
        lock.lock()
        body(&storage)
        lock.unlock()
    }
    func read() -> T {
        lock.lock()
        defer { lock.unlock() }
        return storage
    }
}
