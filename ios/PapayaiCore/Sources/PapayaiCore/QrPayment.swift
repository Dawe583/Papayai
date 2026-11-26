// D110 priprava - ceske bankovni QR platby (SPD*1.0) 1:1 s src/data/qr.js (D100).
// IBAN mod-97 validace, SPD string builder; QR matrix render zustava klienti (UI).
import Foundation

/// normalizeIban: strip whitespace, upper case.
public func normalizeIban(_ input: String) -> String {
    input.replacingOccurrences(of: #"\s+"#, with: "", options: .regularExpression).uppercased()
}

/// validateIban 1:1: mod-97 checksum === 1, format 2 letters + 2 digits + 11-30 alnum.
public func validateIban(_ input: String) -> Bool {
    let iban = normalizeIban(input)
    guard iban.range(of: #"^[A-Z]{2}\d{2}[A-Z0-9]{11,30}$"#, options: .regularExpression) != nil else { return false }
    let rearranged = String(iban.dropFirst(4)) + iban.prefix(4)
    var remainder = 0
    for char in rearranged {
        let digits: String
        if let scalar = char.unicodeScalars.first, scalar.value >= 65 && scalar.value <= 90 {
            digits = String(Int(scalar.value) - 55)
        } else {
            digits = String(char)
        }
        for digitChar in digits {
            guard let digit = Int(String(digitChar)) else { return false }
            remainder = (remainder * 10 + digit) % 97
        }
    }
    return remainder == 1
}

/// formatIbanPretty: groups of 4.
public func formatIbanPretty(_ input: String) -> String {
    let iban = normalizeIban(input)
    var parts: [String] = []
    var index = iban.startIndex
    while index < iban.endIndex {
        let end = iban.index(index, offsetBy: 4, limitedBy: iban.endIndex) ?? iban.endIndex
        parts.append(String(iban[index..<end]))
        index = end
    }
    return parts.joined(separator: " ")
}

/// stripDiacriticsAndStars 1:1: NFD strip, stars -> space, collapse whitespace.
func stripDiacriticsAndStars(_ value: String) -> String {
    let nfd = value.decomposedStringWithCanonicalMapping
    let stripped = nfd.replacingOccurrences(of: #"[\u0300-\u036f]"#, with: "", options: .regularExpression)
    let noStars = stripped.replacingOccurrences(of: "*", with: " ")
    let collapsed = noStars.replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
    return collapsed.trimmingCharacters(in: .whitespaces)
}

/// formatSpdDate 1:1: ISO date or yyyymmdd.
func formatSpdDate(_ dt: String?) -> String {
    guard let dt = dt else { return "" }
    let s = dt.trimmingCharacters(in: .whitespaces)
    if s.range(of: #"^\d{8}$"#, options: .regularExpression) != nil { return s }
    if s.range(of: #"^\d{4}-\d{2}-\d{2}"#, options: .regularExpression) != nil {
        return String(s.prefix(10)).replacingOccurrences(of: "-", with: "")
    }
    return ""
}

public enum SpdError: Error {
    case invalidIban
    case invalidAmount
    case invalidCurrency
}

/// buildSpdString 1:1 s qr.js. Throws SpdError jako JS Error.
public func buildSpdString(acc: String, amount: Double, currency: String = "CZK",
                           vs: String? = nil, msg: String? = nil, dt: String? = nil) throws -> String {
    let iban = normalizeIban(acc)
    guard validateIban(iban) else { throw SpdError.invalidIban }
    guard amount.isFinite, amount > 0 else { throw SpdError.invalidAmount }
    let cc = currency.trimmingCharacters(in: .whitespaces).uppercased()
    guard cc.range(of: #"^[A-Z]{3}$"#, options: .regularExpression) != nil else { throw SpdError.invalidCurrency }

    var parts = [
        "SPD*1.0",
        "ACC:" + iban,
        "AM:" + String(format: "%.2f", amount),
        "CC:" + cc,
    ]

    let cleanVs = (vs ?? "").replacingOccurrences(of: #"\D"#, with: "", options: .regularExpression)
    let vsFinal = String(cleanVs.prefix(10))
    if !vsFinal.isEmpty {
        parts.append("X-VS:" + vsFinal)
    }

    if let msg = msg, !stripDiacriticsAndStars(msg).isEmpty {
        parts.append("MSG:" + String(stripDiacriticsAndStars(msg).prefix(60)))
    }

    let dtFinal = formatSpdDate(dt)
    if !dtFinal.isEmpty {
        parts.append("DT:" + dtFinal)
    }

    return parts.joined(separator: "*")
}
