import SwiftUI

extension Color {
    init(hex: UInt32) {
        self.init(red: Double((hex >> 16) & 255) / 255, green: Double((hex >> 8) & 255) / 255, blue: Double(hex & 255) / 255)
    }
    static let ink = Color(hex: 0x14213D)
    static let paper = Color(hex: 0xF3F5FB)
    static let lexika = Color(hex: 0x1D3FBB)
    static let nyelvtan = Color(hex: 0xFFB52E)
    static let kommunikacio = Color(hex: 0xA9E5CF)
    static let pale = Color(hex: 0xE3E9FB)
}

extension Font {
    static func display(_ size: CGFloat) -> Font { .system(size: size, weight: .heavy, design: .rounded) }
}

/// Nagy, teljes szélességű gomb.
struct BigButton: ButtonStyle {
    var fill = Color.ink
    var text = Color.white
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.headline)
            .frame(maxWidth: .infinity, minHeight: 56)
            .foregroundStyle(text)
            .background(fill, in: RoundedRectangle(cornerRadius: 18))
            .opacity(configuration.isPressed ? 0.75 : 1)
    }
}

/// Kiválasztható kis gomb (szint, irány, téma).
struct Chip: View {
    let title: String
    let on: Bool
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.subheadline.weight(.semibold))
                .multilineTextAlignment(.center)
                .padding(.horizontal, 10)
                .frame(maxWidth: .infinity, minHeight: 46)
                .foregroundStyle(on ? Color.white : Color.ink)
                .background(on ? Color.lexika : Color.white, in: RoundedRectangle(cornerRadius: 14))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

struct Panel<Content: View>: View {
    @ViewBuilder let content: Content
    var body: some View {
        VStack(alignment: .leading, spacing: 10) { content }
            .padding(18)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Color.white, in: RoundedRectangle(cornerRadius: 20))
    }
}
