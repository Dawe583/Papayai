//
//  Typography.swift
//  EtalonUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Styly lbl, hero, title, num a txt. Hodnoty z preview/etalon.css.
//  Všechna čísla jsou tabulková, v přístroji se číslice nesmí kývat.
//
//  DOKTRÍNA VZDUŠNOSTI: text nemá pozadí ani rámeček. Hierarchii nese
//  velikost, tón tuše a rytina, ne krabička kolem textu.
//
//  Rytina (engrave) patří jen na popisky a štítky. Na běžný text nikdy,
//  při malé velikosti zhoršuje čitelnost.
//

import SwiftUI

// MARK: - Písma

/// Písma se přebírají z webu dsak.tech, obě self hostovaná, licence OFL.
/// Soubory v balíčku zatím nejsou, viz ios/README.md. Než se přibalí,
/// Font.custom sáhne po systémovém písmu, takže se nic nerozbije.
public enum EtalonFonts {

    /// Instrument Serif na velká čísla, nadpisy a gravírované popisky.
    public static let serifName = "InstrumentSerif-Regular"
    /// Google Sans Flex na rozhraní, seznamy a text.
    public static let sansName = "GoogleSansFlex-Regular"

    /// Rytina do kovu. Tabulkové číslice se u vlastního písma musí ověřit,
    /// systémová varianta je má vždy.
    public static func serif(_ size: CGFloat, relativeTo style: Font.TextStyle = .body) -> Font {
        Font.custom(serifName, size: size, relativeTo: style).monospacedDigit()
    }

    /// Rozhraní a běžný text.
    public static func sans(
        _ size: CGFloat,
        weight: Font.Weight = .regular,
        relativeTo style: Font.TextStyle = .body
    ) -> Font {
        Font.custom(sansName, size: size, relativeTo: style).weight(weight)
    }

    /// Systémová náhrada, kdyby vlastní písma nebyla k dispozici.
    public static func systemSerif(_ size: CGFloat) -> Font {
        .system(size: size, weight: .regular, design: .serif).monospacedDigit()
    }

    /// Přepočet CSS prostrkání v em na body.
    public static func tracking(em: CGFloat, size: CGFloat) -> CGFloat {
        em * size
    }

    /// Přiblížení CSS line-height. SwiftUI přidává mezeru navíc k výchozímu
    /// prokladu písma, proto se odečítá zhruba 1.2 násobek velikosti.
    /// Hodnoty pod 1.2 vyjdou na nulu, těsnější proklad se takhle udělat nedá.
    public static func lineSpacing(size: CGFloat, lineHeight: CGFloat) -> CGFloat {
        max(0, size * lineHeight - size * 1.2)
    }
}

// MARK: - Rytina

/// Rytina do materiálu. Den má bílý stín dolů, Noc černý nahoru.
/// Jen na popisky a štítky.
public struct EtalonEngraved: ViewModifier {
    @Environment(\.etalonSkin) private var skin

    public init() {}

    public func body(content: Content) -> some View {
        content.shadow(color: skin.engrave, radius: 0, x: 0, y: skin.engraveOffsetY)
    }
}

// MARK: - Styly textu

/// Rytý mikropopisek, .lbl. Nese hierarchii místo nadpisů v rámečcích.
public struct EtalonLabelStyle: ViewModifier {
    @Environment(\.etalonSkin) private var skin

    public init() {}

    public func body(content: Content) -> some View {
        content
            .font(EtalonFonts.sans(9.5, weight: .medium, relativeTo: .caption2))
            .tracking(EtalonFonts.tracking(em: 0.22, size: 9.5))
            .textCase(.uppercase)
            .foregroundStyle(skin.ink3)
            .modifier(EtalonEngraved())
    }
}

/// Hlavní číslo obrazovky, .hero. Jedno na obrazovku, nikdy dvě.
public struct EtalonHeroStyle: ViewModifier {
    @Environment(\.etalonSkin) private var skin
    private let size: CGFloat

    /// Malá varianta odpovídá .hero.sm.
    public init(small: Bool = false) {
        self.size = small ? 44 : 62
    }

    public func body(content: Content) -> some View {
        content
            .font(EtalonFonts.serif(size, relativeTo: .largeTitle))
            .tracking(EtalonFonts.tracking(em: -0.015, size: size))
            .foregroundStyle(skin.ink)
            .modifier(EtalonEngraved())
    }
}

/// Jednotka za hlavním číslem, .hero .unit. Bez rytiny, potlačená tuš.
public struct EtalonUnitStyle: ViewModifier {
    @Environment(\.etalonSkin) private var skin

    public init() {}

    public func body(content: Content) -> some View {
        content
            .font(EtalonFonts.sans(15, relativeTo: .body))
            .foregroundStyle(skin.ink3)
            .padding(.leading, EtalonSpace.s1)
    }
}

/// Název obrazovky nebo věci, .title.
public struct EtalonTitleStyle: ViewModifier {
    @Environment(\.etalonSkin) private var skin
    private let size: CGFloat

    /// Malá varianta odpovídá .title.sm.
    public init(small: Bool = false) {
        self.size = small ? 21 : 27
    }

    public func body(content: Content) -> some View {
        content
            .font(EtalonFonts.serif(size, relativeTo: .title2))
            .tracking(EtalonFonts.tracking(em: -0.01, size: size))
            .lineSpacing(EtalonFonts.lineSpacing(size: size, lineHeight: 1.15))
            .foregroundStyle(skin.ink)
    }
}

/// Číslo v řádku, .num. Serif, tabulkové číslice.
public struct EtalonNumStyle: ViewModifier {
    @Environment(\.etalonSkin) private var skin

    public init() {}

    public func body(content: Content) -> some View {
        content
            .font(EtalonFonts.serif(21, relativeTo: .title3))
            .foregroundStyle(skin.ink)
    }
}

/// Běžný text, .txt a .txt.lg.
public struct EtalonTextStyle: ViewModifier {
    @Environment(\.etalonSkin) private var skin
    private let size: CGFloat

    public init(large: Bool = false) {
        self.size = large ? 16 : 14.5
    }

    public func body(content: Content) -> some View {
        content
            .font(EtalonFonts.sans(size, relativeTo: .body))
            .lineSpacing(EtalonFonts.lineSpacing(size: size, lineHeight: 1.5))
            .foregroundStyle(skin.ink)
    }
}

/// Popisek slotu v liště, .slot .nm. Nejmenší rytina v appce.
public struct EtalonSlotNameStyle: ViewModifier {
    @Environment(\.etalonSkin) private var skin
    private let isOn: Bool

    public init(isOn: Bool) {
        self.isOn = isOn
    }

    public func body(content: Content) -> some View {
        content
            .font(EtalonFonts.sans(8, weight: .regular, relativeTo: .caption2))
            .tracking(EtalonFonts.tracking(em: 0.14, size: 8))
            .textCase(.uppercase)
            .foregroundStyle(isOn ? skin.ink : skin.ink3)
            .modifier(EtalonEngraved())
    }
}

// MARK: - Zkratky

public extension View {

    /// Rytý mikropopisek.
    func etalonLabel() -> some View { modifier(EtalonLabelStyle()) }

    /// Hlavní číslo obrazovky.
    func etalonHero(small: Bool = false) -> some View { modifier(EtalonHeroStyle(small: small)) }

    /// Jednotka za hlavním číslem.
    func etalonUnit() -> some View { modifier(EtalonUnitStyle()) }

    /// Název obrazovky nebo věci.
    func etalonTitle(small: Bool = false) -> some View { modifier(EtalonTitleStyle(small: small)) }

    /// Číslo v řádku.
    func etalonNum() -> some View { modifier(EtalonNumStyle()) }

    /// Běžný text.
    func etalonText(large: Bool = false) -> some View { modifier(EtalonTextStyle(large: large)) }

    /// Popisek slotu v liště.
    func etalonSlotName(isOn: Bool) -> some View { modifier(EtalonSlotNameStyle(isOn: isOn)) }

    /// Rytina. Jen na popisky a štítky.
    func etalonEngraved() -> some View { modifier(EtalonEngraved()) }
}

// MARK: - Tón tuše

/// Potlačený a ještě víc potlačený text, .dim a .muted.
public struct EtalonInkTone: ViewModifier {
    @Environment(\.etalonSkin) private var skin

    public enum Level: Sendable {
        case full
        case dim
        case muted
    }

    private let level: Level

    public init(_ level: Level) {
        self.level = level
    }

    public func body(content: Content) -> some View {
        switch level {
        case .full: return AnyView(content.foregroundStyle(skin.ink))
        case .dim: return AnyView(content.foregroundStyle(skin.ink2))
        case .muted: return AnyView(content.foregroundStyle(skin.ink3))
        }
    }
}

public extension View {
    /// Potlačený text, .dim.
    func etalonDim() -> some View { modifier(EtalonInkTone(.dim)) }
    /// Nejvíc potlačený text, .muted.
    func etalonMuted() -> some View { modifier(EtalonInkTone(.muted)) }
}
