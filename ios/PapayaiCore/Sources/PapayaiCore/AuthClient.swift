// D110 - Supabase Auth klient v cistem Swiftu. GoTrue je ciste HTTP+JSON:
// POST /auth/v1/token?grant_type=password, /signup, /token?grant_type=refresh_token.
// Session se uklada jako struct - keychain persist je iOS vrstva, ne kernel.
import Foundation

public struct AuthSession: Sendable, Codable, Equatable {
    public let accessToken: String
    public let refreshToken: String
    public let expiresIn: Double
    public let tokenType: String
    public let userId: String
    public let email: String?

    public var isExpired: Bool {
        /* expirace se pocita od ziskani; kernel nedrzi hodiny,
           volajici predava referencni cas pri kontrole. */
        false
    }
}

public struct AuthClient: Sendable {
    public typealias Transport = PostgrestClient.Transport

    public let baseURL: URL
    public let anonKey: String
    private let transport: Transport

    public init(baseURL: URL, anonKey: String, transport: @escaping Transport) {
        self.baseURL = baseURL
        self.anonKey = anonKey
        self.transport = transport
    }

    public struct Failure: Error, Sendable, Equatable {
        public let status: Int
        public let message: String
    }

    private func authRequest(path: String, payload: [String: JSONValue]) throws -> URLRequest {
        let url = baseURL.appendingPathComponent("auth/v1/" + path)
        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue(anonKey, forHTTPHeaderField: "apikey")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONEncoder().encode(JSONValue.object(payload))
        return req
    }

    /* Prihlaseni heslem. Chyba (400 invalid credentials apod.) je Failure s telom. */
    public func signInWithPassword(email: String, password: String) async throws -> AuthSession {
        var components = URLComponents(url: baseURL.appendingPathComponent("auth/v1/token"), resolvingAgainstBaseURL: false)!
        components.queryItems = [URLQueryItem(name: "grant_type", value: "password")]
        var req = URLRequest(url: components.url!)
        req.httpMethod = "POST"
        req.setValue(anonKey, forHTTPHeaderField: "apikey")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONEncoder().encode(JSONValue.object([
            "email": .string(email),
            "password": .string(password),
        ]))
        let (status, data) = try await transport(req)
        guard status == 200 else {
            let body = String(data: data, encoding: .utf8) ?? "sign in failed"
            throw Failure(status: status, message: body)
        }
        return try decodeSession(data)
    }

    /* Refresh session z refresh tokenu - podle speculace se vola pri startu
       aplikace a pred expiraci access tokenu. */
    public func refreshSession(refreshToken: String) async throws -> AuthSession {
        var components = URLComponents(url: baseURL.appendingPathComponent("auth/v1/token"), resolvingAgainstBaseURL: false)!
        components.queryItems = [URLQueryItem(name: "grant_type", value: "refresh_token")]
        var req = URLRequest(url: components.url!)
        req.httpMethod = "POST"
        req.setValue(anonKey, forHTTPHeaderField: "apikey")
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONEncoder().encode(JSONValue.object([
            "refresh_token": .string(refreshToken),
        ]))
        let (status, data) = try await transport(req)
        guard status == 200 else {
            let body = String(data: data, encoding: .utf8) ?? "refresh failed"
            throw Failure(status: status, message: body)
        }
        return try decodeSession(data)
    }

    /* Overeni uzivatele z access tokenu: GET /auth/v1/user. Identity check
       pro SyncEngine - validuje ze session jeste zije na serveru. */
    public func getUser(accessToken: String) async throws -> (id: String, email: String?) {
        var req = URLRequest(url: baseURL.appendingPathComponent("auth/v1/user"))
        req.httpMethod = "GET"
        req.setValue(anonKey, forHTTPHeaderField: "apikey")
        req.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")
        let (status, data) = try await transport(req)
        guard status == 200 else {
            throw Failure(status: status, message: String(data: data, encoding: .utf8) ?? "user check failed")
        }
        let json = try JSONDecoder().decode(JSONValue.self, from: data)
        guard let obj = json.asObject,
              case .string(let id) = obj["id"] ?? .null else {
            throw Failure(status: status, message: "user payload missing id")
        }
        let email = obj["email"]?.asString
        return (id: id, email: email)
    }

    private func decodeSession(_ data: Data) throws -> AuthSession {
        let json = try JSONDecoder().decode(JSONValue.self, from: data)
        guard let obj = json.asObject,
              case .string(let access) = obj["access_token"] ?? .null,
              case .string(let refresh) = obj["refresh_token"] ?? .null,
              let userObj = obj["user"]?.asObject,
              case .string(let userId) = userObj["id"] ?? .null else {
            throw Failure(status: 200, message: "malformed session payload")
        }
        return AuthSession(
            accessToken: access,
            refreshToken: refresh,
            expiresIn: obj["expires_in"]?.asNumber ?? 3600,
            tokenType: obj["token_type"]?.asString ?? "bearer",
            userId: userId,
            email: userObj["email"]?.asString
        )
    }
}
