import SwiftUI

@main
struct NyelvedzoApp: App {
    @StateObject private var store = AppStore()
    var body: some Scene {
        WindowGroup {
            NavigationStack { HomeView() }
                .environmentObject(store)
                .tint(Color.lexika)
                .preferredColorScheme(.light)
                .task { await store.update() }
        }
    }
}

struct HomeView: View {
    @EnvironmentObject var store: AppStore

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text("Mit gyakorolsz ma?")
                    .font(.display(34))
                    .padding(.vertical, 8)
                NavigationLink { LexikaView() } label: {
                    BranchCard(title: "Lexika", info: "Szóhasználat és helyesírás", note: lexikaNote,
                               fill: .lexika, text: .white, height: 210)
                }
                .buttonStyle(.plain)
                BranchCard(title: "Nyelvtan", info: "Szabályok és mondatépítés", note: "Készül, ez a következő rész",
                           fill: .nyelvtan, text: .ink, height: 150)
                BranchCard(title: "Kommunikáció", info: "Párbeszéd, hallás, kiejtés", note: "Készül, a nyelvtan után jön",
                           fill: .kommunikacio, text: .ink, height: 150)
                HStack(spacing: 10) {
                    NavigationLink("Haladásom") { StatsView() }
                        .buttonStyle(BigButton(fill: .white, text: .ink))
                    NavigationLink("Beállítások") { SettingsView() }
                        .buttonStyle(BigButton(fill: .white, text: .ink))
                }
            }
            .padding(16)
        }
        .foregroundStyle(Color.ink)
        .background(Color.paper.ignoresSafeArea())
        .toolbar(.hidden, for: .navigationBar)
    }

    private var lexikaNote: String {
        let d = store.dueCount
        return d > 0 ? "\(d) szó vár ismétlésre" : "\(store.progress.level.title) szint"
    }
}

struct BranchCard: View {
    let title: String, info: String, note: String
    let fill: Color, text: Color
    let height: CGFloat
    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(note).font(.subheadline.weight(.semibold))
            Spacer(minLength: 12)
            Text(title).font(.display(38)).minimumScaleFactor(0.7).lineLimit(1)
            Text(info).font(.callout)
        }
        .foregroundStyle(text)
        .padding(20)
        .frame(maxWidth: .infinity, minHeight: height, alignment: .leading)
        .background(fill, in: RoundedRectangle(cornerRadius: 24))
        .accessibilityElement(children: .combine)
    }
}

struct LexikaView: View {
    @EnvironmentObject var store: AppStore
    @State private var mode: Mode?

    private let grid = [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)]
    private let free: [(Mode, String)] = [
        (.usage, "Melyik szó illik a mondatba?"), (.spelling, "Írd be betűre pontosan"),
        (.pairs, "say vagy tell? do vagy make?"), (.dictation, "Hallgasd meg, és írd le")
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 10) {
                    Text("Mai edzés").font(.display(28))
                    Text(todayText).font(.callout)
                    Button("Indítás") { mode = .daily }
                        .buttonStyle(BigButton(fill: .white, text: .lexika))
                }
                .foregroundStyle(Color.white)
                .padding(20)
                .frame(maxWidth: .infinity, alignment: .leading)
                .background(Color.lexika, in: RoundedRectangle(cornerRadius: 24))

                Text("Szabad gyakorlás").font(.headline)
                LazyVGrid(columns: grid, spacing: 10) {
                    ForEach(free, id: \.0) { m, info in
                        Button { mode = m } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                Text(m.title).font(.headline)
                                Text(info).font(.subheadline).multilineTextAlignment(.leading)
                                Spacer(minLength: 0)
                            }
                            .padding(14)
                            .frame(maxWidth: .infinity, minHeight: 104, alignment: .leading)
                            .background(Color.white, in: RoundedRectangle(cornerRadius: 18))
                        }
                        .buttonStyle(.plain)
                    }
                }

                Text("Fordítás").font(.headline)
                HStack(spacing: 6) {
                    ForEach(Direction.allCases) { d in
                        Chip(title: d.title, on: store.progress.direction == d) { store.progress.direction = d }
                    }
                }
                Button("Fordítás indítása") { mode = .translate }.buttonStyle(BigButton())

                Text("Témák").font(.headline)
                LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3), spacing: 8) {
                    ForEach(Topic.allCases) { t in
                        Chip(title: t.title, on: store.progress.topics.contains(t)) { toggle(t) }
                    }
                }
            }
            .padding(16)
        }
        .foregroundStyle(Color.ink)
        .background(Color.paper.ignoresSafeArea())
        .navigationTitle("Lexika")
        .fullScreenCover(item: $mode) { m in
            SessionView(mode: m, planner: store.planner, progress: store.progress)
        }
    }

    private var todayText: String {
        let d = min(store.dueCount, Planner.reviewLimit), n = store.newCount
        if store.levelFinished {
            let rest = d > 0 ? "\(d) ismétlés. " : ""
            return rest + "Elfogytak az új szavak ezen a szinten a választott témákban. A Beállításokban válthatsz szintet."
        }
        if d == 0 && n == 0 { return "Mára kész vagy. Ha van kedved, gyakorolj szabadon." }
        if n == 0 { return "\(d) ismétlés" }
        if d == 0 { return "\(n) új szó" }
        return "\(d) ismétlés és \(n) új szó"
    }

    private func toggle(_ t: Topic) {
        if store.progress.topics.contains(t) {
            if store.progress.topics.count > 1 { store.progress.topics.remove(t) }
        } else {
            store.progress.topics.insert(t)
        }
    }
}
