//
//  Depth.swift
//  EtalonUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Stupnice hloubky E1 až E4 a EIN.
//
//  DOKTRÍNA VZDUŠNOSTI, tvrdé pravidlo:
//  Komponenta NESMÍ mít výchozí pozadí ani stín. Pozadí je věc panelu.
//  etalonRaised() se používá jen na skutečné předměty, tedy na věc, kterou
//  by šlo z panelu zvednout do ruky. Na text, ikonu, řádek seznamu ani
//  na skupinu prvků se hloubka nedává. Na obrazovce je nejvýš jeden
//  vystupující přístroj, zbytek je rytina a vzduch.
//
//  Převod z CSS: box-shadow má rozostření v celé šířce, SwiftUI má poloměr.
//  Proto je poloměr vždy polovina CSS hodnoty.
//

import SwiftUI

// MARK: - Popis jednoho stínu

/// Jeden stín, hodnoty v CSS zápisu (posun a rozostření).
public struct EtalonShadow: Sendable, Equatable {
    public let x: CGFloat
    public let y: CGFloat
    /// Rozostření podle CSS.
    public let blur: CGFloat

    public init(x: CGFloat, y: CGFloat, blur: CGFloat) {
        self.x = x
        self.y = y
        self.blur = blur
    }

    /// Poloměr pro SwiftUI, tedy polovina CSS rozostření.
    public var radius: CGFloat { blur / 2 }
}

// MARK: - Stupnice hloubky

/// Úrovně vystoupení. E0 (podklad panelu) nemá stín, proto v seznamu není.
/// Hodnoty E1 až E3 a EIN jsou z etalon.css, E4 z docs/03-design.md,
/// protože v CSS zatím dialog nad vším není.
public enum EtalonDepth: Sendable, CaseIterable {
    /// Drobná dlaždice, štítek.
    case e1
    /// Karta, tlačítko.
    case e2
    /// Vysunutý modul, knoflík.
    case e3
    /// Dialog nad vším.
    case e4

    /// Světlá hrana nahoře vlevo.
    public var light: EtalonShadow {
        switch self {
        case .e1: return EtalonShadow(x: -4, y: -4, blur: 10)
        case .e2: return EtalonShadow(x: -9, y: -9, blur: 20)
        case .e3: return EtalonShadow(x: -13, y: -13, blur: 27)
        case .e4: return EtalonShadow(x: -16, y: -16, blur: 34)
        }
    }

    /// Stín dole vpravo.
    public var dark: EtalonShadow {
        switch self {
        case .e1: return EtalonShadow(x: 5, y: 6, blur: 12)
        case .e2: return EtalonShadow(x: 11, y: 13, blur: 27)
        case .e3: return EtalonShadow(x: 16, y: 19, blur: 38)
        case .e4: return EtalonShadow(x: 22, y: 26, blur: 52)
        }
    }
}

/// EIN, tedy zapuštění, stisk a sklo. Hodnoty z etalon.css, třída .ein.
public enum EtalonInset {
    public static let dark = EtalonShadow(x: 6, y: 6, blur: 14)
    public static let light = EtalonShadow(x: -6, y: -6, blur: 14)
}

// MARK: - Vnitřní stín

/// Vnitřní stín pro libovolný tvar. SwiftUI vnitřní stín přímo neumí,
/// tak se kreslí obtažením tvaru, rozostřením a maskou zpátky do tvaru.
/// Je to přiblížení CSS zápisu inset, ne přesná shoda.
public struct EtalonInnerShadow<S: Shape>: View {
    private let shape: S
    private let color: Color
    private let shadow: EtalonShadow

    public init(shape: S, color: Color, shadow: EtalonShadow) {
        self.shape = shape
        self.color = color
        self.shadow = shadow
    }

    public var body: some View {
        shape
            .stroke(color, lineWidth: shadow.blur)
            .offset(x: shadow.x, y: shadow.y)
            .blur(radius: shadow.radius)
            .mask { shape.fill(Color.black) }
            .allowsHitTesting(false)
    }
}

// MARK: - Modifikátory

/// Vystoupení. Dva stíny, světlo vlevo nahoře, stín vpravo dole.
/// Modifikátor kreslí jen stíny, žádné pozadí. Aby byl stín vidět,
/// musí mít prvek vlastní plochu, například tvar vyplněný
/// skin.surfaceGradient.
public struct EtalonRaised: ViewModifier {
    @Environment(\.etalonSkin) private var skin
    private let level: EtalonDepth

    public init(level: EtalonDepth) {
        self.level = level
    }

    public func body(content: Content) -> some View {
        content
            .shadow(color: skin.hi, radius: level.light.radius, x: level.light.x, y: level.light.y)
            .shadow(color: skin.sh, radius: level.dark.radius, x: level.dark.x, y: level.dark.y)
    }
}

/// Zapuštění, EIN. Kreslí dva vnitřní stíny v obrysu tvaru.
/// Opět bez pozadí, plochu lůžka si dodá volající (skin.wellGradient).
public struct EtalonRecessed<S: Shape>: ViewModifier {
    @Environment(\.etalonSkin) private var skin
    private let shape: S
    private let dark: EtalonShadow
    private let light: EtalonShadow

    public init(shape: S, dark: EtalonShadow = EtalonInset.dark, light: EtalonShadow = EtalonInset.light) {
        self.shape = shape
        self.dark = dark
        self.light = light
    }

    public func body(content: Content) -> some View {
        content.overlay {
            ZStack {
                EtalonInnerShadow(shape: shape, color: skin.sh, shadow: dark)
                EtalonInnerShadow(shape: shape, color: skin.hi, shadow: light)
            }
        }
    }
}

public extension View {

    /// Vystoupení podle stupnice. Jen na skutečné předměty.
    func etalonRaised(_ level: EtalonDepth = .e2) -> some View {
        modifier(EtalonRaised(level: level))
    }

    /// Zkrácený zápis, stejná věc jako etalonRaised.
    func raised(level: EtalonDepth = .e2) -> some View {
        etalonRaised(level)
    }

    /// Zapuštění do panelu v obrysu daného tvaru.
    func etalonRecessed<S: Shape>(in shape: S) -> some View {
        modifier(EtalonRecessed(shape: shape))
    }

    /// Zapuštění s výchozím zaoblením předmětu (20 bodů).
    func recessed() -> some View {
        etalonRecessed(in: RoundedRectangle(cornerRadius: EtalonRadius.object, style: .continuous))
    }

    /// Zapuštění v daném tvaru, zkrácený zápis.
    func recessed<S: Shape>(in shape: S) -> some View {
        etalonRecessed(in: shape)
    }

    /// Vlastní dvojice vnitřních stínů, když prvek potřebuje jiné hodnoty
    /// než EIN. Používá se u drobných věcí (lůžko medailonu, terč, drážka).
    func etalonRecessed<S: Shape>(in shape: S, dark: EtalonShadow, light: EtalonShadow) -> some View {
        modifier(EtalonRecessed(shape: shape, dark: dark, light: light))
    }
}
