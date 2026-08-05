//
//  Dock.swift
//  EtalonUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Ber ho jako podklad k odladění, ne jako hotový build.
//
//  Lišta s medailonem, .dock z preview/etalon.css.
//  Vlasová linka, čtyři sloty pod ní, uprostřed lůžko zapuštěné do panelu
//  a v něm medailon. Medailon přerušuje linku a přesahuje přes ni, proto
//  působí jako skutečná součástka.
//
//  DOKTRÍNA VZDUŠNOSTI: lišta sama nemá pozadí ani stín. Neleží na pruhu,
//  leží přímo na panelu. Ohraničuje ji vlasová linka a vzduch, nic víc.
//  Jediný předmět se stínem je medailon.
//

import SwiftUI

// MARK: - Míry lišty

/// Míry z .dock v etalon.css.
public enum EtalonDockMetrics {
    /// Volné místo nad linkou, do kterého sedí medailon, .dock padding-top.
    public static let topSpace: CGFloat = 38
    /// Mezera mezi linkou a sloty, .dock .slots padding-top.
    public static let slotsTopSpace: CGFloat = 15
    /// Šířka jednoho slotu, .slot.
    public static let slotWidth: CGFloat = 50
    /// Díra uprostřed, kde sedí medailon, .dock .hole.
    public static let holeWidth: CGFloat = 66
    /// Svislé odsazení lůžka od horní hrany lišty, .well-round top.
    public static let wellOffsetY: CGFloat = 2
    /// Mezera mezi ikonou a popiskem ve slotu.
    public static let slotGap: CGFloat = 6
    /// Velikost ikony slotu. V CSS je to SVG 20 na 20 se stopou 1.5.
    public static let iconSize: CGFloat = 20
    /// Tečka pod aktivním slotem, .slot.on::after.
    public static let dotSize: CGFloat = 3
    public static let dotOffsetY: CGFloat = 9
    /// Nejmenší cíl dotyku podle přístupnosti. Vizuálně je slot nižší.
    public static let hitHeight: CGFloat = 44
}

// MARK: - Položka

/// Jeden slot lišty. Ikona je rytina, tedy jednobodová linka, žádná hloubka.
public struct EtalonDockItem: Identifiable, Sendable, Equatable {
    public let id: String
    public let title: String
    /// Název symbolu z SF Symbols. Váha .light se blíží stopě 1.5 z náhledu.
    public let systemImage: String

    public init(id: String, title: String, systemImage: String) {
        self.id = id
        self.title = title
        self.systemImage = systemImage
    }
}

// MARK: - Slot

/// Tlačítko slotu. Bez pozadí, bez stínu, jen ikona a rytý popisek.
public struct EtalonDockSlot: View {
    @Environment(\.etalonSkin) private var skin

    private let item: EtalonDockItem
    private let isOn: Bool
    private let action: () -> Void

    public init(item: EtalonDockItem, isOn: Bool, action: @escaping () -> Void) {
        self.item = item
        self.isOn = isOn
        self.action = action
    }

    public var body: some View {
        Button(action: action) {
            VStack(spacing: EtalonDockMetrics.slotGap) {
                Image(systemName: item.systemImage)
                    .font(.system(size: EtalonDockMetrics.iconSize, weight: .light))
                    .foregroundStyle(skin.ink)
                    .frame(height: EtalonDockMetrics.iconSize)

                Text(item.title)
                    .etalonSlotName(isOn: isOn)
                    .lineLimit(1)
            }
            .frame(width: EtalonDockMetrics.slotWidth)
            .overlay(alignment: .bottom) {
                Circle()
                    .fill(skin.ink)
                    .frame(width: EtalonDockMetrics.dotSize, height: EtalonDockMetrics.dotSize)
                    .offset(y: EtalonDockMetrics.dotOffsetY)
                    .opacity(isOn ? 1 : 0)
            }
            // Cíl dotyku je vyšší než kresba, viz přístupnost v docs/03-design.md.
            .frame(height: EtalonDockMetrics.hitHeight, alignment: .top)
            .contentShape(Rectangle())
        }
        .buttonStyle(EtalonDockSlotButtonStyle())
        .accessibilityLabel(Text(item.title))
        .accessibilityAddTraits(isOn ? [.isButton, .isSelected] : [.isButton])
    }
}

/// Stisk slotu jen ztlumí kresbu, .slot:active { opacity: 0.5 }.
public struct EtalonDockSlotButtonStyle: ButtonStyle {
    public init() {}

    public func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .opacity(configuration.isPressed ? 0.5 : 1)
            .animation(EtalonMotion.ease(), value: configuration.isPressed)
    }
}

// MARK: - Lišta

/// Lišta se čtyřmi sloty a medailonem uprostřed.
/// Čeká právě čtyři položky. Když jich přijde míň, místo zbylých slotů
/// zůstane vzduch, appka se kvůli tomu nezhroutí.
public struct EtalonDock: View {

    private let items: [EtalonDockItem]
    @Binding private var selection: String
    private let logo: Image?
    private let isRunning: Bool
    private let medallionLabel: String
    private let medallionAction: () -> Void

    public init(
        items: [EtalonDockItem],
        selection: Binding<String>,
        logo: Image? = nil,
        isRunning: Bool = false,
        medallionLabel: String = "Medailon, hlavní nabídka",
        medallionAction: @escaping () -> Void
    ) {
        self.items = items
        self._selection = selection
        self.logo = logo
        self.isRunning = isRunning
        self.medallionLabel = medallionLabel
        self.medallionAction = medallionAction
    }

    public var body: some View {
        VStack(spacing: 0) {
            // Linka jde přes celou šířku displeje, ne jen přes sloupec obsahu.
            EtalonRule()
                .etalonBleed()

            slots
                .padding(.top, EtalonDockMetrics.slotsTopSpace)
        }
        .padding(.top, EtalonDockMetrics.topSpace)
        .overlay(alignment: .top) {
            // Lůžko i medailon mají střed přesně na lince.
            ZStack {
                EtalonMedallionWell()
                EtalonMedallion(
                    logo: logo,
                    isRunning: isRunning,
                    label: medallionLabel,
                    action: medallionAction
                )
            }
            .frame(
                width: EtalonMedallionMetrics.wellDiameter,
                height: EtalonMedallionMetrics.wellDiameter
            )
            .offset(y: EtalonDockMetrics.wellOffsetY)
        }
    }

    /// Čtyři sloty a mezi druhým a třetím díra na medailon.
    private var slots: some View {
        HStack(alignment: .top, spacing: 0) {
            slot(at: 0)
            Spacer(minLength: 0)
            slot(at: 1)
            Spacer(minLength: 0)
            Color.clear
                .frame(width: EtalonDockMetrics.holeWidth, height: 1)
            Spacer(minLength: 0)
            slot(at: 2)
            Spacer(minLength: 0)
            slot(at: 3)
        }
    }

    @ViewBuilder
    private func slot(at index: Int) -> some View {
        if index < items.count {
            let item = items[index]
            EtalonDockSlot(item: item, isOn: item.id == selection) {
                selection = item.id
            }
        } else {
            Color.clear
                .frame(width: EtalonDockMetrics.slotWidth, height: 1)
        }
    }
}
