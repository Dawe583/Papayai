// D110 - vault validace 1:1 s vault.js (D106). Jen ciste rozhodovaci logika;
// ukladani blobu je na iOS filesystem vrstve, ta kernelu neridi.
import Foundation

public let MAX_ATTACHMENT_BYTES = 8 * 1024 * 1024

public let ALLOWED_MIME_TYPES: [String] = [
    "application/pdf",
    "image/png",
    "image/jpeg",
    "image/webp",
    "text/plain",
    "text/csv",
    "application/json",
]

private let EXT_TO_MIME: [String: String] = [
    "pdf": "application/pdf",
    "png": "image/png",
    "jpg": "image/jpeg",
    "jpeg": "image/jpeg",
    "webp": "image/webp",
    "txt": "text/plain",
    "csv": "text/csv",
    "json": "application/json",
]

private func cleanStr(_ value: String?) -> String {
    (value ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
}

/* Entity klic pro seskupeni priloh: "type:id", prazdny pri chybejici hodnote. */
public func makeEntityKey(_ entityType: String?, _ entityId: String?) -> String {
    let type = cleanStr(entityType).lowercased()
    let id = cleanStr(entityId)
    if type.isEmpty || id.isEmpty { return "" }
    return type + ":" + id
}

/* Velikost souboru pro UI: B, KB, MB s jednou desetinnou, trailing .0 se striha. */
public func formatFileSize(_ bytes: Double) -> String {
    if !bytes.isFinite || bytes <= 0 { return "0 B" }
    if bytes < 1024 { return "\(Int(bytes.rounded())) B" }
    let formatter: (Double) -> String = { v in
        var s = String(format: "%.1f", v)
        if s.hasSuffix(".0") { s = String(s.dropLast(2)) }
        return s
    }
    if bytes < 1024 * 1024 { return formatter(bytes / 1024) + " KB" }
    return formatter(bytes / (1024 * 1024)) + " MB"
}

/* MIME normalizace: deklarovany typ bez charset parametru, image/jpg -> jpeg,
   jinak pripona souboru pres EXT_TO_MIME. Neznamy = prazdny retezec. */
public func normalizeMimeType(type declaredType: String?, name fileName: String?, fallbackName: String = "") -> String {
    let rawType = cleanStr(declaredType).split(separator: ";").first.map { String($0).trimmingCharacters(in: .whitespaces).lowercased() } ?? ""
    if rawType == "image/jpg" { return "image/jpeg" }
    if !rawType.isEmpty { return rawType }

    let name = cleanStr(fileName?.isEmpty == false ? fileName : fallbackName).lowercased()
    guard let dotIdx = name.lastIndex(of: "."), dotIdx != name.startIndex,
          name.distance(from: dotIdx, to: name.endIndex) > 1 else {
        return ""
    }
    let ext = String(name[name.index(after: dotIdx)...])
    return EXT_TO_MIME[ext] ?? ""
}

public func isImageMime(_ mime: String?) -> Bool {
    ["image/png", "image/jpeg", "image/webp"].contains(cleanStr(mime).lowercased())
}

public func isPdfMime(_ mime: String?) -> Bool {
    cleanStr(mime).lowercased() == "application/pdf"
}

public func isPreviewableMime(_ mime: String?) -> Bool {
    isImageMime(mime) || isPdfMime(mime)
}

public struct AttachmentValidation: Sendable, Equatable {
    public let ok: Bool
    public let error: String
    public let mime: String
    public let size: Double
    public let name: String
}

/* Validace prilohy 1:1 s validateAttachment. Na iOS je "file" metadata tuple:
   deklarovany MIME (z UTI), jmeno, velikost v bajtech. */
public func validateAttachment(size: Double, declaredType: String?, name fileName: String?, fallbackName: String = "") -> AttachmentValidation {
    func result(_ ok: Bool, _ error: String, _ mime: String, _ size: Double, _ name: String) -> AttachmentValidation {
        AttachmentValidation(ok: ok, error: error, mime: mime, size: size, name: name)
    }
    let displayName = cleanStr(fileName?.isEmpty == false ? fileName : fallbackName).isEmpty ? "attachment" : cleanStr(fileName?.isEmpty == false ? fileName : fallbackName)

    if !size.isFinite || size < 0 {
        return result(false, "Invalid file size.", "", 0, "")
    }
    if size > Double(MAX_ATTACHMENT_BYTES) {
        return result(false, "File exceeds the 8 MB limit.", "", size, displayName)
    }
    let mime = normalizeMimeType(type: declaredType, name: fileName, fallbackName: fallbackName)
    if !ALLOWED_MIME_TYPES.contains(mime) {
        return result(false, "Unsupported file type. Allowed: PDF, PNG, JPG, WebP, TXT, CSV, JSON.", mime, size, displayName)
    }
    return result(true, "", mime, size, displayName)
}
