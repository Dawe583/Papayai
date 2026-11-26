// swift-tools-version: 6.0
// PapayaiCore - cisty domenovy kernel sdileny budouci iOS aplikaci.
// Testovatelne bez Xcode pres `swift test` (Swift toolchain 6.4).
// Kontrakt 1:1 s Postgres/Supabase schematem a JS implementaci v src/data/records.js.
import PackageDescription

let package = Package(
    name: "PapayaiCore",
    platforms: [.iOS(.v17), .macOS(.v14), .watchOS(.v10)],
    products: [
        .library(name: "PapayaiCore", targets: ["PapayaiCore"])
    ],
    targets: [
        .target(name: "PapayaiCore"),
        .executableTarget(name: "PapayaiCoreTests", dependencies: ["PapayaiCore"], path: "Tests/PapayaiCoreTests")
    ]
)
