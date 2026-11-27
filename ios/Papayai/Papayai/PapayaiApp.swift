// D110 - vstupni bod aplikace. Kernel PapayaiCore je domenove kompletni;
// tato vrstva je tenka: persistence, sync a UI nad kernelem.
import SwiftUI
import PapayaiCore

@main
struct PapayaiApp: App {
    @State private var session = SessionController()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(session)
        }
    }
}

/* Stav prihlaseni a sync. Zatim lokalni placeholder - napojeni na
   supabase-swift Auth (Sign in with Apple) je krok 3 v README kernelu. */
@Observable
final class SessionController {
    enum State: Sendable {
        case signedOut
        case restoring
        case signedIn(userID: UUID)
    }
    private(set) var state: State = .restoring

    func restore() async {
        // Krok 3: nacist ulozeny supabase session z keychainu.
        state = .signedOut
    }
}
