// D110 priprava - domene modely 1:1 se schematem public.klienti/zakazky/platby/sliby
// z supabase/migrations/0001_zaklad.sql. Ciste Codable & Sendable struktury;
// camelCase klice odpovidaji presne sloupcum (zdrojUrl, cenaTyp, dalsiKrok).
// Pozdejsi generovani ze schematu nahradi rucni psani - kontrakt se nemeni.
import Foundation

/// Hlavicka sdilena vsemi syncovanymi tabulkami: id, jsonb data, smazano, zmeneno.
public protocol SupabaseRow: SyncRecord, Codable, Sendable {
    var id: String? { get set }
    var smazano: Bool { get set }
    var zmeneno: String? { get set }
}

/// public.klienti
public struct Klient: SupabaseRow {
    public var id: String?
    public var jmeno: String
    public var ico: String?
    public var kontakt: String?
    public var odkud: String?
    public var mesto: String?
    public var poznamka: String?
    public var prvni: String?
    public var zdroj: String?
    public var stav: String?
    public var zdrojUrl: String?
    public var smazano: Bool = false
    public var zmeneno: String?

    public init(id: String? = nil, jmeno: String = "", zmeneno: String? = nil) {
        self.id = id
        self.jmeno = jmeno
        self.zmeneno = zmeneno
    }
}

/// public.zakazky - numeric sloupce jako Decimal pro presnost penez.
public struct Zakazka: SupabaseRow {
    public var id: String?
    public var cislo: String?
    public var klient: String?
    public var nazev: String
    public var typ: String?
    public var faze: Int?
    public var cenaTyp: String?
    public var cena: Decimal?
    public var zaloha: Decimal?
    public var termin: String?
    public var odhad: Decimal?
    public var dalsiKrok: String?
    public var kdo: String = ""
    public var smazano: Bool = false
    public var zmeneno: String?

    public init(id: String? = nil, nazev: String = "", zmeneno: String? = nil) {
        self.id = id
        self.nazev = nazev
        self.zmeneno = zmeneno
    }
}

/// public.platby - zaplacena faktura je fakt, on delete set null na zakazka.
public struct Platba: SupabaseRow {
    public var id: String?
    public var zakazka: String?
    public var cislo: String?
    public var castka: Decimal = 0
    public var druh: String?
    public var vystaveno: String?
    public var splatnost: String?
    public var zaplaceno: String?
    public var smazano: Bool = false
    public var zmeneno: String?

    public init(id: String? = nil, castka: Decimal = 0, zmeneno: String? = nil) {
        self.id = id
        self.castka = castka
        self.zmeneno = zmeneno
    }
}

/// public.sliby
public struct Slib: SupabaseRow {
    public var id: String?
    public var text: String
    public var komu: String?
    public var termin: String?
    public var splneno: String?
    public var kdo: String = ""
    public var smazano: Bool = false
    public var zmeneno: String?

    public init(id: String? = nil, text: String = "", zmeneno: String? = nil) {
        self.id = id
        self.text = text
        self.zmeneno = zmeneno
    }
}
