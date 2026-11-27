// D110 - end-to-end pipeline test: cely sync cyklus flush->pull->merge->persist.
import Foundation
@testable import PapayaiCore

func runPipelineTests() async -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0

    func check(_ condition: Bool, _ label: String) {
        if condition { passes += 1 } else { failures += 1; print("  FAIL: " + label) }
    }

    let baseURL = URL(string: "https://test.supabase.co")!
    let tmp = FileManager.default.temporaryDirectory.appendingPathComponent("papayai-pipe-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: tmp) }

    // -- mergeJSONRows: LWW semantika na JSON rows -----------------------------
    do {
        let local: [[String: JSONValue]] = [["id": .string("a"), "zmeneno": .string("2026-01-01T10:00:00.000Z"), "nazev": .string("local")]]
        let server: [[String: JSONValue]] = [["id": .string("a"), "zmeneno": .string("2026-01-01T11:00:00.000Z"), "nazev": .string("server")]]
        let merged = mergeJSONRows(local: local, server: server)
        check(merged.count == 1 && merged[0]["nazev"]?.asString == "server", "merge JSON server newer wins")
    }
    do {
        /* server nil = merge selhal - lokal beze zmeny */
        let local: [[String: JSONValue]] = [["id": .string("a"), "zmeneno": .string("2026-01-01T10:00:00.000Z")]]
        let merged = mergeJSONRows(local: local, server: nil)
        check(merged.count == 1, "merge nil server zachova lokal")
    }

    // -- syncNow end-to-end ------------------------------------------------------
    do {
        let persistence = PersistenceStore(rootURL: tmp)
        /* lokalni kolekce: zakazka nova nez server */
        let localJob: [String: JSONValue] = ["id": .string("j1"), "zmeneno": .string("2026-11-27T10:00:00.000Z"), "nazev": .string("Lokalni")]
        try! persistence.write(
            key: PersistenceStore.scopedKey("papayai-collection-jobs", userId: "u1"),
            data: try! JSONEncoder().encode([JSONValue.object(localJob)])
        )
        /* outbox: nova platba k pushnuti */
        let outboxItems = [
            OutboxItem(key: "payments:p1", collection: "payments", id: "p1", op: "create",
                       record: OutboxRecord(id: "p1", smazano: false), queuedAt: "2026-11-27T10:00:00Z"),
        ]
        try! persistence.writeOutbox(outboxItems, userId: "u1")

        /* server: zakazka starsi nez lokalni, klient novy */
        let serverJobs = Data(#"[{"id":"j1","zmeneno":"2026-11-27T09:00:00.000Z","nazev":"Server"}]"#.utf8)
        let serverClients = Data(#"[{"id":"c1","jmeno":"Acme","zmeneno":"2026-11-27T10:00:00.000Z"}]"#.utf8)
        let upserts = CaptureBox<[String]>([])
        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            let path = request.url?.path ?? ""
            if request.httpMethod == "POST" {
                upserts.mutate { $0.append(path) }
                return (status: 201, data: Data())
            }
            if path.contains("zakazky") { return (status: 200, data: serverJobs) }
            if path.contains("klienti") { return (status: 200, data: serverClients) }
            return (status: 200, data: Data("[]".utf8))
        })
        let engine = SyncEngine(client: client, identityCheck: { nil }, mapRow: { col, item in
            ["id": .string(item.id), "smazano": .bool(false), "zmeneno": .string("2026-11-27T10:00:00.000Z")]
        })
        let pipeline = SyncPipeline(engine: engine, persistence: persistence)
        let (outcome, merged) = try! await pipeline.syncNow(userId: "u1")

        check(outcome.ok, "pipeline ok end-to-end")
        check(outcome.flushedCount == 1, "platba se flushla")
        check(upserts.read().count == 1 && upserts.read()[0].contains("platby"), "upsert sel na platby")
        /* merge: lokalni zakazka nova -> vyhrava lokal */
        check((merged["jobs"]?[0]["nazev"]?.asString) == "Lokalni", "merge lokalni newer wins")
        /* novy klient ze serveru se objevi v merged */
        check((merged["clients"]?.count) == 1, "server klient se pullne")
        /* outbox je po uspesnem flushi prazdny */
        let outboxAfter = try! persistence.readOutbox(userId: "u1")
        check(outboxAfter.isEmpty, "outbox se po flushi vycisti")
        /* persistence obsahuje merged data */
        let persisted = try! pipeline.readCollection("jobs", userId: "u1")
        check(persisted.count == 1 && persisted[0]["nazev"]?.asString == "Lokalni", "persistene merged data")
    }

    // -- syncNow: flush selha ale pull probehne -----------------------------------
    do {
        let tmp2 = FileManager.default.temporaryDirectory.appendingPathComponent("papayai-pipe2-" + UUID().uuidString)
        defer { try? FileManager.default.removeItem(at: tmp2) }
        let persistence = PersistenceStore(rootURL: tmp2)
        let outboxItems = [
            OutboxItem(key: "payments:p1", collection: "payments", id: "p1", op: "create",
                       record: OutboxRecord(id: "p1", smazano: false), queuedAt: "2026-11-27T10:00:00Z"),
        ]
        try! persistence.writeOutbox(outboxItems, userId: "u1")

        let client = PostgrestClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            if request.httpMethod == "POST" {
                return (status: 500, data: Data("server error".utf8))
            }
            return (status: 200, data: Data("[]".utf8))
        })
        let engine = SyncEngine(client: client, identityCheck: { nil }, mapRow: { col, item in
            ["id": .string(item.id)]
        })
        let pipeline = SyncPipeline(engine: engine, persistence: persistence)
        let (outcome, _) = try! await pipeline.syncNow(userId: "u1")

        check(!outcome.ok, "flush selha -> pipeline not ok")
        /* zbyla fronta se zapsala zpet - nic se nezahodilo */
        let outboxAfter = try! persistence.readOutbox(userId: "u1")
        check(outboxAfter.count == 1, "zbyla fronta se zachova pri selhani")
    }

    return (passes, failures)
}
