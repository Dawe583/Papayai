// D110 - koren UI. Zobrazuje morning brief z kernelu nad ukazkovym feedem;
// realny attention feed prijde s persistence vrstvou (SwiftData) v kroku 2.
import SwiftUI
import PapayaiCore

struct RootView: View {
    var body: some View {
        NavigationStack {
            MorningBriefScreen(brief: demoBrief())
                .navigationTitle("Papayai")
        }
    }

    /* Docasny demo feed, dokud neni persistence. Struktura sedi na
       buildMorningBrief kontrakt z kernelu - zadna vymyslena logika. */
    private func demoBrief() -> MorningBrief {
        let items: [BriefItem] = []
        return buildMorningBrief(feed: items, limit: 3)
    }
}

#Preview {
    RootView()
}
