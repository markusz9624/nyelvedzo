import SwiftUI

struct SessionView: View {
    @EnvironmentObject var store: AppStore
    @Environment(\.dismiss) private var dismiss
    @State private var session: Session
    @State private var typed = ""
    @State private var picked: String?
    @FocusState private var focused: Bool

    init(mode: Mode, planner: Planner, progress: Progress) {
        _session = State(initialValue: Session(mode: mode, planner: planner, progress: progress))
    }

    var body: some View {
        VStack(spacing: 0) {
            HStack(spacing: 14) {
                Button("Kilépés") { dismiss() }
                    .font(.callout.weight(.semibold))
                    .frame(minHeight: 44)
                ProgressView(value: session.fraction).tint(Color.lexika)
            }
            .padding(.horizontal, 20)
            if let ex = session.current {
                ScrollView {
                    VStack(alignment: .leading, spacing: 20) {
                        question(ex)
                        if session.verdict != nil { feedback(ex) }
                    }
                    .padding(20)
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .scrollDismissesKeyboard(.interactively)
                bottom(ex).padding(.horizontal, 20).padding(.vertical, 12)
            } else {
                SummaryView(session: session) { dismiss() }
            }
        }
        .foregroundStyle(Color.ink)
        .background(Color.paper.ignoresSafeArea())
        .onAppear { entered() }
        .onChange(of: session.position) { _, _ in entered() }
    }

    // MARK: Kérdés

    @ViewBuilder
    private func question(_ ex: Exercise) -> some View {
        switch ex {
        case .intro(let w):
            head("Új szó")
            Text(w.en).font(.display(42)).minimumScaleFactor(0.6)
            Text(w.huText).font(.title3)
            sound(w.en)
            Panel {
                Text(w.ex).font(.title3.weight(.semibold))
                Text(w.exHu).font(.callout)
                Button("Mondat meghallgatása") { Speaker.shared.say(w.ex) }
                    .font(.callout.weight(.semibold))
                    .foregroundStyle(Color.lexika)
                    .frame(minHeight: 44)
            }
        case .recognize(let w, let options):
            head("Mit jelent?")
            Text(w.en).font(.display(42)).minimumScaleFactor(0.6)
            sound(w.en)
            choices(options, right: w.huText)
        case .gap(let w, let options):
            head("Melyik szó illik a mondatba?")
            Text(w.gapped).font(.display(26))
            Text(w.exHu).font(.callout)
            choices(options, right: w.en)
        case .pair(let i, let options):
            head("Melyik a helyes?")
            Text(i.text.replacingOccurrences(of: "___", with: "_____")).font(.display(26))
            Text(i.hu).font(.callout)
            choices(options, right: i.answer)
        case .type(let w, let hint):
            head("Írd be angolul")
            Text(w.huText).font(.display(32))
            Text(w.gapped).font(.title3)
            Text(w.exHu).font(.callout)
            if hint { Text("Kezdőbetű: \(String(w.en.prefix(1))), \(w.en.count) karakter").font(.callout.weight(.semibold)) }
            field("angolul", english: true)
        case .dictation(let w):
            head("Írd le, amit hallasz")
            sound(w.en)
            if session.verdict != nil { Text(w.huText).font(.title3) }
            field("angolul", english: true)
        case .toHungarian(let w):
            head("Írd be magyarul")
            Text(w.en).font(.display(42)).minimumScaleFactor(0.6)
            sound(w.en)
            Text(w.ex).font(.callout)
            field("magyarul", english: false)
        }
    }

    private func head(_ s: String) -> some View {
        Text(s).font(.callout.weight(.semibold)).foregroundStyle(Color.lexika)
    }

    private func sound(_ text: String) -> some View {
        HStack(spacing: 10) {
            Button { Speaker.shared.say(text) } label: { Label("Meghallgatom", systemImage: "speaker.wave.2.fill") }
                .buttonStyle(BigButton(fill: .pale, text: .ink))
            Button { Speaker.shared.say(text, slow: true) } label: { Label("Lassan", systemImage: "tortoise.fill") }
                .buttonStyle(BigButton(fill: .pale, text: .ink))
        }
    }

    private func field(_ hint: String, english: Bool) -> some View {
        TextField(hint, text: $typed)
            .font(.title2.weight(.semibold))
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .keyboardType(english ? .asciiCapable : .default)
            .submitLabel(.done)
            .focused($focused)
            .onSubmit { check() }
            .disabled(locked)
            .padding(16)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 16))
            .overlay(RoundedRectangle(cornerRadius: 16).stroke(Color.lexika, lineWidth: 2))
    }

    private var locked: Bool { session.verdict != nil && !session.isSynonym }

    private func choices(_ options: [String], right: String) -> some View {
        VStack(spacing: 10) {
            ForEach(options, id: \.self) { o in
                Button {
                    guard !locked else { return }
                    picked = o
                    submit(o)
                } label: {
                    HStack {
                        Text(o).font(.body.weight(.semibold)).multilineTextAlignment(.leading)
                        Spacer(minLength: 8)
                        if locked && o == right { Image(systemName: "checkmark").accessibilityLabel("helyes") }
                        if locked && o == picked && o != right { Image(systemName: "xmark").accessibilityLabel("hibás") }
                    }
                    .padding(.horizontal, 16)
                    .frame(maxWidth: .infinity, minHeight: 56, alignment: .leading)
                    .foregroundStyle(locked && o == picked && o != right ? Color.white : Color.ink)
                    .background(background(o, right), in: RoundedRectangle(cornerRadius: 16))
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func background(_ o: String, _ right: String) -> Color {
        guard locked else { return .white }
        if o == right { return .kommunikacio }
        return o == picked ? .ink : .white
    }

    // MARK: Visszajelzés

    @ViewBuilder
    private func feedback(_ ex: Exercise) -> some View {
        switch session.verdict {
        case .correct(let note)?:
            Panel {
                Text("Helyes!").font(.title3.weight(.bold))
                if let note { Text(note).font(.callout) }
            }
        case .synonym(let note)?:
            Panel {
                Text("Majdnem!").font(.title3.weight(.bold))
                Text(note).font(.callout)
            }
        case .wrong(let kind, let note)?:
            Panel {
                Text(kind.title).font(.title3.weight(.bold))
                if kind == .spelling, let w = ex.word { letters(Checker.marks(session.typed, w.en)) }
                Text(note).font(.callout)
                if case .toHungarian = ex {
                    Button("Jól tudtam, csak más szóval") {
                        var p = store.progress
                        session.acceptAnyway(progress: &p)
                        store.progress = p
                    }
                    .font(.callout.weight(.semibold))
                    .foregroundStyle(Color.lexika)
                    .frame(minHeight: 44)
                }
            }
        case nil:
            EmptyView()
        }
    }

    private func letters(_ marks: [LetterMark]) -> some View {
        HStack(spacing: 4) {
            ForEach(Array(marks.enumerated()), id: \.offset) { _, m in
                Text(m.char)
                    .font(.title3.weight(.bold))
                    .minimumScaleFactor(0.5)
                    .frame(maxWidth: 30, minHeight: 40)
                    .foregroundStyle(m.ok ? Color.ink : Color.white)
                    .background(m.ok ? Color.pale : Color.ink, in: RoundedRectangle(cornerRadius: 8))
            }
        }
        .accessibilityHidden(true)
    }

    // MARK: Alsó gomb

    @ViewBuilder
    private func bottom(_ ex: Exercise) -> some View {
        if case .intro = ex {
            VStack(spacing: 8) {
                Button("Megjegyeztem, tovább") { session.introSeen() }.buttonStyle(BigButton())
                Button("Ezt már tudom") { typed = ""; session.claimKnown(); focused = true }
                    .font(.callout.weight(.semibold))
                    .frame(minHeight: 44)
            }
        } else if locked {
            Button("Tovább") { session.next() }.buttonStyle(BigButton())
        } else if needsTyping(ex) {
            Button(typed.isEmpty ? "Nem tudom" : "Ellenőrzés") { check() }.buttonStyle(BigButton())
        }
    }

    private func needsTyping(_ ex: Exercise) -> Bool {
        switch ex {
        case .type, .dictation, .toHungarian: return true
        default: return false
        }
    }

    private func check() {
        guard !locked else { return }
        submit(typed)
    }

    private func submit(_ answer: String) {
        var p = store.progress
        session.submit(answer, progress: &p)
        store.progress = p
        if locked {
            focused = false
            if let w = session.current?.word { Speaker.shared.say(w.en) }
        }
    }

    /// Új feladat jött: mezők ürítése, és a hallásra épülő feladatoknál lejátszás.
    private func entered() {
        typed = ""
        picked = nil
        guard let ex = session.current else { return }
        switch ex {
        case .intro(let w), .recognize(let w, _): Speaker.shared.say(w.en)
        case .dictation(let w): Speaker.shared.say(w.en); focused = true
        case .type, .toHungarian: focused = true
        case .gap, .pair: break
        }
    }
}

struct SummaryView: View {
    @EnvironmentObject var store: AppStore
    let session: Session
    let done: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                if session.asked == 0 {
                    Text("Most nincs feladat").font(.display(32))
                    Text("Mára minden megvan. Holnap jönnek az új ismétlések.").font(.callout)
                } else if session.mode == .placement {
                    Text("Javasolt szint: \(session.suggestedLevel.title)").font(.display(32))
                    ForEach(Level.allCases) { l in
                        Text("\(l.title): \(session.placementRight[l, default: 0]) / 8 jó").font(.body)
                    }
                    Button("Ezt a szintet választom") {
                        store.progress.level = session.suggestedLevel
                        done()
                    }
                    .buttonStyle(BigButton(fill: .lexika))
                } else {
                    Text("Kész vagy!").font(.display(36))
                    Text("Elsőre jó: \(session.firstTry) / \(session.asked)").font(.title3.weight(.semibold))
                    if session.learned > 0 { Text("Új szó ma ebben a körben: \(session.learned)").font(.body) }
                    if !session.weakWords.isEmpty {
                        Text("Ezeket holnap újra hozom").font(.headline)
                        Panel {
                            ForEach(session.weakWords) { w in
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(w.en).font(.body.weight(.bold))
                                    Text(w.huText).font(.callout)
                                }
                            }
                        }
                    }
                }
                Button("Bezárás", action: done).buttonStyle(BigButton())
            }
            .padding(20)
        }
    }
}
