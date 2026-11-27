// Testy row mappingu 1:1 se semantikou src/data/supabaseSync.js.
// Plain asserty ve stylu ostatnich kernel testu - zadne makro pluginy.
import Foundation
@testable import PapayaiCore

func runRowMappingTests() -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0
    func check(_ condition: Bool, _ name: String) {
        if condition {
            passes += 1
        } else {
            failures += 1
            print("FAIL: \(name)")
        }
    }

    let isoRegex = try! NSRegularExpression(pattern: #"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$"#)
    func isISO(_ v: JSONValue?) -> Bool {
        guard case .string(let s) = v else { return false }
        return isoRegex.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) != nil
    }

    // MARK: - Roundtrip: clients

    do {
        let rec: [String: JSONValue] = [
            "id": .string("c1"), "jmeno": .string("  Jan Novak  "),
            "ico": .string("12345678"), "mesto": .string("Praha"),
            "prvni": .string("2026-01-15"), "web": .string("example.cz"),
            "zmeneno": .string("2026-06-01T10:00:00.000Z"),
        ]
        let db = toDbRow(collection: "clients", record: rec)
        check(db["jmeno"] == .string("Jan Novak"), "clients: jmeno trimmed")
        check(db["prvni"] == .string("2026-01-15"), "clients: prvni date")
        let back = fromDbRow(collection: "clients", row: db)
        check(back["jmeno"] == .string("Jan Novak"), "clients roundtrip: jmeno")
        check(back["web"] == .string("example.cz"), "clients roundtrip: web")
        check(back["id"] == .string("c1"), "clients roundtrip: id")
    }

    // MARK: - Roundtrip: jobs + fkOrNull

    do {
        let rec: [String: JSONValue] = [
            "id": .string("j1"), "klient": .string("c1"), "nazev": .string("Web"),
            "faze": .number(3.7), "cena": .number(50000), "termin": .string("2026-05-01"),
            "cenatyp": .string("fixni"), "dalsiKrok": .string("zavolat"),
        ]
        let db = toDbRow(collection: "jobs", record: rec, knownClients: ["c1"])
        check(db["klient"] == .string("c1"), "jobs: klient fk kept when known")
        check(db["faze"] == .number(3), "jobs: faze truncovana na int")
        let dbDropped = toDbRow(collection: "jobs", record: rec, knownClients: ["c2"])
        check(dbDropped["klient"] == .null, "jobs: klient fk dropped when unknown")
        let dbNoSet = toDbRow(collection: "jobs", record: rec)
        check(dbNoSet["klient"] == .string("c1"), "jobs: klient fk kept without known set")
        let back = fromDbRow(collection: "jobs", row: db)
        check(back["nazev"] == .string("Web"), "jobs roundtrip: nazev")
        check(back["cenatyp"] == .string("fixni"), "jobs roundtrip: cenatyp")
        check(back["cenaTyp"] == .string("fixni"), "jobs roundtrip: cenaTyp alias")
        check(back["dalsiKrok"] == .string("zavolat"), "jobs roundtrip: dalsiKrok alias")
        check(back["checklist"] == .array([]), "jobs roundtrip: checklist default []")
    }

    // MARK: - Roundtrip: invoices

    do {
        let rec: [String: JSONValue] = [
            "id": .string("f1"), "castka": .number(-12100), "stav": .string("zaplaceno"),
            "zaplaceno": .string("2026-02-10"), "splatnost": .string("2026-02-01"),
        ]
        let db = toDbRow(collection: "invoices", record: rec)
        check(db["castka"] == .number(12100), "invoices: castka absolutni")
        check(db["stav"] == .string("paid"), "invoices: zaplaceno -> paid")
        check(db["zaplaceno"] == .string("2026-02-10"), "invoices: zaplaceno datum pro paid")
        let back = fromDbRow(collection: "invoices", row: db)
        check(back["stav"] == .string("paid"), "invoices roundtrip: stav paid")

        let open = toDbRow(collection: "invoices", record: ["stav": .string("open"), "zaplaceno": .string("2026-02-10")])
        check(open["stav"] == .string("open"), "invoices: open zustane open")
        check(open["zaplaceno"] == .null, "invoices: zaplaceno null kdyz neni paid")
        let weird = toDbRow(collection: "invoices", record: ["stav": .string("cokoliv")])
        check(weird["stav"] == .string("unpaid"), "invoices: neznamy stav -> unpaid")
        let backUnpaid = fromDbRow(collection: "invoices", row: ["stav": .string("open")])
        check(backUnpaid["stav"] == .string("unpaid"), "invoices fromDb: open -> unpaid")
    }

    // MARK: - Payments: expense sign semantics (platby_money_nonnegative)

    do {
        let expense: [String: JSONValue] = [
            "id": .string("p1"), "castka": .number(-500), "datum": .string("2026-03-01"),
        ]
        let db = toDbRow(collection: "payments", record: expense)
        check(db["castka"] == .number(500), "payments: vydaj zaporny -> db kladny")
        check(db["druh"] == .string("vydaj"), "payments: znamenko v druh=vydaj")
        if case .object(let data) = db["data"] {
            check(data["typ"] == .string("out"), "payments: data.typ=out")
            check(data["datum"] == .string("2026-03-01"), "payments: data.datum kopie")
        } else {
            check(false, "payments: data objekt existuje")
        }
        let back = fromDbRow(collection: "payments", row: db)
        check(back["castka"] == .number(-500), "payments roundtrip: zaporne zpet")
        check(back["typ"] == .string("out"), "payments roundtrip: typ out")

        let income = toDbRow(collection: "payments", record: ["castka": .number(1200)])
        check(income["castka"] == .number(1200), "payments: prijem zustava kladny")
        check(income["druh"] == .string("prijem"), "payments: druh prijem")
        let backIn = fromDbRow(collection: "payments", row: income)
        check(backIn["castka"] == .number(1200), "payments roundtrip: prijem kladny")

        // Explicitni typ out i pri kladne castce.
        let typed = toDbRow(collection: "payments", record: ["castka": .number(300), "typ": .string("out")])
        check(typed["druh"] == .string("vydaj"), "payments: typ out -> vydaj i pri kladne castce")
        let backTyped = fromDbRow(collection: "payments", row: typed)
        check(backTyped["castka"] == .number(-300), "payments roundtrip: typ out -> zaporne")
    }

    // MARK: - Roundtrip: deadlines

    do {
        let rec: [String: JSONValue] = [
            "id": .string("d1"), "text": .string("Odevzdat"), "hotovo": .string("2026-04-01"),
            "deadline": .string("2026-04-15"), "priorita": .number(2),
        ]
        let db = toDbRow(collection: "deadlines", record: rec)
        check(db["splneno"] == .bool(true), "deadlines: hotovo string -> splneno true")
        check(db["hotovo"] == .string("2026-04-01"), "deadlines: hotovo datum zachovano")
        let back = fromDbRow(collection: "deadlines", row: db)
        check(back["hotovo"] == .bool(true), "deadlines roundtrip: hotovo bool")
        check(back["completedOn"] == .string("2026-04-01"), "deadlines roundtrip: completedOn")

        let open = toDbRow(collection: "deadlines", record: ["text": .string("TBD")])
        check(open["hotovo"] == .null, "deadlines: nedokonceny hotovo null")
        check(open["splneno"] == .bool(false), "deadlines: nedokonceny splneno false")
        // Splneny bez data -> doplni se dnesek.
        let noDate = toDbRow(collection: "deadlines", record: ["splneno": .bool(true)])
        if case .string(let h) = noDate["hotovo"] {
            check(h.count == 10, "deadlines: splneno bez data -> dnesni datum")
        } else {
            check(false, "deadlines: splneno bez data -> dnesni datum")
        }
    }

    // MARK: - Roundtrip: promises

    do {
        let rec: [String: JSONValue] = [
            "id": .string("pr1"), "text": .string("Zavolat"), "komu": .string("Klient"),
            "splneno": .string("2026-05-20"),
        ]
        let db = toDbRow(collection: "promises", record: rec)
        check(db["splneno"] == .string("2026-05-20"), "promises: splneno datum string")
        let back = fromDbRow(collection: "promises", row: db)
        check(back["splneno"] == .string("2026-05-20"), "promises roundtrip: splneno")

        let boolDone = toDbRow(collection: "promises", record: ["splneno": .bool(true)])
        if case .string(let s) = boolDone["splneno"] {
            check(s.count == 10, "promises: splneno true -> dnesni datum")
        } else {
            check(false, "promises: splneno true -> dnesni datum")
        }
        let unDone = toDbRow(collection: "promises", record: ["splneno": .bool(false)])
        check(unDone["splneno"] == .null, "promises: splneno false -> null")
    }

    // MARK: - Roundtrip: notes + zmeneno fallback

    do {
        let rec: [String: JSONValue] = [
            "id": .string("n1"), "text": .string("Poznamka"),
            "kdy": .string("2026-06-01T08:30:00Z"),
        ]
        let db = toDbRow(collection: "notes", record: rec)
        let back = fromDbRow(collection: "notes", row: db)
        check(back["text"] == .string("Poznamka"), "notes roundtrip: text")
        check(back["kdy"] != nil && back["kdy"] != .null, "notes roundtrip: kdy pritomno")
        check(back["cas"] == back["kdy"], "notes roundtrip: cas == kdy")

        // Chybejici zmeneno -> fallback na now (validni ISO).
        let noStamp = toDbRow(collection: "notes", record: ["text": .string("x")])
        check(isISO(noStamp["zmeneno"]), "notes: zmeneno fallback now ISO")
        // Nevalidni zmeneno -> fallback now.
        let badStamp = toDbRow(collection: "notes", record: ["zmeneno": .string("nonsense")])
        check(isISO(badStamp["zmeneno"]), "notes: nevalidni zmeneno -> now")
        // Validni zmeneno se zachova.
        let good = toDbRow(collection: "notes", record: ["zmeneno": .string("2026-01-02T03:04:05Z")])
        check(good["zmeneno"] == .string("2026-01-02T03:04:05.000Z"), "notes: validni zmeneno zachovano")
    }

    // MARK: - Roundtrip: subscriptions

    do {
        let rec: [String: JSONValue] = [
            "id": .string("s1"), "nazev": .string("Netflix"), "castka": .number(-239),
            "cyklus": .string("yearly"), "mena": .string("eur"), "kategorie": .string("fun"),
        ]
        let db = toDbRow(collection: "subscriptions", record: rec)
        check(db["castka"] == .number(239), "subscriptions: castka absolutni")
        if case .object(let data) = db["data"] {
            check(data["cyklus"] == .string("yearly"), "subscriptions: cyklus yearly")
            check(data["mena"] == .string("EUR"), "subscriptions: mena uppercased")
        } else {
            check(false, "subscriptions: data objekt")
        }
        let back = fromDbRow(collection: "subscriptions", row: db)
        check(back["cyklus"] == .string("yearly"), "subscriptions roundtrip: cyklus")
        check(back["mena"] == .string("EUR"), "subscriptions roundtrip: mena")
        check(back["kategorie"] == .string("fun"), "subscriptions roundtrip: kategorie")

        let badMena = toDbRow(collection: "subscriptions", record: ["mena": .string("GBP")])
        if case .object(let data) = badMena["data"] {
            check(data["mena"] == .string("CZK"), "subscriptions: neznama mena -> CZK")
        } else {
            check(false, "subscriptions: data objekt pro menu")
        }
        let noCyklus = fromDbRow(collection: "subscriptions", row: ["data": .object([:])])
        check(noCyklus["cyklus"] == .string("monthly"), "subscriptions: default monthly")
    }

    // MARK: - Roundtrip: activities

    do {
        let rec: [String: JSONValue] = [
            "id": .string("a1"), "typ": .string("call"), "kdy": .string("2026-06-10"),
            "cas": .string("14:30"), "text": .string("Hovor s klientem"),
        ]
        let db = toDbRow(collection: "activities", record: rec)
        check(db["druh"] == .string("hovor"), "activities: call -> druh hovor")
        let back = fromDbRow(collection: "activities", row: db)
        check(back["typ"] == .string("Call"), "activities roundtrip: typ Call")
        if case .string(let datum) = back["datum"] {
            check(datum.hasPrefix("2026-06-10"), "activities roundtrip: datum z kdy")
        } else {
            check(false, "activities roundtrip: datum string")
        }

        let mail = toDbRow(collection: "activities", record: ["druh": .string("mail")])
        check(mail["druh"] == .string("mail"), "activities: mail zustane mail")
        if case .object(let data) = mail["data"] {
            check(data["typ"] == .string("Email"), "activities: data.typ Email")
        } else {
            check(false, "activities: data objekt pro mail")
        }
        let unknown = toDbRow(collection: "activities", record: ["typ": .string("jine")])
        check(unknown["druh"] == .string("poznamka"), "activities: neznamy typ -> poznamka")
    }

    // MARK: - Roundtrip: proposals

    do {
        let rec: [String: JSONValue] = [
            "id": .string("pp1"), "nazev": .string("Nabidka A"), "klient": .string("c1"),
            "castka": .number(-8000), "stav": .string("sent"), "platnost": .string("2026-07-01"),
        ]
        let db = toDbRow(collection: "proposals", record: rec)
        if case .object(let data) = db["data"] {
            check(data["castka"] == .number(8000), "proposals: castka absolutni v data")
            check(data["stav"] == .string("sent"), "proposals: stav sent")
        } else {
            check(false, "proposals: data objekt")
        }
        let back = fromDbRow(collection: "proposals", row: db)
        check(back["nazev"] == .string("Nabidka A"), "proposals roundtrip: nazev")
        check(back["stav"] == .string("sent"), "proposals roundtrip: stav")
        check(back["platnost"] == .string("2026-07-01"), "proposals roundtrip: platnost")

        let badStav = toDbRow(collection: "proposals", record: ["stav": .string("archived")])
        if case .object(let data) = badStav["data"] {
            check(data["stav"] == .string("draft"), "proposals: neznamy stav -> draft")
        } else {
            check(false, "proposals: data objekt pro stav")
        }
    }

    // MARK: - Roundtrip: contracts

    do {
        let rec: [String: JSONValue] = [
            "id": .string("ct1"), "nazev": .string("Servisni smlouva"), "klient": .string("c1"),
            "cena": .number(3000), "cyklus": .string("yearly"), "stav": .string("active"),
            "zacatek": .string("2026-01-01"), "vypoved": .number(3.9),
        ]
        let db = toDbRow(collection: "contracts", record: rec)
        check(db["cena"] == .number(3000), "contracts: cena z r.cena")
        check(db["vypoved"] == .number(3), "contracts: vypoved trunc int")
        check(db["dodavatel"] == .string("c1"), "contracts: dodavatel z klienta")
        let back = fromDbRow(collection: "contracts", row: db)
        check(back["nazev"] == .string("Servisni smlouva"), "contracts roundtrip: nazev")
        check(back["cyklus"] == .string("yearly"), "contracts roundtrip: cyklus")
        check(back["klient"] == .string("c1"), "contracts roundtrip: klient")

        let defaults = toDbRow(collection: "contracts", record: ["nazev": .string("X")])
        check(defaults["druh"] == .string("contract"), "contracts: druh default contract")
        if case .object(let data) = defaults["data"] {
            check(data["cyklus"] == .string("monthly"), "contracts: default monthly")
            check(data["stav"] == .string("active"), "contracts: default active")
        } else {
            check(false, "contracts: data objekt pro defaults")
        }
    }

    // MARK: - dateOrNull semantika (pres jobs.termin)

    do {
        let invalid = toDbRow(collection: "jobs", record: ["termin": .string("not-a-date")])
        check(invalid["termin"] == .null, "dateOrNull: nevalidni datum -> null")
        let prefixed = toDbRow(collection: "jobs", record: ["termin": .string("2026-03-05T10:00:00Z")])
        check(prefixed["termin"] == .string("2026-03-05"), "dateOrNull: ISO prefix slice(0,10)")
        let short = toDbRow(collection: "jobs", record: ["termin": .string("2026-03-05")])
        check(short["termin"] == .string("2026-03-05"), "dateOrNull: yyyy-MM-dd verbatim")
        let empty = toDbRow(collection: "jobs", record: ["termin": .string("")])
        check(empty["termin"] == .null, "dateOrNull: prazdny -> null")
    }

    // MARK: - arrOrEmpty/objOrEmpty defaults

    do {
        let db = toDbRow(collection: "jobs", record: [:])
        check(db["odkazy"] == .array([]), "jobs: odkazy default []")
        check(db["historie"] == .array([]), "jobs: historie default []")
        check(db["data"] == .object([:]), "jobs: data default {}")
        check(db["smazano"] == .bool(false), "jobs: smazano default false")
        check(db["kdo"] == .string(""), "jobs: kdo default empty")
    }

    return (passes, failures)
}
