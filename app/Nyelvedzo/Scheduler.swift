import Foundation

/// Mennyire ment a felidézés.
enum Grade: Int, Codable {
    case again = 1, hard, good, easy
}

/// Az FSRS-5 ismétlésütemező képletei az alapértelmezett súlyokkal.
/// Forrás: open-spaced-repetition (MIT licenc).
enum FSRS {
    static let w: [Double] = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
                              1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315,
                              2.9898, 0.51655, 0.6621]

    static func startDifficulty(_ g: Grade) -> Double {
        clamp(w[4] - exp(w[5] * Double(g.rawValue - 1)) + 1)
    }

    static func recall(days: Double, stability: Double) -> Double {
        pow(1 + 19.0 / 81.0 * days / stability, -0.5)
    }

    /// (stabilitás, nehézség) egy új válasz után.
    static func next(stability s: Double?, difficulty d: Double?, days: Double, grade g: Grade) -> (Double, Double) {
        guard let s = s, let d = d else { return (w[g.rawValue - 1], startDifficulty(g)) }
        let gv = Double(g.rawValue)
        var ns: Double
        if days < 1 {
            ns = s * exp(w[17] * (gv - 3 + w[18]))
        } else {
            let r = recall(days: days, stability: s)
            if g == .again {
                let long = w[11] * pow(d, -w[12]) * (pow(s + 1, w[13]) - 1) * exp(w[14] * (1 - r))
                ns = min(long, s / exp(w[17] * w[18]))
            } else {
                let hard = g == .hard ? w[15] : 1
                let easy = g == .easy ? w[16] : 1
                ns = s * (1 + exp(w[8]) * (11 - d) * pow(s, -w[9]) * (exp(w[10] * (1 - r)) - 1) * hard * easy)
            }
        }
        ns = max(ns, 0.01)
        let moved = d + (-w[6] * (gv - 3)) * (10 - d) / 9
        let nd = clamp(w[7] * startDifficulty(.easy) + (1 - w[7]) * moved)
        return (ns, nd)
    }

    /// Hány nap múlva esne a felidézés esélye a cél alá (90%-nál ez maga a stabilitás).
    static func interval(stability: Double, target: Double = 0.9) -> Int {
        let days = stability / (19.0 / 81.0) * (pow(target, -2) - 1)
        return min(max(Int(days.rounded()), 1), 365)
    }

    private static func clamp(_ x: Double) -> Double { min(max(x, 1), 10) }
}

/// Egy szó tanulási állapota.
struct Card: Codable {
    /// 1 felismerés, 2 felidézés segítséggel, 3 felidézés, 4 diktálás, 5 vegyes
    var stage = 1
    var stability: Double?
    var difficulty: Double?
    var last: Date?
    var due = Date()
    var right = 0
    var wrong = 0

    static let maxStage = 5
    /// Amíg a szó friss, ennyi napnál tovább nem marad ki.
    static let cap = [1: 1, 2: 1, 3: 3, 4: 7]

    mutating func answer(_ g: Grade, now: Date, calendar: Calendar = .current) {
        let today = calendar.startOfDay(for: now)
        var days = 0.0
        if let last = last {
            days = Double(calendar.dateComponents([.day], from: calendar.startOfDay(for: last), to: today).day ?? 0)
        }
        let isNew = self.last == nil
        (stability, difficulty) = FSRS.next(stability: stability, difficulty: difficulty, days: days, grade: g)
        if g == .again {
            wrong += 1
            stage = max(1, stage - 1)
        } else {
            right += 1
            stage = g == .easy && isNew ? 4 : min(Card.maxStage, stage + 1)
        }
        var gap = FSRS.interval(stability: stability ?? 1)
        if let c = Card.cap[stage] { gap = min(gap, c) }
        if g == .again { gap = 1 }
        last = now
        due = calendar.date(byAdding: .day, value: gap, to: today) ?? today
    }
}
