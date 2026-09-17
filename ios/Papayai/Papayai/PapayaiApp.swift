//  Papayai, obal pro iOS i pro macOS
//
//  Jeden cíl staví pro obojí. Na iOS se WKWebView zabalí do
//  UIViewRepresentable, na macOS do NSViewRepresentable; jinak je kód
//  společný, protože WebKit je na obou stejný. Na Macu to má navíc smysl
//  věcný: nová kompozice má na širokém okně dvě dráhy, které se na
//  telefonu nikdy neukážou.
//
//  Appka je jeden statický soubor index.html, který se skládá z preview/
//  pomocí preview/build.py. Obal si žádnou vlastní obrazovku nekreslí:
//  kdo chce appku měnit, mění preview/, ne tenhle soubor. Nativní prvky
//  níž do stránky jen VOLAJÍ, obsah je pořád její.
//
//  PROČ TU NATIVNÍ PRVKY VŮBEC JSOU
//  Guideline 4.2. Na obal nad webem posílá Apple větu "not sufficiently
//  different from a mobile browsing experience" a rovnou dodává, že
//  sdílení a notifikace samy o sobě nestačí. Obal, který jen podá soubor
//  do WKWebView, je přesně ten případ. Jsou tu proto tři věci a každá
//  z nich navíc opravuje naměřenou vadu, ne aby dělala počet:
//    sdílení     vývoz padal na iPhonu do documentDirectory a Info.plist
//                nemá UIFileSharingEnabled (0 výskytů, změřeno
//                26. srpna), takže se tam k němu nikdo nedostal.
//                Tlačítko, po kterém není vidět nic, je mrtvé tlačítko
//                a nález 2.1. Teď se otevře systémový panel.
//    menu        Mac bez menu a bez zkratek je cizí těleso. Nese je
//                PrikazyMenu níž, jen na macOS.
//    zkratky     dlouhý stisk ikony. manifest.webmanifest je má čtyři
//                (Capture, Jobs, Cash, Runway), obal je neměl žádnou.
//                Zrcadlí se, nevymýšlí.
//  Notifikace se VĚDOMĚ nepřidávají: Apple jimi v zamítacím textu sám
//  argumentuje jako nedostatečnými a přinesly by APNs, entitlement
//  a další štítek v soukromí.
//
//  PROČ VLASTNÍ SCHÉMA A NE file://
//  Stránka načtená z file:// dostane ve WebKitu neprůhledný původ a s ním
//  zakázané localStorage i IndexedDB. Papayai na obojím stojí, v sestavené
//  appce je 62 zmínek o obojím (42 localStorage a 20 IndexedDB, změřeno
//  26. srpna; do té doby tu stálo 28, appka mezitím vyrostla), takže by
//  se z ní ve file:// stal přístroj, který si nic nepamatuje. Vlastní
//  schéma papayai:// má původ normální, takže úložiště funguje a data
//  přežijí zavření appky.
//
//  CO OBAL MUSÍ UMĚT NAVÍC K PODÁNÍ SOUBORU
//  Stránka si o tři věci říká systému, a WKWebView žádnou z nich sám
//  nedokončí. Všechny tři selžou tiše, tedy nic nespadne a nic se
//  nestane, což je nejhorší druh vady:
//    mikrofon    Capture nahrává hlas, obsluhuje WKUIDelegate níž
//    vývoz       záloha dat, Report do MD a CSV, kalendář do .ics;
//                v sestaveném index.html čtyři místa, změřeno
//                26. srpna. Bez WKNavigationDelegate a WKDownloadDelegate
//                se soubor neuloží.
//    odkaz ven   sedm odkazů target="_blank" a dvě volání window.open
//                (LAutomation /app a stahování appky v Nastavení),
//                tedy devět míst. Bez createWebViewWith je odkaz mrtvý.
//                Bez createWebViewWith je odkaz mrtvý.
//
//  CO SE VĚDOMĚ NEDĚLÁ
//  Service worker se na vlastním schématu nezaregistruje, protože WebKit ho
//  pouští jen na https a na localhost. Nevadí to: soubor je přibalený
//  v aplikaci, takže offline funguje bez něj. Registrace tiše selže a appka
//  jede dál, ověřeno tím, že si ji sama obaluje do catch.

import SwiftUI
import WebKit

#if canImport(UIKit)
import UIKit
#else
import AppKit
#endif

@main
struct PapayaiApp: App {
  // Zástupce appky drží zkratky a směruje je do stránky. Na macOS
  // neexistuje ani UIApplicationDelegateAdaptor, ani dlouhý stisk ikony,
  // takže se tam celá větev nepřekládá.
  #if canImport(UIKit)
  @UIApplicationDelegateAdaptor(Zastupce.self) var zastupce
  #endif

  var body: some Scene {
    WindowGroup {
      Obal()
        .ignoresSafeArea()
        .preferredColorScheme(nil)
        #if os(macOS)
        // Na Macu se appka otevře v okně, které rovnou padne do dvou drah.
        // Osm set padesát osm bodů je rám plochy, k tomu lišta modulů 240
        // a okraje, tedy 1440 je nejmenší šířka, kde je stůl celý vidět.
        .frame(minWidth: 900, idealWidth: 1440, minHeight: 600, idealHeight: 900)
        #endif
    }
    #if os(macOS)
    .defaultSize(width: 1440, height: 900)
    .windowResizability(.contentMinSize)
    .commands { PrikazyMenu() }
    #endif
  }
}

// ZKRATKY. Čtyři, a všechny čtyři jsou opsané z manifest.webmanifest,
// kde stojí od vlny webu: Capture na #zapis, Jobs na #zakazky, Cash na
// #kasa a Runway na #vyhled. Nová se sem nepřidává, protože zkratka
// v obalu a zkratka na webu, které se rozejdou, jsou dvě pravdy o jedné
// appce; obojí čte tenhle seznam a manifest.
//
// PODTITUL SE NEBERE. Manifest má u každé i popis, jenže měří 63, 29, 53
// a 41 znaků, kdežto na řádek podtitulu se na 6.1 palce vejde kolem
// třiceti. Tři ze čtyř by se uřízly uprostřed věty, a půl věty je horší
// než žádná.
enum Zkratka: String, CaseIterable {
  case zapis, zakazky, kasa, vyhled

  // Jméno se ukazuje člověku, takže je v jazyce appky. Obsah appky je
  // anglicky (index.html), manifest taky, tak i tady.
  var jmeno: String {
    switch self {
    case .zapis: return "Capture"
    case .zakazky: return "Jobs"
    case .kasa: return "Cash"
    case .vyhled: return "Runway"
    }
  }

  // SF Symbols, všechny čtyři jsou v systému od iOS 15 a cíl je 17.0,
  // takže se nemá jak stát, že zkratka vyjede bez ikony.
  var ikona: String {
    switch self {
    case .zapis: return "square.and.pencil"
    case .zakazky: return "list.bullet.rectangle"
    case .kasa: return "banknote"
    case .vyhled: return "chart.line.uptrend.xyaxis"
    }
  }

  // Zkratka na Macu. Čísla, ne písmena: písmenné zkratky si appka ve
  // stránce bere sama a přebít je z menu by znamenalo, že táž klávesa
  // dělá dvě věci podle toho, kde stojí zaostření.
  var klavesa: KeyEquivalent {
    switch self {
    case .zapis: return "1"
    case .zakazky: return "2"
    case .kasa: return "3"
    case .vyhled: return "4"
    }
  }

  var typ: String { Zkratka.predpona + rawValue }
  private static let predpona = "papayai.zkratka."

  init?(typ: String) {
    guard typ.hasPrefix(Zkratka.predpona) else { return nil }
    self.init(rawValue: String(typ.dropFirst(Zkratka.predpona.count)))
  }

  // Most do stránky. Appka vystavuje window.Etalon.app.jdi(jmeno),
  // ověřeno nad sestavenou appkou v prohlížeči: čtyři ze čtyř zkratek
  // dosedly na svou obrazovku a stránka nehlásila ani jednu chybu
  // (35 obrazovek, měřeno 27. srpna). Hash je záloha pro případ, že by
  // se skript stránky nerozjel: appka si ho čte při startu i v popstate,
  // takže i tudy se na obrazovku dá dostat.
  //
  // Do skriptu jde jen rawValue z tohohle výčtu, tedy nikdy nic, co by
  // přišlo zvenčí; jinak by tu musel stát escaper.
  var skript: String {
    return "(function(){var a=window.Etalon&&window.Etalon.app;"
      + "if(a&&a.jdi){a.jdi('" + rawValue + "');return 1;}"
      + "try{location.hash='" + rawValue + "';}catch(e){}return 0;})()"
  }
}

// Kudy zkratka doteče do stránky. Stojí to zvlášť, protože zkratku
// přinese systém dřív, než je co obsloužit: při studeném startu ji appka
// dostane ve chvíli, kdy se WKWebView teprve staví a stránka v něm ještě
// není. Volání do prázdna by tiše zmizelo, tedy člověk zmáčkne Cash
// a otevře se mu Home. Proto se poslední přání drží a doručí se v tu
// chvíli, kdy stránka doběhne (didFinish níž).
final class Smerovac {
  static let sdilena = Smerovac()
  private init() {}

  // Slabý odkaz: pohled drží SwiftUI, ne tenhle směrovač. Silný by
  // WKWebView držel naživu i po zavření okna na Macu.
  private weak var web: WKWebView?
  private var ceka: Zkratka?
  private var nacteno = false

  func prihlas(_ web: WKWebView) {
    self.web = web
    // Nová instance pohledu znamená znovu nenačtenou stránku. Bez
    // tohohle by se přání poslalo do pohledu, který ještě nic neumí.
    nacteno = false
  }

  func strankaNacetla() {
    nacteno = true
    doruc()
  }

  func pozadej(_ zkratka: Zkratka) {
    ceka = zkratka
    doruc()
  }

  func pozadej(typ: String) {
    guard let zkratka = Zkratka(typ: typ) else { return }
    pozadej(zkratka)
  }

  // Krok zpátky z menu. Appka si historii vede sama, proto se volá její
  // zpet() a ne šipky WKWebView: ty jsou vypnuté, appka je jednostránková.
  func zpet() {
    spust("(function(){var a=window.Etalon&&window.Etalon.app;"
      + "if(a&&a.zpet){a.zpet();return 1;}return 0;})()")
  }

  private func doruc() {
    guard nacteno, let zkratka = ceka else { return }
    ceka = nil
    spust(zkratka.skript)
  }

  private func spust(_ skript: String) {
    guard nacteno, let web = web else { return }
    web.evaluateJavaScript(skript, completionHandler: nil)
  }
}

#if os(macOS)
// NATIVNÍ MENU. Appka bez menu je na Macu cizí těleso: lišta nahoře je
// tam vždycky a když v ní pod jménem appky nic není, je vidět, že okno
// je jen rám kolem stránky. To je přesně obrázek, kterým se argumentuje
// zamítnutí podle 4.2.
//
// Menu si nevymýšlí vlastní obrazovky, vede na tytéž čtyři, co zkratky
// ikony. Jedna sada, dvě dvířka.
struct PrikazyMenu: Commands {
  var body: some Commands {
    // Nové okno se nahrazuje, neruší. Dvě okna nad jednou appkou by
    // sdílela totéž localStorage a rozešla by se: druhé okno by
    // nevědělo o zápisu z prvního, dokud se nepřekreslí. Cmd N tedy
    // dělá to, co člověk od appky na zápisky čeká.
    CommandGroup(replacing: .newItem) {
      Button("New Note") { Smerovac.sdilena.pozadej(.zapis) }
        .keyboardShortcut("n", modifiers: .command)
    }
    CommandMenu("Go") {
      ForEach(Zkratka.allCases, id: \.self) { zkratka in
        Button(zkratka.jmeno) { Smerovac.sdilena.pozadej(zkratka) }
          .keyboardShortcut(zkratka.klavesa, modifiers: .command)
      }
      Divider()
      Button("Back") { Smerovac.sdilena.zpet() }
        .keyboardShortcut("[", modifiers: .command)
    }
  }
}
#endif

#if canImport(UIKit)
// RYCHLÉ AKCE NA DLOUHÝ STISK IKONY. Sázejí se z kódu, ne z Info.plist,
// a to schválně: seznam pak stojí v jednom souboru vedle mostu, kterým
// se obsluhuje. Daň je jedna a je malá, akce naskočí až po prvním
// spuštění appky.
final class Zastupce: NSObject, UIApplicationDelegate {
  func application(_ appka: UIApplication,
                   didFinishLaunchingWithOptions volby: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    appka.shortcutItems = Zkratka.allCases.map { zkratka in
      UIApplicationShortcutItem(
        type: zkratka.typ,
        localizedTitle: zkratka.jmeno,
        localizedSubtitle: nil,
        icon: UIApplicationShortcutIcon(systemImageName: zkratka.ikona),
        userInfo: nil
      )
    }
    return true
  }

  // Zástupce SCÉNY, ne appky. Appka postavená na SwiftUI běží na scénách,
  // a systém pak zkratku doručuje scéně; kdyby se tady stavěla jen
  // metoda na zástupci appky, NIKDY BY SE NEZAVOLALA a zkratky by mlčely.
  // Tohle je jediná cesta, jak si u SwiftUI o zástupce scény říct.
  func application(_ appka: UIApplication,
                   configurationForConnecting relace: UISceneSession,
                   options volby: UIScene.ConnectionOptions) -> UISceneConfiguration {
    let konfigurace = UISceneConfiguration(name: nil, sessionRole: relace.role)
    konfigurace.delegateClass = ScenaZastupce.self
    return konfigurace
  }
}

final class ScenaZastupce: NSObject, UIWindowSceneDelegate {
  // Studený start ze zkratky. Sem přijde přání dřív, než je stránka
  // načtená, a Smerovac si ho podrží.
  func scene(_ scena: UIScene,
             willConnectTo relace: UISceneSession,
             options volby: UIScene.ConnectionOptions) {
    if let polozka = volby.shortcutItem {
      Smerovac.sdilena.pozadej(typ: polozka.type)
    }
  }

  // Zkratka do appky, která už běží na pozadí.
  func windowScene(_ scena: UIWindowScene,
                   performActionFor polozka: UIApplicationShortcutItem,
                   completionHandler hotovo: @escaping (Bool) -> Void) {
    Smerovac.sdilena.pozadej(typ: polozka.type)
    hotovo(true)
  }
}
#endif

// Podává soubory z přibalené složky Web. Číst se smí jen z ní, takže
// se přes ../ nedá dostat jinam do aplikace.
final class Zdroj: NSObject, WKURLSchemeHandler {

  private static let typy: [String: String] = [
    "html": "text/html; charset=utf-8",
    "js": "text/javascript; charset=utf-8",
    "css": "text/css; charset=utf-8",
    "json": "application/json; charset=utf-8",
    "webmanifest": "application/manifest+json; charset=utf-8",
    "svg": "image/svg+xml",
    "png": "image/png",
    "woff2": "font/woff2"
  ]

  func webView(_ webView: WKWebView, start ukol: WKURLSchemeTask) {
    guard let url = ukol.request.url else {
      ukol.didFailWithError(URLError(.badURL)); return
    }

    var cesta = url.path
    if cesta.isEmpty || cesta == "/" { cesta = "/index.html" }
    let jmeno = (cesta as NSString).lastPathComponent
    let zaklad = (jmeno as NSString).deletingPathExtension
    let pripona = (jmeno as NSString).pathExtension

    guard !zaklad.isEmpty,
          let soubor = Bundle.main.url(forResource: zaklad, withExtension: pripona, subdirectory: "Web"),
          let data = try? Data(contentsOf: soubor) else {
      // Chybějící soubor se neututlá. Nejčastější důvod je, že se
      // nespustil skript, který index.html do obalu kopíruje.
      ukol.didFailWithError(URLError(.fileDoesNotExist))
      return
    }

    let typ = Zdroj.typy[pripona.lowercased()] ?? "application/octet-stream"
    let odpoved = HTTPURLResponse(
      url: url,
      statusCode: 200,
      httpVersion: "HTTP/1.1",
      headerFields: ["Content-Type": typ, "Cache-Control": "no-store"]
    )!
    ukol.didReceive(odpoved)
    ukol.didReceive(data)
    ukol.didFinish()
  }

  func webView(_ webView: WKWebView, stop ukol: WKURLSchemeTask) {}
}

// Obsluha schématu si musí někde držet silný odkaz. Kdyby se předala
// rovnou do konfigurace a nikdo si ji nedržel, uvolní se, a WebKit pak
// při prvním požadavku spadne na zavolání do prázdna. Drží ji Coordinator,
// který žije stejně dlouho jako pohled.
//
// Drží i odpověď na dotaz o mikrofon, a bez ní by Capture nenahrával.
// WebKit se na povolení ptá obalu, ne systému, a KDYŽ SE NEMÁ KOHO
// ZEPTAT, ODMÍTNE. Chová se to přesně jako rozbitý mikrofon: appka se
// nezeptá, nic nespadne, jen se nikdy nezačne nahrávat. Systémová
// otázka se člověku ukáže až za tímhle povolením, takže se tady nic
// neobchází; jen se WebKitu řekne, že ten dotaz do appky patří.
final class Drzitel: NSObject, WKUIDelegate, WKNavigationDelegate, WKDownloadDelegate {
  let zdroj = Zdroj()

  // Kam se který vývoz ukládá. Drží se to jen mezi rozhodnutím o cestě
  // a doběhnutím, aby šlo hotový soubor ukázat ve Finderu; WKDownload
  // si cíl sám nepamatuje a bez tohohle by se člověk soubor dozvěděl
  // jedině tak, že si ho půjde hledat.
  private var kamSeUklada: [ObjectIdentifier: URL] = [:]

  func webView(_ webView: WKWebView,
               requestMediaCapturePermissionFor origin: WKSecurityOrigin,
               initiatedByFrame frame: WKFrameInfo,
               type: WKMediaCaptureType,
               decisionHandler: @escaping (WKPermissionDecision) -> Void) {
    // Jen mikrofon. Kamera ani obojí naráz: appka nic nefilmuje a
    // povolení, o které si nikdo neřekl, je povolení navíc.
    decisionHandler(type == .microphone ? .grant : .deny)
  }

  // ODKAZ DO NOVÉHO OKNA. Appka má pět odkazů target="_blank" (zdroje
  // Radaru, README LAutomation, nabídky na portálech) a dvě volání
  // window.open na LAutomation /app. WKWebView bez téhle metody vrátí
  // nic a odkaz vypadá jako mrtvý: nic se neotevře, nic se neřekne.
  // Druhé okno s cizí stránkou uvnitř obalu by navíc nemělo ani jak
  // zpátky, obal nemá adresní řádek. Cizí stránka proto patří do
  // prohlížeče, ne sem.
  func webView(_ webView: WKWebView,
               createWebViewWith configuration: WKWebViewConfiguration,
               for navigationAction: WKNavigationAction,
               windowFeatures: WKWindowFeatures) -> WKWebView? {
    if let url = navigationAction.request.url { otevriVen(url) }
    return nil
  }

  // VÝVOZ SOUBORU. Appka vyváží přes Blob a odkaz s atributem download
  // (záloha dat, Report do MD a CSV, kalendář do .ics). WKWebView takový
  // klik sám nedokončí: dokud se tady neřekne .download, WebKit se
  // pokusí soubor zobrazit, a u application/json to znamená, že se
  // nestane nic. Odsud se to pozná podle shouldPerformDownload, což je
  // právě ten atribut download na odkazu.
  func webView(_ webView: WKWebView,
               decidePolicyFor navigationAction: WKNavigationAction,
               decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    if navigationAction.shouldPerformDownload {
      decisionHandler(.download)
      return
    }
    // Odkaz na cizí stránku bez target="_blank" by obalu přepsal
    // jedinou obrazovku a appka by z okna zmizela. Jde ven, do
    // prohlížeče, a v obalu zůstane appka.
    if navigationAction.navigationType == .linkActivated,
       let url = navigationAction.request.url,
       url.scheme?.lowercased() != "papayai" {
      otevriVen(url)
      decisionHandler(.cancel)
      return
    }
    decisionHandler(.allow)
  }

  // Stránka doběhla. Teprve odsud umí window.Etalon.app přijmout
  // zkratku, takže se tady pouští to, co na ni čekalo od studeného
  // startu. Volalo by se to i bez zkratky, a to nic nestojí: Smerovac
  // si jen poznamená, že už je kam volat.
  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    Smerovac.sdilena.strankaNacetla()
  }

  func webView(_ webView: WKWebView,
               navigationAction: WKNavigationAction,
               didBecome download: WKDownload) {
    download.delegate = self
  }

  func webView(_ webView: WKWebView,
               navigationResponse: WKNavigationResponse,
               didBecome download: WKDownload) {
    download.delegate = self
  }

  func download(_ download: WKDownload,
                decideDestinationUsing response: URLResponse,
                suggestedFilename: String,
                completionHandler: @escaping (URL?) -> Void) {
    let jmeno = suggestedFilename.isEmpty ? "papayai" : suggestedFilename
    let slozka = slozkaNaVyvoz()
    var cil = slozka.appendingPathComponent(jmeno)

    // Nikdy se nepřepíše soubor, který už tam leží. Záloha se dělá
    // opakovaně a druhá záloha, která smaže první, není úspora místa,
    // je to ztráta dat.
    let zaklad = cil.deletingPathExtension().lastPathComponent
    let pripona = cil.pathExtension
    var poradi = 2
    while FileManager.default.fileExists(atPath: cil.path) {
      let dalsi = pripona.isEmpty ? "\(zaklad) \(poradi)" : "\(zaklad) \(poradi).\(pripona)"
      cil = slozka.appendingPathComponent(dalsi)
      poradi += 1
    }

    kamSeUklada[ObjectIdentifier(download)] = cil
    completionHandler(cil)
  }

  func downloadDidFinish(_ download: WKDownload) {
    guard let cil = kamSeUklada.removeValue(forKey: ObjectIdentifier(download)) else { return }
    #if canImport(UIKit)
    // Na telefonu není Finder, ale je systémový panel sdílení, a ten je
    // tu jediné místo, kde se hotový vývoz dá předat dál.
    sdilej(cil)
    #else
    // Tiché uložení do Stažených je skoro totéž jako neuložení: člověk
    // zmáčkl tlačítko a okno se nehnulo. Finder to ukáže.
    NSWorkspace.shared.activateFileViewerSelecting([cil])
    #endif
  }

  #if canImport(UIKit)
  // SDÍLENÍ VÝVOZU. Appka staví odkaz s atributem download na třech
  // místech sestaveného index.html (řádky 50495, 51688 a 56286, tedy
  // záloha dat a dvě obsluhy stahni(); počítá je i brána nasucho.py)
  // a chodí se k nim sedmi voláními ve čtyřech příponách: json, ics,
  // md, csv (application/json, text/calendar, text/markdown, text/csv,
  // změřeno 27. srpna). Na Macu
  // spadly do Stažených a Finder je ukázal. Na iPhonu spadly do
  // documentDirectory a TÍM TO SKONČILO: Info.plist nemá
  // UIFileSharingEnabled (0 výskytů, změřeno 26. srpna), takže se ta
  // složka v Souborech vůbec neukáže a soubor se dal jedině zálohovat
  // s celou appkou. Vývoz, ke kterému se nedá dostat, je mrtvé tlačítko
  // a přesně tenhle druh nálezu je 2.1.
  //
  // Panel dělá obojí naráz: vyřeší 4.2 nativním prvkem a vývoz konečně
  // někam vede, protože si člověk sám vybere kam.
  private func sdilej(_ soubor: URL) {
    guard let scena = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .first(where: { $0.activationState == .foregroundActive }),
          let okno = scena.keyWindow ?? scena.windows.first,
          let koren = okno.rootViewController else {
      // Neututlá se to ze stejného důvodu jako neuložený vývoz níž.
      NSLog("Papayai: vývoz %@ nemá kam otevřít panel sdílení", soubor.lastPathComponent)
      return
    }

    // Panel se podává tomu, kdo je na vrchu. Kdyby appka zrovna měla
    // otevřený jiný list, podání kořeni by tiše selhalo.
    var vrchni = koren
    while let dalsi = vrchni.presentedViewController { vrchni = dalsi }

    let panel = UIActivityViewController(activityItems: [soubor], applicationActivities: nil)

    // POZOR, TOHLE NENÍ OZDOBA. Cíl je nově rodina "1,2", tedy i iPad,
    // a na iPadu se panel podává jako popover. Popover bez zdroje UIKit
    // NEODMÍTNE, ON SHODÍ APPKU. Na iPhonu je popoverPresentationController
    // nil a větev se přeskočí.
    if let popover = panel.popoverPresentationController {
      popover.sourceView = okno
      popover.sourceRect = CGRect(x: okno.bounds.midX, y: okno.bounds.midY, width: 0, height: 0)
      popover.permittedArrowDirections = []
    }

    vrchni.present(panel, animated: true)
  }
  #endif

  func download(_ download: WKDownload,
                didFailWithError error: Error,
                resumeData: Data?) {
    kamSeUklada.removeValue(forKey: ObjectIdentifier(download))
    // Neuložený vývoz se neututlá, ze stejného důvodu jako chybějící
    // soubor ve Zdroji výš.
    NSLog("Papayai: vývoz se neuložil: %@", error.localizedDescription)
  }

  // Kam vývoz padá. Na Macu do Stažených, tedy tam, kde ho člověk čeká
  // z prohlížeče. Sandbox appky zapnutý není, takže na to stačí
  // obyčejný zápis.
  //
  // Na iPhonu do dočasné složky, ne do documentDirectory jako dřív.
  // Documents je bez UIFileSharingEnabled pro člověka neviditelná, takže
  // by tam vývozy jen přibývaly, každý si nesl svou kopii dat a nikdo
  // by je neuklidil ani neviděl. Odsud jde soubor rovnou do panelu
  // sdílení (sdilej výš) a co si člověk uloží, uloží si sám; zbytek
  // systém sám vymete.
  private func slozkaNaVyvoz() -> URL {
    #if canImport(UIKit)
    return FileManager.default.temporaryDirectory
    #else
    if let slozka = FileManager.default
        .urls(for: .downloadsDirectory, in: .userDomainMask).first {
      return slozka
    }
    return FileManager.default.temporaryDirectory
    #endif
  }

  // Ven jde jedině to, co umí otevřít prohlížeč nebo pošta. Vlastní
  // schéma appky se ven nepouští: to je ona sama.
  private func otevriVen(_ url: URL) {
    guard let schema = url.scheme?.lowercased(),
          schema == "https" || schema == "http" || schema == "mailto" else { return }
    #if canImport(UIKit)
    UIApplication.shared.open(url)
    #else
    _ = NSWorkspace.shared.open(url)
    #endif
  }
}

// Stavba pohledu je na obou systémech tatáž, liší se jen obal kolem ní,
// proto stojí zvlášť a ne dvakrát opsaná.
func postavWeb(_ drzitel: Drzitel) -> WKWebView {
    let nastaveni = WKWebViewConfiguration()
    nastaveni.setURLSchemeHandler(drzitel.zdroj, forURLScheme: "papayai")
    nastaveni.websiteDataStore = .default()
    #if canImport(UIKit)
    nastaveni.allowsInlineMediaPlayback = true
    nastaveni.mediaTypesRequiringUserActionForPlayback = []
    #endif

    // Appka si zvuk pouští sama a nemá vlastní přehrávač, takže tady
    // stačí, aby se nespouštěl na celou obrazovku.
    nastaveni.defaultWebpagePreferences.allowsContentJavaScript = true

    let web = WKWebView(frame: .zero, configuration: nastaveni)
    web.uiDelegate = drzitel
    // Bez navigationDelegate se vývoz souboru nikdy nestane stahováním
    // a odkaz na cizí stránku přepíše appku v okně. Obojí selže tiše,
    // viz Drzitel.
    web.navigationDelegate = drzitel

    #if canImport(UIKit)
    web.isOpaque = false
    web.backgroundColor = .clear

    // Přístroj se netahá za okraje. Rolování řeší stránka sama a odpružení
    // na konci by u ryté desky vypadalo jako vada. WKWebView na macOS
    // vlastní scrollView nevystavuje, tam to řídí stránka sama.
    web.scrollView.backgroundColor = .clear
    web.scrollView.bounces = false
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.scrollView.showsVerticalScrollIndicator = false

    // Šipky zpět a vpřed nemá appka kam vést, je jednostránková.
    web.allowsBackForwardNavigationGestures = false
    #else
    web.setValue(false, forKey: "drawsBackground")
    #endif

    // Až sem, ne dřív: směrovač si pohled bere až hotový a rovnou si
    // s ním nuluje příznak načtení. Přihlásit ho před load() by
    // znamenalo, že stará stránka je chvíli považovaná za novou.
    Smerovac.sdilena.prihlas(web)

    if let url = URL(string: "papayai://local/index.html") {
      web.load(URLRequest(url: url))
    }
    return web
}

#if canImport(UIKit)
struct Obal: UIViewRepresentable {
  func makeCoordinator() -> Drzitel { Drzitel() }
  func makeUIView(context: Context) -> WKWebView { postavWeb(context.coordinator) }
  func updateUIView(_ web: WKWebView, context: Context) {}
}
#else
struct Obal: NSViewRepresentable {
  func makeCoordinator() -> Drzitel { Drzitel() }
  func makeNSView(context: Context) -> WKWebView { postavWeb(context.coordinator) }
  func updateNSView(_ web: WKWebView, context: Context) {}
}
#endif
