// Deterministicky test runner pro PapayaiCore - Command Line Tools nemaji
// XCTest ani swift-testing macro pluginy, proto plain executable.
// Spusteni: cd ios/PapayaiCore && swift run PapayaiCoreTests
import Foundation
@testable import PapayaiCore

nonisolated(unsafe) var failures = 0
nonisolated(unsafe) var passes = 0

func check(_ condition: Bool, _ name: String) {
    if condition {
        passes += 1
    } else {
        failures += 1
        print("FAIL: \(name)")
    }
}

private struct Row: SyncRecord {
    var id: String?
    var zmeneno: String?
}

// MARK: - mergeCollection LWW semantika (1:1 s src/data/records.js)

do {
    let local = [Row(id: "a", zmeneno: "2026-01-01T00:00:00Z")]
    let merged = mergeCollection(local: local, server: nil)
    check(merged.map(\.id) == ["a"], "server nil keeps local unchanged")
}

do {
    let local = [Row(id: "local-only", zmeneno: "2026-01-02T00:00:00Z")]
    let server = [Row(id: "srv", zmeneno: "2026-01-01T00:00:00Z")]
    let merged = mergeCollection(local: local, server: server)
    check(merged.map(\.id) == ["local-only", "srv"], "local-only row stays first")
}

do {
    let local = [Row(id: "x", zmeneno: "2026-06-02T00:00:00Z")]
    let server = [Row(id: "x", zmeneno: "2026-06-01T00:00:00Z")]
    let merged = mergeCollection(local: local, server: server)
    check(merged.first?.zmeneno == "2026-06-02T00:00:00Z", "newer local wins on same id")
}

do {
    let stamp = "2026-06-01T12:00:00Z"
    let merged = mergeCollection(
        local: [Row(id: "x", zmeneno: stamp)],
        server: [Row(id: "x", zmeneno: stamp)]
    )
    check(merged.count == 1 && merged.first?.zmeneno == stamp, "server wins on tie")
}

do {
    let merged = mergeCollection(
        local: [Row(id: "x", zmeneno: "not-a-date")],
        server: [Row(id: "x", zmeneno: "2020-01-01T00:00:00Z")]
    )
    check(merged.first?.zmeneno == "2020-01-01T00:00:00Z", "invalid zmeneno loses always")
}

check(casZmeny(Row(id: "a", zmeneno: nil)) == -.infinity, "missing zmeneno is -infinity")
check(casZmeny(Row(id: "a", zmeneno: "garbage")) == -.infinity, "garbage zmeneno is -infinity")

do {
    let merged = mergeCollection(
        local: [Row(id: nil, zmeneno: nil)],
        server: [Row(id: "s", zmeneno: "2026-01-01T00:00:00Z")]
    )
    check(merged.count == 2 && merged.first?.id == nil, "rows without id pass through")
}

check(iso8601Millis("2026-06-01T12:00:00.123Z") != nil, "iso8601 fractional parses")
check(iso8601Millis("2026-06-01T12:00:00Z") != nil, "iso8601 plain parses")
check(iso8601Millis("2026-13-45T99:99:99Z") == nil, "invalid iso8601 rejected")

do {
    let merged = mergeCollection(
        local: [Row(id: "x", zmeneno: "2026-06-01T12:00:00.500Z")],
        server: [Row(id: "x", zmeneno: "2026-06-01T12:00:00Z")]
    )
    check(merged.first?.zmeneno == "2026-06-01T12:00:00.500Z", "fractional beats whole second")
}

// MARK: - Codable kontrakt modelu proti PostgREST JSON shape

do {
    let json = """
    {"id":"k1","jmeno":"Studio North","ico":"12345678","kontakt":null,"odkud":null,
     "mesto":"Praha","poznamka":null,"prvni":"2026-01-15","zdroj":null,"stav":"active",
     "zdrojUrl":null,"smazano":false,"zmeneno":"2026-06-01T12:00:00.123+00:00"}
    """.data(using: .utf8)!
    if let klient = try? JSONDecoder().decode(Klient.self, from: json) {
        check(klient.id == "k1" && klient.jmeno == "Studio North" && klient.stav == "active",
              "klient postgrest json decodes")
        check(klient.smazano == false, "klient smazano default")
    } else {
        check(false, "klient postgrest json decodes")
    }
}

do {
    let json = """
    {"id":"z1","cislo":null,"klient":"k1","nazev":"Web","typ":null,"faze":2,
     "cenaTyp":"fixed","cena":125000.50,"zaloha":null,"termin":"2026-12-01",
     "odhad":null,"dalsiKrok":null,"kdo":"","smazano":false,
     "zmeneno":"2026-06-01T12:00:00Z"}
    """.data(using: .utf8)!
    if let zakazka = try? JSONDecoder().decode(Zakazka.self, from: json) {
        check(zakazka.cena == Decimal(string: "125000.5"), "zakazka decimal precision")
        check(zakazka.faze == 2, "zakazka faze int")
    } else {
        check(false, "zakazka postgrest json decodes")
    }
}

do {
    let json = """
    {"id":"p1","zakazka":null,"cislo":null,"castka":4500,"druh":null,
     "vystaveno":null,"splatnost":"2026-12-15","zaplaceno":null,
     "smazano":false,"zmeneno":"2026-06-01T12:00:00Z"}
    """.data(using: .utf8)!
    if let platba = try? JSONDecoder().decode(Platba.self, from: json) {
        check(platba.castka == 4500 && platba.splatnost == "2026-12-15", "platba decodes")
    } else {
        check(false, "platba postgrest json decodes")
    }
}

do {
    let klienti = [Klient(id: "k1", jmeno: "A", zmeneno: "2026-01-01T00:00:00Z")]
    let merged = mergeCollection(local: klienti, server: [Klient]())
    check(merged.count == 1, "klient models merge")
    let platby = [Platba(id: "p1", castka: 100, zmeneno: nil)]
    let mergedP = mergeCollection(local: platby, server: nil)
    check(mergedP.count == 1, "platba models merge with nil server")
}


// MARK: - validace 1:1 s records.js

check(validateJob([:]).keys.contains("nazev"), "validateJob requires nazev")
check(validateJob(["nazev": "Web", "cena": "1000", "faze": "2", "termin": "2026-12-01"]).isEmpty,
      "validateJob valid input passes")
check(!validateJob(["nazev": "Web", "cena": "-5", "faze": "2"]).isEmpty, "validateJob rejects negative cena")
check(!validateJob(["nazev": "Web", "cena": "abc", "faze": "2"]).isEmpty, "validateJob rejects non-numeric cena")
check(!validateJob(["nazev": "Web", "faze": "8"]).isEmpty, "validateJob rejects faze > 7")
check(validateJob(["nazev": "Web", "faze": "7"]).isEmpty, "validateJob accepts faze 7 (FAZE_MAX)")
check(!validateJob(["nazev": "Web", "faze": ""]).isEmpty, "validateJob rejects empty faze")
check(validateJob(["nazev": "Web", "faze": "2", "termin": "2026-02-30"]).keys.contains("termin"),
      "validateJob rejects impossible date Feb 30")
check(validateJob(["nazev": "Web", "faze": "2", "termin": "2026-02-28"]).isEmpty,
      "validateJob accepts valid Feb 28")
check(jeDatum("2026-01-15"), "jeDatum valid")
check(!jeDatum("2026-13-01"), "jeDatum rejects month 13")
check(!jeDatum("not-a-date"), "jeDatum rejects garbage")
check(validateClient([:]).keys.contains("jmeno"), "validateClient requires jmeno")
check(validateClient(["jmeno": "Studio North"]).isEmpty, "validateClient valid passes")
check(validateClient(["jmeno": "   "]).keys.contains("jmeno"), "validateClient whitespace-only fails")

print("\(passes) passed, \(failures) failed")
exit(failures == 0 ? 0 : 1)
