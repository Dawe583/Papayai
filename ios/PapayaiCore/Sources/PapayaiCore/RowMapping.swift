// D111 - row mapping 1:1 s src/data/supabaseSync.js: toDbRow/fromDbRow pro vsech
// 11 kolekci. JS zaznamy jsou netypove slovniky, proto zde [String: JSONValue].
// Semantika kopiruje JS verbatim vcetne truthiness/falsy retezcu a mutaci data.
import Foundation

// MARK: - JS pomocne funkce (str, textOrNull, dateOrNull, isoOrNow, ...)

/// JS String(number): cele hodnoty bez desetinne tecky, zbytek minimalne.
private func jsNumString(_ n: Double) -> String {
    if n == n.rounded(.towardZero) && abs(n) < 1e21 {
        return String(Int(n))
    }
    return String(n)
}

/// JS String(value) bez trimu - null chybi, protoze slovnik vraci Optional.
private func jsStringRaw(_ v: JSONValue) -> String {
    switch v {
    case .string(let s): return s
    case .number(let n): return jsNumString(n)
    case .bool(let b): return b ? "true" : "false"
    case .null: return ""
    case .array, .object: return ""
    }
}

/// JS str(): null/undefined -> "", jinak String(value).trim().
private func str(_ v: JSONValue?) -> String {
    guard let v = v else { return "" }
    return jsStringRaw(v).trimmingCharacters(in: .whitespaces)
}

/// JS textOrNull(): prazdny/whitespace retezec po trimu -> nil.
private func textOrNull(_ v: JSONValue?) -> String? {
    let s = str(v)
    return s.isEmpty ? nil : s
}

/// JS strOrEmpty(): bez trimu, null/undefined -> "".
private func strOrEmpty(_ v: JSONValue?) -> String {
    guard let v = v else { return "" }
    if case .null = v { return "" }
    return jsStringRaw(v)
}

/// JS falsy: undefined/null/false/0/""/NaN. Chybejici klic je undefined.
private func isFalsy(_ v: JSONValue?) -> Bool {
    guard let v = v else { return true }
    switch v {
    case .null: return true
    case .bool(let b): return !b
    case .number(let n): return n == 0 || n.isNaN
    case .string(let s): return s.isEmpty
    case .array, .object: return false
    }
}

/// JS a || b pro netypove hodnoty.
private func jsOr(_ a: JSONValue?, _ b: JSONValue?) -> JSONValue? {
    isFalsy(a) ? b : a
}

/// JS a ?? b - nullish coalescing (nil v slovniku = undefined i null).
private func jsCoalesce(_ a: JSONValue?, _ b: JSONValue?) -> JSONValue? {
    guard let a = a else { return b }
    if case .null = a { return b }
    return a
}

private let datePrefixRegex = try! NSRegularExpression(pattern: #"^\d{4}-\d{2}-\d{2}"#)
private let timePartRegex = try! NSRegularExpression(pattern: #"T\d{2}:\d{2}"#)

private func hasDatePrefix(_ s: String) -> Bool {
    let range = NSRange(s.startIndex..., in: s)
    return datePrefixRegex.firstMatch(in: s, range: range) != nil
}

/// Lenient JS Date parse: ISO 8601 varianty, yyyy-MM-dd, yyyy-MM-dd HH:mm:ss.
private func jsParseDate(_ s: String) -> Date? {
    let iso = ISO8601DateFormatter()
    iso.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
    if let d = iso.date(from: s) { return d }
    iso.formatOptions = [.withInternetDateTime]
    if let d = iso.date(from: s) { return d }
    let df = DateFormatter()
    df.locale = Locale(identifier: "en_US_POSIX")
    df.timeZone = TimeZone(identifier: "UTC")
    for fmt in ["yyyy-MM-dd'T'HH:mm:ss", "yyyy-MM-dd HH:mm:ss", "yyyy-MM-dd"] {
        df.dateFormat = fmt
        if let d = df.date(from: s) { return d }
    }
    return nil
}

private var utcCalendar: Calendar {
    var c = Calendar(identifier: .gregorian)
    c.timeZone = TimeZone(identifier: "UTC")!
    return c
}

private func formatDateOnly(_ d: Date) -> String {
    let c = utcCalendar
    let y = c.component(.year, from: d)
    let m = c.component(.month, from: d)
    let day = c.component(.day, from: d)
    return String(format: "%04d-%02d-%02d", y, m, day)
}

/// JS toISOString() - vzdy s milisekundami, UTC.
private func formatISO(_ d: Date) -> String {
    let c = utcCalendar
    let comp = c.dateComponents([.year, .month, .day, .hour, .minute, .second, .nanosecond], from: d)
    let ms = (comp.nanosecond ?? 0) / 1_000_000
    return String(format: "%04d-%02d-%02dT%02d:%02d:%02d.%03dZ",
                  comp.year ?? 0, comp.month ?? 0, comp.day ?? 0,
                  comp.hour ?? 0, comp.minute ?? 0, comp.second ?? 0, ms)
}

/// JS dateOrNull(): regex prefix ^\d{4}-\d{2}-\d{2} bere slice(0,10) bez validace
/// kalendarniho data; jinak lenient Date parse, neplatne -> nil.
private func dateOrNull(_ v: JSONValue?) -> String? {
    let s = str(v)
    if s.isEmpty { return nil }
    if hasDatePrefix(s) { return String(s.prefix(10)) }
    guard let parsed = jsParseDate(s) else { return nil }
    return formatDateOnly(parsed)
}

/// JS isoOrNow(): validni datum -> ISO string, jinak aktualni cas.
private func isoOrNow(_ v: JSONValue?) -> String {
    let s = str(v)
    if !s.isEmpty, let parsed = jsParseDate(s) {
        return formatISO(parsed)
    }
    return formatISO(Date())
}

/// JS numOrNull(): null/undefined/prazdny string -> nil, jinak finite Number.
private func numOrNull(_ v: JSONValue?) -> Double? {
    guard let v = v else { return nil }
    if str(v).isEmpty { return nil }
    switch v {
    case .number(let n): return n.isFinite ? n : nil
    case .bool(let b): return b ? 1 : 0
    case .string(let s):
        let trimmed = s.trimmingCharacters(in: .whitespaces)
        guard let n = Double(trimmed), n.isFinite else { return nil }
        return n
    case .null, .array, .object: return nil
    }
}

private func numOrZero(_ v: JSONValue?) -> Double {
    numOrNull(v) ?? 0
}

private func intOrNull(_ v: JSONValue?) -> Double? {
    guard let n = numOrNull(v) else { return nil }
    return n.rounded(.towardZero)
}

private func objOrEmpty(_ v: JSONValue?) -> [String: JSONValue] {
    v?.asObject ?? [:]
}

private func arrOrEmpty(_ v: JSONValue?) -> [JSONValue] {
    v?.asArray ?? []
}

/// JS fkOrNull(): prazdny -> nil; zname mnoziny zahazuji nezname cizi klice.
private func fkOrNull(_ v: JSONValue?, _ knownSet: Set<String>?) -> JSONValue? {
    guard let s = textOrNull(v) else { return nil }
    if let knownSet = knownSet, !knownSet.contains(s) { return nil }
    return .string(s)
}

/// JS isExpensePayment(): typ z vice klicu, jinak zaporna castka.
private func isExpensePayment(_ r: [String: JSONValue]) -> Bool {
    let data = r["data"]?.asObject
    let typRaw = jsOr(jsOr(jsOr(jsOr(r["typ"], r["type"]), r["kind"]), r["druh"]), data?["typ"])
    let typ = str(typRaw).lowercased()
    if ["expense", "out", "vydaj", "naklad", "debit"].contains(typ) { return true }
    if ["income", "in", "prijem", "credit"].contains(typ) { return false }
    if let raw = numOrNull(jsCoalesce(r["castka"], r["amount"])) {
        return raw < 0
    }
    return false
}

private func todayDateString() -> String {
    formatDateOnly(Date())
}

// MARK: - toDbRow

/// Prevod lokalniho zaznamu do tvaru Postgres tabulky. 1:1 s JS toDbRow.
/// knownClients/knownJobs: mnoziny znamych id pro fkOrNull (nil = bez filtrace).
public func toDbRow(
    collection: String,
    record: [String: JSONValue]?,
    knownClients: Set<String>? = nil,
    knownJobs: Set<String>? = nil
) -> [String: JSONValue] {
    let r = record ?? [:]
    var baseData = objOrEmpty(r["data"])
    var row: [String: JSONValue] = [
        "id": .string(str(r["id"])),
        "smazano": .bool(!isFalsy(r["smazano"])),
        "zmeneno": .string(isoOrNow(r["zmeneno"])),
    ]

    switch collection {
    case "clients":
        let webVal = textOrNull(r["web"]) ?? textOrNull(baseData["web"])
        row["jmeno"] = .string(str(jsOr(r["jmeno"], r["name"])))
        row["ico"] = textOrNull(r["ico"]).map { .string($0) } ?? .null
        row["kontakt"] = textOrNull(r["kontakt"]).map { .string($0) } ?? .null
        row["odkud"] = textOrNull(r["odkud"]).map { .string($0) } ?? .null
        row["mesto"] = textOrNull(r["mesto"]).map { .string($0) } ?? .null
        row["poznamka"] = textOrNull(r["poznamka"]).map { .string($0) } ?? .null
        row["prvni"] = dateOrNull(r["prvni"]).map { .string($0) } ?? .null
        row["zdroj"] = textOrNull(r["zdroj"]).map { .string($0) } ?? .null
        row["stav"] = textOrNull(r["stav"]).map { .string($0) } ?? .null
        row["zdrojurl"] = textOrNull(jsCoalesce(r["zdrojurl"], r["zdrojUrl"])).map { .string($0) } ?? .null
        row["web"] = webVal.map { .string($0) } ?? .null
        row["data"] = .object(baseData)

    case "jobs":
        row["cislo"] = textOrNull(r["cislo"]).map { .string($0) } ?? .null
        row["klient"] = fkOrNull(r["klient"], knownClients) ?? .null
        row["nazev"] = .string(str(jsOr(jsOr(r["nazev"], r["title"]), r["name"])))
        row["typ"] = textOrNull(r["typ"]).map { .string($0) } ?? .null
        row["faze"] = intOrNull(r["faze"]).map { .number($0) } ?? .null
        row["cenatyp"] = textOrNull(jsCoalesce(r["cenatyp"], r["cenaTyp"])).map { .string($0) } ?? .null
        row["cena"] = numOrNull(r["cena"]).map { .number($0) } ?? .null
        row["zaloha"] = numOrNull(r["zaloha"]).map { .number($0) } ?? .null
        row["termin"] = dateOrNull(r["termin"]).map { .string($0) } ?? .null
        row["odhad"] = numOrNull(r["odhad"]).map { .number($0) } ?? .null
        row["dalsikrok"] = textOrNull(jsCoalesce(r["dalsikrok"], r["dalsiKrok"])).map { .string($0) } ?? .null
        row["odkazy"] = .array(arrOrEmpty(r["odkazy"]))
        row["checklist"] = .array(arrOrEmpty(r["checklist"]))
        row["historie"] = .array(arrOrEmpty(r["historie"]))
        row["kdo"] = .string(strOrEmpty(r["kdo"]))
        row["data"] = .object(baseData)

    case "invoices":
        let popis = textOrNull(r["popis"]) ?? textOrNull(baseData["popis"])
        if let popis = popis { baseData["popis"] = .string(popis) }
        let stavRaw = str(jsOr(r["stav"], r["status"])).lowercased()
        let stav: String
        if stavRaw == "paid" || stavRaw == "zaplaceno" {
            stav = "paid"
        } else if stavRaw == "open" {
            stav = "open"
        } else {
            stav = "unpaid"
        }
        row["cislo"] = textOrNull(r["cislo"]).map { .string($0) } ?? .null
        row["klient"] = fkOrNull(r["klient"], knownClients) ?? .null
        row["zakazka"] = fkOrNull(r["zakazka"], knownJobs) ?? .null
        row["castka"] = .number(abs(numOrZero(jsCoalesce(r["castka"], r["amount"]))))
        row["vystaveno"] = dateOrNull(r["vystaveno"]).map { .string($0) } ?? .null
        row["splatnost"] = dateOrNull(jsCoalesce(r["splatnost"], r["dueDate"])).map { .string($0) } ?? .null
        if stav == "paid" {
            row["zaplaceno"] = dateOrNull(r["zaplaceno"]).map { .string($0) } ?? .null
        } else {
            row["zaplaceno"] = .null
        }
        row["stav"] = .string(stav)
        row["poznamka"] = textOrNull(r["poznamka"]).map { .string($0) } ?? .null
        row["kdo"] = .string(strOrEmpty(r["kdo"]))
        row["data"] = .object(baseData)

    case "payments":
        let isOut = isExpensePayment(r)
        let typ = isOut ? "out" : "in"
        let datumVal = dateOrNull(jsCoalesce(jsCoalesce(jsCoalesce(r["zaplaceno"], r["datum"]), r["date"]), baseData["datum"]))
        let popisVal = textOrNull(jsCoalesce(jsCoalesce(r["popis"], baseData["popis"]), r["description"]))
        let kategorieVal = textOrNull(jsCoalesce(r["kategorie"], baseData["kategorie"]))
        let rawAmount = abs(numOrZero(jsCoalesce(r["castka"], r["amount"])))
        if let popisVal = popisVal { baseData["popis"] = .string(popisVal) }
        if let kategorieVal = kategorieVal { baseData["kategorie"] = .string(kategorieVal) }
        baseData["typ"] = .string(typ)
        if let datumVal = datumVal {
            baseData["datum"] = .string(datumVal)
        } else {
            baseData.removeValue(forKey: "datum")
        }
        row["zakazka"] = fkOrNull(r["zakazka"], knownJobs) ?? .null
        row["cislo"] = textOrNull(r["cislo"]).map { .string($0) } ?? .null
        // Check constraint platby_money_nonnegative: castka vzdy nezaporna,
        // znamenko nese druh/data.typ. Cislo se z bankovnich importu nepise.
        row["castka"] = .number(rawAmount)
        row["druh"] = .string(typ == "out" ? "vydaj" : "prijem")
        row["vystaveno"] = dateOrNull(r["vystaveno"]).map { .string($0) } ?? .null
        row["splatnost"] = dateOrNull(r["splatnost"]).map { .string($0) } ?? .null
        row["zaplaceno"] = datumVal.map { .string($0) } ?? .null
        row["zaklad"] = numOrNull(r["zaklad"]).map { .number($0) } ?? .null
        row["sazba"] = numOrNull(r["sazba"]).map { .number($0) } ?? .null
        row["dph"] = numOrNull(r["dph"]).map { .number($0) } ?? .null
        row["data"] = .object(baseData)

    case "deadlines":
        let done = !isFalsy(jsOr(r["hotovo"], r["splneno"]))
        var completedDate: String? = nil
        if done {
            completedDate = dateOrNull(r["hotovo"]) ?? dateOrNull(r["completedOn"]) ?? todayDateString()
        }
        row["text"] = .string(str(jsOr(jsOr(r["text"], r["nazev"]), r["title"])))
        row["priorita"] = intOrNull(r["priorita"]).map { .number($0) } ?? .null
        row["deadline"] = dateOrNull(jsCoalesce(r["deadline"], r["termin"])).map { .string($0) } ?? .null
        row["hotovo"] = completedDate.map { .string($0) } ?? .null
        row["splneno"] = .bool(done)
        row["zakazka"] = fkOrNull(r["zakazka"], knownJobs) ?? .null
        row["klient"] = fkOrNull(r["klient"], knownClients) ?? .null
        row["odkaz"] = textOrNull(r["odkaz"]).map { .string($0) } ?? .null
        row["kdo"] = .string(strOrEmpty(r["kdo"]))
        row["data"] = .object(baseData)

    case "promises":
        var splnenoDate: String? = nil
        if case .bool(true) = r["splneno"] {
            splnenoDate = todayDateString()
        } else if case .string = r["splneno"] {
            splnenoDate = dateOrNull(r["splneno"])
        }
        row["text"] = .string(str(r["text"]))
        row["komu"] = textOrNull(r["komu"]).map { .string($0) } ?? .null
        row["termin"] = dateOrNull(r["termin"]).map { .string($0) } ?? .null
        row["splneno"] = splnenoDate.map { .string($0) } ?? .null
        row["kdo"] = .string(strOrEmpty(r["kdo"]))
        row["data"] = .object(baseData)

    case "notes":
        row["text"] = .string(str(r["text"]))
        row["prepis"] = textOrNull(r["prepis"]).map { .string($0) } ?? .null
        row["zdroj"] = textOrNull(r["zdroj"]).map { .string($0) } ?? .null
        row["vazba"] = textOrNull(r["vazba"]).map { .string($0) } ?? .null
        row["kdo"] = .string(strOrEmpty(r["kdo"]))
        row["kdy"] = .string(isoOrNow(jsOr(jsOr(r["kdy"], r["cas"]), r["zmeneno"])))
        row["data"] = .object(baseData)

    case "subscriptions":
        let cyklus = (textOrNull(r["cyklus"]) ?? textOrNull(baseData["cyklus"])) == "yearly" ? "yearly" : "monthly"
        let menaRaw = (textOrNull(r["mena"]) ?? textOrNull(baseData["mena"]) ?? "CZK").uppercased()
        let mena = ["CZK", "EUR", "USD"].contains(menaRaw) ? menaRaw : "CZK"
        let kategorie = textOrNull(r["kategorie"]) ?? textOrNull(baseData["kategorie"])
        baseData["cyklus"] = .string(cyklus)
        baseData["mena"] = .string(mena)
        if let kategorie = kategorie {
            baseData["kategorie"] = .string(kategorie)
        } else {
            baseData.removeValue(forKey: "kategorie")
        }
        row["nazev"] = .string(str(jsOr(r["nazev"], r["name"])))
        row["castka"] = .number(abs(numOrZero(jsCoalesce(r["castka"], r["amount"]))))
        row["dalsi"] = dateOrNull(r["dalsi"]).map { .string($0) } ?? .null
        row["poznamka"] = textOrNull(r["poznamka"]).map { .string($0) } ?? .null
        row["data"] = .object(baseData)

    case "activities":
        let rawTyp = str(jsOr(jsOr(r["typ"], r["druh"]), baseData["typ"])).lowercased()
        let uiTyp: String
        if rawTyp == "call" || rawTyp == "hovor" {
            uiTyp = "Call"
        } else if rawTyp == "email" || rawTyp == "mail" {
            uiTyp = "Email"
        } else if rawTyp == "meeting" || rawTyp == "schuzka" {
            uiTyp = "Meeting"
        } else {
            uiTyp = "Note"
        }
        let dbDruh: String
        switch uiTyp {
        case "Call": dbDruh = "hovor"
        case "Email": dbDruh = "mail"
        case "Meeting": dbDruh = "schuzka"
        default: dbDruh = "poznamka"
        }
        let kdyVal = dateOrNull(jsCoalesce(jsCoalesce(r["kdy"], r["datum"]), baseData["datum"]))
        let datumStr = str(jsOr(r["datum"], baseData["datum"]))
        var casVal = textOrNull(r["cas"])
        if casVal == nil {
            let range = NSRange(datumStr.startIndex..., in: datumStr)
            if timePartRegex.firstMatch(in: datumStr, range: range) != nil,
               let parsedDatum = jsParseDate(datumStr) {
                // JS getHours()/getMinutes() - lokalni casova zona.
                let cal = Calendar.current
                let h = cal.component(.hour, from: parsedDatum)
                let m = cal.component(.minute, from: parsedDatum)
                casVal = String(format: "%02d:%02d", h, m)
            }
        }
        baseData["typ"] = .string(uiTyp)
        if !datumStr.isEmpty { baseData["datum"] = .string(datumStr) }
        row["klient"] = fkOrNull(r["klient"], knownClients) ?? .null
        row["zakazka"] = textOrNull(r["zakazka"]).map { .string($0) } ?? .null
        row["kontakt"] = textOrNull(r["kontakt"]).map { .string($0) } ?? .null
        row["druh"] = .string(dbDruh)
        row["smer"] = textOrNull(r["smer"]).map { .string($0) } ?? .null
        row["kdy"] = kdyVal.map { .string($0) } ?? .null
        row["cas"] = casVal.map { .string($0) } ?? .null
        row["text"] = textOrNull(r["text"]).map { .string($0) } ?? .null
        row["dalsikrok"] = textOrNull(jsCoalesce(r["dalsikrok"], r["dalsiKrok"])).map { .string($0) } ?? .null
        row["dalsikdy"] = dateOrNull(jsCoalesce(r["dalsikdy"], r["dalsiKdy"])).map { .string($0) } ?? .null
        row["zapis"] = textOrNull(r["zapis"]).map { .string($0) } ?? .null
        row["kdo"] = .string(strOrEmpty(r["kdo"]))
        row["data"] = .object(baseData)

    case "proposals":
        let stavRaw = str(jsOr(jsOr(r["stav"], baseData["stav"]), .string("draft"))).lowercased()
        let stav = ["draft", "sent", "approved", "rejected"].contains(stavRaw) ? stavRaw : "draft"
        let nazev = str(jsCoalesce(r["nazev"], baseData["nazev"]))
        let klient = textOrNull(jsCoalesce(r["klient"], baseData["klient"]))
        let castka = abs(numOrZero(jsCoalesce(r["castka"], baseData["castka"])))
        let platnost = dateOrNull(jsCoalesce(r["platnost"], baseData["platnost"]))
        let poznamka = textOrNull(jsCoalesce(r["poznamka"], baseData["poznamka"]))
        baseData["nazev"] = .string(nazev)
        baseData["castka"] = .number(castka)
        baseData["stav"] = .string(stav)
        if let klient = klient { baseData["klient"] = .string(klient) } else { baseData.removeValue(forKey: "klient") }
        if let platnost = platnost { baseData["platnost"] = .string(platnost) } else { baseData.removeValue(forKey: "platnost") }
        if let poznamka = poznamka { baseData["poznamka"] = .string(poznamka) } else { baseData.removeValue(forKey: "poznamka") }
        row["kdo"] = .string(strOrEmpty(r["kdo"]))
        row["data"] = .object(baseData)

    case "contracts":
        let cyklusRaw = str(jsOr(jsOr(r["cyklus"], baseData["cyklus"]), .string("monthly"))).lowercased()
        let cyklus = ["one-off", "monthly", "yearly"].contains(cyklusRaw) ? cyklusRaw : "monthly"
        let stavRaw = str(jsOr(jsOr(r["stav"], baseData["stav"]), .string("active"))).lowercased()
        let stav = ["active", "pending", "ended"].contains(stavRaw) ? stavRaw : "active"
        let klient = textOrNull(jsCoalesce(jsCoalesce(r["klient"], baseData["klient"]), r["dodavatel"]))
        let castka = abs(numOrZero(jsCoalesce(jsCoalesce(r["castka"], r["cena"]), baseData["castka"])))
        baseData["cyklus"] = .string(cyklus)
        baseData["stav"] = .string(stav)
        if let klient = klient { baseData["klient"] = .string(klient) } else { baseData.removeValue(forKey: "klient") }
        row["druh"] = .string(textOrNull(r["druh"]) ?? "contract")
        row["dodavatel"] = .string(klient ?? "")
        row["nazev"] = .string(str(jsOr(r["nazev"], r["name"])))
        row["cena"] = .number(castka)
        row["zacatek"] = dateOrNull(r["zacatek"]).map { .string($0) } ?? .null
        row["konec"] = dateOrNull(r["konec"]).map { .string($0) } ?? .null
        row["vypoved"] = intOrNull(r["vypoved"]).map { .number($0) } ?? .null
        row["poznamka"] = textOrNull(r["poznamka"]).map { .string($0) } ?? .null
        row["data"] = .object(baseData)

    default:
        break
    }
    return row
}

// MARK: - fromDbRow

/// Prevod radku z Postgresu zpet do lokalniho UI store. 1:1 s JS fromDbRow.
public func fromDbRow(collection: String, row input: [String: JSONValue]?) -> [String: JSONValue] {
    guard let input = input else { return [:] }
    var row = input
    var data = objOrEmpty(input["data"])

    switch collection {
    case "clients":
        let web = textOrNull(jsCoalesce(row["web"], data["web"]))
        if let web = web, data["web"] == nil {
            data["web"] = .string(web)
        }
        row["web"] = web.map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "jobs":
        let cenatyp = jsCoalesce(row["cenatyp"], row["cenaTyp"]) ?? .null
        row["cenatyp"] = cenatyp
        row["cenaTyp"] = cenatyp
        let dalsikrok = jsCoalesce(row["dalsikrok"], row["dalsiKrok"]) ?? .null
        row["dalsikrok"] = dalsikrok
        row["dalsiKrok"] = dalsikrok
        row["odkazy"] = .array(arrOrEmpty(row["odkazy"]))
        row["checklist"] = .array(arrOrEmpty(row["checklist"]))
        row["historie"] = .array(arrOrEmpty(row["historie"]))
        row["data"] = .object(data)

    case "invoices":
        let stavRaw = str(row["stav"]).lowercased()
        let stav = (stavRaw == "paid" || stavRaw == "zaplaceno") ? "paid" : "unpaid"
        row["stav"] = .string(stav)
        row["popis"] = textOrNull(jsCoalesce(data["popis"], row["popis"])).map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "payments":
        let isOut = isExpensePayment(row)
        let typ = isOut ? "out" : "in"
        let absCastka = abs(numOrZero(row["castka"]))
        let datum = dateOrNull(jsCoalesce(jsCoalesce(row["zaplaceno"], data["datum"]), row["vystaveno"]))
        row["castka"] = .number(isOut ? -absCastka : absCastka)
        row["typ"] = .string(typ)
        // JS row.druh || fallback - truthy druh se zachova.
        if !isFalsy(row["druh"]) {
            row["druh"] = row["druh"]!
        } else {
            row["druh"] = .string(isOut ? "vydaj" : "prijem")
        }
        row["popis"] = textOrNull(jsCoalesce(data["popis"], row["popis"])).map { .string($0) } ?? .null
        row["kategorie"] = textOrNull(jsCoalesce(data["kategorie"], row["kategorie"])).map { .string($0) } ?? .null
        row["datum"] = datum.map { .string($0) } ?? .null
        row["zaplaceno"] = datum.map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "deadlines":
        let done = !isFalsy(jsOr(row["splneno"], row["hotovo"]))
        var completedOn: String? = nil
        if case .string(let h) = row["hotovo"], hasDatePrefix(h) {
            completedOn = String(h.prefix(10))
        }
        row["hotovo"] = .bool(done)
        row["splneno"] = .bool(done)
        row["completedOn"] = completedOn.map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "promises":
        var splneno: String? = nil
        if case .string(let s) = row["splneno"], hasDatePrefix(s) {
            splneno = String(s.prefix(10))
        } else if case .bool(true) = row["splneno"] {
            splneno = todayDateString()
        }
        row["splneno"] = splneno.map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "notes":
        let stamp = jsOr(jsOr(jsOr(row["kdy"], row["cas"]), row["zmeneno"]), nil)
        row["kdy"] = stamp ?? .null
        row["cas"] = stamp ?? .null
        row["data"] = .object(data)

    case "subscriptions":
        let cyklus = str(data["cyklus"]) == "yearly" ? "yearly" : "monthly"
        let menaRaw = str(jsOr(data["mena"], .string("CZK"))).uppercased()
        let mena = ["CZK", "EUR", "USD"].contains(menaRaw) ? menaRaw : "CZK"
        data["cyklus"] = .string(cyklus)
        data["mena"] = .string(mena)
        row["cyklus"] = .string(cyklus)
        row["mena"] = .string(mena)
        row["kategorie"] = textOrNull(data["kategorie"]).map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "activities":
        let rawTyp = str(jsOr(jsOr(data["typ"], row["druh"]), row["typ"])).lowercased()
        let typ: String
        if rawTyp == "call" || rawTyp == "hovor" {
            typ = "Call"
        } else if rawTyp == "email" || rawTyp == "mail" {
            typ = "Email"
        } else if rawTyp == "meeting" || rawTyp == "schuzka" {
            typ = "Meeting"
        } else {
            typ = "Note"
        }
        var datum = textOrNull(data["datum"])
        if datum == nil {
            if !isFalsy(row["kdy"]), !isFalsy(row["cas"]) {
                datum = jsStringRaw(row["kdy"]!) + "T" + jsStringRaw(row["cas"]!) + ":00"
            } else {
                datum = textOrNull(row["kdy"])
            }
        }
        if datum == nil {
            datum = textOrNull(row["zmeneno"])
        }
        row["typ"] = .string(typ)
        row["datum"] = datum.map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "proposals":
        let stavRaw = str(jsCoalesce(jsCoalesce(row["stav"], data["stav"]), .string("draft"))).lowercased()
        let stav = ["draft", "sent", "approved", "rejected"].contains(stavRaw) ? stavRaw : "draft"
        let castka = abs(numOrZero(jsCoalesce(row["castka"], data["castka"])))
        row["nazev"] = .string(str(jsCoalesce(row["nazev"], data["nazev"])))
        row["klient"] = textOrNull(jsCoalesce(row["klient"], data["klient"])).map { .string($0) } ?? .null
        row["castka"] = .number(castka)
        row["stav"] = .string(stav)
        row["platnost"] = dateOrNull(jsCoalesce(row["platnost"], data["platnost"])).map { .string($0) } ?? .null
        row["poznamka"] = textOrNull(jsCoalesce(row["poznamka"], data["poznamka"])).map { .string($0) } ?? .null
        row["data"] = .object(data)

    case "contracts":
        let cyklusRaw = str(jsCoalesce(jsCoalesce(row["cyklus"], data["cyklus"]), .string("monthly"))).lowercased()
        let cyklus = ["one-off", "monthly", "yearly"].contains(cyklusRaw) ? cyklusRaw : "monthly"
        let stavRaw = str(jsCoalesce(jsCoalesce(row["stav"], data["stav"]), .string("active"))).lowercased()
        let stav = ["active", "pending", "ended"].contains(stavRaw) ? stavRaw : "active"
        let castka = abs(numOrZero(jsCoalesce(jsCoalesce(row["castka"], row["cena"]), data["castka"])))
        let klient = textOrNull(jsCoalesce(jsCoalesce(row["klient"], data["klient"]), row["dodavatel"]))
        data["cyklus"] = .string(cyklus)
        data["stav"] = .string(stav)
        if let klient = klient { data["klient"] = .string(klient) }
        row["nazev"] = .string(str(jsCoalesce(row["nazev"], data["nazev"])))
        row["klient"] = klient.map { .string($0) } ?? .null
        row["castka"] = .number(castka)
        row["cyklus"] = .string(cyklus)
        row["zacatek"] = dateOrNull(jsCoalesce(row["zacatek"], data["zacatek"])).map { .string($0) } ?? .null
        row["konec"] = dateOrNull(jsCoalesce(row["konec"], data["konec"])).map { .string($0) } ?? .null
        row["stav"] = .string(stav)
        row["poznamka"] = textOrNull(jsCoalesce(row["poznamka"], data["poznamka"])).map { .string($0) } ?? .null
        row["data"] = .object(data)

    default:
        row["data"] = .object(data)
    }
    return row
}

