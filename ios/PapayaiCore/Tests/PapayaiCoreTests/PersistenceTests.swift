// D110 - testy file-based persistence: atomicky zapis, scoped klice, outbox roundtrip.
import Foundation
@testable import PapayaiCore

func runPersistenceTests() -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0

    func check(_ condition: Bool, _ label: String) {
        if condition { passes += 1 } else { failures += 1; print("  FAIL: " + label) }
    }

    let tmp = FileManager.default.temporaryDirectory.appendingPathComponent("papayai-persist-" + UUID().uuidString)
    defer { try? FileManager.default.removeItem(at: tmp) }
    let store = PersistenceStore(rootURL: tmp)

    // -- scoped klice 1:1 s webem ------------------------------------------
    check(PersistenceStore.scopedKey("papayai-outbox-v1", userId: "abc") == "u:abc:papayai-outbox-v1",
          "scoped key s user id ma prefix u:")
    check(PersistenceStore.scopedKey("papayai-outbox-v1", userId: nil) == "papayai-outbox-v1",
          "anonymni scoped key bez prefixu")
    check(PersistenceStore.scopedKey("papayai-outbox-v1", userId: "") == "papayai-outbox-v1",
          "prazdny user id bez prefixu")

    // -- write/read roundtrip -----------------------------------------------
    do {
        let data = Data("hello".utf8)
        try store.write(key: "test-key", data: data)
        let readBack = try store.read(key: "test-key")
        check(readBack == data, "write/read roundtrip")
    } catch {
        check(false, "write/read roundtrip nehazí chybu")
    }

    // -- neexistujici klic vraci nil -----------------------------------------
    do {
        let missing = try store.read(key: "never-written")
        check(missing == nil, "neexistujici klic nil")
    } catch {
        check(false, "neexistujici klic nehazi chybu")
    }

    // -- remove ---------------------------------------------------------------
    do {
        try store.write(key: "to-remove", data: Data("x".utf8))
        try store.remove(key: "to-remove")
        check((try store.read(key: "to-remove")) == nil, "remove smaze soubor")
        /* remove neexistujiciho je no-op, ne chyba */
        try store.remove(key: "never-existed")
        check(true, "remove neexistujiciho no-op")
    } catch {
        check(false, "remove operace bez chyb")
    }

    // -- outbox roundtrip ------------------------------------------------------
    do {
        let items = [
            OutboxItem(key: "clients:c1", collection: "clients", id: "c1", op: "create",
                       record: OutboxRecord(id: "c1", smazano: false), queuedAt: "2026-01-01T00:00:00Z"),
            OutboxItem(key: "jobs:j1", collection: "jobs", id: "j1", op: "remove",
                       record: OutboxRecord(id: "j1", smazano: true), queuedAt: "2026-01-01T00:01:00Z"),
        ]
        try store.writeOutbox(items, userId: "u1")
        let back = try store.readOutbox(userId: "u1")
        check(back.count == 2, "outbox roundtrip pocet")
        check(back[0].key == "clients:c1" && back[1].op == "remove", "outbox roundtrip obsah")
        /* per-user scoping: jiny uzivatel nevidi frontu */
        let other = try store.readOutbox(userId: "u2")
        check(other.isEmpty, "outbox per-user scoping")
        /* prazdna fronta smaze soubor */
        try store.writeOutbox([], userId: "u1")
        let cleared = try store.readOutbox(userId: "u1")
        check(cleared.isEmpty, "prazdna outbox fronta po smazani")
    } catch {
        check(false, "outbox operace bez chyb: \(error)")
    }

    // -- atomicky zapis: prepis existujiciho klice ------------------------------
    do {
        try store.write(key: "atomic", data: Data("v1".utf8))
        try store.write(key: "atomic", data: Data("v2".utf8))
        let value = try store.read(key: "atomic")
        check(value == Data("v2".utf8), "atomicky prepis existujiciho klice")
        /* zadne zbyly tmp soubory */
        let files = try FileManager.default.contentsOfDirectory(atPath: tmp.path)
        check(files.filter { $0.hasSuffix(".tmp") }.isEmpty, "zadne tmp soubory nezustanou")
    } catch {
        check(false, "atomicky zapis bez chyb")
    }

    return (passes, failures)
}
