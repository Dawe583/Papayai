// D110 priprava - konzervativni parovani bankovnich plateb s fakturami
// 1:1 s src/data/bankReconciliation.js (D109). Nic se nedomysli:
// chybejici doklad kurzu znamena nil, nikdy nula; preplatek kandidata vylouci.
import Foundation

/// Minimalni vstup pro parovani - slozene z data slovniku jako v JS.
public struct PaymentRow: Sendable {
    public var id: String?
    public var castka: Double
    public var cislo: String?
    public var druh: String?
    public var mena: String?
    public var kurzCzk: Double?
    public var kurzDatum: String?
    public var faktura: String?
    public var importKey: String?
    public var smazano: Bool

    public init(id: String? = nil, castka: Double = 0, cislo: String? = nil, druh: String? = nil,
                mena: String? = nil, kurzCzk: Double? = nil, kurzDatum: String? = nil,
                faktura: String? = nil, importKey: String? = nil, smazano: Bool = false) {
        self.id = id; self.castka = castka; self.cislo = cislo; self.druh = druh; self.mena = mena
        self.kurzCzk = kurzCzk; self.kurzDatum = kurzDatum; self.faktura = faktura
        self.importKey = importKey; self.smazano = smazano
    }
}

public struct InvoiceRow: Sendable {
    public var id: String?
    public var cislo: String?
    public var castka: Double
    public var mena: String?
    public var kurzCzk: Double?
    public var kurzDatum: String?
    public var stav: String?
    public var smazano: Bool

    public init(id: String? = nil, cislo: String? = nil, castka: Double = 0, mena: String? = nil,
                kurzCzk: Double? = nil, kurzDatum: String? = nil, stav: String? = nil, smazano: Bool = false) {
        self.id = id; self.cislo = cislo; self.castka = castka; self.mena = mena
        self.kurzCzk = kurzCzk; self.kurzDatum = kurzDatum; self.stav = stav; self.smazano = smazano
    }
}

func currencyOf(_ mena: String?) -> String {
    (mena ?? "CZK").trimmingCharacters(in: .whitespaces).uppercased()
}

func roundEpsilon4(_ value: Double) -> Double {
    ((value + Double.ulpOfOne) * 10000).rounded() / 10000
}

/// lockedFxRate(): kurz z faktury jen s validnim datem, jinak nil.
func lockedFxRate(_ invoice: InvoiceRow) -> Double? {
    guard let rate = invoice.kurzCzk, rate.isFinite, rate > 0,
          let date = invoice.kurzDatum, jeDatum(date) else { return nil }
    return rate
}

func isPaidState(_ invoice: InvoiceRow) -> Bool {
    let state = (invoice.stav ?? "unpaid").lowercased()
    return state == "paid" || state == "zaplaceno" || state == "zaplacena"
}

func isIncome(_ row: PaymentRow) -> Bool {
    let kind = (row.druh ?? "").lowercased()
    if ["expense", "out", "vydaj", "naklad", "debit"].contains(kind) { return false }
    if ["income", "in", "prijem", "credit"].contains(kind) { return true }
    return row.castka > 0
}

/// deduplicateImportedPayments(): opakovany import stejne davky = nula novych radku.
public func deduplicateImportedPayments(_ rows: [PaymentRow], existingPayments: [PaymentRow]) -> (rows: [PaymentRow], duplicateCount: Int) {
    var seen = Set(existingPayments.compactMap { $0.importKey }.filter { !$0.isEmpty })
    var unique: [PaymentRow] = []
    var duplicateCount = 0
    for row in rows {
        if let key = row.importKey, !key.isEmpty {
            if seen.contains(key) {
                duplicateCount += 1
                continue
            }
            seen.insert(key)
        }
        unique.append(row)
    }
    return (unique, duplicateCount)
}

/// paymentInInvoiceCurrency() z bankReconciliation.js:
/// stejna mena projde, CZK platba deli zamcenym kurzem faktury,
/// cizi-cizi most pres CZK jen s vlastnim dokladovanym kurzem, jinak nil.
public func paymentInInvoiceCurrency(_ payment: PaymentRow, _ invoice: InvoiceRow) -> Double? {
    let invoiceCurrency = currencyOf(invoice.mena)
    let paymentCurrency = currencyOf(payment.mena)
    let value = abs(payment.castka)
    guard value > 0 else { return nil }
    if paymentCurrency == invoiceCurrency {
        return roundEpsilon4(value)
    }
    let invoiceRate = invoiceCurrency == "CZK" ? nil : lockedFxRate(invoice)
    if paymentCurrency == "CZK", let rate = invoiceRate, rate > 0 {
        return roundEpsilon4(value / rate)
    }
    if paymentCurrency != "CZK", invoiceCurrency != "CZK", let rate = invoiceRate, rate > 0 {
        guard let paymentRate = payment.kurzCzk, paymentRate.isFinite, paymentRate > 0,
              let paymentDate = payment.kurzDatum, jeDatum(paymentDate) else { return nil }
        let czk = value * paymentRate
        return roundEpsilon4(czk / rate)
    }
    return nil
}

/// invoiceRemainingInOwnCurrency(): platby bez dokladu kurzu se nepocitaji -
/// zbytek zustava konzervativne vetsi, nikdy mensi.
public func invoiceRemainingInOwnCurrency(_ invoice: InvoiceRow, existingPayments: [PaymentRow]) -> Double? {
    let total = abs(invoice.castka)
    guard total > 0 else { return nil }
    let invoiceId = invoice.id ?? ""
    let linked = existingPayments.filter { payment in
        !payment.smazano && (payment.faktura ?? "") == invoiceId && !invoiceId.isEmpty
    }
    var paid = 0.0
    for payment in linked {
        if let converted = paymentInInvoiceCurrency(payment, invoice) {
            paid += converted
        }
    }
    let remaining = roundEpsilon4(total - paid)
    return max(0, remaining)
}

public struct MatchCandidate: Sendable {
    public var invoiceId: String
    public var crossCurrency: Bool
    public var referenceMatch: Bool
    public var paymentInInvoiceCurrency: Double
    public var remainingInInvoiceCurrency: Double
}

public struct MatchResult: Sendable {
    public var row: PaymentRow
    public var candidates: [MatchCandidate]
    public var suggestedInvoiceId: String?
}

/// matchImportedPayments() z bankReconciliation.js:
/// auto-suggest jen presna reference, nikdy sama cross-currency ani amount-only.
public func matchImportedPayments(_ rows: [PaymentRow], invoices: [InvoiceRow], existingPayments: [PaymentRow]) -> [MatchResult] {
    let liveInvoices = invoices.filter { !$0.smazano }
    let livePayments = existingPayments.filter { !$0.smazano }

    return rows.map { row in
        let rowAmount = abs(row.castka)
        let rowCurrency = currencyOf(row.mena)
        guard isIncome(row), rowAmount > 0 else {
            return MatchResult(row: row, candidates: [], suggestedInvoiceId: nil)
        }

        var candidates: [(invoice: InvoiceRow, crossCurrency: Bool, referenceMatch: Bool, paymentInInvoiceCurrency: Double, remaining: Double)] = []
        for invoice in liveInvoices {
            if isPaidState(invoice) { continue }
            let invoiceCurrency = currencyOf(invoice.mena)
            let sameCurrency = invoiceCurrency == rowCurrency
            let rate = invoiceCurrency == "CZK" ? 1.0 : lockedFxRate(invoice)
            if !sameCurrency && !(rowCurrency == "CZK" && rate != nil && rate! > 0) { continue }

            guard let remaining = invoiceRemainingInOwnCurrency(invoice, existingPayments: livePayments),
                  remaining > 0.009 else { continue }

            let paymentValue: Double
            if sameCurrency {
                paymentValue = rowAmount
            } else {
                paymentValue = roundEpsilon4(rowAmount / rate!)
            }
            if paymentValue > remaining + 0.009 { continue }

            candidates.append((invoice, !sameCurrency, false, paymentValue, remaining))
        }

        let rowReference = (row.cislo ?? "").trimmingCharacters(in: .whitespaces).lowercased()
        for i in candidates.indices {
            let invRef = (candidates[i].invoice.cislo ?? "").trimmingCharacters(in: .whitespaces).lowercased()
            candidates[i].referenceMatch = !rowReference.isEmpty && invRef == rowReference
        }
        let byReference = candidates.filter { $0.referenceMatch }
        let suggested: InvoiceRow?
        if byReference.count == 1 {
            suggested = byReference[0].invoice
        } else if !rowReference.isEmpty {
            suggested = nil
        } else if candidates.count == 1 && !candidates[0].crossCurrency {
            suggested = candidates[0].invoice
        } else {
            suggested = nil
        }
        return MatchResult(
            row: row,
            candidates: candidates.map {
                MatchCandidate(
                    invoiceId: $0.invoice.id ?? "",
                    crossCurrency: $0.crossCurrency,
                    referenceMatch: $0.referenceMatch,
                    paymentInInvoiceCurrency: $0.paymentInInvoiceCurrency,
                    remainingInInvoiceCurrency: $0.remaining
                )
            },
            suggestedInvoiceId: suggested?.id
        )
    }
}
