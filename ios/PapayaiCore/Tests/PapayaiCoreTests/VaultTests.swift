// D110 - testy vault validace 1:1 s vault.js.
import Foundation
@testable import PapayaiCore

func runVaultTests() -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0

    func check(_ condition: Bool, _ label: String) {
        if condition { passes += 1 } else { failures += 1; print("  FAIL: " + label) }
    }

    // -- makeEntityKey ---------------------------------------------------------
    check(makeEntityKey("invoice", "fx-1") == "invoice:fx-1", "entity key zakladni")
    check(makeEntityKey("INVOICE", "fx-1") == "invoice:fx-1", "entity key lowercased type")
    check(makeEntityKey("", "fx-1") == "", "entity key prazdny type")
    check(makeEntityKey("invoice", "") == "", "entity key prazdne id")

    // -- formatFileSize ---------------------------------------------------------
    check(formatFileSize(0) == "0 B", "nula bajtu")
    check(formatFileSize(512) == "512 B", "pod kilobajtem")
    check(formatFileSize(2048) == "2 KB", "kilobajty bez trailing nuly")
    check(formatFileSize(1536) == "1.5 KB", "kilobajty s desetinnou")
    check(formatFileSize(8 * 1024 * 1024) == "8 MB", "megabajty presne")
    check(formatFileSize(-5) == "0 B", "zaporna velikost na nulu")

    // -- normalizeMimeType --------------------------------------------------------
    check(normalizeMimeType(type: "application/pdf", name: nil) == "application/pdf", "deklarovany pdf")
    check(normalizeMimeType(type: "image/jpg", name: nil) == "image/jpeg", "jpg alias na jpeg")
    check(normalizeMimeType(type: "text/plain; charset=utf-8", name: nil) == "text/plain", "charset parametr se striha")
    check(normalizeMimeType(type: nil, name: "scan.PNG") == "image/png", "pripona case-insensitive")
    check(normalizeMimeType(type: nil, name: "data.csv") == "text/csv", "csv pripona")
    check(normalizeMimeType(type: nil, name: "noext") == "", "bez pripony prazdne")
    check(normalizeMimeType(type: nil, name: nil, fallbackName: "doc.pdf") == "application/pdf", "fallback jmeno")

    // -- mime tridy -----------------------------------------------------------------
    check(isImageMime("image/png") && !isImageMime("application/pdf"), "image trida")
    check(isPdfMime("application/pdf") && !isPdfMime("image/png"), "pdf trida")
    check(isPreviewableMime("image/webp") && isPreviewableMime("application/pdf") && !isPreviewableMime("text/csv"), "preview trida")

    // -- validateAttachment ------------------------------------------------------------
    do {
        let v = validateAttachment(size: 1024, declaredType: "application/pdf", name: "doc.pdf")
        check(v.ok && v.mime == "application/pdf" && v.name == "doc.pdf", "validni pdf projde")
    }
    do {
        let v = validateAttachment(size: 9 * 1024 * 1024, declaredType: "application/pdf", name: "big.pdf")
        check(!v.ok && v.error.contains("8 MB"), "velky soubor zamitnut")
    }
    do {
        let v = validateAttachment(size: -1, declaredType: nil, name: "x.pdf")
        check(!v.ok && v.error == "Invalid file size.", "zaporna velikost zamitnuta")
    }
    do {
        let v = validateAttachment(size: 100, declaredType: "application/x-msdownload", name: "app.exe")
        check(!v.ok && v.error.contains("Unsupported file type"), "exe zamitnut")
    }
    do {
        let v = validateAttachment(size: 100, declaredType: nil, name: nil)
        check(!v.ok, "bez jmena a mime zamitnuto")
    }
    do {
        /* fallback nazev se pouzije pri prazdnem fileName */
        let v = validateAttachment(size: 100, declaredType: "application/pdf", name: "", fallbackName: "scan.pdf")
        check(v.ok && v.name == "scan.pdf", "fallback nazev")
    }

    return (passes, failures)
}
