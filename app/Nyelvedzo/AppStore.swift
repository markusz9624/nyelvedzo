import AVFoundation
import SwiftUI

/// Az app állapota: a szótár és a haladásod. Minden változás után ment.
@MainActor
final class AppStore: ObservableObject {
    @Published private(set) var planner = Planner(lib: Library.load())
    @Published private(set) var updateNote = ""
    @Published private(set) var updating = false
    @Published var progress: Progress { didSet { save() } }

    private static var file: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("haladas.json")
    }

    init() {
        if let data = try? Data(contentsOf: AppStore.file),
           let p = try? JSONDecoder().decode(Progress.self, from: data) {
            progress = p
        } else {
            progress = Progress()
        }
    }

    private func save() {
        guard let data = try? JSONEncoder().encode(progress) else { return }
        try? data.write(to: AppStore.file, options: .atomic)
    }

    /// Megnézi a szerveren, van-e újabb szócsomag. Ha nincs net vagy szerver, minden marad a régiben.
    func update() async {
        guard !updating else { return }
        guard let base = Updater.address(progress.server) else {
            updateNote = progress.server.isEmpty ? "" : "Ez a cím nem jó. Így kezdődjön: http:// vagy https://"
            return
        }
        updating = true
        defer { updating = false }
        do {
            guard let data = try await Updater.fetch(base, newerThan: planner.lib.version) else {
                updateNote = "Naprakész, \(planner.lib.words.count) szó."
                return
            }
            let lib = try Library.parse(data)
            try data.write(to: Library.cache, options: .atomic)
            planner = Planner(lib: lib)
            updateNote = "Frissítve, most \(lib.words.count) szó van."
        } catch is Library.Problem {
            updateNote = "A letöltött csomag hibás, a régi maradt."
        } catch is DecodingError {
            updateNote = "A letöltött csomag hibás, a régi maradt."
        } catch {
            updateNote = "Nem értem el a szervert. A letöltött szavakkal net nélkül is tanulhatsz."
        }
    }

    var dueCount: Int { planner.due(progress, now: Date()).count }
    var newCount: Int {
        dueCount > Planner.backlogLimit
            ? 0 : planner.newWords(progress, now: Date(), count: progress.newLeft(now: Date())).count
    }
    /// Nincs több új szó a szinten a választott témákban.
    var levelFinished: Bool { planner.newWords(progress, now: Date(), count: 1).isEmpty }
    func seen(_ level: Level) -> Int { planner.lib.words.filter { $0.level == level && progress.cards[$0.id] != nil }.count }
    func total(_ level: Level) -> Int { planner.lib.words.filter { $0.level == level }.count }
}

/// A tartalomszerver hívásai. Személyes adatot nem küld, csak letölt.
enum Updater {
    struct Info: Decodable { let version: Int }

    static func address(_ text: String) -> URL? {
        var t = text.trimmingCharacters(in: .whitespacesAndNewlines)
        while t.hasSuffix("/") { t.removeLast() }
        guard let u = URL(string: t), u.scheme == "http" || u.scheme == "https", u.host != nil else { return nil }
        return u
    }

    static func fetch(_ base: URL, newerThan version: Int) async throws -> Data? {
        let info = try JSONDecoder().decode(Info.self, from: try await get(base.appendingPathComponent("api/version")))
        guard info.version > version else { return nil }
        return try await get(base.appendingPathComponent("api/content"))
    }

    private static func get(_ url: URL) async throws -> Data {
        let request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10)
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return data
    }
}

/// Angol felolvasás a telefon saját hangjával, internet nélkül.
@MainActor
final class Speaker {
    static let shared = Speaker()
    private let synth = AVSpeechSynthesizer()

    func say(_ text: String, slow: Bool = false) {
        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .spokenAudio, options: [.duckOthers])
        synth.stopSpeaking(at: .immediate)
        let u = AVSpeechUtterance(string: text)
        u.voice = AVSpeechSynthesisVoice(language: "en-US")
        u.rate = AVSpeechUtteranceDefaultSpeechRate * (slow ? 0.6 : 0.9)
        synth.speak(u)
    }
}
