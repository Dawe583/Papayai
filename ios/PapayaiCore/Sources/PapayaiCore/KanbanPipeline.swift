// D110 priprava - Kanban pipeline, filtrovani terminu (Tasks) a CRM LTV (Clients)
// 1:1 s src/data/kanban.js (D102). Zadny React ani DOM ekvivalent, ciste helpery.
// Datumy jsou UTC kalendarni retezce YYYY-MM-DD stejne jako ve zbytku kernelu.
import Foundation

public let JOBS_VIEW_KEY = "papayai-jobs-view-v1"
public let JOBS_VIEW_OPTIONS = ["List", "Kanban"]

public let JOB_PHASES = [
    "Inquiry",
    "Call",
    "Proposal",
    "Deposit",
    "In build",
    "In delivery",
    "Paid",
    "Care",
]

private let FAZE_PAID = 6

/// Kanban sloupec 1:1 s KANBAN_COLUMNS v kanban.js.
public struct KanbanColumn: Sendable {
    public var id: String
    public var title: String
    public var phaseRange: String
    public var phases: [Int]
    public var targetPhase: Int
    public var tone: String
}

/// 5 prehlednych Kanban sloupcu pokryvajicich vsech 8 fazi pipeline (0..7).
public let KANBAN_COLUMNS: [KanbanColumn] = [
    KanbanColumn(id: "discovery", title: "Discovery", phaseRange: "0-1", phases: [0, 1], targetPhase: 0, tone: "blue"),
    KanbanColumn(id: "proposal", title: "Proposal", phaseRange: "2-3", phases: [2, 3], targetPhase: 2, tone: "cyan"),
    KanbanColumn(id: "building", title: "Building", phaseRange: "4", phases: [4], targetPhase: 4, tone: "violet"),
    KanbanColumn(id: "delivery", title: "Delivery", phaseRange: "5", phases: [5], targetPhase: 5, tone: "amber"),
    KanbanColumn(id: "paid", title: "Paid & Done", phaseRange: "6-7", phases: [6, 7], targetPhase: 6, tone: "accent"),
]

public let TASK_FILTERS: [(id: String, label: String)] = [
    (id: "open", label: "All Open"),
    (id: "overdue", label: "Overdue"),
    (id: "today", label: "Due Today"),
    (id: "upcoming", label: "Upcoming"),
    (id: "completed", label: "Completed"),
]

public let CLIENT_FILTERS: [(id: String, label: String)] = [
    (id: "all", label: "All"),
    (id: "active", label: "Active Jobs"),
    (id: "balance", label: "Open Balance"),
    (id: "completed", label: "Completed"),
]

/// Univerzalni radek pro kanban/CRM vypocty nad JSON daty (zakazky, klienti,
/// ukoly, platby). JS pracuje s dynamickymi objekty; kernel rozdeluje hodnoty
/// do fields/numbers/flags podle typu, dataFields obsahuje zplostele textove
/// hodnoty vnoreneho data objektu (mena, faktura, klient, typ...).
public struct KanbanRow: Sendable {
    public var id: String?
    public var smazano: Bool
    public var fields: [String: String]
    public var numbers: [String: Double]
    public var flags: [String: Bool]
    public var dataFields: [String: String]
    public var dataNumbers: [String: Double]

    public init(id: String? = nil, smazano: Bool = false,
                fields: [String: String] = [:], numbers: [String: Double] = [:],
                flags: [String: Bool] = [:], dataFields: [String: String] = [:],
                dataNumbers: [String: Double] = [:]) {
        self.id = id
        self.smazano = smazano
        self.fields = fields
        self.numbers = numbers
        self.flags = flags
        self.dataFields = dataFields
        self.dataNumbers = dataNumbers
    }
}

// MARK: - zakladni pomocne funkce

func kanbanTrim(_ value: String) -> String {
    value.trimmingCharacters(in: .whitespacesAndNewlines)
}

/// localDate z records.js: lokalni kalendarni datum jako YYYY-MM-DD.
func localDateString(now: Date = Date()) -> String {
    var cal = Calendar(identifier: .gregorian)
    cal.timeZone = TimeZone.current
    let comps = cal.dateComponents([.year, .month, .day], from: now)
    return String(format: "%04d-%02d-%02d", comps.year ?? 0, comps.month ?? 0, comps.day ?? 0)
}

/// parseUtcDate 1:1: prvni 10 znaku musi byt validni kalendarni datum.
func kanbanParseUtcDate(_ ymd: String) -> Bool {
    guard let comps = parseUtcDateComponents(ymd) else { return false }
    return utcTimestamp(y: comps.y, m: comps.m, d: comps.d) != nil
}

/// diffDays 1:1: cele kalendarni dni od from do to v UTC, nil pri nevalidnim datumu.
func kanbanDiffDays(_ fromStr: String, _ toStr: String) -> Int? {
    diffCalendarDays(fromStr, toStr)
}

// MARK: - pohled Jobs (List/Kanban) - persistenci resi volajici, zde jen normalizace


public func normalizeJobsView(_ saved: String?) -> String {
    if let saved = saved, JOBS_VIEW_OPTIONS.contains(saved) { return saved }
    return "Kanban"
}

// MARK: - faze pipeline

/// normalizeJobPhase 1:1: objekt i cislo, clamp do 0..7, nevalidni vstup = 0.
public func normalizeJobPhase(faze: Double?) -> Int {
    guard let n = faze, n.isFinite else { return 0 }
    let rounded = Int(n.rounded(.towardZero))
    if rounded < 0 { return 0 }
    if rounded >= JOB_PHASES.count { return JOB_PHASES.count - 1 }
    return rounded
}

public func normalizeJobPhase(job: KanbanRow) -> Int {
    if let n = job.numbers["faze"] { return normalizeJobPhase(faze: n) }
    if let s = job.fields["faze"], let n = Double(kanbanTrim(s)) { return normalizeJobPhase(faze: n) }
    return normalizeJobPhase(faze: nil)
}

public func phaseLabel(faze: Double?, phases: [String] = JOB_PHASES) -> String {
    let idx = normalizeJobPhase(faze: faze)
    if idx < phases.count, !phases[idx].isEmpty { return phases[idx] }
    return idx < JOB_PHASES.count ? JOB_PHASES[idx] : "Inquiry"
}

public func columnForPhase(_ phase: Int) -> KanbanColumn {
    let p = normalizeJobPhase(faze: Double(phase))
    return KANBAN_COLUMNS.first(where: { $0.phases.contains(p) }) ?? KANBAN_COLUMNS[0]
}

public func nextColumnForPhase(_ phase: Int) -> KanbanColumn? {
    let current = columnForPhase(phase)
    guard let idx = KANBAN_COLUMNS.firstIndex(where: { $0.id == current.id }),
          idx < KANBAN_COLUMNS.count - 1 else { return nil }
    return KANBAN_COLUMNS[idx + 1]
}

public func nextStageTargetPhase(_ phase: Int) -> Int? {
    nextColumnForPhase(phase)?.targetPhase
}

// MARK: - stav terminu zakazky

public struct JobDeadlineState: Sendable, Equatable {
    public var date: String
    public var status: String   // done|overdue|today|soon|upcoming
    public var daysUntil: Int?
    public var label: String
}

/// jobDeadlineState 1:1: varovny chip na Kanban karte. Nil bez validniho terminu.
public func jobDeadlineState(_ job: KanbanRow, todayStr: String? = nil) -> JobDeadlineState? {
    let rawDate = String((job.fields["termin"] ?? "").prefix(10))
    guard kanbanParseUtcDate(rawDate) else { return nil }

    let todayInput = todayStr ?? ""
    let today = kanbanParseUtcDate(todayInput) ? String(todayInput.prefix(10)) : localDateString()
    let phase = normalizeJobPhase(job: job)
    if phase >= FAZE_PAID {
        return JobDeadlineState(date: rawDate, status: "done", daysUntil: nil, label: rawDate)
    }

    guard let daysUntil = kanbanDiffDays(today, rawDate) else { return nil }
    if daysUntil < 0 {
        return JobDeadlineState(date: rawDate, status: "overdue", daysUntil: daysUntil, label: "Overdue " + rawDate)
    }
    if daysUntil == 0 {
        return JobDeadlineState(date: rawDate, status: "today", daysUntil: 0, label: "Due today")
    }
    if daysUntil <= 3 {
        return JobDeadlineState(date: rawDate, status: "soon", daysUntil: daysUntil, label: "Due in \(daysUntil)d")
    }
    return JobDeadlineState(date: rawDate, status: "upcoming", daysUntil: daysUntil, label: rawDate)
}

// MARK: - seskupeni zakazek do sloupcu

public struct KanbanBucket: Sendable {
    public var column: KanbanColumn
    public var jobs: [KanbanRow]
    public var count: Int
    public var totalValue: Double
    public var pricedCount: Int
}

/// groupJobsIntoKanban 1:1: zive zakazky do 5 sloupcu se soucty cen a pocty.
/// Cena se pocita jen kdyz je neprazdna, konecna a >= 0.
public func groupJobsIntoKanban(_ jobs: [KanbanRow]) -> [KanbanBucket] {
    var buckets = KANBAN_COLUMNS.map { col in
        KanbanBucket(column: col, jobs: [], count: 0, totalValue: 0, pricedCount: 0)
    }
    for job in jobs where !job.smazano {
        let col = columnForPhase(normalizeJobPhase(job: job))
        guard let idx = buckets.firstIndex(where: { $0.column.id == col.id }) else { continue }
        buckets[idx].jobs.append(job)
        buckets[idx].count += 1
        var rawPrice: Double? = job.numbers["cena"]
        if rawPrice == nil, let s = job.fields["cena"], !s.isEmpty { rawPrice = Double(kanbanTrim(s)) }
        if let price = rawPrice, price.isFinite, price >= 0 {
            buckets[idx].totalValue += price
            buckets[idx].pricedCount += 1
        }
    }
    return buckets
}

// MARK: - Tasks (Deadlines)

/// deadlineDate 1:1: deadline nebo termin, prvni validniho 10znakoveho datumu, jinak "".
public func deadlineDate(_ task: KanbanRow) -> String {
    var raw = task.fields["deadline"] ?? ""
    if raw.isEmpty { raw = task.fields["termin"] ?? "" }
    let sliced = String(raw.prefix(10))
    return (!raw.isEmpty && kanbanParseUtcDate(sliced)) ? sliced : ""
}

func deadlinePriorita(_ task: KanbanRow) -> Double {
    if let n = task.numbers["priorita"] { return n }
    if let s = task.fields["priorita"], let n = Double(kanbanTrim(s)) { return n }
    return 99
}

/// sortDeadlines 1:1: nedokoncene napred, pak podle datumu (bezdatove nakonec), pak priority.
public func compareDeadlines(_ a: KanbanRow, _ b: KanbanRow) -> Bool {
    let ha = a.flags["hotovo"] ?? false
    let hb = b.flags["hotovo"] ?? false
    if ha != hb { return !ha }
    let da = deadlineDate(a)
    let db = deadlineDate(b)
    if !da.isEmpty, !db.isEmpty, da != db { return da < db }
    if !da.isEmpty, db.isEmpty { return true }
    if da.isEmpty, !db.isEmpty { return false }
    return deadlinePriorita(a) < deadlinePriorita(b)
}

/// classifyDeadline 1:1: completed|nodate|overdue|today|upcoming.
public func classifyDeadline(_ task: KanbanRow, todayStr: String? = nil) -> String {
    if task.flags["hotovo"] ?? false { return "completed" }
    let todayInput = todayStr ?? ""
    let today = kanbanParseUtcDate(todayInput) ? String(todayInput.prefix(10)) : localDateString()
    let due = deadlineDate(task)
    if due.isEmpty { return "nodate" }
    if due < today { return "overdue" }
    if due == today { return "today" }
    return "upcoming"
}

public struct DeadlineFilterCounts: Sendable, Equatable {
    public var open: Int = 0
    public var overdue: Int = 0
    public var today: Int = 0
    public var upcoming: Int = 0
    public var completed: Int = 0
}

/// countDeadlineFilters 1:1: open = vse nedokoncene (vcetne nodate).
public func countDeadlineFilters(_ deadlines: [KanbanRow], todayStr: String? = nil) -> DeadlineFilterCounts {
    var counts = DeadlineFilterCounts()
    for item in deadlines where !item.smazano {
        let kind = classifyDeadline(item, todayStr: todayStr)
        if kind == "completed" {
            counts.completed += 1
        } else {
            counts.open += 1
            if kind == "overdue" { counts.overdue += 1 }
            else if kind == "today" { counts.today += 1 }
            else if kind == "upcoming" { counts.upcoming += 1 }
        }
    }
    return counts
}

/// filterDeadlines 1:1: zive radky serazene sortDeadlines, filtr open = vse nedokoncene.
public func filterDeadlines(_ deadlines: [KanbanRow], filterId: String = "open", todayStr: String? = nil) -> [KanbanRow] {
    let sorted = deadlines.filter { !$0.smazano }.sorted(by: compareDeadlines)
    if filterId == "completed" { return sorted.filter { $0.flags["hotovo"] ?? false } }
    if filterId == "overdue" { return sorted.filter { classifyDeadline($0, todayStr: todayStr) == "overdue" } }
    if filterId == "today" { return sorted.filter { classifyDeadline($0, todayStr: todayStr) == "today" } }
    if filterId == "upcoming" { return sorted.filter { classifyDeadline($0, todayStr: todayStr) == "upcoming" } }
    return sorted.filter { !($0.flags["hotovo"] ?? false) }
}

// MARK: - quick add terminu

public struct QuickDeadlinePayload: Sendable {
    public var text: String
    public var priorita: Double?
    public var deadline: String?
    public var hotovo: Bool
    public var zakazka: String?
    public var klient: String?
    public var dataFields: [String: String]
}

/// quickDeadlinePayload + deadlineFields 1:1: nil pri prazdnem titulku
/// nebo nevalidnim datumu; prazdne datum se uklada jako nil.
public func quickDeadlinePayload(_ rawTitle: String, rawDueDate: String = "") -> QuickDeadlinePayload? {
    let title = kanbanTrim(rawTitle)
    if title.isEmpty { return nil }
    let due = kanbanTrim(rawDueDate)
    if !due.isEmpty && !kanbanParseUtcDate(due) { return nil }
    return QuickDeadlinePayload(
        text: title,
        priorita: nil,
        deadline: due.isEmpty ? nil : due,
        hotovo: false,
        zakazka: nil,
        klient: nil,
        dataFields: [:]
    )
}

// MARK: - financni helpery pro CRM (1:1 s finance.js, jen to co clientFinancials potrebuje)

/// aktivni: zive radky bez smazano.
private func aktivniRows(_ rows: [KanbanRow]) -> [KanbanRow] {
    rows.filter { !$0.smazano }
}

/// pole(): prvni neprazdny klic vyhrava, hleda v numbers i fields.
private func rowNumber(_ row: KanbanRow, _ keys: [String]) -> Double? {
    for key in keys {
        if let n = row.numbers[key] { return n }
        if let s = row.fields[key], !s.isEmpty {
            if let n = Double(kanbanTrim(s)) { return n }
            return nil  // neprazdny neciselny retezec: JS Number() = NaN -> castka 0
        }
    }
    return nil
}

private func rowText(_ row: KanbanRow, _ keys: [String]) -> String {
    for key in keys {
        if let s = row.fields[key], !s.isEmpty { return s }
        if let n = row.numbers[key] { return String(n) }
    }
    return ""
}

/// castka(): Number(pole(castka, amount)) nebo 0.
private func castkaOf(_ row: KanbanRow) -> Double {
    rowNumber(row, ["castka", "amount"]) ?? 0
}

/// amountInCzk 1:1 s invoiceCurrency.js: mena z data nebo radku, FX jen s validnim kurzem a datem.
private func amountInCzkRow(_ row: KanbanRow) -> Double? {
    let rawAmount = castkaOfOrNil(row)
    guard let amount = rawAmount else { return nil }
    let rawCurrency = row.dataFields["mena"] ?? row.fields["mena"]
    let supported: Set<String> = ["CZK", "EUR", "USD"]
    if let cur = rawCurrency {
        let trimmed = kanbanTrim(cur)
        if !trimmed.isEmpty && !supported.contains(trimmed.uppercased()) { return nil }
    }
    let currency = kanbanTrim(rawCurrency ?? "").uppercased()
    if currency.isEmpty || currency == "CZK" { return amount }
    guard let rate = fxRate(row), rate.isFinite, rate > 0 else { return nil }
    let rateDate = row.dataFields["kurzDatum"] ?? row.fields["kurzDatum"] ?? ""
    guard kanbanParseUtcDate(String(rateDate.prefix(10))) else { return nil }
    let converted = ((abs(amount) * rate + Double.ulpOfOne) * 100).rounded() / 100
    return converted.isFinite ? (amount < 0 ? -converted : converted) : nil
}

private func castkaOfOrNil(_ row: KanbanRow) -> Double? {
    if let n = row.numbers["castka"] ?? row.numbers["amount"] { return n }
    for key in ["castka", "amount"] {
        if let s = row.fields[key], !s.isEmpty { return Double(kanbanTrim(s)) }
    }
    return nil
}

private func fxRate(_ row: KanbanRow) -> Double? {
    if let n = row.dataNumbers["kurzCzk"] ?? row.numbers["kurzCzk"] { return n }
    if let s = row.dataFields["kurzCzk"] ?? row.fields["kurzCzk"], !s.isEmpty { return Double(kanbanTrim(s)) }
    return nil
}

/// castkaCzk: amountInCzk nebo 0.
private func castkaCzkOf(_ row: KanbanRow) -> Double {
    amountInCzkRow(row) ?? 0
}

/// jeVydaj 1:1: explicitni typ, jinak znamenko castky.
private func jeVydajRow(_ row: KanbanRow) -> Bool {
    var typText = rowText(row, ["druh", "typ", "type", "kind"])
    if typText.isEmpty { typText = row.dataFields["typ"] ?? "" }
    let typ = typText.lowercased()
    if ["expense", "out", "vydaj", "naklad", "debit"].contains(typ) { return true }
    if ["income", "in", "prijem", "credit"].contains(typ) { return false }
    return castkaOf(row) < 0
}

/// jeZaplacenaFaktura 1:1: stav paid/zaplaceno vyhrava, unpaid prohrava, jinak zaplaceno/paidAt.
private func jeZaplacenaFakturaRow(_ row: KanbanRow) -> Bool {
    let status = rowText(row, ["stav", "status"]).lowercased()
    if status == "paid" || status == "zaplaceno" { return true }
    if status == "unpaid" || status == "nezaplaceno" { return false }
    return !rowText(row, ["zaplaceno", "paidAt"]).isEmpty
}

/// platbyFaktury 1:1: vazba pres data.faktura na id, jinak cislo platby = cislo faktury.
private func platbyFakturyRows(_ invoice: KanbanRow, _ incomePayments: [KanbanRow]) -> [KanbanRow] {
    let invoiceId = invoice.id ?? ""
    let invoiceCislo = invoice.fields["cislo"] ?? ""
    return incomePayments.filter { p in
        if let faktura = p.dataFields["faktura"], !faktura.isEmpty {
            return faktura == invoiceId
        }
        let pcislo = p.fields["cislo"] ?? ""
        return !invoiceCislo.isEmpty && !pcislo.isEmpty && pcislo == invoiceCislo
    }
}

/// uhrazenoFaktury 1:1: stejna mena = castka * kurz faktury (CZK 1x), jina mena = castkaCzk.
private func uhrazenoFakturyRow(_ invoice: KanbanRow, _ incomePayments: [KanbanRow]) -> Double {
    let invoiceCurrency = (invoice.dataFields["mena"] ?? "CZK").uppercased()
    let invoiceRate = fxRate(invoice) ?? .nan
    var total = 0.0
    for payment in platbyFakturyRows(invoice, incomePayments) {
        let paymentCurrency = (payment.dataFields["mena"] ?? "CZK").uppercased()
        if paymentCurrency == invoiceCurrency {
            let rate = invoiceCurrency == "CZK" ? 1 : invoiceRate
            if rate.isFinite, rate > 0 {
                total += abs(castkaOf(payment)) * rate
            }
        } else {
            total += abs(castkaCzkOf(payment))
        }
    }
    return total
}

// MARK: - Clients CRM & LTV Health

public struct ClientFinancials: Sendable, Equatable {
    public var jobCount: Int
    public var activeJobCount: Int
    public var totalContractValue: Double
    public var paidTotal: Double
    public var unpaidTotal: Double
}

/// clientFinancials 1:1 s finance.js (signatura klient + 3 seznamy).
/// Bez id klienta same nuly. Prijemce plateb: zakazka/klient/data vazby, jen prijmy.
public func clientFinancials(clientId: String?, jobs: [KanbanRow], invoices: [KanbanRow], payments: [KanbanRow]) -> ClientFinancials {
    guard let clientId = clientId, !clientId.isEmpty else {
        return ClientFinancials(jobCount: 0, activeJobCount: 0, totalContractValue: 0, paidTotal: 0, unpaidTotal: 0)
    }

    let allJobs = aktivniRows(jobs)
    let allInvoices = aktivniRows(invoices)
    let allPayments = aktivniRows(payments)

    let clientJobs = allJobs.filter { $0.fields["klient"] == clientId }
    let clientJobIds = Set(clientJobs.compactMap { $0.id })

    var activeJobCount = 0
    var totalContractValue = 0.0
    for job in clientJobs {
        var fazeNum: Double? = job.numbers["faze"]
        if fazeNum == nil, let s = job.fields["faze"], !s.isEmpty { fazeNum = Double(kanbanTrim(s)) }
        let isDone = ((fazeNum ?? .nan).isFinite && (fazeNum ?? 0) >= Double(FAZE_PAID))
            || (job.flags["hotovo"] ?? false)
            || (job.flags["completed"] ?? false)
            || (job.flags["done"] ?? false)
        if !isDone { activeJobCount += 1 }

        var rawPrice: Double? = job.numbers["cena"] ?? job.numbers["price"]
        if rawPrice == nil {
            for key in ["cena", "price"] {
                if let s = job.fields[key], !s.isEmpty { rawPrice = Double(kanbanTrim(s)); break }
            }
        }
        if let n = rawPrice, n.isFinite, n >= 0 { totalContractValue += n }
    }

    let clientInvoices = allInvoices.filter { inv in
        inv.fields["klient"] == clientId
            || (inv.fields["zakazka"] != nil && clientJobIds.contains(inv.fields["zakazka"]!))
    }
    let clientInvoiceIds = Set(clientInvoices.map { $0.id ?? "" })
    let clientIncomePayments = allPayments.filter { p in
        guard !jeVydajRow(p) else { return false }
        if let zakazka = p.fields["zakazka"], clientJobIds.contains(zakazka) { return true }
        if p.fields["klient"] == clientId { return true }
        if p.dataFields["klient"] == clientId { return true }
        if let faktura = p.dataFields["faktura"], clientInvoiceIds.contains(faktura) { return true }
        return false
    }

    var unpaidTotal = 0.0
    var paidWithoutPayment = 0.0
    for inv in clientInvoices {
        let amt = abs(castkaCzkOf(inv))
        let linked = min(amt, uhrazenoFakturyRow(inv, clientIncomePayments))
        if jeZaplacenaFakturaRow(inv) {
            paidWithoutPayment += amt - linked
        } else {
            unpaidTotal += max(0, amt - linked)
        }
    }

    var paymentsTotal = 0.0
    for p in clientIncomePayments {
        paymentsTotal += abs(castkaCzkOf(p))
    }

    return ClientFinancials(
        jobCount: clientJobs.count,
        activeJobCount: activeJobCount,
        totalContractValue: totalContractValue,
        paidTotal: paymentsTotal + paidWithoutPayment,
        unpaidTotal: unpaidTotal
    )
}

public struct ClientHealth: Sendable, Equatable {
    public var hasActiveJobs: Bool
    public var hasOpenBalance: Bool
    public var isCompleted: Bool
}

public struct EnrichedClient: Sendable {
    public var client: KanbanRow
    public var financials: ClientFinancials
    public var health: ClientHealth
}

/// enrichClientsWithHealth 1:1: zivi klienti + financni souhrn + health priznaky.
public func enrichClientsWithHealth(clients: [KanbanRow], jobs: [KanbanRow], invoices: [KanbanRow], payments: [KanbanRow]) -> [EnrichedClient] {
    clients.filter { !$0.smazano }.map { client in
        let fin = clientFinancials(clientId: client.id, jobs: jobs, invoices: invoices, payments: payments)
        let health = ClientHealth(
            hasActiveJobs: fin.activeJobCount > 0,
            hasOpenBalance: fin.unpaidTotal > 0,
            isCompleted: fin.jobCount > 0 && fin.activeJobCount == 0 && fin.unpaidTotal == 0
        )
        return EnrichedClient(client: client, financials: fin, health: health)
    }
}

public struct ClientFilterCounts: Sendable, Equatable {
    public var all: Int = 0
    public var active: Int = 0
    public var balance: Int = 0
    public var completed: Int = 0
}

public func countClientFilters(_ enrichedClients: [EnrichedClient]) -> ClientFilterCounts {
    var counts = ClientFilterCounts()
    for row in enrichedClients {
        counts.all += 1
        if row.health.hasActiveJobs { counts.active += 1 }
        if row.health.hasOpenBalance { counts.balance += 1 }
        if row.health.isCompleted { counts.completed += 1 }
    }
    return counts
}

/// filterClients 1:1: filtr + fulltext pres jmeno/kontakt/mesto/email (i data.email).
public func filterClients(_ enrichedClients: [EnrichedClient], filterId: String = "all", searchQuery: String = "") -> [EnrichedClient] {
    let query = kanbanTrim(searchQuery).lowercased()
    return enrichedClients.filter { row in
        if filterId == "active" && !row.health.hasActiveJobs { return false }
        if filterId == "balance" && !row.health.hasOpenBalance { return false }
        if filterId == "completed" && !row.health.isCompleted { return false }
        if query.isEmpty { return true }
        let c = row.client
        let candidateFields = [
            c.fields["name"], c.fields["jmeno"], c.fields["contact"], c.fields["kontakt"],
            c.fields["city"], c.fields["mesto"], c.fields["email"], c.fields["mail"],
            c.dataFields["email"],
        ]
        return candidateFields.contains { ($0 ?? "").lowercased().contains(query) }
    }
}
