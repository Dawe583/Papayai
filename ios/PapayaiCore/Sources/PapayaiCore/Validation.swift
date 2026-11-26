// D110 priprava - validace 1:1 s validateJob/validateClient z records.js.
// Chyby vraci slovnik [pole: anglicka zprava], prazdny = platne.
import Foundation

/// orez() z records.js: trim whitespace, nil/whitespace-only je prazdny retezec.
public func orez(_ value: Any?) -> String {
    guard let s = value as? String else {
        if let n = value as? NSNumber { return n.stringValue }
        return ""
    }
    return s.trimmingCharacters(in: .whitespacesAndNewlines)
}

/// jeDatum() z records.js: skutecne kalendarni datum RRRR-MM-DD (ne 2026-02-30).
public func jeDatum(_ value: String) -> Bool {
    let parts = value.split(separator: "-")
    guard parts.count == 3,
          parts[0].count == 4, parts[1].count == 2, parts[2].count == 2,
          let year = Int(parts[0]), let month = Int(parts[1]), let day = Int(parts[2]),
          (1...12).contains(month), (1...31).contains(day) else { return false }
    var comps = DateComponents()
    comps.year = year
    comps.month = month
    comps.day = day
    comps.timeZone = TimeZone(identifier: "UTC")
    var calendar = Calendar(identifier: .gregorian)
    calendar.timeZone = TimeZone(identifier: "UTC")!
    guard let date = calendar.date(from: comps) else { return false }
    let back = calendar.dateComponents([.year, .month, .day], from: date)
    return back.year == year && back.month == month && back.day == day
}

public let FAZE_MAX = 7

/// validateJob() z records.js: nazev povinny, cena nezaporna cislo, faze 0-6, termin validni datum.
public func validateJob(_ input: [String: Any?]) -> [String: String] {
    var errors: [String: String] = [:]
    if orez(input["nazev"] ?? nil) == "" {
        errors["nazev"] = "Enter a job name."
    }
    let cena = orez(input["cena"] ?? nil)
    if cena != "" {
        let n = Double(cena)
        if n == nil || (n != nil && n! < 0) {
            errors["cena"] = "Price must be a number, 0 or more."
        }
    }
    let faze = orez(input["faze"] ?? nil)
    let f = Int(faze)
    if faze == "" || f == nil || f! < 0 || f! > FAZE_MAX || Double(faze) != Double(f!) {
        errors["faze"] = "Choose one of the listed phases."
    }
    let termin = orez(input["termin"] ?? nil)
    if termin != "" && !jeDatum(termin) {
        errors["termin"] = "Deadline must be a valid date in the format YYYY-MM-DD."
    }
    return errors
}

/// validateClient() z records.js: jmeno povinne.
public func validateClient(_ input: [String: Any?]) -> [String: String] {
    var errors: [String: String] = [:]
    if orez(input["jmeno"] ?? nil) == "" {
        errors["jmeno"] = "Enter a client name."
    }
    return errors
}
