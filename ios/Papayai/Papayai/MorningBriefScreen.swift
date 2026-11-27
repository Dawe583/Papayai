// D110 - morning brief karta: titulek, polozky podle severity, CTA.
// Texty a pluralita prichazeji z kernelu, UI jen renderuje.
import SwiftUI
import PapayaiCore

struct MorningBriefScreen: View {
    let brief: MorningBrief

    var body: some View {
        List {
            Section {
                Text(brief.title)
                    .font(.headline)
                if brief.items.isEmpty {
                    Text("Everything is quiet.")
                        .foregroundStyle(.secondary)
                }
            }
            ForEach(brief.items, id: \.id) { item in
                VStack(alignment: .leading, spacing: 4) {
                    Text(item.title)
                        .font(.body)
                    if !item.detail.isEmpty {
                        Text(item.detail)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                .listRowBackground(severityTint(item.severity))
            }
        }
    }

    /* Severity barva pozadi radku: high rudly nadech, medium neutralni. */
    private func severityTint(_ severity: String) -> Color {
        switch severity {
        case "high": return .red.opacity(0.08)
        case "medium": return .orange.opacity(0.05)
        default: return .clear
        }
    }
}
