// D110 priprava - zbyvajici validace 1:1 s records.js:
// validatePayment/validateInvoice/validateDeadline/validatePromise/validateSubscription.
// Chyby vraci slovnik [pole: anglicka zprava], prazdny = validni.
import Foundation

public let DRUHY_PLATBY = ["income", "expense"]
public let STAVY_FAKTURY = ["unpaid", "paid"]
public let CYKLY_PREDPLATNE = ["monthly", "yearly"]
public let MENY_PREDPLATNE = ["CZK", "EUR", "USD"]

/// kladneCisloText(): trim, cislo > 0, jinak nil. Prazdny retezec = nil.
public func kladneCisloText(_ value: Any?) -> Double? {
    let s: String
    if let str = value as? String {
        s = orez(str)
    } else if let num = value as? Double {
        s = String(num)
    } else if let num = value as? Int {
        s = String(num)
    } else {
        return nil
    }
    if s.isEmpty { return nil }
    guard let n = Double(s), n.isFinite, n > 0 else { return nil }
    return n
}

public func validatePayment(_ input: [String: Any?]) -> [String: String] {
    var errors: [String: String] = [:]
    if orez(input["popis"] ?? nil).isEmpty { errors["popis"] = "Enter a description." }
    if kladneCisloText(input["castka"] ?? nil) == nil {
        errors["castka"] = "Amount must be a number greater than 0."
    }
    if !DRUHY_PLATBY.contains(orez(input["druh"] ?? nil)) {
        errors["druh"] = "Choose income or expense."
    }
    if !jeDatum(orez(input["zaplaceno"] ?? nil)) {
        errors["zaplaceno"] = "Date must be a valid date in the format YYYY-MM-DD."
    }
    return errors
}

/// validateInvoice 1:1: staci cislo nebo popis; cizi mena vyzaduje historicky
/// kurz k datu vystaveni (kurzProDatum/kurzDatum == vystaveno).
public func validateInvoice(_ input: [String: Any?]) -> [String: String] {
    var errors: [String: String] = [:]
    if orez(input["cislo"] ?? nil).isEmpty && orez(input["popis"] ?? nil).isEmpty {
        errors["cislo"] = "Enter an invoice number or description."
    }
    if kladneCisloText(input["castka"] ?? nil) == nil {
        errors["castka"] = "Amount must be a number greater than 0."
    }
    let stav = orez(input["stav"] ?? nil)
    if !STAVY_FAKTURY.contains(stav) {
        errors["stav"] = "Choose unpaid or paid."
    }

    let menaRaw = orez(input["mena"] ?? nil)
    let mena = (menaRaw.isEmpty ? "CZK" : menaRaw).uppercased()
    if !["CZK", "EUR", "USD"].contains(mena) {
        errors["mena"] = "Choose CZK, EUR, or USD."
    } else if mena != "CZK" {
        let kurzCzk = doubleOrNil(input["kurzCzk"] ?? nil)
        let kurzDatum = orez(input["kurzDatum"] ?? nil)
        let kurzProDatum = orez(input["kurzProDatum"] ?? nil)
        let locked = lockInvoiceFx(
            castka: doubleOrNil(input["castka"] ?? nil) ?? 0,
            mena: mena,
            rate: kurzCzk ?? 0,
            date: kurzDatum,
            forDate: kurzProDatum
        )
        let lockedDate = !kurzProDatum.isEmpty ? kurzProDatum : kurzDatum
        let vystaveno = orez(input["vystaveno"] ?? nil)
        if locked == nil || lockedDate != vystaveno {
            errors["mena"] = "Historical CZK rate for the invoice date is required."
        }
    }

    let vystaveno = orez(input["vystaveno"] ?? nil)
    if !vystaveno.isEmpty && !jeDatum(vystaveno) {
        errors["vystaveno"] = "Issue date must be a valid date in the format YYYY-MM-DD."
    }
    let splatnost = orez(input["splatnost"] ?? nil)
    if !splatnost.isEmpty && !jeDatum(splatnost) {
        errors["splatnost"] = "Due date must be a valid date in the format YYYY-MM-DD."
    }
    let zaplaceno = orez(input["zaplaceno"] ?? nil)
    if stav == "paid" && !jeDatum(zaplaceno) {
        errors["zaplaceno"] = "Paid date must be a valid date in the format YYYY-MM-DD."
    }
    return errors
}

func doubleOrNil(_ value: Any?) -> Double? {
    if let n = value as? Double { return n }
    if let n = value as? Int { return Double(n) }
    if let s = value as? String { return Double(orez(s)) }
    return nil
}

/// validateDeadline 1:1: title z text|nazev, datum z deadline|termin, priorita 1-3.
public func validateDeadline(_ input: [String: Any?]) -> [String: String] {
    var errors: [String: String] = [:]
    let textRaw = orez(input["text"] ?? nil)
    let title = !textRaw.isEmpty ? textRaw : orez(input["nazev"] ?? nil)
    if title.isEmpty { errors["text"] = "Enter a deadline title." }

    let deadlineRaw = orez(input["deadline"] ?? nil)
    let deadline = !deadlineRaw.isEmpty ? deadlineRaw : orez(input["termin"] ?? nil)
    if !deadline.isEmpty && !jeDatum(deadline) {
        errors["deadline"] = "Due date must be a valid date in the format YYYY-MM-DD."
    }

    let priorita = orez(input["priorita"] ?? nil)
    if !priorita.isEmpty {
        // JS: Number("2.0") je integer 2 a projde; Int("2.0") v Swiftu je nil.
        if let p = Double(priorita), p == p.rounded(), p >= 1, p <= 3 {
        } else {
            errors["priorita"] = "Priority must be 1, 2, or 3."
        }
    }
    return errors
}

/// validatePromise 1:1: text povinny, termin/splneno validni data pokud vyplnena.
public func validatePromise(_ input: [String: Any?]) -> [String: String] {
    var errors: [String: String] = [:]
    if orez(input["text"] ?? nil).isEmpty { errors["text"] = "Enter what was promised." }
    let termin = orez(input["termin"] ?? nil)
    if !termin.isEmpty && !jeDatum(termin) {
        errors["termin"] = "Target date must be a valid date in the format YYYY-MM-DD."
    }
    let splneno = orez(input["splneno"] ?? nil)
    if !splneno.isEmpty && !jeDatum(splneno) {
        errors["splneno"] = "Fulfilled date must be a valid date in the format YYYY-MM-DD."
    }
    return errors
}

/// validateSubscription 1:1: nazev+castka povinne, cyklus monthly|yearly, mena z MENY.
public func validateSubscription(_ input: [String: Any?]) -> [String: String] {
    var errors: [String: String] = [:]
    if orez(input["nazev"] ?? nil).isEmpty { errors["nazev"] = "Enter a subscription name." }
    if kladneCisloText(input["castka"] ?? nil) == nil {
        errors["castka"] = "Amount must be a number greater than 0."
    }
    let cyklusRaw = orez(input["cyklus"] ?? nil)
    let cyklus = cyklusRaw.isEmpty ? "monthly" : cyklusRaw
    if !CYKLY_PREDPLATNE.contains(cyklus) {
        errors["cyklus"] = "Choose monthly or yearly."
    }
    let menaRaw = orez(input["mena"] ?? nil)
    let mena = (menaRaw.isEmpty ? "CZK" : menaRaw).uppercased()
    if !MENY_PREDPLATNE.contains(mena) {
        errors["mena"] = "Choose CZK, EUR, or USD."
    }
    let dalsi = orez(input["dalsi"] ?? nil)
    if !dalsi.isEmpty && !jeDatum(dalsi) {
        errors["dalsi"] = "Next billing date must be YYYY-MM-DD."
    }
    return errors
}
