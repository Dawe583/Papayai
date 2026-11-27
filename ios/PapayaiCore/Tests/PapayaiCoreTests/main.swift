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


// MARK: - morning brief 1:1 s brief.js

do {
    let brief = buildMorningBrief(feed: [])
    check(brief.body == "No open items for today.", "empty feed body")
    check(brief.title == "Papayai morning brief", "empty feed title")
    check(brief.count == 0 && brief.high == 0, "empty feed counts")
}

do {
    let brief = buildMorningBrief(feed: [
        BriefItem(id: "1", title: "Invoice overdue", detail: "3 days", severity: "high"),
        BriefItem(id: "2", title: "", detail: "", severity: "nonsense"),
    ])
    check(brief.high == 1, "high count one")
    check(brief.title == "Papayai: 1 urgent item", "singular urgent title")
    check(brief.items[1].title == "Untitled", "empty title becomes Untitled")
    check(brief.items[1].severity == "low", "unknown severity becomes low")
}

do {
    let brief = buildMorningBrief(feed: [
        BriefItem(id: "1", title: "a", severity: "high"),
        BriefItem(id: "2", title: "b", severity: "high"),
        BriefItem(id: "3", title: "c", severity: "high"),
    ])
    check(brief.title == "Papayai: 3 urgent items", "plural urgent title")
}

do {
    let items = (1...6).map { BriefItem(id: "\($0)", title: "t\($0)", detail: "d") }
    let brief = buildMorningBrief(feed: items)
    check(brief.items.count == 3, "default limit 3")
    check(brief.count == 6, "count unaffected by limit")
    let brief5 = buildMorningBrief(feed: items, limit: 5)
    check(brief5.items.count == 5, "explicit limit 5")
    check(brief.body.contains("- t1 (d)"), "body line format with detail")
}

do {
    // nextBriefAt: minuly cas se posune na zitrek
    var comps = DateComponents()
    comps.year = 2026; comps.month = 6; comps.day = 1; comps.hour = 10; comps.minute = 0
    let now = Calendar.current.date(from: comps)!
    let next = nextBriefAt(now: now, hour: 8, minute: 0)
    let day = Calendar.current.component(.day, from: next)
    check(day == 2, "past time moves to next day")
    let future = nextBriefAt(now: now, hour: 18, minute: 30)
    let fday = Calendar.current.component(.day, from: future)
    check(fday == 1, "future time stays same day")
    let invalid = nextBriefAt(now: now, hour: 99, minute: 99)
    let ihour = Calendar.current.component(.hour, from: invalid)
    check(ihour == 8, "invalid hour falls back to 8")
}


// MARK: - invoice currency 1:1 s invoiceCurrency.js (D109)

check(normalizeInvoiceCurrency(nil) == "CZK", "nil currency defaults CZK")
check(normalizeInvoiceCurrency(" eur ") == "EUR", "trims and uppercases")
check(normalizeInvoiceCurrency("GBP") == "CZK", "unsupported falls to CZK")

do {
    let locked = lockInvoiceFx(castka: 100, mena: "USD", rate: 22.267, date: "2026-06-01", forDate: nil)
    check(locked != nil && abs(locked!.castkaCzk - 2226.7) < 0.01, "usd locks with rate")
    check(lockInvoiceFx(castka: 100, mena: "CZK", rate: 22.0, date: "2026-06-01", forDate: nil) == nil,
          "czk with non-1 rate rejected")
    check(lockInvoiceFx(castka: 100, mena: "CZK", rate: 1.0, date: "2026-06-01", forDate: nil) != nil,
          "czk with rate 1 accepted")
    check(lockInvoiceFx(castka: -50, mena: "USD", rate: 22.0, date: "2026-06-01", forDate: nil) == nil,
          "negative amount rejected")
    check(lockInvoiceFx(castka: 100, mena: "USD", rate: 22.0, date: "2026-02-30", forDate: nil) == nil,
          "impossible fx date rejected")
    check(lockInvoiceFx(castka: 100, mena: "GBP", rate: 29.0, date: "2026-06-01", forDate: nil) == nil,
          "unsupported currency rejected")
}

do {
    // amountInCzk: nikdy nula misto chybejiciho kurzu
    check(amountInCzk(castka: 100, mena: "CZK", kurzCzk: nil, kurzDatum: nil) == 100, "czk passthrough")
    check(amountInCzk(castka: 100, mena: "USD", kurzCzk: nil, kurzDatum: nil) == nil,
          "usd without rate is nil not zero")
    check(amountInCzk(castka: 100, mena: "USD", kurzCzk: 22.267, kurzDatum: nil) == nil,
          "usd without rate date is nil")
    check(amountInCzk(castka: -100, mena: "USD", kurzCzk: 22.0, kurzDatum: "2026-06-01") == -2200,
          "negative keeps sign")
    check(amountInCzk(castka: 100, mena: "XYZ", kurzCzk: 1, kurzDatum: "2026-06-01") == nil,
          "unsupported currency nil")
}


// MARK: - bank reconciliation 1:1 s bankReconciliation.js (D109)

do {
    // dedupe: opakovany import = nula novych
    let existing = [PaymentRow(id: "e1", importKey: "bank-1")]
    let rows = [PaymentRow(importKey: "bank-1"), PaymentRow(importKey: "bank-2")]
    let (unique, dupes) = deduplicateImportedPayments(rows, existingPayments: existing)
    check(unique.count == 1 && dupes == 1, "dedupe drops known import keys")
    let (unique2, dupes2) = deduplicateImportedPayments(rows, existingPayments: existing + unique)
    check(unique2.isEmpty && dupes2 == 2, "repeated import is zero new rows")
}

do {
    // paymentInInvoiceCurrency: stejna mena projde primo
    let invoice = InvoiceRow(id: "inv1", castka: 100, mena: "EUR", kurzCzk: 25.0, kurzDatum: "2026-06-01")
    let eurPayment = PaymentRow(castka: 50, mena: "EUR")
    check(paymentInInvoiceCurrency(eurPayment, invoice) == 50, "same currency passthrough")
    // CZK platba deli kurzem
    let czkPayment = PaymentRow(castka: 1250, mena: "CZK")
    let converted = paymentInInvoiceCurrency(czkPayment, invoice)
    check(converted != nil && abs(converted! - 50.0) < 0.001, "czk divides by locked rate")
    // bez kurzu nil
    let noRateInvoice = InvoiceRow(id: "inv2", castka: 100, mena: "EUR")
    check(paymentInInvoiceCurrency(czkPayment, noRateInvoice) == nil, "no rate means nil not zero")
    // cizi-cizi most jen s vlastnim kurzem platby
    let usdPayment = PaymentRow(castka: 100, mena: "USD", kurzCzk: 22.0, kurzDatum: "2026-06-01")
    let bridged = paymentInInvoiceCurrency(usdPayment, invoice)
    check(bridged != nil && abs(bridged! - 88.0) < 0.01, "usd-eur bridge via documented rates")
    let usdNoRate = PaymentRow(castka: 100, mena: "USD")
    check(paymentInInvoiceCurrency(usdNoRate, invoice) == nil, "usd without own rate nil")
}

do {
    // invoiceRemaining: platby bez dokladu kurzu se nepocitaji
    let invoice = InvoiceRow(id: "inv1", castka: 100, mena: "EUR", kurzCzk: 25.0, kurzDatum: "2026-06-01")
    let payments = [
        PaymentRow(id: "p1", castka: 40, mena: "EUR", faktura: "inv1"),
        PaymentRow(id: "p2", castka: 500, mena: "CZK", faktura: "inv1"),
        PaymentRow(id: "p3", castka: 999, mena: "USD", faktura: "inv1"), // bez kurzu - nepocita se
    ]
    let remaining = invoiceRemainingInOwnCurrency(invoice, existingPayments: payments)
    check(remaining != nil && abs(remaining! - 40.0) < 0.001, "remaining counts only documented payments (100-40-20)")
}

do {
    // matching: reference match auto-suggest
    let invoice = InvoiceRow(id: "inv1", cislo: "INV-1", castka: 1000, mena: "CZK")
    let rows = [PaymentRow(castka: 1000, cislo: "INV-1", druh: "income")]
    let results = matchImportedPayments(rows, invoices: [invoice], existingPayments: [])
    check(results[0].suggestedInvoiceId == "inv1", "exact reference auto-suggests")
    // expense rows se nematchuji
    let expense = [PaymentRow(castka: -100, druh: "expense")]
    let expResults = matchImportedPayments(expense, invoices: [invoice], existingPayments: [])
    check(expResults[0].candidates.isEmpty && expResults[0].suggestedInvoiceId == nil, "expenses never match")
    // overpayment vylouci kandidata
    let big = [PaymentRow(castka: 2000, cislo: "INV-1", druh: "income")]
    let bigResults = matchImportedPayments(big, invoices: [invoice], existingPayments: [])
    check(bigResults[0].candidates.isEmpty, "overpayment excludes candidate")
    // amount-only same-currency single candidate suggestuje
    let noRef = [PaymentRow(castka: 900, druh: "income")]
    let noRefResults = matchImportedPayments(noRef, invoices: [invoice], existingPayments: [])
    check(noRefResults[0].suggestedInvoiceId == "inv1", "single same-currency candidate suggests")
    // cross-currency nikdy nesuggestuje samo
    let eurInvoice = InvoiceRow(id: "inv2", cislo: "INV-2", castka: 40, mena: "EUR", kurzCzk: 25.0, kurzDatum: "2026-06-01")
    let crossRows = [PaymentRow(castka: 1000, druh: "income")]
    let crossResults = matchImportedPayments(crossRows, invoices: [eurInvoice], existingPayments: [])
    check(crossResults[0].candidates.count == 1 && crossResults[0].candidates[0].crossCurrency,
          "czk payment matches eur invoice via locked rate")
    check(crossResults[0].suggestedInvoiceId == nil, "cross-currency never auto-suggests alone")
    // paid invoice se nematchuje
    let paidInvoice = InvoiceRow(id: "inv3", cislo: "INV-3", castka: 100, mena: "CZK", stav: "paid")
    let paidResults = matchImportedPayments(rows, invoices: [paidInvoice], existingPayments: [])
    check(paidResults[0].candidates.isEmpty, "paid invoices never match")
}


// MARK: - cross-language parity: JS (invoiceCurrency.js) vs Swift na stejnych vstupech

do {
    // fixture lezi v ios/PapayaiCore/Fixtures/fx-parity.json; cwd je package root pri swift run
    let fixturePath = "Fixtures/fx-parity.json"
    struct Vector: Decodable {
        let kind: String
        let input: Input
        let expected: Double?
        struct Input: Decodable {
            let castka: Double
            let mena: String?
            let rate: Double?
            let date: String?
            let kurzCzk: Double?
            let kurzDatum: String?
        }
    }
    if let data = FileManager.default.contents(atPath: fixturePath),
       let vectors = try? JSONDecoder().decode([Vector].self, from: data) {
        var parityFails = 0
        for v in vectors {
            let actual: Double?
            if v.kind == "lock" {
                actual = lockInvoiceFx(
                    castka: v.input.castka,
                    mena: v.input.mena ?? "CZK",
                    rate: v.input.rate ?? 0,
                    date: v.input.date ?? "",
                    forDate: nil
                )?.castkaCzk
            } else {
                actual = amountInCzk(
                    castka: v.input.castka,
                    mena: v.input.mena,
                    kurzCzk: v.input.kurzCzk,
                    kurzDatum: v.input.kurzDatum
                )
            }
            switch (actual, v.expected) {
            case (nil, nil):
                break
            case let (a?, e?):
                if abs(a - e) > 0.005 {
                    parityFails += 1
                    print("PARITY FAIL: \(v.kind) castka=\(v.input.castka) mena=\(v.input.mena ?? "?") swift=\(a) js=\(e)")
                }
            default:
                parityFails += 1
                print("PARITY FAIL: \(v.kind) nil mismatch swift=\(String(describing: actual)) js=\(String(describing: v.expected))")
            }
        }
        check(parityFails == 0, "fx parity JS vs Swift on \(vectors.count) vectors")
    } else {
        check(false, "fx parity fixtures load")
    }
}


// MARK: - validatePayment/Invoice/Deadline/Promise/Subscription 1:1 s records.js

do {
    check(validatePayment(["popis": "Web", "castka": "100", "druh": "income", "zaplaceno": "2026-01-15"]).isEmpty, "valid payment passes")
    let bad = validatePayment(["popis": "", "castka": "-5", "druh": "other", "zaplaceno": "nope"])
    check(bad["popis"] != nil && bad["castka"] != nil && bad["druh"] != nil && bad["zaplaceno"] != nil, "all payment errors surface")
    // kladneCisloText edge: "0" je chyba, "0.01" projde
    check(validatePayment(["popis": "x", "castka": "0", "druh": "income", "zaplaceno": "2026-01-15"])["castka"] != nil, "zero amount rejected")
    check(validatePayment(["popis": "x", "castka": "0.01", "druh": "income", "zaplaceno": "2026-01-15"]).isEmpty, "0.01 amount passes")
}

do {
    // invoice CZK: staci cislo nebo popis
    check(validateInvoice(["cislo": "INV-1", "castka": "100", "stav": "unpaid", "mena": "CZK"]).isEmpty, "czk invoice passes")
    check(validateInvoice(["popis": "desc only", "castka": "100", "stav": "unpaid"]).isEmpty, "mena defaults to CZK on empty")
    check(validateInvoice(["castka": "100", "stav": "unpaid"])["cislo"] != nil, "cislo or popis required")
    // paid vyzaduje zaplaceno datum
    check(validateInvoice(["cislo": "INV-1", "castka": "100", "stav": "paid", "mena": "CZK"])["zaplaceno"] != nil, "paid requires paid date")
    check(validateInvoice(["cislo": "INV-1", "castka": "100", "stav": "paid", "mena": "CZK", "zaplaceno": "2026-01-20"]).isEmpty, "paid with date passes")
    // cizi mena bez kurzu k datu vystaveni je chyba
    let fxMissing = validateInvoice(["cislo": "INV-2", "castka": "100", "stav": "unpaid", "mena": "EUR", "vystaveno": "2026-06-01"])
    check(fxMissing["mena"] != nil, "foreign currency without rate rejected")
    let fxOk = validateInvoice(["cislo": "INV-2", "castka": "100", "stav": "unpaid", "mena": "EUR",
                                "vystaveno": "2026-06-01", "kurzCzk": "24.5", "kurzDatum": "2026-06-01"])
    check(fxOk["mena"] == nil, "foreign currency with dated rate passes")
    // kurz k jinemu datu nez vystaveno nevyhovuje
    let fxWrongDate = validateInvoice(["cislo": "INV-2", "castka": "100", "stav": "unpaid", "mena": "EUR",
                                       "vystaveno": "2026-06-01", "kurzCzk": "24.5", "kurzDatum": "2026-06-02"])
    check(fxWrongDate["mena"] != nil, "rate for wrong date rejected")
}

do {
    check(validateDeadline(["text": "Ship it", "deadline": "2026-12-01", "priorita": "2"]).isEmpty, "valid deadline passes")
    check(validateDeadline(["nazev": "fallback title"]).isEmpty, "nazev fallback works")
    check(validateDeadline([:])["text"] != nil, "title required")
    check(validateDeadline(["text": "x", "priorita": "4"])["priorita"] != nil, "priority 4 rejected")
    check(validateDeadline(["text": "x", "priorita": "2.0"]).isEmpty, "priority '2.0' passes like JS Number.isInteger")
    check(validateDeadline(["text": "x", "deadline": "2026-02-30"])["deadline"] != nil, "feb 30 rejected")
}

do {
    check(validatePromise(["text": "Deliver report"]).isEmpty, "valid promise passes")
    check(validatePromise([:])["text"] != nil, "promise text required")
    check(validatePromise(["text": "x", "splneno": "bad"])["splneno"] != nil, "invalid fulfilled date rejected")
}

do {
    check(validateSubscription(["nazev": "Netflix", "castka": "299"]).isEmpty, "valid subscription passes, cyklus defaults")
    check(validateSubscription(["nazev": "", "castka": "299"])["nazev"] != nil, "subscription name required")
    check(validateSubscription(["nazev": "x", "castka": "299", "cyklus": "weekly"])["cyklus"] != nil, "weekly rejected")
    check(validateSubscription(["nazev": "x", "castka": "299", "mena": "GBP"])["mena"] != nil, "GBP rejected")
    check(validateSubscription(["nazev": "x", "castka": "299", "dalsi": "2026-02-29"])["dalsi"] != nil, "feb 29 2026 rejected (not a leap year)")
}


// MARK: - attention feed 1:1 s scenarios.js

do {
    let deadlines = [
        AttentionInputRow(id: "d1", fields: ["text": "Overdue task", "deadline": "2026-11-20"]),
        AttentionInputRow(id: "d2", fields: ["text": "Today task", "deadline": "2026-11-26"]),
        AttentionInputRow(id: "d3", fields: ["text": "Future task", "deadline": "2026-12-01"]),
        AttentionInputRow(id: "d4", fields: ["text": "Done task", "deadline": "2026-11-20"], flags: ["hotovo": true]),
    ]
    let invoices = [
        AttentionInputRow(id: "i1", fields: ["cislo": "INV-1", "stav": "unpaid", "splatnost": "2026-11-10"], numbers: ["castka": 25000]),
        AttentionInputRow(id: "i2", fields: ["cislo": "INV-2", "stav": "paid", "splatnost": "2026-11-10"], numbers: ["castka": 1000]),
    ]
    let promises = [
        AttentionInputRow(id: "p1", fields: ["text": "Promise to client", "termin": "2026-11-15", "komu": "Klient X"]),
    ]
    let feed = buildAttentionFeed(deadlines: deadlines, invoices: invoices, promises: promises, marketAlerts: [], today: "2026-11-26")
    check(feed.count == 4, "feed has 4 items: 3 overdue highs + today medium (no future, no done, no paid)")
    check(feed[0].type == "invoice_overdue" && feed[0].severity == "high", "invoice overdue first (16d > 6d)")
    check(feed[0].daysOverdue == 16, "invoice days overdue")
    check(feed[1].type == "promise_overdue" && feed[1].severity == "high", "promise 11d overdue is high severity")
    check(feed[2].type == "deadline_overdue" && feed[2].daysOverdue == 6, "deadline 6d overdue")
    check(feed[3].type == "deadline_today" && feed[3].severity == "medium", "today deadline is medium ranked after highs")
    // detail formaty
    check(feed[0].detail == "16d overdue - CZK\u{a0}25,000", "invoice detail money format (NBSP like Intl)")
    check(feed[1].detail == "To Klient X - 11d overdue", "promise detail with recipient")
    // today deadline se zaradi jako medium
    let feedWithToday = buildAttentionFeed(deadlines: deadlines, invoices: [], promises: [], marketAlerts: [], today: "2026-11-26")
    check(feedWithToday.count == 2 && feedWithToday[1].severity == "medium" && feedWithToday[1].type == "deadline_today", "deadline_today medium after high")
}

do {
    // computeAttentionCount: jen overdue
    let deadlines = [AttentionInputRow(id: "d1", fields: ["deadline": "2026-11-20"])]
    let invoices = [AttentionInputRow(id: "i1", fields: ["stav": "unpaid", "splatnost": "2026-11-10"])]
    check(computeAttentionCount(deadlines: deadlines, invoices: invoices, today: "2026-11-26") == 2, "attention count counts overdue only")
    check(computeAttentionCount(deadlines: deadlines, invoices: invoices, today: "2026-11-15") == 1, "attention count before invoice due is 1")
}

do {
    // feb 30 v deadlines se ignoruje (parseUtcDate nil)
    let deadlines = [AttentionInputRow(id: "dx", fields: ["deadline": "2026-02-30"])]
    let feed = buildAttentionFeed(deadlines: deadlines, invoices: [], promises: [], marketAlerts: [], today: "2026-11-26")
    check(feed.isEmpty, "invalid date deadline skipped")
    // diffCalendarDays: sibilantni UTC prechod DST se netyka (kalendarni dny v UTC)
    let dl = [AttentionInputRow(id: "dst", fields: ["deadline": "2026-03-28"])]
    let feedDst = buildAttentionFeed(deadlines: dl, invoices: [], promises: [], marketAlerts: [], today: "2026-03-30")
    check(feedDst.count == 1 && feedDst[0].daysOverdue == 2, "calendar days across DST boundary")
}


// MARK: - cash forecast 1:1 s cashForecast.js (E4)

do {
    // advanceSubscriptionDate clamp: Jan 31 + 1 month = Feb 28 (2026 not leap)
    check(advanceSubscriptionDate("2026-01-31", cyklus: "monthly", fallbackToday: "2026-01-01") == "2026-02-28", "jan 31 clamps to feb 28")
    check(advanceSubscriptionDate("2024-01-31", cyklus: "monthly", fallbackToday: "2024-01-01") == "2024-02-29", "jan 31 leap year clamps to feb 29")
    check(advanceSubscriptionDate("2026-01-31", cyklus: "yearly", fallbackToday: "2026-01-01") == "2027-01-31", "yearly keeps day when valid")
    check(advanceSubscriptionDate("2026-12-15", cyklus: "monthly", fallbackToday: "2026-01-01") == "2027-01-15", "december wraps to january")
}

do {
    // separate currency lanes: CZK income + EUR income, no conversion
    let forecast = buildCashForecast(
        asOfDate: "2026-11-26",
        openingBalances: ["CZK": 100000, "EUR": 5000],
        invoices: [
            ForecastInputRow(id: "i1", fields: ["cislo": "INV-1", "stav": "unpaid", "splatnost": "2026-12-01", "mena": "CZK"], amounts: ["castka": 25000]),
            ForecastInputRow(id: "i2", fields: ["cislo": "INV-2", "stav": "unpaid", "splatnost": "2026-12-01", "mena": "EUR"], amounts: ["castka": 1000]),
            ForecastInputRow(id: "i3", fields: ["cislo": "INV-3", "stav": "paid", "splatnost": "2026-12-01", "mena": "CZK"], amounts: ["castka": 99999]),
        ]
    )
    check(forecast.currencies == ["CZK", "EUR"], "two currency lanes sorted")
    check(forecast.warnings.isEmpty, "no warnings for clean input")
    let week0 = forecast.weeks[0]
    check(week0.totals["CZK"]?.scheduled == 25000, "czk invoice in week0 scheduled")
    check(week0.totals["EUR"]?.scheduled == 1000, "eur invoice in week0 lane, no conversion")
    check(week0.totals["CZK"]?.balance == 125000, "opening 100k + 25k")
    check(week0.totals["EUR"]?.balance == 6000, "eur opening 5k + 1k")
    check(!week0.items.contains { $0.id == "i3" }, "paid invoice excluded")
}

do {
    // subscriptions expand + negative amounts + month-end clamp chain
    let forecast = buildCashForecast(
        asOfDate: "2026-11-26",
        openingBalances: ["CZK": 0],
        subscriptions: [
            ForecastInputRow(id: "s1", fields: ["nazev": "Netflix", "dalsi": "2026-11-28", "cyklus": "monthly", "mena": "CZK"], amounts: ["castka": 299]),
        ]
    )
    let subItems = forecast.weeks.flatMap { $0.items }.filter { $0.source == "subscription" }
    check(subItems.count == 3, "3 occurrences in 13 weeks (nov 28, dec 28, jan 28)")
    check(subItems[0].amount == -299, "subscription negative")
    // jan 31 monthly clamp chain: 2026-01-31 -> feb 28 -> mar 28
    let clamped = buildCashForecast(
        asOfDate: "2026-01-30",
        openingBalances: ["CZK": 0],
        subscriptions: [
            ForecastInputRow(id: "s2", fields: ["nazev": "X", "dalsi": "2026-01-31", "cyklus": "monthly", "mena": "CZK"], amounts: ["castka": 100]),
        ]
    )
    let dates = clamped.weeks.flatMap { $0.items }.map { $0.date }
    check(dates.contains("2026-02-28"), "feb occurrence clamped to 28")
    check(dates.contains("2026-03-28"), "mar occurrence stays 28 (clamped chain)")
}

do {
    // warnings: overdue invoice, missing opening, unsupported currency
    let forecast = buildCashForecast(
        asOfDate: "2026-11-26",
        openingBalances: ["GBP": 100],
        invoices: [
            ForecastInputRow(id: "ovd", fields: ["stav": "unpaid", "splatnost": "2026-11-01", "mena": "CZK"], amounts: ["castka": 500]),
        ]
    )
    let types = forecast.warnings.map { $0.type }.sorted()
    check(types.contains("overdue-invoice"), "overdue invoice warned")
    check(types.contains("unsupported-currency"), "GBP unsupported warned")
    check(!types.contains("missing-opening-balance"), "overdue invoice never enters lane, no missing-opening warning (matches JS)")
    // missing-opening-balance: budouci faktura v lane bez opening balance
    let missingOpen = buildCashForecast(
        asOfDate: "2026-11-26",
        openingBalances: [:],
        invoices: [
            ForecastInputRow(id: "fut", fields: ["stav": "unpaid", "splatnost": "2026-12-10", "mena": "CZK"], amounts: ["castka": 500]),
        ]
    )
    check(missingOpen.warnings.contains { $0.type == "missing-opening-balance" }, "future invoice lane without opening warns")
    // estimates: direction gating
    let est = buildCashForecast(
        asOfDate: "2026-11-26",
        openingBalances: ["CZK": 1000],
        estimates: [
            ForecastInputRow(id: "e1", fields: ["date": "2026-12-05", "currency": "CZK", "direction": "expense", "label": "Office"], amounts: ["amount": 3000]),
            ForecastInputRow(id: "e2", fields: ["date": "2026-12-05", "currency": "CZK", "direction": "bogus"], amounts: ["amount": 100]),
        ]
    )
    let week0 = est.weeks[1] // dec 3-10
    check(week0.totals["CZK"]?.estimate == -3000, "expense estimate negative in lane")
    check(est.warnings.contains { $0.type == "invalid-estimate" }, "bogus direction estimate warned")
    check(week0.totals["CZK"]?.balance == -2000, "opening 1000 - 3000 estimate")
}


// MARK: - follow-up queue 1:1 s growth.js (E3)

do {
    let leads = [
        GrowthRow(id: "l1", stav: "new", jmeno: "Adam", nextContactAt: "2026-11-27"),       // due today
        GrowthRow(id: "l2", stav: "contacted", firma: "Firma X", nextContactAt: "2026-11-20"), // overdue 7d
        GrowthRow(id: "l3", stav: "won", jmeno: "Won", nextContactAt: "2026-11-20"),         // excluded
        GrowthRow(id: "l4", stav: "lost", jmeno: "Lost", nextContactAt: "2026-11-20"),       // excluded
        GrowthRow(id: "l5", stav: "new", jmeno: "LI", nextContactAt: "2026-11-20", sourceTable: "li_leads"), // excluded
        GrowthRow(id: "l6", smazano: true, stav: "new", jmeno: "Deleted", nextContactAt: "2026-11-20"),      // excluded
        GrowthRow(stav: "new", jmeno: "NoId", nextContactAt: "2026-11-20"),                  // no id excluded
        GrowthRow(id: "l7", stav: "new", jmeno: "Future", nextContactAt: "2026-12-05"),      // upcoming
    ]
    let proposals = [
        GrowthRow(id: "p1", stav: "draft", nazev: "Web redesign", nextContactAt: "2026-11-22"),
        GrowthRow(id: "p2", stav: "sent", nazev: "SEO audit", nextContactAt: "2026-11-27"),
        GrowthRow(id: "p3", stav: "accepted", nazev: "Accepted", nextContactAt: "2026-11-22"), // excluded
    ]
    let queue = buildFollowUpQueue(leads: leads, proposals: proposals, today: "2026-11-27")
    check(queue.count == 5, "queue has 5 items (exclusions applied)")
    check(queue[0].id == "l2" && queue[0].bucket == "overdue" && queue[0].days == -7, "overdue first, negative days")
    check(queue[1].id == "p1" && queue[1].bucket == "overdue", "proposal overdue sorted by date")
    check(queue.contains { $0.id == "l1" && $0.bucket == "due" }, "today is due bucket")
    check(queue.contains { $0.id == "l7" && $0.bucket == "upcoming" }, "future is upcoming bucket")
    // title fallbacks
    check(queue.first { $0.id == "l2" }?.title == "Firma X", "firma fallback when no jmeno")
    // sort stability: same date type then id
    let sameDay = buildFollowUpQueue(
        leads: [GrowthRow(id: "zz", stav: "new", jmeno: "B", nextContactAt: "2026-11-27"),
                GrowthRow(id: "aa", stav: "new", jmeno: "A", nextContactAt: "2026-11-27")],
        proposals: [], today: "2026-11-27")
    check(sameDay.count == 2 && sameDay[0].id == "aa", "same date sorts by type then id")
}

do {
    // snooze 1:1: budouci naplanovane datum se zachova, minuly/today = today + 7
    check(snoozeFollowUpDate(today: "2026-11-27", scheduledDate: "2026-11-27") == "2026-12-04", "today snooze +7")
    check(snoozeFollowUpDate(today: "2026-11-27", scheduledDate: "2026-11-20") == "2026-12-04", "past snooze anchors today")
    check(snoozeFollowUpDate(today: "2026-11-27", scheduledDate: "2026-12-01") == "2026-12-08", "future snooze anchors scheduled")
    check(snoozeFollowUpDate(today: "2026-12-28", scheduledDate: "2026-12-28") == "2027-01-04", "snooze crosses year boundary")
}

do {
    // daysUntilDate UTC calendar days across DST
    check(daysUntilDate("2026-11-27", today: "2026-11-27") == 0, "same day zero")
    check(daysUntilDate("2026-11-20", today: "2026-11-27") == -7, "past negative")
    check(daysUntilDate("2026-03-30", today: "2026-03-28") == 2, "DST crossing exact")
    check(daysUntilDate("invalid", today: "2026-11-27") == nil, "invalid date nil")
}


// MARK: - mergeCollection parity: JS (records.js) vs Swift na 12 generated vectors

do {
    struct MergeRow: Decodable, SyncRecord {
        var id: String?
        var zmeneno: String?
        var tag: String?
    }
    struct MergeVector: Decodable {
        let name: String
        let local: [MergeRow]?
        let server: [MergeRow]?
        let expected: [MergeRow]
    }
    if let data = FileManager.default.contents(atPath: "Fixtures/merge-parity.json"),
       let vectors = try? JSONDecoder().decode([MergeVector].self, from: data) {
        var mergeFails = 0
        for v in vectors {
            let merged = mergeCollection(local: v.local ?? [], server: v.server)
            let match = merged.count == v.expected.count && zip(merged, v.expected).allSatisfy { actual, expected in
                actual.id == expected.id && actual.zmeneno == expected.zmeneno && actual.tag == expected.tag
            }
            if !match {
                mergeFails += 1
                print("MERGE PARITY FAIL: \(v.name) swift=\(merged.map { ($0.id ?? "nil", $0.tag ?? "nil") }) js=\(v.expected.map { ($0.id ?? "nil", $0.tag ?? "nil") }))")
            }
        }
        check(mergeFails == 0, "merge parity JS vs Swift on \(vectors.count) vectors incl. ties, null ids, duplicates")
    } else {
        check(false, "merge parity fixtures load")
    }
}


// MARK: - outbox write-path 1:1 s supabaseSync.js

do {
    var outbox: [OutboxItem] = []
    // zakladni enqueue
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "create"))
    check(outbox.count == 1 && outbox[0].key == "clients:c1" && outbox[0].op == "create", "basic enqueue")
    // replace by key: update stejneho zaznamu nahrazuje
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "update"))
    check(outbox.count == 1 && outbox[0].op == "update", "same key replaces not appends")
    // jiny zaznam prida
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "jobs", id: "j1", op: "create"))
    check(outbox.count == 2, "different record appends")
    // remove op nese smazano=true
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "remove"))
    check(outbox.count == 2 && outbox[0].op == "remove" && outbox[0].record.smazano == true, "remove forces smazano true")
    // invalid entries beze zmeny
    let before = outbox.count
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "bogus", id: "x", op: "create"))
    check(outbox.count == before, "unknown collection ignored")
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: nil, op: "create"))
    check(outbox.count == before, "nil id ignored")
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "", id: "x", op: "create"))
    check(outbox.count == before, "empty collection ignored")
    // op normalize: cokoliv mimo create/remove je update
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "jobs", id: "j1", op: "whatever"))
    check(outbox[1].op == "update", "unknown op normalizes to update")
}

do {
    // coalesce idempotentni: replay cele fronty nic nemeni
    var outbox: [OutboxItem] = []
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "create"))
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "remove"))
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "jobs", id: "j1", op: "create"))
    let once = coalesceOutbox(outbox)
    let twice = coalesceOutbox(once)
    check(once.count == 2 && twice.count == 2, "coalesce stable size")
    check(once.map { $0.key } == twice.map { $0.key }, "coalesce idempotent keys")
    check(once.first { $0.key == "clients:c1" }?.op == "remove", "latest op survives coalesce")
}


// MARK: - QR platby SPD*1.0 1:1 s qr.js (D100)

do {
    // IBAN validace: realny cesky IBAN
    check(validateIban("CZ6508000000192000145399"), "valid czech iban")
    check(validateIban("CZ65 0800 0000 1920 0014 5399"), "iban with spaces normalizes")
    check(!validateIban("CZ6508000000192000145398"), "wrong checksum rejected")
    check(!validateIban(""), "empty rejected")
    check(!validateIban("XX"), "too short rejected")
    check(formatIbanPretty("CZ6508000000192000145399") == "CZ65 0800 0000 1920 0014 5399", "pretty format groups of 4")
}

do {
    // SPD string: full build
    let spd = try? buildSpdString(acc: "CZ6508000000192000145399", amount: 1500.5, currency: "CZK",
                                  vs: "1234567890", msg: "Faktura c. 42 - webové stránky*", dt: "2026-11-27")
    check(spd != nil, "spd builds")
    check(spd?.contains("SPD*1.0*ACC:CZ6508000000192000145399") == true, "acc part")
    check(spd?.contains("AM:1500.50") == true, "amount formatted 2dp")
    check(spd?.contains("CC:CZK") == true, "currency")
    check(spd?.contains("X-VS:1234567890") == true, "variable symbol")
    // diakritika a hvezdicky odstranene z MSG
    check(spd?.contains("MSG:Faktura c. 42 - webove stranky") == true, "msg diacritics stripped, star removed")
    check(spd?.contains("DT:20261127") == true, "date format")
    // null vs/optional parts absent
    let minimal = try? buildSpdString(acc: "CZ6508000000192000145399", amount: 100)
    check(minimal?.contains("X-VS") == false && minimal?.contains("MSG") == false && minimal?.contains("DT") == false,
          "minimal spd has no optional parts")
    // errors
    check((try? buildSpdString(acc: "invalid", amount: 100)) == nil, "invalid iban throws")
    check((try? buildSpdString(acc: "CZ6508000000192000145399", amount: 0)) == nil, "zero amount throws")
    check((try? buildSpdString(acc: "CZ6508000000192000145399", amount: -5)) == nil, "negative amount throws")
    check((try? buildSpdString(acc: "CZ6508000000192000145399", amount: 100, currency: "KORUNA")) == nil, "long currency throws")
    // vs over 10 digits truncated
    let longVs = try? buildSpdString(acc: "CZ6508000000192000145399", amount: 1, vs: "123456789012345")
    check(longVs?.contains("X-VS:1234567890") == true && !(longVs?.contains("12345*") ?? true || longVs!.hasSuffix("123456789012345")), "vs truncated to 10 digits")
    // msg over 60 chars truncated
    let longMsg = try? buildSpdString(acc: "CZ6508000000192000145399", amount: 1, msg: String(repeating: "a", count: 80))
    check(longMsg?.contains("MSG:" + String(repeating: "a", count: 60) + "*") == true || longMsg?.hasSuffix(String(repeating: "a", count: 60)) == true, "msg truncated to 60")
}


// MARK: - metrics 1:1 s metrics.js (D87)

do {
    // focus: 2/4 done = 50
    let jobs = [
        MetricsJob(faze: 6),
        MetricsJob(faze: 2),
        MetricsJob(hotovo: true),
    ]
    let deadlines = [MetricsDeadline(hotovo: false)]
    check(focusScore(jobs: jobs, deadlines: deadlines) == 50, "focus 2/4 done")
    check(focusScore(jobs: [], deadlines: []) == nil, "focus nil without records")
    check(focusScore(jobs: [MetricsJob(smazano: true)], deadlines: []) == nil, "smazano excluded from universe")
    // faze boundary: 4 not done, 5 done
    check(focusScore(jobs: [MetricsJob(faze: 4)], deadlines: []) == 0, "faze 4 not done")
    check(focusScore(jobs: [MetricsJob(faze: 5)], deadlines: []) == 100, "faze 5 done")
}

do {
    // strain: mesicni income 3000, expense 1000 -> 25%
    let payments = [
        MetricsPayment(castka: 3000, typ: "income", date: "2026-11-05"),
        MetricsPayment(castka: -1000, typ: "expense", date: "2026-11-10"),
        MetricsPayment(castka: 99999, typ: "income", date: "2025-01-01"), // jiny mesic - jen do balance
    ]
    check(strainScore(payments: payments, currentMonth: "2026-11") == 25, "strain 1000/(3000+1000)")
    check(strainScore(payments: [], currentMonth: "2026-11") == nil, "strain nil without flow")
    // fx conversion counts in czk
    let fxPayments = [
        MetricsPayment(castka: 100, mena: "USD", kurzCzk: 22.0, kurzDatum: "2026-06-01", typ: "expense", date: "2026-11-01"),
    ]
    check(strainScore(payments: fxPayments, currentMonth: "2026-11") == 100, "fx expense converts to czk")
    // payments bez kurzu se skipuji (amountInCzk nil)
    let noRate = [MetricsPayment(castka: 100, mena: "USD", typ: "income", date: "2026-11-01")]
    check(strainScore(payments: noRate, currentMonth: "2026-11") == nil, "undocumented fx skipped not zeroed")
}

do {
    // runway: balance 24000, monthly burn 2000 -> 12 months = 100
    let burnPayments = [
        MetricsPayment(castka: 24000, typ: "income", date: "2026-11-01"),
        MetricsPayment(castka: -2000, typ: "expense", date: "2026-11-05"),
    ]
    // balance 22000, burn 2000 -> 11 months -> 11/12*100 = 92
    let result = runwayScore(payments: burnPayments, currentMonth: "2026-11")
    check(result == 92, "runway 11/12 ring")
    check(runwayScore(payments: [], currentMonth: "2026-11") == nil, "runway nil without burn")
    let noBurn = [MetricsPayment(castka: 5000, typ: "income", date: "2026-11-01")]
    check(runwayScore(payments: noBurn, currentMonth: "2026-11") == nil, "runway nil without expense")
}

do {
    // bands boundaries 1:1
    let m = deriveMetrics(
        jobs: [MetricsJob(faze: 5), MetricsJob(faze: 5), MetricsJob(faze: 1)],
        deadlines: [],
        payments: [MetricsPayment(castka: 1000, typ: "expense", date: "2026-11-01")],
        currentMonth: "2026-11"
    )
    check(m.focus.value == 67 && m.focus.hint == "Most work delivered", "focus band boundary 67")
    check(m.strain.value == 100 && m.strain.hint == "Heavy outflow", "strain band heavy")
    check(m.runway.hint == "No data", "runway no-data band")
}


// MARK: - integration: cely kernel pipeline na realistickem freelancer scenari

do {
    // Scenar: freelancer na 2026-11-27
    // - prosly deadline "Dodat web" (5 dni po terminu)
    // - nezaplacena faktura 25 000 CZK po splatnosti 10 dni, druha 1000 EUR splatna za tyden
    // - slib klientovi 9 dni po terminu (high severity)
    // - subscription Netflix 299/mesic, future income invoice
    // - payments: prijem 50k, vydaje 20k tento mesic

    let deadlines = [
        AttentionInputRow(id: "d1", fields: ["text": "Dodat web", "deadline": "2026-11-22"]),
    ]
    let invoicesFeed = [
        AttentionInputRow(id: "i1", fields: ["cislo": "INV-5", "stav": "unpaid", "splatnost": "2026-11-17"], numbers: ["castka": 25000]),
    ]
    let promises = [
        AttentionInputRow(id: "p1", fields: ["text": "Poslat revize", "termin": "2026-11-18", "komu": "Klient A"]),
    ]

    // 1. attention feed -> brief pipeline
    let feed = buildAttentionFeed(deadlines: deadlines, invoices: invoicesFeed, promises: promises, marketAlerts: [], today: "2026-11-27")
    check(feed.count == 3, "integration feed 3 items")
    let briefInput = feed.map { BriefItem(id: $0.id, title: $0.title, detail: $0.detail, severity: $0.severity) }
    let brief = buildMorningBrief(feed: briefInput, limit: 3)
    check(brief.count == 3, "integration brief count")
    check(brief.high == 3, "integration brief high count: invoice+promise+deadline all overdue (matches JS)")
    check(brief.items[0].detail.contains("overdue"), "integration brief top item overdue")

    // 2. cash forecast s temi samymi fakturami
    let forecast = buildCashForecast(
        asOfDate: "2026-11-27",
        openingBalances: ["CZK": 30000, "EUR": 500],
        invoices: [
            ForecastInputRow(id: "i1", fields: ["stav": "unpaid", "splatnost": "2026-11-17", "mena": "CZK"], amounts: ["castka": 25000]), // overdue - warning
            ForecastInputRow(id: "i2", fields: ["cislo": "INV-6", "stav": "unpaid", "splatnost": "2026-12-04", "mena": "EUR"], amounts: ["castka": 1000]),
        ],
        subscriptions: [
            ForecastInputRow(id: "s1", fields: ["nazev": "Netflix", "dalsi": "2026-11-28", "cyklus": "monthly", "mena": "CZK"], amounts: ["castka": 299]),
        ]
    )
    check(forecast.warnings.contains { $0.type == "overdue-invoice" }, "integration overdue invoice warned not forecasted")
    let eurLane = forecast.weeks[1].totals["EUR"]
    check(eurLane?.balance == 1500, "integration eur lane 500+1000 without conversion")
    check(forecast.weeks[0].totals["CZK"]?.scheduled == -299, "integration netflix negative week0")

    // 3. metriky ze stejnych plateb
    let payments = [
        MetricsPayment(castka: 50000, typ: "income", date: "2026-11-03"),
        MetricsPayment(castka: -20000, typ: "expense", date: "2026-11-10"),
    ]
    let metrics = deriveMetrics(
        jobs: [MetricsJob(faze: 6), MetricsJob(faze: 3)],
        deadlines: [MetricsDeadline(hotovo: false)],
        payments: payments,
        currentMonth: "2026-11"
    )
    check(metrics.focus.value == 33, "integration focus 1/3")
    check(metrics.strain.value == 29, "integration strain 20000/(50000+20000)=29")
    check(metrics.runway.value != nil, "integration runway computed")

    // 4. sync merge: server ma novejsi verzi klienta, lokal novejsi zakazku
    struct ClientRec: SyncRecord {
        var id: String?; var zmeneno: String?; var jmeno: String
    }
    let localRows = [ClientRec(id: "c1", zmeneno: "2026-11-27T10:00:00.000Z", jmeno: "Lokal")]
    let serverRows = [ClientRec(id: "c1", zmeneno: "2026-11-27T11:00:00.000Z", jmeno: "Server")]
    let merged = mergeCollection(local: localRows, server: serverRows)
    check(merged.count == 1 && merged[0].jmeno == "Server", "integration merge server newer wins")

    // 5. outbox: create -> update -> remove collapse
    var outbox: [OutboxItem] = []
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "create"))
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "update"))
    outbox = enqueueOutbox(outbox, entry: OutboxEntry(collection: "clients", id: "c1", op: "remove"))
    check(outbox.count == 1 && outbox[0].op == "remove" && outbox[0].record.smazano == true,
          "integration outbox collapses to final remove")
}

// MARK: - row mapping toDbRow/fromDbRow 1:1 s supabaseSync.js
do {
    let r = runRowMappingTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - kanban pipeline 1:1 s kanban.js (D102)
do {
    let r = runKanbanTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - auth klient signin/refresh/user check
do {
    let r = await runAuthTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - persistence: atomicky file store a outbox fronta
do {
    let r = runPersistenceTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - vault validace 1:1 s vault.js (D106)
do {
    let r = runVaultTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - end-to-end sync pipeline (D110)
do {
    let r = await runPipelineTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - net worth a cashflow 1:1 s networth.js (D101)
do {
    let r = runNetWorthTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - formattery 1:1 s format.js (D87)
do {
    let r = runFormatterTests()
    passes += r.passes
    failures += r.failures
}

// MARK: - PostgREST client a sync engine (D110)
do {
    let r = await runSyncEngineTests()
    passes += r.passes
    failures += r.failures
}

print("\(passes) passed, \(failures) failed")
exit(failures == 0 ? 0 : 1)
