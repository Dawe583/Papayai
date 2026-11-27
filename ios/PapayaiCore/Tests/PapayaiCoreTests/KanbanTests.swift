// Testy pro KanbanPipeline 1:1 s src/data/kanban.js.
// Faze, deadline buckety, LTV per klient. Spousti parent z main.swift.
import Foundation
@testable import PapayaiCore

func runKanbanTests() -> (passes: Int, failures: Int) {
    var passes = 0
    var failures = 0
    func check(_ condition: Bool, _ name: String) {
        if condition { passes += 1 } else { failures += 1; print("FAIL: \(name)") }
    }

    // MARK: - faze pipeline a poradi sloupcu

    check(JOB_PHASES.count == 8, "8 fazi pipeline")
    check(JOB_PHASES[0] == "Inquiry" && JOB_PHASES[7] == "Care", "faze v poradi")
    check(KANBAN_COLUMNS.map(\.id) == ["discovery", "proposal", "building", "delivery", "paid"], "5 sloupcu v poradi")
    check(normalizeJobPhase(faze: nil) == 0, "nil faze = 0")
    check(normalizeJobPhase(faze: -3) == 0, "zaporna faze clamp na 0")
    check(normalizeJobPhase(faze: 99) == 7, "velka faze clamp na 7")
    check(normalizeJobPhase(faze: 3.9) == 3, "desetinna faze trunc")
    check(phaseLabel(faze: 6) == "Paid", "label faze 6")
    check(phaseLabel(faze: nil) == "Inquiry", "label default Inquiry")
    check(columnForPhase(1).id == "discovery", "faze 1 v discovery")
    check(columnForPhase(3).id == "proposal", "faze 3 v proposal")
    check(columnForPhase(7).id == "paid", "faze 7 v paid")
    check(nextColumnForPhase(0)?.id == "proposal", "next sloupec z discovery")
    check(nextColumnForPhase(7) == nil, "paid nema next sloupec")
    check(nextStageTargetPhase(4) == 5, "target faze z building je 5")
    check(nextStageTargetPhase(7) == nil, "target faze z paid nil")

    // MARK: - prazdny pipeline

    let empty = groupJobsIntoKanban([])
    check(empty.count == 5, "prazdny pipeline ma 5 bucketu")
    check(empty.allSatisfy { $0.count == 0 && $0.totalValue == 0 && $0.jobs.isEmpty }, "prazdny pipeline same nuly")

    // MARK: - seskupeni zakazek

    func job(_ id: String, _ faze: Double, cena: Double? = nil, termin: String? = nil, smazano: Bool = false) -> KanbanRow {
        var fields: [String: String] = [:]
        var numbers: [String: Double] = ["faze": faze]
        if let cena = cena { numbers["cena"] = cena }
        if let termin = termin { fields["termin"] = termin }
        return KanbanRow(id: id, smazano: smazano, fields: fields, numbers: numbers)
    }

    let jobs = [
        job("j1", 0, cena: 10000),
        job("j2", 1, cena: 5000),
        job("j3", 2, cena: 20000),
        job("j4", 4),
        job("j5", 6, cena: 8000),
        job("j6", 7),
        job("j7", 3, cena: -100),          // zaporna cena se nepocita
        job("j8", 0, smazano: true),       // smazana se preskoci
    ]
    let grouped = groupJobsIntoKanban(jobs)
    check(grouped[0].count == 2 && grouped[0].totalValue == 15000, "discovery: j1 a j2 zive, j8 smazana ven")
    check(grouped[1].count == 2 && grouped[1].totalValue == 20000, "proposal: j3 a j7, zaporna cena mimo soucet")
    check(grouped[1].pricedCount == 1, "proposal: jen 1 ocenena zakazka")
    check(grouped[2].count == 1 && grouped[2].totalValue == 0 && grouped[2].pricedCount == 0, "building bez ceny")
    check(grouped[4].count == 2 && grouped[4].totalValue == 8000, "paid: j5 a j6")
    check(grouped[3].count == 0, "delivery prazdny")

    // MARK: - jobDeadlineState

    let today = "2026-11-27"
    check(jobDeadlineState(job("x", 2), todayStr: today) == nil, "bez terminu nil stav")
    check(jobDeadlineState(job("x", 2, termin: "nesmysl"), todayStr: today) == nil, "nevalidni termin nil")
    let overdue = jobDeadlineState(job("x", 2, termin: "2026-11-20"), todayStr: today)
    check(overdue?.status == "overdue" && overdue?.daysUntil == -7 && overdue?.label == "Overdue 2026-11-20", "overdue stav")
    let todayState = jobDeadlineState(job("x", 2, termin: "2026-11-27"), todayStr: today)
    check(todayState?.status == "today" && todayState?.daysUntil == 0 && todayState?.label == "Due today", "today stav")
    let soon = jobDeadlineState(job("x", 2, termin: "2026-11-30"), todayStr: today)
    check(soon?.status == "soon" && soon?.daysUntil == 3 && soon?.label == "Due in 3d", "soon stav do 3 dni")
    let upcoming = jobDeadlineState(job("x", 2, termin: "2026-12-10"), todayStr: today)
    check(upcoming?.status == "upcoming" && upcoming?.daysUntil == 13 && upcoming?.label == "2026-12-10", "upcoming stav")
    let doneState = jobDeadlineState(job("x", 6, termin: "2026-11-20"), todayStr: today)
    check(doneState?.status == "done" && doneState?.daysUntil == nil && doneState?.label == "2026-11-20", "paid faze = done i kdyz prosly")

    // MARK: - deadliny: bucketovani a razeni

    func task(_ id: String, deadline: String?, hotovo: Bool = false, priorita: Double? = nil, smazano: Bool = false) -> KanbanRow {
        var fields: [String: String] = [:]
        var numbers: [String: Double] = [:]
        let flags: [String: Bool] = ["hotovo": hotovo]
        if let deadline = deadline { fields["deadline"] = deadline }
        if let priorita = priorita { numbers["priorita"] = priorita }
        return KanbanRow(id: id, smazano: smazano, fields: fields, numbers: numbers, flags: flags)
    }

    let tasks = [
        task("t1", deadline: "2026-11-20"),          // overdue
        task("t2", deadline: "2026-11-27"),          // today
        task("t3", deadline: "2026-12-05"),          // upcoming
        task("t4", deadline: nil),                   // nodate
        task("t5", deadline: "2026-11-01", hotovo: true),  // completed
        task("t6", deadline: "2026-11-20", smazano: true), // smazany ven
    ]

    check(classifyDeadline(tasks[0], todayStr: today) == "overdue", "classify overdue")
    check(classifyDeadline(tasks[1], todayStr: today) == "today", "classify today")
    check(classifyDeadline(tasks[2], todayStr: today) == "upcoming", "classify upcoming")
    check(classifyDeadline(tasks[3], todayStr: today) == "nodate", "classify nodate")
    check(classifyDeadline(tasks[4], todayStr: today) == "completed", "classify completed")

    let counts = countDeadlineFilters(tasks, todayStr: today)
    check(counts.open == 4, "open = vse nedokoncene vcetne nodate")
    check(counts.overdue == 1 && counts.today == 1 && counts.upcoming == 1, "deadline buckety 1/1/1")
    check(counts.completed == 1, "completed 1")

    let openFiltered = filterDeadlines(tasks, filterId: "open", todayStr: today)
    check(openFiltered.map(\.id) == ["t1", "t2", "t3", "t4"], "open serazeno podle data, bezdatovy nakonec")
    check(filterDeadlines(tasks, filterId: "overdue", todayStr: today).map(\.id) == ["t1"], "filtr overdue")
    check(filterDeadlines(tasks, filterId: "today", todayStr: today).map(\.id) == ["t2"], "filtr today")
    check(filterDeadlines(tasks, filterId: "upcoming", todayStr: today).map(\.id) == ["t3"], "filtr upcoming")
    check(filterDeadlines(tasks, filterId: "completed", todayStr: today).map(\.id) == ["t5"], "filtr completed")

    // razeni: hotove az za nedokoncenymi, priorita jako tiebreak
    let mixed = [
        task("m1", deadline: "2026-11-20", hotovo: true),
        task("m2", deadline: "2026-11-20"),
        task("m3", deadline: "2026-11-20", priorita: 1),
    ]
    check(filterDeadlines(mixed, filterId: "open", todayStr: today).map(\.id) == ["m3", "m2"], "priorita 1 pred default 99")

    // MARK: - quickDeadlinePayload

    check(quickDeadlinePayload("  ") == nil, "prazdny titulek nil")
    check(quickDeadlinePayload("Zavolat", rawDueDate: "13.5.2026") == nil, "nevalidni datum nil")
    let payload = quickDeadlinePayload(" Zavolat klientovi ", rawDueDate: "2026-11-30")
    check(payload?.text == "Zavolat klientovi" && payload?.deadline == "2026-11-30" && payload?.hotovo == false, "quick payload orezany")
    check(quickDeadlinePayload("Bez data")?.deadline == nil, "prazdne datum jako nil")

    // MARK: - CRM LTV per klient

    func payment(_ id: String, castka: Double, zakazka: String? = nil, klient: String? = nil, typ: String? = nil) -> KanbanRow {
        var fields: [String: String] = [:]
        if let zakazka = zakazka { fields["zakazka"] = zakazka }
        if let klient = klient { fields["klient"] = klient }
        if let typ = typ { fields["typ"] = typ }
        return KanbanRow(id: id, fields: fields, numbers: ["castka": castka])
    }

    func invoice(_ id: String, castka: Double, zakazka: String? = nil, klient: String? = nil, stav: String? = nil) -> KanbanRow {
        var fields: [String: String] = [:]
        if let zakazka = zakazka { fields["zakazka"] = zakazka }
        if let klient = klient { fields["klient"] = klient }
        if let stav = stav { fields["stav"] = stav }
        return KanbanRow(id: id, fields: fields, numbers: ["castka": castka])
    }

    let crmJobs = [
        KanbanRow(id: "jA1", fields: ["klient": "cA"], numbers: ["faze": 2, "cena": 100000]),
        KanbanRow(id: "jA2", fields: ["klient": "cA"], numbers: ["faze": 6, "cena": 50000]),
        KanbanRow(id: "jB1", fields: ["klient": "cB"], numbers: ["faze": 6, "cena": 30000]),
    ]
    let crmInvoices = [
        invoice("fA1", castka: 40000, zakazka: "jA1"),                      // nezaplacena -> unpaid
        invoice("fA2", castka: 50000, zakazka: "jA2", stav: "zaplaceno"),   // zaplacena bez platby -> paidTotal
        invoice("fB1", castka: 30000, zakazka: "jB1"),
    ]
    let crmPayments = [
        payment("p1", castka: 10000, zakazka: "jA1"),   // castecna uhrada fA1? ne - neni navazana na fakturu, ale paidTotal ano
        payment("p2", castka: 30000, zakazka: "jB1"),   // vazba pres zakazka, navazana na fB1 pres cislo? ne
        payment("p3", castka: 999, zakazka: "jA1", typ: "expense"),  // vydaj se ignoruje
    ]

    // bez navaznosti plateb na faktury: uhrazeno jen pres data.faktura/cislo.
    // p1 i p2 jsou prijmy klienta -> paidTotal; faktury bez vazeb zustavaji unpaid.
    let finA = clientFinancials(clientId: "cA", jobs: crmJobs, invoices: crmInvoices, payments: crmPayments)
    check(finA.jobCount == 2, "klient A: 2 zakazky")
    check(finA.activeJobCount == 1, "klient A: 1 aktivni (faze 6 je hotova)")
    check(finA.totalContractValue == 150000, "klient A: LTV kontrakty 150k")
    check(finA.unpaidTotal == 40000, "klient A: nezaplacena faktura 40k")
    check(finA.paidTotal == 10000 + 50000, "klient A: platby 10k + zaplacena faktura 50k bez platby")

    let finB = clientFinancials(clientId: "cB", jobs: crmJobs, invoices: crmInvoices, payments: crmPayments)
    check(finB.jobCount == 1 && finB.activeJobCount == 0, "klient B: 1 hotova zakazka")
    check(finB.unpaidTotal == 30000, "klient B: faktura bez vazby na platbu unpaid")
    check(finB.paidTotal == 30000, "klient B: prijata platba 30k")

    // navazana platba pres data.faktura snizi unpaid
    let linkedPayment = KanbanRow(id: "p4", fields: ["zakazka": "jA1"], numbers: ["castka": 25000], dataFields: ["faktura": "fA1"])
    let finALinked = clientFinancials(clientId: "cA", jobs: crmJobs, invoices: crmInvoices, payments: crmPayments + [linkedPayment])
    check(finALinked.unpaidTotal == 15000, "klient A s navazanou platbou: unpaid 40k - 25k")
    check(finALinked.paidTotal == 10000 + 25000 + 50000, "klient A: paidTotal roste o navazanou platbu")

    check(clientFinancials(clientId: nil, jobs: crmJobs, invoices: crmInvoices, payments: crmPayments).jobCount == 0, "bez id same nuly")

    // MARK: - enrich + filtry klientu

    let clients = [
        KanbanRow(id: "cA", fields: ["jmeno": "Alfa sro", "mesto": "Praha"]),
        KanbanRow(id: "cB", fields: ["jmeno": "Beta as", "email": "info@beta.cz"]),
        KanbanRow(id: "cC", fields: ["jmeno": "Ciste"]),
        KanbanRow(id: "cD", smazano: true, fields: ["jmeno": "Smazany"]),
    ]
    let enriched = enrichClientsWithHealth(clients: clients, jobs: crmJobs, invoices: crmInvoices, payments: crmPayments)
    check(enriched.count == 3, "smazany klient ven z enrich")
    let rowA = enriched.first { $0.client.id == "cA" }!
    let rowB = enriched.first { $0.client.id == "cB" }!
    let rowC = enriched.first { $0.client.id == "cC" }!
    check(rowA.health.hasActiveJobs && rowA.health.hasOpenBalance && !rowA.health.isCompleted, "A: aktivni + balance")
    check(!rowB.health.hasActiveJobs && rowB.health.hasOpenBalance && !rowB.health.isCompleted, "B: jen balance, ne completed")
    check(!rowC.health.hasActiveJobs && !rowC.health.hasOpenBalance && !rowC.health.isCompleted, "C: bez zakazek zadny health priznak")

    // completed klient: hotova zakazka, vse zaplaceno
    let doneJobs = [KanbanRow(id: "jE1", fields: ["klient": "cE"], numbers: ["faze": 7, "cena": 1000])]
    let doneEnriched = enrichClientsWithHealth(
        clients: [KanbanRow(id: "cE", fields: ["jmeno": "Hotovo"])],
        jobs: doneJobs, invoices: [], payments: [payment("pE", castka: 1000, zakazka: "jE1")]
    )
    check(doneEnriched.first?.health.isCompleted == true, "hotovy klient bez balance = completed")

    let ccounts = countClientFilters(enriched)
    check(ccounts.all == 3 && ccounts.active == 1 && ccounts.balance == 2 && ccounts.completed == 0, "pocitadla klient filtru")

    check(filterClients(enriched, filterId: "active").map { $0.client.id! } == ["cA"], "filtr active")
    check(filterClients(enriched, filterId: "balance").count == 2, "filtr balance")
    check(filterClients(enriched, filterId: "completed").isEmpty, "filtr completed prazdny")
    check(filterClients(enriched, searchQuery: "alfa").count == 1, "fulltext case-insensitive")
    check(filterClients(enriched, searchQuery: "BETA.CZ").count == 1, "fulltext pres email")
    check(filterClients(enriched, searchQuery: "praha").count == 1, "fulltext pres mesto")
    check(filterClients(enriched, filterId: "balance", searchQuery: "beta").count == 1, "kombinace filtru a hledani")

    return (passes, failures)
}
