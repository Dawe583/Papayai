//  Papayai, obal pro iOS i pro macOS
//
//  Jeden cíl staví pro obojí. Na iOS se WKWebView zabalí do
//  UIViewRepresentable, na macOS do NSViewRepresentable; jinak je kód
//  společný, protože WebKit je na obou stejný. Na Macu to má navíc smysl
//  věcný: nová kompozice má na širokém okně dvě dráhy, které se na
//  telefonu nikdy neukážou.
//
//  Appka je jeden statický soubor index.html, který se skládá z preview/
//  pomocí preview/build.py. Tenhle obal ho jen podá WKWebView a nic víc
//  nedělá: žádnou logiku, žádné vlastní obrazovky. Kdo chce appku měnit,
//  mění preview/, ne tenhle soubor.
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
//    odkaz ven   pět odkazů target="_blank" a dvě volání window.open
//                (LAutomation /app), tedy sedm míst, změřeno tamtéž.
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
    #endif
  }
}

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
    let cil = kamSeUklada.removeValue(forKey: ObjectIdentifier(download))
    #if canImport(UIKit)
    _ = cil    // na telefonu není Finder, kam soubor ukázat
    #else
    // Tiché uložení do Stažených je skoro totéž jako neuložení: člověk
    // zmáčkl tlačítko a okno se nehnulo. Finder to ukáže.
    if let cil = cil { NSWorkspace.shared.activateFileViewerSelecting([cil]) }
    #endif
  }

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
  private func slozkaNaVyvoz() -> URL {
    #if canImport(UIKit)
    let druh = FileManager.SearchPathDirectory.documentDirectory
    #else
    let druh = FileManager.SearchPathDirectory.downloadsDirectory
    #endif
    if let slozka = FileManager.default.urls(for: druh, in: .userDomainMask).first {
      return slozka
    }
    return FileManager.default.temporaryDirectory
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
