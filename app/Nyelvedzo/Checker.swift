import Foundation

/// A hiba oka. Ez dönti el, milyen magyarázatot kap a tanuló.
enum Mistake: String, Codable, CaseIterable {
    case spelling, otherWord, unknown
    var title: String {
        switch self {
        case .spelling: return "Elírás"
        case .otherWord: return "Rossz szó"
        case .unknown: return "Nem jutott eszembe"
        }
    }
}

enum Verdict: Equatable {
    case correct(note: String?)
    /// A jelentés jó, de most egy másik szót gyakorlunk: lehet újra próbálni.
    case synonym(note: String)
    case wrong(Mistake, note: String)
}

/// Egy betű a visszajelzésben.
struct LetterMark: Equatable {
    let char: String
    let ok: Bool
}

enum Checker {
    static func clean(_ s: String) -> String {
        s.lowercased()
            .replacingOccurrences(of: "’", with: "'")
            .components(separatedBy: .whitespacesAndNewlines)
            .filter { !$0.isEmpty }
            .joined(separator: " ")
            .trimmingCharacters(in: CharacterSet(charactersIn: ".,!?"))
    }

    static func cleanEnglish(_ s: String) -> String {
        var t = clean(s)
        for p in ["to ", "a ", "an ", "the "] where t.hasPrefix(p) && t.count > p.count {
            t = String(t.dropFirst(p.count))
            break
        }
        return t
    }

    static func english(_ typed: String, word: Word, all: [Word]) -> Verdict {
        let t = cleanEnglish(typed)
        if t == word.en.lowercased() { return .correct(note: nil) }
        if t.isEmpty { return .wrong(.unknown, note: "A keresett szó: \(word.en).") }
        if let other = all.first(where: { $0.en.lowercased() == t }) {
            if !Set(other.hu).isDisjoint(with: word.hu) {
                return .synonym(note: "A(z) \(other.en) is jó szó erre, de most egy másikat keresünk. Kezdőbetű: \(word.en.prefix(1)).")
            }
            return .wrong(.otherWord, note: "\(other.en) = \(other.huText). Itt ez kell: \(word.en) = \(word.huText).")
        }
        if distance(t, word.en.lowercased()) <= (word.en.count >= 6 ? 2 : 1) {
            return .wrong(.spelling, note: spellingNote(t, word.en.lowercased()))
        }
        return .wrong(.unknown, note: "A keresett szó: \(word.en) = \(word.huText).")
    }

    static func hungarian(_ typed: String, word: Word) -> Verdict {
        let t = clean(typed)
        if t.isEmpty { return .wrong(.unknown, note: "\(word.en) = \(word.huText)") }
        let answers = word.hu.map(clean)
        if answers.contains(t) { return .correct(note: word.hu.count > 1 ? "Minden jelentés: \(word.huText)" : nil) }
        // A magyar ékezet és egy betű elütés itt nem hiba, mert az angol szót kérdezzük.
        let folded = fold(t)
        if answers.contains(where: { fold($0) == folded || ($0.count >= 5 && distance(fold($0), folded) == 1) }) {
            return .correct(note: "\(word.en) = \(word.huText)")
        }
        return .wrong(.unknown, note: "\(word.en) = \(word.huText)")
    }

    static func fold(_ s: String) -> String {
        s.folding(options: .diacriticInsensitive, locale: Locale(identifier: "en_US"))
    }

    static func spellingNote(_ typed: String, _ right: String) -> String {
        let a = Array(typed), b = Array(right)
        if a.count == b.count {
            let diff = a.indices.filter { a[$0] != b[$0] }
            if diff.count == 2, diff[1] == diff[0] + 1, a[diff[0]] == b[diff[1]], a[diff[1]] == b[diff[0]] {
                return "Két betű felcserélődött: \(right)."
            }
            if diff.count == 1 { return "Egy betű más: \(b[diff[0]]) kell, nem \(a[diff[0]])." }
        }
        if a.count + 1 == b.count { return "Kimaradt egy betű: \(right)." }
        if a.count == b.count + 1 { return "Egy betűvel több van benne: \(right)." }
        return "Majdnem jó, így írjuk: \(right)."
    }

    /// Betűnként megmutatja, mi volt jó a begépelt szóban (a leghosszabb közös betűsor alapján).
    static func marks(_ typed: String, _ right: String) -> [LetterMark] {
        let a = Array(cleanEnglish(typed)), b = Array(right.lowercased())
        var t = Array(repeating: Array(repeating: 0, count: b.count + 1), count: a.count + 1)
        for i in stride(from: a.count - 1, through: 0, by: -1) {
            for j in stride(from: b.count - 1, through: 0, by: -1) {
                t[i][j] = a[i] == b[j] ? t[i + 1][j + 1] + 1 : max(t[i + 1][j], t[i][j + 1])
            }
        }
        var out: [LetterMark] = []
        var i = 0, j = 0
        while i < a.count {
            if j < b.count, a[i] == b[j] {
                out.append(LetterMark(char: String(a[i]), ok: true)); i += 1; j += 1
            } else if j < b.count, t[i][j + 1] >= t[i + 1][j], t[i][j + 1] > 0 {
                j += 1
            } else {
                out.append(LetterMark(char: String(a[i]), ok: false)); i += 1
            }
        }
        return out
    }

    /// Szerkesztési távolság, a szomszédos betűk cseréje egy hibának számít.
    static func distance(_ x: String, _ y: String) -> Int {
        let a = Array(x), b = Array(y)
        if a.isEmpty || b.isEmpty { return max(a.count, b.count) }
        var d = Array(repeating: Array(repeating: 0, count: b.count + 1), count: a.count + 1)
        for i in 0...a.count { d[i][0] = i }
        for j in 0...b.count { d[0][j] = j }
        for i in 1...a.count {
            for j in 1...b.count {
                let c = a[i - 1] == b[j - 1] ? 0 : 1
                d[i][j] = min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c)
                if i > 1, j > 1, a[i - 1] == b[j - 2], a[i - 2] == b[j - 1] {
                    d[i][j] = min(d[i][j], d[i - 2][j - 2] + 1)
                }
            }
        }
        return d[a.count][b.count]
    }
}
