// D110 - WidgetKit rings placeholder. Realna data: focus/strain/runway
// z kernelu pres App Group snapshot (krok 2, persistence).
import WidgetKit
import SwiftUI

struct RingsEntry: TimelineEntry {
    let date: Date
    let focus: Double
    let strain: Double
    let runway: Double
}

struct RingsProvider: TimelineProvider {
    func placeholder(in context: Context) -> RingsEntry {
        RingsEntry(date: .now, focus: 0, strain: 0, runway: 0)
    }
    func getSnapshot(in context: Context, completion: @escaping (RingsEntry) -> Void) {
        completion(placeholder(in: context))
    }
    func getTimeline(in context: Context, completion: @escaping (Timeline<RingsEntry>) -> Void) {
        let entry = placeholder(in: context)
        completion(Timeline(entries: [entry], policy: .after(.now.addingTimeInterval(3600))))
    }
}

struct RingsWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "PapayaiRings", provider: RingsProvider()) { entry in
            VStack(spacing: 6) {
                ring("Focus", value: entry.focus, color: .blue)
                ring("Strain", value: entry.strain, color: .orange)
                ring("Runway", value: entry.runway, color: .green)
            }
            .padding()
        }
        .configurationDisplayName("Papayai Rings")
        .description("Focus, strain a runway z Papayai.")
        .supportedFamilies([.systemSmall])
    }

    private func ring(_ label: String, value: Double, color: Color) -> some View {
        VStack(spacing: 2) {
            ZStack {
                Circle().stroke(color.opacity(0.2), lineWidth: 6)
                Circle()
                    .trim(from: 0, to: min(max(value / 100, 0), 1))
                    .stroke(color, style: StrokeStyle(lineWidth: 6, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            .frame(width: 36, height: 36)
            Text(label).font(.caption2)
        }
    }
}

@main
struct PapayaiWidgetBundle: WidgetBundle {
    var body: some Widget {
        RingsWidget()
    }
}
