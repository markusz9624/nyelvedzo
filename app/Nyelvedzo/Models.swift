import Foundation

/// Nehézségi szint. A nyers érték a words.json-ban szereplő betű.
enum Level: String, Codable, CaseIterable, Identifiable {
    case alap = "A", kozep = "K", felso = "F"
    var id: String { rawValue }
    var title: String {
        switch self {
        case .alap: return "Alap"
        case .kozep: return "Közép"
        case .felso: return "Felső"
        }
    }
    var info: String {
        switch self {
        case .alap: return "Leggyakoribb szavak, rövid mondatok"
        case .kozep: return "Gyakran kevert szavak, szókapcsolatok"
        case .felso: return "Árnyalatok, választékos szavak"
        }
    }
}

enum Topic: String, Codable, CaseIterable, Identifiable {
    case game = "g", music = "m", daily = "d", people = "p", work = "w", travel = "t"
    var id: String { rawValue }
    var title: String {
        switch self {
        case .game: return "Játékok"
        case .music: return "Zene"
        case .daily: return "Mindennapok"
        case .people: return "Emberek"
        case .work: return "Munka"
        case .travel: return "Utazás"
        }
    }
}

struct Word: Codable, Identifiable, Hashable {
    let en: String
    let hu: [String]
    let pos: String
    let topic: Topic
    let level: Level
    let ex: String
    let exHu: String
    var id: String { en }
    var huText: String { hu.joined(separator: ", ") }

    /// Az angol példamondat, a tanult szó helyén vonallal.
    var gapped: String {
        let pattern = "(?<!\\w)" + NSRegularExpression.escapedPattern(for: en) + "(?!\\w)"
        guard let r = ex.range(of: pattern, options: [.regularExpression, .caseInsensitive]) else { return ex }
        return ex.replacingCharacters(in: r, with: "_____")
    }
}

/// Könnyen összekeverhető szavak feladata.
struct PairItem: Codable, Identifiable, Hashable {
    let level: Level
    let text: String
    let answer: String
    let wrong: [String]
    let hu: String
    let why: String
    var id: String { text }
    var filled: String { text.replacingOccurrences(of: "___", with: answer) }
}

struct Library: Codable {
    let version: Int
    let words: [Word]
    let pairs: [PairItem]

    static func load() -> Library {
        let own = Bundle.main.url(forResource: "words", withExtension: "json")
            .flatMap { try? Data(contentsOf: $0) }.flatMap { try? parse($0) }
        let downloaded = (try? Data(contentsOf: cache)).flatMap { try? parse($0) }
        // A letöltött csomag csak akkor nyer, ha frissebb, mint amit az app magával hozott.
        if let d = downloaded, d.version > (own?.version ?? 0) { return d }
        return own ?? Library(version: 0, words: [], pairs: [])
    }

    static var cache: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("szocsomag.json")
    }

    enum Problem: Error { case damaged }

    /// Csak ép, értelmes csomagot fogad el, így egy hibás letöltés nem ronthatja el az appot.
    static func parse(_ data: Data) throws -> Library {
        let lib = try JSONDecoder().decode(Library.self, from: data)
        guard lib.words.count >= 50,
              Set(lib.words.map(\.id)).count == lib.words.count,
              Set(lib.pairs.map(\.id)).count == lib.pairs.count,
              lib.words.allSatisfy({ !$0.en.isEmpty && !$0.hu.isEmpty }),
              lib.pairs.allSatisfy({ !$0.wrong.isEmpty })
        else { throw Problem.damaged }
        return lib
    }
}
