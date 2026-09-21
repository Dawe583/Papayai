# Smlouva modulů Radar a Outreach

Pracovní dokument, stejná role jako `10-smlouva-revize.md`: drží rozhraní,
na kterém se potkají agenti pracující souběžně. Po dokončení se obsah sloučí
do `02-moduly.md`.

Názvy sekcí podle `11-pojmenovani.md`. Právní rámec podle `09-agent.md`
a ten je nadřazený všemu tady.

---

## Radar

Obrazovka s nálezy Lovce, tedy s příležitostmi zvenku. Jediné místo v appce,
kam tečou data ze sítě, a tok je jednosměrný dovnitř (GET `/nalezy.json`,
který už obsluhuje `app.js`).

- Soubor `preview/screens/26-radar.html`, chování `preview/moduly/90-radar.js`,
  vnitřní jméno pohledu `radar`.
- Jediný vystouplý předmět: kruhová obrazovka radaru. Nálezy jsou na ní tečky,
  pod ní seznam dělený vlasovými linkami. Paprsek se otáčí jen při načítání,
  jinak stojí, protože pohyb bez informace je atrakce.
- Bez sítě nebo bez souboru: obrazovka řekne, kdy naposledy Hunter běžel,
  a jinak je to prázdno, ne chyba. Nikdy nic neblokuje vykreslení.
- **Nikdy notifikace.** Nález se člověk dozví otevřením obrazovky.

### Akce nad nálezem

```js
prijmiNalez(n)   // založí klienta (zdroj 'radar', stav lead) a slib
                 // "Odpovědět: <nadpis>" s termínem n.do, jinak +7 dní.
                 // Vrací { klient, slib }. Idempotentní přes n.id.
odmitniNalez(id) // schová nález. Trvale, přežije přepočet i nový soubor.
```

Schované a přijaté nálezy drží `db.radar = { prijate: {}, schovane: {} }`,
klíčované `n.id`. To znamená **VERZE 3 v `data.js` a krok v MIGRACE**.

## Outreach

Návrhy prvního oslovení. Dvě cesty vzniku, každá s jinými pravidly:

1. **Z nálezu Radaru** (studený kontakt): návrhy píše Pisař v `hunter/`
   (viz níž) z veřejných dat nálezu a přijedou v `nalezy.json`. Appka nic
   negeneruje a nic neposílá ven.
2. **Z klienta v appce** (teplý kontakt): návrh skládá šablona na zařízení,
   deterministicky, z lokálních dat. Žádný model, žádná síť.

- Soubor `preview/screens/27-outreach.html`, chování `preview/moduly/95-outreach.js`,
  vnitřní jméno pohledu `outreach`. Otevírá se z detailu nálezu a z detailu
  klienta, v nabídce modulů je taky.
- Kanály u studeného kontaktu: **kontaktní formulář, LinkedIn zpráva, telefonní
  osnova.** E-mail tam není, protože nevyžádané obchodní sdělení e-mailem je
  podle zákona 480/2004 Sb. protiprávní i vůči firmě (pokuta až 10 000 000 Kč,
  viz `09-agent.md`). Na obrazovce to říká jedna rytá věta.
- Kanály u teplého kontaktu (klient s historií, příchozí lead): navíc e-mail,
  protože tam existuje právní titul.
- Jediný vystouplý předmět: tlačítko **Zkopírovat**. Odeslání dělá vždy člověk,
  appka nikdy nic neodesílá.

### Šablony

`preview/sablony.js`, nový soubor, exportuje:

```js
window.Etalon.sablony.navrh(kanal, kontext)
// kanal: 'formular' | 'linkedin' | 'telefon' | 'email'
// kontext: { jmenoFirmy, typ, problem, zdrojUrl, mojeSluzba, klient? }
// vrací { predmet?, text }, čistý text, žádné HTML
```

Texty česky, věcné, krátké, bez superlativ, v Davidově tónu (viz llms.txt
na dsak.tech: nejdřív pochopit zadání, žádné vícepráce bez schválení).
Vždy končí nabídkou třicetiminutového hovoru zdarma, ne prodejem.

## Pisař (v `hunter/`)

Nový krok `hunter/pisar.js` mezi posudkem a zápisem: ke každému nálezu, který
prošel, doplní `navrhy: { formular, linkedin, telefon }`. Model dostává jen
veřejná data nálezu, nikdy data z appky. Výstup se validuje proti rozšířenému
`schema.json` stejně přísně jako nálezy: když neprojde, nezapisuje se nic.
Do návrhů nikdy nepatří jméno konkrétního člověka.

## Rozšíření `nalezy.json`

```js
{ verze: 2, vzniklo, nalezy: [ {
    id, nadpis, veta, castka, zdroj, url, do,
    navrhy: { formular: {text}, linkedin: {text}, telefon: {text} }  // volitelné
} ] }
```

Appka musí umět číst verzi 1 (bez návrhů) i 2. Chybějící návrhy znamenají,
že Outreach z nálezu nabídne šablonu na zařízení místo textu Pisaře.
