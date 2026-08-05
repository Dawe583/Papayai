//
//  Tokens.swift
//  EtalonUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Zdroj hodnot: preview/etalon.css (zdroj pravdy) a docs/03-design.md.
//  Hodnoty z CSS se přebírají přesně. Kde CSS mlčí, je to v komentáři.
//
//  DOKTRÍNA VZDUŠNOSTI (platí v celém balíčku):
//  Komponenta nemá výchozí pozadí ani stín. Pozadí je věc panelu.
//  Když se dvě věci mají oddělit, první volba je mezera, druhá vlasová
//  linka, teprve třetí plocha.
//

import SwiftUI

// MARK: - Tónová stupnice

/// Deset kroků černobílé, sytost je vždy nula.
/// Zdroj: docs/03-design.md, sekce Barva.
public enum EtalonTone {
    public static let k00 = Color.etalonHex(0x000000)
    public static let k10 = Color.etalonHex(0x0A0A0A)
    public static let k20 = Color.etalonHex(0x141414)
    public static let k30 = Color.etalonHex(0x1E1E1E)
    public static let k40 = Color.etalonHex(0x2E2E2E)
    public static let k50 = Color.etalonHex(0x6B6B6B)
    public static let k60 = Color.etalonHex(0xA8A8A8)
    public static let k70 = Color.etalonHex(0xD6D6D6)
    public static let k80 = Color.etalonHex(0xEDEDED)
    public static let k90 = Color.etalonHex(0xF7F7F7)
    public static let k100 = Color.etalonHex(0xFFFFFF)
}

public extension Color {
    /// Barva ze šestimístného hexu, sRGB, plně krycí.
    static func etalonHex(_ hex: UInt32) -> Color {
        Color(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0,
            opacity: 1
        )
    }
}

// MARK: - Rytmus, mezery a okraje

/// Škála mezer. Jiné hodnoty se nepoužívají, nic mezi tím.
/// Zdroj: etalon.css, proměnné --s1 až --s6.
public enum EtalonSpace {
    public static let s1: CGFloat = 8
    public static let s2: CGFloat = 16
    public static let s3: CGFloat = 26
    public static let s4: CGFloat = 38
    public static let s5: CGFloat = 54
    public static let s6: CGFloat = 76

    /// Boční okraj obrazovky, --pad-x.
    public static let padX: CGFloat = 28
    /// Horní okraj obrazovky, --pad-t.
    public static let padT: CGFloat = 22
    /// Spodní okraj obrazovky, z pravidla .screen padding.
    public static let padB: CGFloat = 14

    /// Popisek nad hodnotou má k ní blíž než k okolí (.pair > .lbl + *).
    public static let pairGap: CGFloat = 10

    /// Svislé odsazení řádků seznamu, .list > .row a jeho varianty.
    public static let rowTight: CGFloat = 11
    public static let row: CGFloat = 15
    public static let rowLoose: CGFloat = 20
    /// Dvouúrovňový řádek, .item.
    public static let item: CGFloat = 16
}

// MARK: - Křivky

/// Zaoblení. Hodnoty z etalon.css.
public enum EtalonRadius {
    /// .obj a .well
    public static let object: CGFloat = 20
    /// .flap, klapka počítadla
    public static let flap: CGFloat = 5
    /// .chk .box
    public static let checkbox: CGFloat = 4
    /// .bars .bar i, horní hrana sloupce
    public static let bar: CGFloat = 3
    /// .screen, displej telefonu
    public static let screen: CGFloat = 43
    /// .phone, tělo telefonu
    public static let phone: CGFloat = 52
    /// Pilulka a páčka, v CSS 999px. V SwiftUI se místo toho používá Capsule().
    public static let pill: CGFloat = 999
}

// MARK: - Světlo a přechody

/// Jeden zdroj světla, vlevo nahoře, pod úhlem 145 stupňů.
/// Světlo se nikdy neotáčí podle prvku, prvek se otáčí podle světla.
public enum EtalonLight {
    /// Úhel přechodu podle CSS, linear-gradient(145deg, ...).
    public static let angleDegrees: Double = 145

    /// Přepočet CSS úhlu na body v jednotkovém čtverci.
    /// Směr v obrazovkových souřadnicích je (sin 145, minus cos 145),
    /// tedy doprava dolů. Střed je 0.5, 0.5.
    public static let gradientStart = UnitPoint(x: 0.213, y: 0.090)
    public static let gradientEnd = UnitPoint(x: 0.787, y: 0.910)

    /// Přechod pod úhlem 145 stupňů mezi dvěma tóny.
    public static func gradient(_ a: Color, _ b: Color) -> LinearGradient {
        LinearGradient(
            colors: [a, b],
            startPoint: gradientStart,
            endPoint: gradientEnd
        )
    }
}

// MARK: - Doby a průběhy animací

/// Doby animací. Nic delšího než 0.45 sekundy, viz docs/03-design.md.
public enum EtalonMotion {
    /// Stisk a návrat, .pill a .medallion v CSS.
    public static let press: Double = 0.16
    /// Přehození páčky, .lever::after.
    public static let lever: Double = 0.32
    /// Přepnutí skinu, přechod pozadí a barvy textu.
    public static let skin: Double = 0.4
    /// Pulz kontrolky, @keyframes pulse.
    public static let pulse: Double = 2.6
    /// Jedna otáčka prstence medailonu při běžících stopkách, @keyframes spin.
    public static let ring: Double = 34

    /// Výchozí dojezd, cubic-bezier(0.16, 1, 0.3, 1) z webu dsak.tech.
    public static func ease(_ duration: Double = press) -> Animation {
        .timingCurve(0.16, 1, 0.3, 1, duration: duration)
    }

    /// Pružiny. Odezva 0.28 až 0.42, tlumení 0.75 až 0.9.
    public static let springFast = Animation.spring(response: 0.28, dampingFraction: 0.90)
    public static let spring = Animation.spring(response: 0.32, dampingFraction: 0.82)
    public static let springSoft = Animation.spring(response: 0.42, dampingFraction: 0.75)

    /// Otáčení prstence, rovnoměrné, dokola.
    public static let ringSpin = Animation.linear(duration: ring).repeatForever(autoreverses: false)
    /// Pulz kontrolky a běžící fáze.
    public static let pulsing = ease(pulse).repeatForever(autoreverses: true)
}

// MARK: - Zrno

/// Šum přes velké přechody, 3 až 5 procent.
/// V CSS je to SVG dlaždice s krytím 0.03. V appce to má být shader,
/// aby nebylo vidět opakování. Zatím jen konstanta, shader chybí.
public enum EtalonGrain {
    public static let opacity: Double = 0.03
}
