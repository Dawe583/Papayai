//
//  Skin.swift
//  PonkUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Dva skiny, Den a Noc, hodnoty přesně z preview/ponk.css.
//  Není to inverze. Světlo zůstává vlevo nahoře, mění se materiál.
//
//  DOKTRÍNA VZDUŠNOSTI: skin drží barvy a přechody, ale sám nic nekreslí.
//  Pozadí patří panelu, ne komponentě.
//

import SwiftUI

// MARK: - Skin

/// Sada materiálů jednoho skinu. Odpovídá bloku proměnných v ponk.css.
public struct PonkSkin: Sendable, Equatable {

    /// Název pro nastavení a pro VoiceOver.
    public let name: String
    /// Pravda u skinu Noc. Používá se tam, kde se liší směr rytiny.
    public let isNight: Bool

    /// Čelní panel přístroje, --panel-a a --panel-b.
    public let panelA: Color
    public let panelB: Color
    /// Vystouplá plocha předmětu, --surf-a a --surf-b.
    public let surfaceA: Color
    public let surfaceB: Color
    /// Zapuštěná plocha, lůžko a drážka, --well-a a --well-b.
    public let wellA: Color
    public let wellB: Color

    /// Světlá hrana nahoře vlevo, --hi.
    public let hi: Color
    /// Stín dole vpravo, --sh.
    public let sh: Color

    /// Tuš, --ink, --ink-2, --ink-3.
    public let ink: Color
    public let ink2: Color
    public let ink3: Color

    /// Vlasová linka, tmavá čára a pod ní světlá hrana, --rule-d a --rule-l.
    public let ruleDark: Color
    public let ruleLight: Color

    /// Sklo nad ciferníkem, --glass.
    public let glass: Color

    /// Rytina textu, --engrave. Barva a svislý posun stínu.
    public let engrave: Color
    public let engraveOffsetY: CGFloat

    /// Podklad stránky, --page.
    public let page: Color

    public init(
        name: String,
        isNight: Bool,
        panelA: Color,
        panelB: Color,
        surfaceA: Color,
        surfaceB: Color,
        wellA: Color,
        wellB: Color,
        hi: Color,
        sh: Color,
        ink: Color,
        ink2: Color,
        ink3: Color,
        ruleDark: Color,
        ruleLight: Color,
        glass: Color,
        engrave: Color,
        engraveOffsetY: CGFloat,
        page: Color
    ) {
        self.name = name
        self.isNight = isNight
        self.panelA = panelA
        self.panelB = panelB
        self.surfaceA = surfaceA
        self.surfaceB = surfaceB
        self.wellA = wellA
        self.wellB = wellB
        self.hi = hi
        self.sh = sh
        self.ink = ink
        self.ink2 = ink2
        self.ink3 = ink3
        self.ruleDark = ruleDark
        self.ruleLight = ruleLight
        self.glass = glass
        self.engrave = engrave
        self.engraveOffsetY = engraveOffsetY
        self.page = page
    }
}

// MARK: - Přechody

public extension PonkSkin {

    /// Plocha čelního panelu. Kreslí ji panel, ne komponenta.
    var panelGradient: LinearGradient {
        PonkLight.gradient(panelA, panelB)
    }

    /// Plocha vystouplého předmětu. Jen pro věc, kterou by šlo zvednout.
    var surfaceGradient: LinearGradient {
        PonkLight.gradient(surfaceA, surfaceB)
    }

    /// Plocha zapuštěná do panelu, lůžko a drážka.
    var wellGradient: LinearGradient {
        PonkLight.gradient(wellA, wellB)
    }
}

// MARK: - Dva skiny

public extension PonkSkin {

    /// Den, bílý smalt. Hodnoty z ponk.css, blok :root a .skin-den.
    static let den = PonkSkin(
        name: "Den",
        isNight: false,
        panelA: .ponkHex(0xF4F4F4),
        panelB: .ponkHex(0xE2E2E2),
        surfaceA: .ponkHex(0xF8F8F8),
        surfaceB: .ponkHex(0xDEDEDE),
        wellA: .ponkHex(0xDCDCDC),
        wellB: .ponkHex(0xF0F0F0),
        hi: Color(.sRGB, white: 1, opacity: 0.95),
        sh: Color(.sRGB, white: 0, opacity: 0.28),
        ink: .ponkHex(0x0A0A0A),
        ink2: .ponkHex(0x565656),
        ink3: .ponkHex(0x8C8C8C),
        ruleDark: Color(.sRGB, white: 0, opacity: 0.13),
        ruleLight: Color(.sRGB, white: 1, opacity: 0.92),
        glass: Color(.sRGB, white: 1, opacity: 0.5),
        engrave: Color(.sRGB, white: 1, opacity: 0.9),
        engraveOffsetY: 1,
        page: .ponkHex(0xECECEC)
    )

    /// Noc, černě eloxované tělo. Hodnoty z ponk.css, blok .skin-noc.
    /// Stíny se nepřevrací, jen je bílá slabší a černá hlubší.
    static let noc = PonkSkin(
        name: "Noc",
        isNight: true,
        panelA: .ponkHex(0x1B1B1B),
        panelB: .ponkHex(0x070707),
        surfaceA: .ponkHex(0x262626),
        surfaceB: .ponkHex(0x0D0D0D),
        wellA: .ponkHex(0x060606),
        wellB: .ponkHex(0x1E1E1E),
        hi: Color(.sRGB, white: 1, opacity: 0.13),
        sh: Color(.sRGB, white: 0, opacity: 0.85),
        ink: .ponkHex(0xF4F4F4),
        ink2: .ponkHex(0xA2A2A2),
        ink3: .ponkHex(0x6D6D6D),
        ruleDark: Color(.sRGB, white: 0, opacity: 0.8),
        ruleLight: Color(.sRGB, white: 1, opacity: 0.07),
        glass: Color(.sRGB, white: 1, opacity: 0.05),
        engrave: Color(.sRGB, white: 0, opacity: 0.9),
        engraveOffsetY: -1,
        page: .ponkHex(0x0B0B0B)
    )

    /// Skin podle systémového režimu. Ruční volba v nastavení má přednost.
    static func system(_ scheme: ColorScheme) -> PonkSkin {
        scheme == .dark ? .noc : .den
    }
}

// MARK: - Environment

/// Klíč prostředí. Výchozí je Den, aby náhledy fungovaly bez nastavení.
public struct PonkSkinKey: EnvironmentKey {
    public static let defaultValue: PonkSkin = .den
}

public extension EnvironmentValues {
    var ponkSkin: PonkSkin {
        get { self[PonkSkinKey.self] }
        set { self[PonkSkinKey.self] = newValue }
    }
}

public extension View {

    /// Nastaví skin pro celý podstrom. Nekreslí pozadí, to je věc panelu.
    func ponkSkin(_ skin: PonkSkin) -> some View {
        environment(\.ponkSkin, skin)
    }

    /// Nastaví skin podle systémového režimu.
    func ponkSkin(for scheme: ColorScheme) -> some View {
        environment(\.ponkSkin, .system(scheme))
    }
}
