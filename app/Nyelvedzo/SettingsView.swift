import SwiftUI

struct SettingsView: View {
    @EnvironmentObject var store: AppStore
    @State private var test: Mode?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Text("Szint a Lexikában").font(.headline)
                HStack(spacing: 6) {
                    ForEach(Level.allCases) { l in
                        Chip(title: l.title, on: store.progress.level == l) { store.progress.level = l }
                    }
                }
                Text("\(store.progress.level.info). \(store.total(store.progress.level)) szó.").font(.callout)
                Text("Váltáskor a már tanult szavak ismétlése megmarad, csak az új szavak jönnek a másik szintről.")
                    .font(.callout)
                Button("Nem tudom, mérd fel") { test = .placement }.buttonStyle(BigButton())

                Text("Új szavak naponta").font(.headline)
                HStack(spacing: 6) {
                    ForEach([5, 10, 15, 20], id: \.self) { n in
                        Chip(title: "\(n)", on: store.progress.newPerDay == n) { store.progress.newPerDay = n }
                    }
                }
                Text("Minden új szó a következő napokban ismétlést is jelent. Kezdésnek a 10 kényelmes.")
                    .font(.callout)

                Text("Szófrissítés").font(.headline)
                TextField(Progress.defaultServer, text: $store.progress.server)
                    .textInputAutocapitalization(.never)
                    .autocorrectionDisabled()
                    .keyboardType(.URL)
                    .padding(14)
                    .background(Color.white, in: RoundedRectangle(cornerRadius: 14))
                Button(store.updating ? "Keresem..." : "Frissítés keresése") { Task { await store.update() } }
                    .buttonStyle(BigButton())
                    .disabled(store.updating || store.progress.server.isEmpty)
                if !store.updateNote.isEmpty { Text(store.updateNote).font(.callout) }
            }
            .padding(16)
        }
        .foregroundStyle(Color.ink)
        .background(Color.paper.ignoresSafeArea())
        .navigationTitle("Beállítások")
        .fullScreenCover(item: $test) { m in
            SessionView(mode: m, planner: store.planner, progress: store.progress)
        }
    }
}

struct StatsView: View {
    @EnvironmentObject var store: AppStore

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 14) {
                Panel {
                    Text("Szavak").font(.headline)
                    ForEach(Level.allCases) { l in
                        ProgressView(value: Double(store.seen(l)), total: Double(max(store.total(l), 1))) {
                            Text("\(l.title): \(store.seen(l)) / \(store.total(l))").font(.callout)
                        }
                    }
                }
                Panel {
                    Text("Milyen erősek?").font(.headline)
                    row("Friss, még felismerés vagy segítség kell", count(1...2))
                    row("Alakul, segítség nélkül is megy", count(3...4))
                    row("Biztos", count(5...5))
                }
                Panel {
                    Text("Miért hibázol?").font(.headline)
                    ForEach(Mistake.allCases, id: \.self) { m in
                        row(m.title, store.progress.mistakes[m.rawValue, default: 0])
                    }
                }
                Panel {
                    Text("Az elmúlt 7 nap").font(.headline)
                    row("Ennyi napon gyakoroltál", week.filter { $0 > 0 }.count)
                    row("Válaszok", week.reduce(0, +))
                }
            }
            .padding(16)
        }
        .foregroundStyle(Color.ink)
        .background(Color.paper.ignoresSafeArea())
        .navigationTitle("Haladásom")
    }

    private func count(_ r: ClosedRange<Int>) -> Int { store.progress.cards.values.filter { r.contains($0.stage) }.count }

    private var week: [Int] {
        (0..<7).map { back in
            let d = Calendar.current.date(byAdding: .day, value: -back, to: Date()) ?? Date()
            return store.progress.days[Progress.dayKey(d), default: 0]
        }
    }

    private func row(_ title: String, _ n: Int) -> some View {
        HStack { Text(title).font(.callout); Spacer(); Text("\(n)").font(.body.weight(.bold)) }
    }
}
