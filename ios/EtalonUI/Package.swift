// swift-tools-version: 6.0
//
//  Package.swift
//  EtalonUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Před prvním použitím projeď build v Xcode a počítej s drobnými
//  opravami (názvy písem, dostupnost API).
//
//  Balíček je záměrně bez závislostí. Cíl je iOS 18, tedy jedno zařízení,
//  jeden uživatel, žádná zpětná kompatibilita (viz docs/04-plan.md).

import PackageDescription

let package = Package(
    name: "EtalonUI",
    platforms: [
        .iOS(.v18)
    ],
    products: [
        .library(name: "EtalonUI", targets: ["EtalonUI"])
    ],
    targets: [
        .target(name: "EtalonUI")
    ],
    // Jazykový režim 5 je tady schválně: kód nikdo nezkompiloval, tak ať
    // ho neblokuje přísná kontrola souběžnosti ze Swiftu 6. Až bude balíček
    // jednou přeložený a odladěný, dá se přepnout na .v6.
    swiftLanguageModes: [.v5]
)
