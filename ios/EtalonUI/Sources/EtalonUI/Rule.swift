//
//  Rule.swift
//  EtalonUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Vlasová linka, .rule z preview/etalon.css.
//  Rytina do panelu: tmavá linka a hned pod ní světlá hrana. Ta dvojice
//  dělá dojem drážky, jedna čára by byla jen čára.
//
//  DOKTRÍNA VZDUŠNOSTI: linka je druhá volba po mezeře, nikdy první.
//  Když stačí vzduch, linka tam nepatří. Sama nemá pozadí ani stín.
//

import SwiftUI

/// Vlasová linka. Dvě čáry po jedné, tmavá a pod ní světlá.
public struct EtalonRule: View {
    @Environment(\.etalonSkin) private var skin

    /// Tloušťka jedné čáry. Jednička odpovídá 1px z náhledu.
    /// Pro opravdový vlas na retina displeji jde dosadit 1 / displayScale.
    private let thickness: CGFloat

    public init(thickness: CGFloat = 1) {
        self.thickness = thickness
    }

    public var body: some View {
        VStack(spacing: 0) {
            Rectangle()
                .fill(skin.ruleDark)
                .frame(height: thickness)
            Rectangle()
                .fill(skin.ruleLight)
                .frame(height: thickness)
        }
        .frame(maxWidth: .infinity)
        .accessibilityHidden(true)
    }
}

/// Svislá varianta, používá se mezi statistikami (.stats.divided).
public struct EtalonVerticalRule: View {
    @Environment(\.etalonSkin) private var skin

    private let thickness: CGFloat

    public init(thickness: CGFloat = 1) {
        self.thickness = thickness
    }

    public var body: some View {
        HStack(spacing: 0) {
            Rectangle()
                .fill(skin.ruleDark)
                .frame(width: thickness)
            Rectangle()
                .fill(skin.ruleLight)
                .frame(width: thickness)
        }
        .frame(maxHeight: .infinity)
        .accessibilityHidden(true)
    }
}

public extension View {

    /// Linka přes celou šířku displeje, ne jen přes sloupec textu.
    /// Odpovídá .rule.bleed, tedy zápornému okraji o velikost --pad-x.
    func etalonBleed(_ inset: CGFloat = EtalonSpace.padX) -> some View {
        padding(.horizontal, -inset)
    }

    /// Vlasová linka nad prvkem. Používá se na oddělení řádků v seznamu,
    /// kde se v CSS řeší přes border-top a inset box-shadow.
    func etalonRuleAbove() -> some View {
        overlay(alignment: .top) {
            EtalonRule()
                .offset(y: -1)
        }
    }
}
