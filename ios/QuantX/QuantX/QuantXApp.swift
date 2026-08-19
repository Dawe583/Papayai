//  QuantX, obal pro iOS
//
//  Appka je jeden statický soubor index.html, který se skládá z preview/
//  pomocí preview/build.py. Tenhle obal ho jen podá WKWebView a nic víc
//  nedělá: žádnou logiku, žádné vlastní obrazovky. Kdo chce appku měnit,
//  mění preview/, ne tenhle soubor.
//
//  PROČ VLASTNÍ SCHÉMA A NE file://
//  Stránka načtená z file:// dostane ve WebKitu neprůhledný původ a s ním
//  zakázané localStorage i IndexedDB. QuantX na obojím stojí, v sestavené
//  appce je 28 míst, která na ně sahají, takže by se z ní ve file:// stal
//  přístroj, který si nic nepamatuje. Vlastní schéma quantx:// má původ
//  normální, takže úložiště funguje a data přežijí zavření appky.
//
//  CO SE VĚDOMĚ NEDĚLÁ
//  Service worker se na vlastním schématu nezaregistruje, protože WebKit ho
//  pouští jen na https a na localhost. Nevadí to: soubor je přibalený
//  v aplikaci, takže offline funguje bez něj. Registrace tiše selže a appka
//  jede dál, ověřeno tím, že si ji sama obaluje do catch.

import SwiftUI
import WebKit

@main
struct QuantXApp: App {
  var body: some Scene {
    WindowGroup {
      Obal()
        .ignoresSafeArea()
        .preferredColorScheme(nil)
    }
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

struct Obal: UIViewRepresentable {

  // Obsluha schématu si musí někde držet silný odkaz. Kdyby se předala
  // rovnou do konfigurace a nikdo si ji nedržel, uvolní se, a WebKit pak
  // při prvním požadavku spadne na zavolání do prázdna. Drží ji Coordinator,
  // který žije stejně dlouho jako pohled.
  final class Coordinator {
    let zdroj = Zdroj()
  }

  func makeCoordinator() -> Coordinator { Coordinator() }

  func makeUIView(context: Context) -> WKWebView {
    let nastaveni = WKWebViewConfiguration()
    nastaveni.setURLSchemeHandler(context.coordinator.zdroj, forURLScheme: "quantx")
    nastaveni.websiteDataStore = .default()
    nastaveni.allowsInlineMediaPlayback = true
    nastaveni.mediaTypesRequiringUserActionForPlayback = []

    // Appka si zvuk pouští sama a nemá vlastní přehrávač, takže tady
    // stačí, aby se nespouštěl na celou obrazovku.
    nastaveni.defaultWebpagePreferences.allowsContentJavaScript = true

    let web = WKWebView(frame: .zero, configuration: nastaveni)
    web.isOpaque = false
    web.backgroundColor = .clear
    web.scrollView.backgroundColor = .clear

    // Přístroj se netahá za okraje. Rolování řeší stránka sama a odpružení
    // na konci by u ryté desky vypadalo jako vada.
    web.scrollView.bounces = false
    web.scrollView.contentInsetAdjustmentBehavior = .never
    web.scrollView.showsVerticalScrollIndicator = false

    // Šipky zpět a vpřed nemá appka kam vést, je jednostránková.
    web.allowsBackForwardNavigationGestures = false

    if let url = URL(string: "quantx://local/index.html") {
      web.load(URLRequest(url: url))
    }
    return web
  }

  func updateUIView(_ web: WKWebView, context: Context) {}
}
