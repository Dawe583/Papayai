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

print("\(passes) passed, \(failures) failed")
exit(failures == 0 ? 0 : 1)
