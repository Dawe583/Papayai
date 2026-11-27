// D110 - PostgREST klient v cistem Swiftu. Zadna supabase-swift zavislost:
// PostgREST je ciste HTTP+JSON, staci URLSession. Transport je injektovany,
// takze testy nepotrebuji sit ani server.
import Foundation

/* Transport closure: request in, (status, data) out. Produkce posila pres
   URLSession, testy vraci fixture odpovedi primo z pameti. */
public struct PostgrestClient: Sendable {
    public typealias Transport = @Sendable (URLRequest) async throws -> (status: Int, data: Data)

    public let baseURL: URL
    public let anonKey: String
    public let accessToken: String?
    private let transport: Transport

    public init(baseURL: URL, anonKey: String, accessToken: String? = nil, transport: @escaping Transport) {
        self.baseURL = baseURL
        self.anonKey = anonKey
        self.accessToken = accessToken
        self.transport = transport
    }

    public struct Failure: Error, Sendable, Equatable {
        public let status: Int
        public let message: String
    }

    private func request(path: String, method: String, body: Data?, extraHeaders: [String: String]) -> URLRequest {
        let url = baseURL.appendingPathComponent(path)
        var req = URLRequest(url: url)
        req.httpMethod = method
        req.setValue(anonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(accessToken ?? anonKey)", forHTTPHeaderField: "Authorization")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        for (key, value) in extraHeaders {
            req.setValue(value, forHTTPHeaderField: key)
        }
        req.httpBody = body
        return req
    }

    /* select("*") na tabulku. Chyba transportu nebo ne-200 status je Failure. */
    public func selectAll(table: String) async throws -> [[String: JSONValue]] {
        let req = request(path: "rest/v1/\(table)?select=*", method: "GET", body: nil, extraHeaders: [:])
        let (status, data) = try await transport(req)
        guard status == 200 else {
            throw Failure(status: status, message: String(data: data, encoding: .utf8) ?? "select failed")
        }
        let decoded = try JSONDecoder().decode([JSONValue].self, from: data)
        return decoded.compactMap { $0.asObject }
    }

    /* upsert(rows, onConflict: "id") = POST s Prefer: resolution=merge-duplicates.
       PostgREST merge-duplicates updatuje radky kolidujici na PK, zbytek insertne. */
    public func upsert(table: String, rows: [[String: JSONValue]]) async throws {
        if rows.isEmpty { return }
        let body = try JSONEncoder().encode(rows.map { JSONValue.object($0) })
        let req = request(
            path: "rest/v1/\(table)",
            method: "POST",
            body: body,
            extraHeaders: ["Prefer": "resolution=merge-duplicates"]
        )
        let (status, data) = try await transport(req)
        guard status == 200 || status == 201 else {
            throw Failure(status: status, message: String(data: data, encoding: .utf8) ?? "upsert failed")
        }
    }
}

/* Produkční transport pres URLSession. Oddeleny, aby init zustal testovatelny. */
public extension PostgrestClient {
    static func liveTransport(session: URLSession = .shared) -> Transport {
        return { request in
            let (data, response) = try await session.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? -1
            return (status: status, data: data)
        }
    }
}
