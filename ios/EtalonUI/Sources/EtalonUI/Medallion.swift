//
//  Medallion.swift
//  EtalonUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Medailon, tedy terč s vroubkovaným prstencem, lůžko vyfrézované do panelu
//  a logo. Hodnoty z preview/etalon.css, pravidla z docs/03-design.md.
//
//  Medailon je jediný trvale vystupující předmět v celé appce a jediný prvek,
//  který přesahuje přes hranu jiného prvku. Proto smí mít plochu i stín.
//  Zbytek balíčku se tímhle neřídí, viz doktrína vzdušnosti v Depth.swift:
//  komponenta nemá výchozí pozadí ani stín, pozadí je věc panelu.
//

import SwiftUI

// MARK: - Míry

/// Míry medailonu. Poměry vychází z .medallion v etalon.css (60 bodů).
public enum EtalonMedallionMetrics {
    /// Průměr terče, .medallion.
    public static let diameter: CGFloat = 60
    /// Průměr lůžka v liště, .dock .well-round.
    public static let wellDiameter: CGFloat = 72
    /// Zapuštěná plocha uvnitř terče, .medallion .face, tedy 42 ze 60.
    public static let faceRatio: CGFloat = 42.0 / 60.0
    /// Logo, .medallion .logo, tedy 21 ze 60.
    public static let logoRatio: CGFloat = 21.0 / 60.0
    /// Šířka prstence. Maska v CSS jde od 20 do 30 bodů, tedy šestina průměru.
    public static let ringRatio: CGFloat = 1.0 / 6.0
    /// Pod tímhle průměrem se vroubkování vypouští, jinak se slije do šedé.
    /// Zdroj: docs/03-design.md, pravidla medailonu.
    public static let knurlMinimumDiameter: CGFloat = 48
    /// Nejmenší cíl dotyku podle přístupnosti.
    public static let minimumHitTarget: CGFloat = 44
}

// MARK: - Vroubkovaný prstenec

/// Vroubkování prstence. V CSS je to repeating-conic-gradient
/// s periodou 5.6 stupně a zubem širokým 2.2 stupně, tedy 64 zubů dokola.
public struct EtalonKnurledRing: View {

    /// Počet zubů, 360 děleno 5.6 vyjde na 64.
    public static let teeth: Int = 64
    /// Šířka zubu ve stupních.
    public static let toothDegrees: Double = 2.2

    private let color: Color
    private let ringWidth: CGFloat

    public init(color: Color, ringWidth: CGFloat) {
        self.color = color
        self.ringWidth = ringWidth
    }

    public var body: some View {
        Canvas { context, size in
            let center = CGPoint(x: size.width / 2, y: size.height / 2)
            let outer = min(size.width, size.height) / 2
            let inner = max(0, outer - ringWidth)
            let period = 360.0 / Double(Self.teeth)

            for index in 0..<Self.teeth {
                let start = Angle.degrees(Double(index) * period)
                let end = Angle.degrees(Double(index) * period + Self.toothDegrees)

                var path = Path()
                path.addArc(center: center, radius: outer, startAngle: start, endAngle: end, clockwise: false)
                path.addArc(center: center, radius: inner, startAngle: end, endAngle: start, clockwise: true)
                path.closeSubpath()

                context.fill(path, with: .color(color))
            }
        }
        .accessibilityHidden(true)
    }
}

// MARK: - Logo

/// Logo z dsak.tech. Vždy jako maska, obarvené aktuální tuší.
/// Nikdy se nedeformuje, nerotuje, nedostává vlastní stín ani obrys.
/// Balíček obrázek zatím neobsahuje, proto se předává zvenku. Když se
/// nepředá, kreslí se náhradní značka, ať je něco vidět. Viz ios/README.md.
public struct EtalonLogo: View {
    @Environment(\.etalonSkin) private var skin

    private let image: Image?
    private let size: CGFloat

    public init(image: Image? = nil, size: CGFloat = 21) {
        self.image = image
        self.size = size
    }

    public var body: some View {
        Group {
            if let image {
                image
                    .resizable()
                    .renderingMode(.template)
                    .aspectRatio(contentMode: .fit)
            } else {
                EtalonLogoPlaceholder()
            }
        }
        .frame(width: size, height: size)
        .foregroundStyle(skin.ink)
        .accessibilityHidden(true)
    }
}

/// Náhradní značka, než bude logo jako vektor. Svisle symetrická,
/// aby na kruhový terč sedla bez optického dorovnávání.
public struct EtalonLogoPlaceholder: View {
    @Environment(\.etalonSkin) private var skin

    public init() {}

    public var body: some View {
        GeometryReader { proxy in
            let w = proxy.size.width
            let h = proxy.size.height
            Path { path in
                path.move(to: CGPoint(x: w / 2, y: 0))
                path.addLine(to: CGPoint(x: w, y: h / 2))
                path.addLine(to: CGPoint(x: w / 2, y: h))
                path.addLine(to: CGPoint(x: 0, y: h / 2))
                path.closeSubpath()
            }
            .fill(skin.ink)
        }
    }
}

// MARK: - Lůžko

/// Kruhové lůžko vyfrézované do panelu. Odpovídá .dock .well-round.
/// Plocha je panelový přechod, ne plocha předmětu, protože lůžko je díra
/// v panelu, ne věc na něm.
public struct EtalonMedallionWell: View {
    @Environment(\.etalonSkin) private var skin

    private let diameter: CGFloat

    public init(diameter: CGFloat = EtalonMedallionMetrics.wellDiameter) {
        self.diameter = diameter
    }

    public var body: some View {
        Circle()
            .fill(skin.panelGradient)
            .frame(width: diameter, height: diameter)
            .etalonRecessed(
                in: Circle(),
                dark: EtalonShadow(x: 3, y: 3, blur: 8),
                light: EtalonShadow(x: -3, y: -3, blur: 8)
            )
            .accessibilityHidden(true)
    }
}

// MARK: - Medailon

/// Medailon. Hlavní tlačítko appky.
/// Stisk otevře nabídku, podržení zápis, otočení skok (chování zatím
/// neřeší tenhle soubor, tady je jen tvar a stisk).
public struct EtalonMedallion: View {

    private let diameter: CGFloat
    private let logo: Image?
    private let isRunning: Bool
    private let label: String
    private let action: () -> Void

    /// - Parameters:
    ///   - isRunning: při běžících stopkách se prstenec pomalu otáčí,
    ///     jedna otáčka za 34 sekund.
    ///   - label: popis pro VoiceOver, funkčně, ne "obrázek".
    public init(
        diameter: CGFloat = EtalonMedallionMetrics.diameter,
        logo: Image? = nil,
        isRunning: Bool = false,
        label: String = "Medailon, hlavní nabídka",
        action: @escaping () -> Void
    ) {
        self.diameter = diameter
        self.logo = logo
        self.isRunning = isRunning
        self.label = label
        self.action = action
    }

    public var body: some View {
        Button(action: action) {
            EtalonLogo(image: logo, size: diameter * EtalonMedallionMetrics.logoRatio)
        }
        .buttonStyle(EtalonMedallionButtonStyle(diameter: diameter, isRunning: isRunning))
        .accessibilityLabel(Text(label))
        .frame(
            minWidth: EtalonMedallionMetrics.minimumHitTarget,
            minHeight: EtalonMedallionMetrics.minimumHitTarget
        )
    }
}

/// Styl tlačítka. Vlastní kreslení terče kolem předaného loga.
/// Prostředí se čte až v těle, ButtonStyle sám na @Environment spolehnout nejde.
public struct EtalonMedallionButtonStyle: ButtonStyle {

    private let diameter: CGFloat
    private let isRunning: Bool

    public init(diameter: CGFloat = EtalonMedallionMetrics.diameter, isRunning: Bool = false) {
        self.diameter = diameter
        self.isRunning = isRunning
    }

    public func makeBody(configuration: Configuration) -> some View {
        EtalonMedallionBody(
            diameter: diameter,
            isRunning: isRunning,
            isPressed: configuration.isPressed
        ) {
            configuration.label
        }
    }
}

/// Tělo medailonu. Terč, prstenec, zapuštěné lůžko loga a logo.
struct EtalonMedallionBody<Label: View>: View {
    @Environment(\.etalonSkin) private var skin
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    let diameter: CGFloat
    let isRunning: Bool
    let isPressed: Bool
    let label: Label

    @State private var ringAngle: Double = 0

    init(
        diameter: CGFloat,
        isRunning: Bool,
        isPressed: Bool,
        @ViewBuilder label: () -> Label
    ) {
        self.diameter = diameter
        self.isRunning = isRunning
        self.isPressed = isPressed
        self.label = label()
    }

    private var faceDiameter: CGFloat { diameter * EtalonMedallionMetrics.faceRatio }
    private var ringWidth: CGFloat { diameter * EtalonMedallionMetrics.ringRatio }
    private var showsKnurl: Bool { diameter >= EtalonMedallionMetrics.knurlMinimumDiameter }

    var body: some View {
        ZStack {
            // Plocha terče. Vystouplý předmět, tedy plocha předmětu.
            Circle()
                .fill(skin.surfaceGradient)

            // Vroubkovaný prstenec. Pod 48 body se vypouští.
            if showsKnurl {
                EtalonKnurledRing(color: skin.hi, ringWidth: ringWidth)
                    .frame(width: diameter, height: diameter)
                    .rotationEffect(.degrees(ringAngle))
            }

            // Zapuštěné lůžko kolem loga. Rytina se dělá lůžkem, ne stínem.
            Circle()
                .fill(skin.surfaceGradient)
                .frame(width: faceDiameter, height: faceDiameter)
                .etalonRecessed(
                    in: Circle(),
                    dark: EtalonShadow(x: 3, y: 3, blur: 7),
                    light: EtalonShadow(x: -3, y: -3, blur: 7)
                )

            label
        }
        .frame(width: diameter, height: diameter)
        .clipShape(Circle())
        // Vystoupení medailonu. Hodnoty přímo z .medallion v etalon.css,
        // nejsou na stupnici E, leží mezi E1 a E2.
        .shadow(color: isPressed ? .clear : skin.hi, radius: 7.5, x: -6, y: -6)
        .shadow(color: isPressed ? .clear : skin.sh, radius: 10, x: 7, y: 9)
        // Stisk zapustí terč do lůžka, hodnoty z .medallion:active.
        .overlay {
            ZStack {
                EtalonInnerShadow(shape: Circle(), color: skin.sh, shadow: EtalonShadow(x: 5, y: 5, blur: 12))
                EtalonInnerShadow(shape: Circle(), color: skin.hi, shadow: EtalonShadow(x: -5, y: -5, blur: 12))
            }
            .opacity(isPressed ? 1 : 0)
        }
        .offset(y: isPressed ? 2 : 0)
        .animation(EtalonMotion.ease(EtalonMotion.press), value: isPressed)
        .onAppear { updateSpin() }
        .onChange(of: isRunning) { _, _ in updateSpin() }
        .onChange(of: reduceMotion) { _, _ in updateSpin() }
    }

    /// Otáčení prstence při běžících stopkách. Snížení pohybu ho vypne.
    private func updateSpin() {
        if isRunning && !reduceMotion {
            withAnimation(EtalonMotion.ringSpin) {
                ringAngle = 360
            }
        } else {
            withAnimation(.linear(duration: 0)) {
                ringAngle = 0
            }
        }
    }
}
