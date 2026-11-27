// D110 - testy Auth klienta: signIn/refresh/getUser pres fixture transport.
import Foundation
@testable import PapayaiCore

func runAuthTests() async -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0

    func check(_ condition: Bool, _ label: String) {
        if condition { passes += 1 } else { failures += 1; print("  FAIL: " + label) }
    }

    let baseURL = URL(string: "https://test.supabase.co")!

    let sessionPayload = Data(#"""
    {
        "access_token": "access-abc",
        "refresh_token": "refresh-xyz",
        "expires_in": 3600,
        "token_type": "bearer",
        "user": { "id": "user-1", "email": "a@b.cz" }
    }
    """#.utf8)

    // -- signIn: payload parsovani a request format -------------------------
    do {
        let captured = CaptureBox<URLRequest?>(nil)
        let client = AuthClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            captured.mutate { $0 = request }
            return (status: 200, data: sessionPayload)
        })
        let session = try! await client.signInWithPassword(email: "a@b.cz", password: "pw")
        check(session.accessToken == "access-abc" && session.refreshToken == "refresh-xyz", "signin parsuje tokeny")
        check(session.userId == "user-1" && session.email == "a@b.cz", "signin parsuje uzivatele")
        check(captured.read()?.url?.absoluteString.contains("grant_type=password") == true, "signin grant_type password")
        let body = captured.read()?.httpBody ?? Data()
        let sent = try! JSONDecoder().decode(JSONValue.self, from: body)
        check(sent.asObject?["email"]?.asString == "a@b.cz", "signin posila email v tele")
    }

    // -- signIn: spatne heslo = Failure 400 -----------------------------------
    do {
        let client = AuthClient(baseURL: baseURL, anonKey: "anon", transport: { _ in
            (status: 400, data: Data(#"{"error_description":"Invalid login credentials"}"#.utf8))
        })
        var caught: AuthClient.Failure? = nil
        do {
            _ = try await client.signInWithPassword(email: "a@b.cz", password: "wrong")
        } catch let error as AuthClient.Failure {
            caught = error
        } catch {}
        check(caught?.status == 400, "spatne heslo failure 400")
        check(caught?.message.contains("Invalid login") == true, "chybova zprava se zachova")
    }

    // -- refreshSession ---------------------------------------------------------
    do {
        var capturedPath: String? = nil
        let captureBox = CaptureBox<String?>(nil)
        let client = AuthClient(baseURL: baseURL, anonKey: "anon", transport: { request in
            captureBox.mutate { $0 = request.url?.absoluteString }
            return (status: 200, data: sessionPayload)
        })
        let session = try! await client.refreshSession(refreshToken: "refresh-xyz")
        check(session.accessToken == "access-abc", "refresh vraci novou session")
        check(captureBox.read()?.contains("grant_type=refresh_token") == true, "refresh grant_type")
    }

    // -- getUser identity check ---------------------------------------------------
    do {
        let client = AuthClient(baseURL: baseURL, anonKey: "anon", transport: { _ in
            (status: 200, data: Data(#"{"id":"user-1","email":"a@b.cz"}"#.utf8))
        })
        let user = try! await client.getUser(accessToken: "access-abc")
        check(user.id == "user-1", "getUser vraci id")
    }

    // -- getUser expired token -----------------------------------------------------
    do {
        let client = AuthClient(baseURL: baseURL, anonKey: "anon", transport: { _ in
            (status: 403, data: Data("forbidden".utf8))
        })
        var caught: AuthClient.Failure? = nil
        do {
            _ = try await client.getUser(accessToken: "expired")
        } catch let error as AuthClient.Failure {
            caught = error
        } catch {}
        check(caught?.status == 403, "expirovany token failure")
    }

    return (passes, failures)
}
