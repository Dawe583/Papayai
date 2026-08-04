//
//  Depth.swift
//  PonkUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Stupnice hloubky E1 až E4 a EIN.
//
//  DOKTRÍNA VZDUŠNOSTI, tvrdé pravidlo:
//  Komponenta NESMÍ mít výchozí pozadí ani stín. Pozadí je věc panelu.
//  ponkRaised() se používá jen na skutečné předměty, tedy na věc, kterou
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
public struct PonkShadow: Sendable, Equatable {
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
/// Hodnoty E1 až E3 a EIN jsou z ponk.css, E4 z docs/03-design.md,
/// protože v CSS zatím dialog nad vším není.
public enum PonkDepth: Sendable, CaseIterable {
    /// Drobná dlaždice, štítek.
    case e1
    /// Karta, tlačítko.
    case e2
    /// Vysunutý modul, knoflík.
    case e3
    /// Dialog nad vším.
    case e4

    /// Světlá hrana nahoře vlevo.
    public var light: PonkShadow {
        switch self {
        case .e1: return PonkShadow(x: -4, y: -4, blur: 10)
        case .e2: return PonkShadow(x: -9, y: -9, blur: 20)
        case .e3: return PonkShadow(x: -13, y: -13, blur: 27)
        case .e4: return PonkShadow(x: -16, y: -16, blur: 34)
        }
    }

    /// Stín dole vpravo.
    public var dark: PonkShadow {
        switch self {
        case .e1: return PonkShadow(x: 5, y: 6, blur: 12)
        case .e2: return PonkShadow(x: 11, y: 13, blur: 27)
        case .e3: return PonkShadow(x: 16, y: 19, blur: 38)
        case .e4: return PonkShadow(x: 22, y: 26, blur: 52)
        }
    }
}

/// EIN, tedy zapuštění, stisk a sklo. Hodnoty z ponk.css, třída .ein.
public enum PonkInset {
    public static let dark = PonkShadow(x: 6, y: 6, blur: 14)
    public static let light = PonkShadow(x: -6, y: -6, blur: 14)
}

// MARK: - Vnitřní stín

/// Vnitřní stín pro libovolný tvar. SwiftUI vnitřní stín přímo neumí,
/// tak se kreslí obtažením tvaru, rozostřením a maskou zpátky do tvaru.
/// Je to přiblížení CSS zápisu inset, ne přesná shoda.
public struct PonkInnerShadow<S: Shape>: View {
    private let shape: S
    private let color: Color
    private let shadow: PonkShadow

    public init(shape: S, color: Color, shadow: PonkShadow) {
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
public struct PonkRaised: ViewModifier {
    @Environment(\.ponkSkin) private var skin
    private let level: PonkDepth

    public init(level: PonkDepth) {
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
public struct PonkRecessed<S: Shape>: ViewModifier {
    @Environment(\.ponkSkin) private var skin
    private let shape: S
    private let dark: PonkShadow
    private let light: PonkShadow

    public init(shape: S, dark: PonkShadow = PonkInset.dark, light: PonkShadow = PonkInset.light) {
        self.shape = shape
        self.dark = dark
        self.light = light
    }

    public func body(content: Content) -> some View {
        content.overlay {
            ZStack {
                PonkInnerShadow(shape: shape, color: skin.sh, shadow: dark)
                PonkInnerShadow(shape: shape, color: skin.hi, shadow: light)
            }
        }
    }
}

public extension View {

    /// Vystoupení podle stupnice. Jen na skutečné předměty.
    func ponkRaised(_ level: PonkDepth = .e2) -> some View {
        modifier(PonkRaised(level: level))
    }

    /// Zkrácený zápis, stejná věc jako ponkRaised.
    func raised(level: PonkDepth = .e2) -> some View {
        ponkRaised(level)
    }

    /// Zapuštění do panelu v obrysu daného tvaru.
    func ponkRecessed<S: Shape>(in shape: S) -> some View {
        modifier(PonkRecessed(shape: shape))
    }

    /// Zapuštění s výchozím zaoblením předmětu (20 bodů).
    func recessed() -> some View {
        ponkRecessed(in: RoundedRectangle(cornerRadius: PonkRadius.object, style: .continuous))
    }

    /// Zapuštění v daném tvaru, zkrácený zápis.
    func recessed<S: Shape>(in shape: S) -> some View {
        ponkRecessed(in: shape)
    }

    /// Vlastní dvojice vnitřních stínů, když prvek potřebuje jiné hodnoty
    /// než EIN. Používá se u drobných věcí (lůžko medailonu, terč, drážka).
    func ponkRecessed<S: Shape>(in shape: S, dark: PonkShadow, light: PonkShadow) -> some View {
        modifier(PonkRecessed(shape: shape, dark: dark, light: light))
    }
}
