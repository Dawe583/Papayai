// swift-tools-version: 6.0
//
//  Package.swift
//  PonkUI
//
//  POZOR: tento soubor nebyl zkompilován. Vznikal na Linuxu, kde není Xcode
//  ani iOS SDK. Před prvním použitím projeď build v Xcode a počítej s drobnými
//  opravami (názvy písem, dostupnost API).
//
//  Balíček je záměrně bez závislostí. Cíl je iOS 18, tedy jedno zařízení,
//  jeden uživatel, žádná zpětná kompatibilita (viz docs/04-plan.md).

import PackageDescription

let package = Package(
    name: "PonkUI",
    platforms: [
        .iOS(.v18)
    ],
    products: [
        .library(name: "PonkUI", targets: ["PonkUI"])
    ],
    targets: [
        .target(name: "PonkUI")
    ],
    // Jazykový režim 5 je tady schválně: kód nikdo nezkompiloval, tak ať
    // ho neblokuje přísná kontrola souběžnosti ze Swiftu 6. Až bude balíček
    // jednou přeložený a odladěný, dá se přepnout na .v6.
    swiftLanguageModes: [.v5]
)
