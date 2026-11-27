// D110 - testy formatteru 1:1 s format.js.
import Foundation
@testable import PapayaiCore

func runFormatterTests() -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0

    func check(_ condition: Bool, _ label: String) {
        if condition { passes += 1 } else { failures += 1; print("  FAIL: " + label) }
    }

    // -- money: en-US currency bez desetin -----------------------------------
    do {
        let czk = money(25000)
        /* Intl produkuje "CZK 25,000" s NBSP po CZK - overeno v AttentionFeed portu */
        check(czk.contains("25,000"), "money cz koruna carka jako tisicovnik: \(czk)")
        check(czk.contains("CZK"), "money cz obsahuje CZK")
    }
    check(money(nil) == "Not recorded", "money nil not recorded")
    check(money(Double.nan) == "Not recorded", "money nan not recorded")
    check(money(Double.infinity) == "Not recorded", "money infinity not recorded")

    // -- compact --------------------------------------------------------------
    check(compact(1200) == "1.2k", "compact 1.2k")
    check(compact(3400000) == "3.4M", "compact 3.4M")
    check(compact(2500000000) == "2.5B", "compact 2.5B")
    check(compact(999) == "999", "compact pod tisici bez zkratky")
    check(compact(nil) == "Not recorded", "compact nil")
    /* edge: 999950 -> zaokrouhleni na 1000k posune na 1M */
    check(compact(999950) == "1M", "compact zaokrouhleni posun stupen")

    // -- dateLabel -------------------------------------------------------------
    check(dateLabel("2026-11-19") == "Nov 19, 2026", "dateLabel format")
    check(dateLabel(nil) == "Not recorded", "dateLabel nil")
    check(dateLabel("not-a-date") == "Not recorded", "dateLabel invalid")

    // -- percent ---------------------------------------------------------------
    check(percent(42) == "42%", "percent cele")
    check(percent(42.567, digits: 1) == "42.6%", "percent desetinne")
    check(percent(nil) == "Not recorded", "percent nil")

    // -- relativeDay -------------------------------------------------------------
    do {
        /* reference date je fixni - test deterministic */
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone.current
        let refComps = DateComponents(year: 2026, month: 11, day: 27, hour: 12)
        let ref = calendar.date(from: refComps)!
        check(relativeDay("2026-11-27", referenceDate: ref) == "Today", "relativeDay today")
        check(relativeDay("2026-11-26", referenceDate: ref) == "Yesterday", "relativeDay yesterday")
        check(relativeDay("2026-11-20", referenceDate: ref) == "Nov 20, 2026", "relativeDay starsi datum")
    }

    // -- signed ------------------------------------------------------------------
    check(signed(42) == "+42", "signed kladne")
    check(signed(-12) == "-12", "signed zaporne")
    check(signed(0) == "0", "signed nula")
    check(signed(nil) == "Not recorded", "signed nil")

    // -- formatPrice ----------------------------------------------------------------
    check(formatPrice(0.00001234) == "$0.0000" || formatPrice(0.00001234).hasPrefix("$0.00"), "formatPrice male 4 desetiny")
    check(formatPrice(0.5) == "$0.5000", "formatPrice pod 1 na 4 desetiny")
    check(formatPrice(42.5) == "$42.50", "formatPrice pod 100 na 2 desetiny")
    check(formatPrice(25000) == "$25000", "formatPrice velke bez desetin")
    check(formatPrice(nil) == "Not recorded", "formatPrice nil")

    // -- market abbreviations -----------------------------------------------------------
    check(formatMarketCap(1200000000000) == "1.2T", "marketcap T")
    check(formatMarketCap(890000000) == "890M", "marketcap M")
    check(formatVolume(45300000000) == "$45.3B", "volume s dolarem")
    check(formatPercent(2.34) == "+2.34%", "formatPercent znamenko")
    check(formatPercent(-1.2) == "-1.20%", "formatPercent minus")
    check(formatSupply(19800000, symbol: "BTC") == "19.8M BTC", "supply se symbolem")

    return (passes, failures)
}
