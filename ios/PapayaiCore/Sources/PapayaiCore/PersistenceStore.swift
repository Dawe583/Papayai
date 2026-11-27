// D110 - offline persistence 1:1 s web storage kontraktem.
// Web ma: localStorage outbox (scoped per-user), IndexedDB workspace blob,
// cache snapshot. iOS verze: file-based JSON store v Application Support,
// atomicky pres tmp+rename, per-user scoping identicky jako web.
import Foundation

/* Identicky klic jako web supabaseSync.js - sdileny format fronty. */
public let OUTBOX_KEY = "papayai-outbox-v1"

public final class PersistenceStore: @unchecked Sendable {
    public let rootURL: URL
    private let lock = NSLock()

    public init(rootURL: URL) {
        self.rootURL = rootURL
    }

    /* scoped klic 1:1 se scopedStorage webu: "u:<userId>:<key>", anonym bez prefixu. */
    public static func scopedKey(_ key: String, userId: String?) -> String {
        guard let userId, !userId.isEmpty else { return key }
        return "u:\(userId):\(key)"
    }

    private func fileURL(forKey key: String) -> URL {
        /* Klice obsahuji dvojtecky - bezpecne na macOS/iOS FS, ale pro prenositelnost
           je nahradime pomlckami. Deterministicky, kolize vyloucena formatem klice. */
        let safe = key.replacingOccurrences(of: ":", with: "-")
        return rootURL.appendingPathComponent(safe + ".json")
    }

    public func read(key: String) throws -> Data? {
        lock.lock()
        defer { lock.unlock() }
        let url = fileURL(forKey: key)
        guard FileManager.default.fileExists(atPath: url.path) else { return nil }
        return try Data(contentsOf: url)
    }

    public func write(key: String, data: Data) throws {
        lock.lock()
        defer { lock.unlock() }
        try FileManager.default.createDirectory(at: rootURL, withIntermediateDirectories: true)
        let url = fileURL(forKey: key)
        let tmp = rootURL.appendingPathComponent(UUID().uuidString + ".tmp")
        try data.write(to: tmp, options: .withoutOverwriting)
        if FileManager.default.fileExists(atPath: url.path) {
            _ = try FileManager.default.replaceItemAt(url, withItemAt: tmp)
        } else {
            try FileManager.default.moveItem(at: tmp, to: url)
        }
    }

    public func remove(key: String) throws {
        lock.lock()
        defer { lock.unlock() }
        let url = fileURL(forKey: key)
        if FileManager.default.fileExists(atPath: url.path) {
            try FileManager.default.removeItem(at: url)
        }
    }

    /* Outbox fronta: cteni/zapis cele fronty jako jeden JSON dokument,
       stejny shape jako localStorage outbox webu (writeOutbox replace-all). */
    public func readOutbox(userId: String?) throws -> [OutboxItem] {
        let key = PersistenceStore.scopedKey(OUTBOX_KEY, userId: userId)
        guard let data = try read(key: key) else { return [] }
        return (try? JSONDecoder().decode([OutboxItem].self, from: data)) ?? []
    }

    public func writeOutbox(_ items: [OutboxItem], userId: String?) throws {
        let key = PersistenceStore.scopedKey(OUTBOX_KEY, userId: userId)
        if items.isEmpty {
            try remove(key: key)
        } else {
            let data = try JSONEncoder().encode(items)
            try write(key: key, data: data)
        }
    }
}
