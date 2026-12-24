import Foundation

enum Mode: String, CaseIterable, Identifiable {
    case daily, usage, spelling, pairs, dictation, translate, placement
    var id: String { rawValue }
    var title: String {
        switch self {
        case .daily: return "Mai edzés"
        case .usage: return "Szóhasználat"
        case .spelling: return "Helyesírás"
        case .pairs: return "Kevert párok"
        case .dictation: return "Diktálás"
        case .translate: return "Fordítás"
        case .placement: return "Szintfelmérő"
        }
    }
}

enum Direction: String, Codable, CaseIterable, Identifiable {
    case huEn, enHu, mixed
    var id: String { rawValue }
    var title: String {
        switch self {
        case .huEn: return "Magyar → angol"
        case .enHu: return "Angol → magyar"
        case .mixed: return "Vegyes"
        }
    }
}

enum Exercise: Equatable {
    case intro(Word)
    case recognize(Word, [String])
    case type(Word, hint: Bool)
    case dictation(Word)
    case toHungarian(Word)
    case gap(Word, [String])
    case pair(PairItem, [String])

    var word: Word? {
        switch self {
        case .intro(let w), .recognize(let w, _), .type(let w, _), .dictation(let w), .toHungarian(let w), .gap(let w, _): return w
        case .pair: return nil
        }
    }
}

struct PairStat: Codable {
    var streak = 0
    var due = Date()
}

/// Minden, amit az app megjegyez rólad. Egyetlen JSON fájlba kerül a telefonon.
struct Progress: Codable {
    var cards: [String: Card] = [:]
    var pairs: [String: PairStat] = [:]
    var level: Level = .alap
    var topics: Set<Topic> = Set(Topic.allCases)
    var direction: Direction = .mixed
    var newPerDay = 10
    /// A tartalomszerver címe. Üresen az app a beépített szavakkal működik.
    var server = Progress.defaultServer
    static let defaultServer = "https://markusz9624.github.io/nyelvedzo"
    var newDay: Date?
    var newCount = 0
    /// Napok, amikor gyakoroltál (éééé-hh-nn → válaszok száma)
    var days: [String: Int] = [:]
    var mistakes: [String: Int] = [:]

    func newLeft(now: Date, calendar: Calendar = .current) -> Int {
        if let d = newDay, calendar.isDate(d, inSameDayAs: now) { return max(0, newPerDay - newCount) }
        return newPerDay
    }

    mutating func countNew(now: Date, calendar: Calendar = .current) {
        if let d = newDay, calendar.isDate(d, inSameDayAs: now) { newCount += 1 } else { newDay = now; newCount = 1 }
    }

    init() {}

    /// Hiányzó mezőnél alapértéket használ, így egy későbbi app-változat is beolvassa a régi mentést.
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        func get<T: Decodable>(_ k: CodingKeys, _ standard: T) -> T {
            ((try? c.decodeIfPresent(T.self, forKey: k)) ?? nil) ?? standard
        }
        cards = get(.cards, [:])
        pairs = get(.pairs, [:])
        level = get(.level, .alap)
        topics = get(.topics, Set(Topic.allCases))
        direction = get(.direction, .mixed)
        newPerDay = get(.newPerDay, 10)
        server = get(.server, Progress.defaultServer)
        newDay = try? c.decodeIfPresent(Date.self, forKey: .newDay)
        newCount = get(.newCount, 0)
        days = get(.days, [:])
        mistakes = get(.mistakes, [:])
    }

    static func dayKey(_ d: Date, calendar: Calendar = .current) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: d)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }
}

/// Összeállítja, mit gyakorolj.
struct Planner {
    let lib: Library
    /// Ennyi esedékes szó fölött nem jön új, előbb az ismétlés fogyjon.
    static let backlogLimit = 40
    static let reviewLimit = 30

    func due(_ p: Progress, now: Date) -> [Word] {
        lib.words.filter { w in p.cards[w.id].map { $0.due <= now } ?? false }
            .sorted { (p.cards[$0.id]?.due ?? now) < (p.cards[$1.id]?.due ?? now) }
    }

    func newWords(_ p: Progress, now: Date, count: Int) -> [Word] {
        var out: [Word] = []
        for w in lib.words where out.count < count {
            guard p.cards[w.id] == nil, w.level == p.level, p.topics.contains(w.topic) else { continue }
            if out.contains(where: { clash($0, w) }) { continue }
            out.append(w)
        }
        return out
    }

    /// Hasonló jelentésű vagy hasonló alakú új szavak ne egy napon jöjjenek, mert összekeverednek.
    func clash(_ a: Word, _ b: Word) -> Bool {
        if !Set(a.hu).isDisjoint(with: b.hu) { return true }
        if a.en.prefix(4) == b.en.prefix(4) { return true }
        return a.en.count > 3 && b.en.count > 3 && Checker.distance(a.en, b.en) <= 1
    }

    /// Hibás válaszlehetőségek: azonos szófaj, eltérő jelentés.
    func others(_ w: Word, count: Int = 3) -> [Word] {
        let pool = lib.words.filter { $0.id != w.id && $0.pos == w.pos && Set($0.hu).isDisjoint(with: w.hu) }
        let near = pool.filter { $0.level == w.level }
        return Planner.distinct(near.count >= count * 3 ? near : pool, count)
    }

    /// Egymástól is eltérő jelentésű szavak, hogy két egyforma válasz ne kerülhessen a listába.
    static func distinct(_ pool: [Word], _ count: Int) -> [Word] {
        var out: [Word] = []
        for w in pool.shuffled() where out.count < count {
            if out.allSatisfy({ Set($0.hu).isDisjoint(with: w.hu) }) { out.append(w) }
        }
        return out
    }

    /// Szóhasználati feladatnál a rossz válasz más témából jön, hogy a mondatba biztosan ne illjen.
    func gapOthers(_ w: Word) -> [Word] {
        let pool = lib.words.filter {
            $0.level == w.level && $0.pos == w.pos && $0.topic != w.topic && Set($0.hu).isDisjoint(with: w.hu)
        }
        return pool.count >= 9 ? Planner.distinct(pool, 3) : others(w)
    }

    func recognize(_ w: Word) -> Exercise {
        .recognize(w, ([w.huText] + others(w).map(\.huText)).shuffled())
    }

    func gap(_ w: Word) -> Exercise {
        .gap(w, ([w.en] + gapOthers(w).map(\.en)).shuffled())
    }

    func pair(_ i: PairItem) -> Exercise { .pair(i, ([i.answer] + i.wrong).shuffled()) }

    /// A szó lépcsőfoka dönti el, milyen nehéz a feladat.
    func review(_ w: Word, stage: Int) -> Exercise {
        switch stage {
        case ...1: return recognize(w)
        case 2: return .type(w, hint: true)
        case 3: return .type(w, hint: false)
        case 4: return .dictation(w)
        default: return [.type(w, hint: false), .dictation(w), .toHungarian(w)].randomElement() ?? .dictation(w)
        }
    }

    func pickPairs(_ p: Progress, now: Date, count: Int) -> [PairItem] {
        let own = lib.pairs.filter { $0.level == p.level }
        let ready = own.filter { (p.pairs[$0.id]?.due ?? .distantPast) <= now }
        return Array((ready.shuffled() + own.filter { !ready.contains($0) }.shuffled()).prefix(count))
    }

    func build(_ mode: Mode, _ p: Progress, now: Date) -> [Exercise] {
        switch mode {
        case .daily:
            let allDue = due(p, now: now)
            let reviews = allDue.prefix(Planner.reviewLimit).shuffled().map { review($0, stage: p.cards[$0.id]?.stage ?? 1) }
            let room = allDue.count > Planner.backlogLimit ? 0 : p.newLeft(now: now)
            let fresh = newWords(p, now: now, count: room)
            let pairs = pickPairs(p, now: now, count: 2).filter { (p.pairs[$0.id]?.due ?? .distantPast) <= now }.map(pair)
            return Planner.weave(reviews + pairs, fresh)
        case .usage:
            return practice(p, 12).map(gap)
        case .spelling:
            return practice(p, 12).map { .type($0, hint: p.cards[$0.id] == nil) }
        case .dictation:
            return practice(p, 12).map { .dictation($0) }
        case .translate:
            return practice(p, 12).enumerated().map { i, w in
                let toHu = p.direction == .enHu || (p.direction == .mixed && i % 2 == 0)
                return toHu ? .toHungarian(w) : .type(w, hint: false)
            }
        case .pairs:
            return pickPairs(p, now: now, count: 10).map(pair)
        case .placement:
            return Level.allCases.flatMap { l in
                lib.words.filter { $0.level == l }.shuffled().prefix(8).map(recognize)
            }
        }
    }

    /// Szabad gyakorlás: előbb a már tanult szavak (a gyengébbek elöl), aztán újak a szintedről.
    func practice(_ p: Progress, _ count: Int) -> [Word] {
        let mine = lib.words.filter { p.topics.contains($0.topic) }
        let seen = mine.filter { p.cards[$0.id] != nil }.shuffled()
            .sorted { (p.cards[$0.id]?.stability ?? 0) < (p.cards[$1.id]?.stability ?? 0) }
        let fresh = mine.filter { p.cards[$0.id] == nil && $0.level == p.level }.shuffled()
        return Array((seen + fresh).prefix(count)).shuffled()
    }

    /// Az új szavakat az ismétlések közé szórja, hármasával.
    static func weave(_ reviews: [Exercise], _ fresh: [Word]) -> [Exercise] {
        var out: [Exercise] = [], r = reviews[...]
        for start in stride(from: 0, to: fresh.count, by: 3) {
            out += r.prefix(4); r = r.dropFirst(4)
            out += fresh[start..<min(start + 3, fresh.count)].map { .intro($0) }
        }
        return out + r
    }
}

/// Egy gyakorlás lefutása. A felület csak megjeleníti, a szabályok itt vannak.
struct Session {
    let mode: Mode
    let planner: Planner
    private(set) var queue: [Exercise]
    private(set) var position = 0
    private(set) var verdict: Verdict?
    private(set) var typed = ""
    private(set) var firstTry = 0
    private(set) var asked = 0
    private(set) var weakWords: [Word] = []
    private(set) var learned = 0
    private(set) var placementRight: [Level: Int] = [:]
    /// Amit ebben a körben már értékeltünk: az ismétlődő kérdés nem számít kétszer.
    private var graded: Set<String> = []
    /// "Ezt már tudom" gombbal kihagyott bemutatás.
    private var claimed: Set<String> = []
    private var usedHelp = false
    private var before: Progress?

    init(mode: Mode, planner: Planner, progress: Progress, now: Date = Date()) {
        self.mode = mode
        self.planner = planner
        self.queue = planner.build(mode, progress, now: now)
    }

    var current: Exercise? { position < queue.count ? queue[position] : nil }
    var fraction: Double { queue.isEmpty ? 1 : Double(position) / Double(queue.count) }

    /// Új szó megnézve: néhány feladattal később jön az első felidézés.
    mutating func introSeen() {
        guard case .intro(let w)? = current else { return }
        var at = position + 1, skipped = 0
        while at < queue.count, skipped < 3 { at += 1; skipped += 1 }
        queue.insert(planner.recognize(w), at: at)
        position += 1
    }

    /// "Ezt már tudom": bizonyítani kell gépeléssel, és akkor nem jön elő napokig.
    mutating func claimKnown() {
        guard case .intro(let w)? = current else { return }
        claimed.insert(w.id)
        queue[position] = .type(w, hint: false)
    }

    mutating func submit(_ answer: String, progress: inout Progress, now: Date = Date()) {
        guard let ex = current, verdict == nil || isSynonym else { return }
        typed = answer
        let v: Verdict
        switch ex {
        case .intro: return
        case .recognize(let w, _):
            v = answer == w.huText ? .correct(note: nil) : .wrong(.otherWord, note: "\(w.en) = \(w.huText)")
        case .gap(let w, _):
            if answer == w.en { v = .correct(note: w.ex) } else {
                let o = planner.lib.words.first { $0.en == answer }
                v = .wrong(.otherWord, note: "\(answer) = \(o?.huText ?? "más szó"). Ide ez illik: \(w.en) = \(w.huText).")
            }
        case .pair(let i, _):
            v = answer == i.answer ? .correct(note: i.why) : .wrong(.otherWord, note: i.why)
        case .type(let w, _):
            v = Checker.english(answer, word: w, all: planner.lib.words)
        case .dictation(let w):
            // Diktálásnál nincs szinonima: azt kell leírni, ami elhangzott.
            if case .synonym = Checker.english(answer, word: w, all: planner.lib.words) {
                v = .wrong(.otherWord, note: "Ez hangzott el: \(w.en) = \(w.huText).")
            } else {
                v = Checker.english(answer, word: w, all: planner.lib.words)
            }
        case .toHungarian(let w):
            v = Checker.hungarian(answer, word: w)
        }
        verdict = v
        if case .synonym = v { usedHelp = true; return }
        before = progress
        record(ex, v, &progress, now)
    }

    var isSynonym: Bool { if case .synonym? = verdict { return true }; return false }
    var isRight: Bool { if case .correct? = verdict { return true }; return false }

    /// Magyar válasznál a gép nem ismerhet minden szinonimát, ezért felülbírálható.
    mutating func acceptAnyway(progress: inout Progress, now: Date = Date()) {
        guard case .toHungarian(let w)? = current, case .wrong? = verdict, let old = before else { return }
        if old.cards[w.id] == nil, progress.cards[w.id] != nil { learned -= 1 }
        progress = old
        graded.remove(w.id)
        weakWords.removeAll { $0.id == w.id }
        asked -= 1
        if queue.count > position + 1, queue.last == current { queue.removeLast() }
        verdict = .correct(note: "\(w.en) = \(w.huText)")
        record(.toHungarian(w), .correct(note: nil), &progress, now)
    }

    mutating func next() {
        guard verdict != nil, !isSynonym else { return }
        verdict = nil
        typed = ""
        usedHelp = false
        position += 1
    }

    private mutating func record(_ ex: Exercise, _ v: Verdict, _ p: inout Progress, _ now: Date) {
        var ok = false
        if case .correct = v { ok = true }
        let key: String
        switch ex {
        case .pair(let i, _): key = i.id
        default: key = ex.word?.id ?? ""
        }
        let first = graded.insert(key).inserted

        if mode == .placement {
            asked += 1
            if ok, let l = ex.word?.level { placementRight[l, default: 0] += 1; firstTry += 1 }
            return
        }

        p.days[Progress.dayKey(now), default: 0] += 1
        if first { asked += 1; if ok { firstTry += 1 } }
        if case .wrong(let m, _) = v { p.mistakes[m.rawValue, default: 0] += 1 }

        if case .pair(let i, _) = ex {
            if first {
                var s = p.pairs[i.id] ?? PairStat()
                s.streak = ok ? s.streak + 1 : 0
                let gap = ok ? [2, 5, 12, 30, 60][min(s.streak - 1, 4)] : 1
                let day = Calendar.current.startOfDay(for: now)
                s.due = Calendar.current.date(byAdding: .day, value: gap, to: day) ?? now
                p.pairs[i.id] = s
            }
        } else if let w = ex.word, first {
            grade(w, ex, ok, &p, now)
        }

        if !ok {
            if let w = ex.word, !weakWords.contains(w) { weakWords.append(w) }
            queue.append(ex)
        }
    }

    private mutating func grade(_ w: Word, _ ex: Exercise, _ ok: Bool, _ p: inout Progress, _ now: Date) {
        let old = p.cards[w.id]
        // Szabad gyakorlásnál a jó válasz nem tolja ki az ütemezést, ha a szó még nem esedékes.
        if let c = old, ok, c.due > now { return }
        var c = old ?? Card()
        let g: Grade
        if !ok { g = .again }
        else if claimed.contains(w.id) { g = .easy }
        else if usedHelp { g = .hard }
        else { g = .good }
        c.answer(g, now: now)
        p.cards[w.id] = c
        if old == nil { p.countNew(now: now); learned += 1 }
    }

    /// Javasolt szint a felmérő alapján: 8-ból legalább 7 jó válasz kell a továbblépéshez.
    var suggestedLevel: Level {
        if placementRight[.alap, default: 0] < 7 { return .alap }
        return placementRight[.kozep, default: 0] < 7 ? .kozep : .felso
    }
}
