export function vytvorRuntime(Etalon) {
  if (!Etalon?.data || !Etalon?.ucet || !Etalon?.sklad) {
    throw new Error("Papayai data, account, and sync APIs must load before React");
  }

  const posluchaci = new Set();
  let snimek;
  let pripojeni;
  let odhlasData;
  let odhlasUcet;
  let casovac;

  function ctiSynchronizaci() {
    const stav = Etalon.sklad.stav();
    const fronta = Number(stav.fronta);
    return Object.freeze({
      vazany: Boolean(stav.vazany),
      fronta: Number.isFinite(fronta) ? fronta : 0,
      kdy: typeof stav.kdy === "string" ? stav.kdy : "",
      bezi: Boolean(stav.bezi),
    });
  }

  function ctiStav() {
    const uzivatel = Etalon.ucet.kdo();
    return Object.freeze({
      data: Etalon.data.db,
      pripraveno: Boolean(Etalon.data.usazeno()),
      ucet: Object.freeze({
        prihlasen: Boolean(Etalon.ucet.mam()),
        uzivatel: Object.freeze({
          mail: typeof uzivatel.mail === "string" ? uzivatel.mail : "",
          uid: typeof uzivatel.uid === "string" ? uzivatel.uid : "",
          kdy: typeof uzivatel.kdy === "string" ? uzivatel.kdy : "",
        }),
      }),
      synchronizace: ctiSynchronizaci(),
    });
  }

  function oznam() {
    snimek = ctiStav();
    for (const posluchac of [...posluchaci]) posluchac();
  }

  function zkontrolujSynchronizaci() {
    const sync = ctiSynchronizaci();
    const stara = snimek.synchronizace;
    if (sync.vazany === stara.vazany && sync.fronta === stara.fronta &&
        sync.kdy === stara.kdy && sync.bezi === stara.bezi) return;
    snimek = Object.freeze({ ...snimek, synchronizace: sync });
    for (const posluchac of [...posluchaci]) posluchac();
  }

  function zastavOdbery() {
    if (odhlasData) odhlasData();
    if (odhlasUcet) odhlasUcet();
    odhlasData = null;
    odhlasUcet = null;
    if (casovac) clearInterval(casovac);
    casovac = null;
  }

  function odber(posluchac) {
    if (typeof posluchac !== "function") throw new TypeError("subscriber must be a function");
    const prvni = posluchaci.size === 0;
    posluchaci.add(posluchac);
    if (prvni) {
      snimek = ctiStav();
      try {
        odhlasData = Etalon.data.pri(oznam);
        odhlasUcet = Etalon.ucet.priRelaci(oznam);
        if (typeof odhlasData !== "function" || typeof odhlasUcet !== "function") {
          throw new Error("Papayai listeners must return unsubscribe functions");
        }
        casovac = setInterval(zkontrolujSynchronizaci, 1000);
      } catch (chyba) {
        posluchaci.delete(posluchac);
        zastavOdbery();
        throw chyba;
      }
    }
    let aktivni = true;
    return () => {
      if (!aktivni) return;
      aktivni = false;
      posluchaci.delete(posluchac);
      if (posluchaci.size === 0) zastavOdbery();
    };
  }

  function spust() {
    if (pripojeni) return pripojeni;
    pripojeni = new Promise((vyres, odmitni) => {
      try {
        Etalon.data.pripoj(() => {
          oznam();
          if (!Etalon.ucet.mam()) {
            vyres("ticho");
            return;
          }
          Promise.resolve().then(() => Etalon.ucet.obnov()).then(
            vysledek => { oznam(); vyres(vysledek); },
            chyba => { oznam(); odmitni(chyba); },
          );
        });
      } catch (chyba) {
        odmitni(chyba);
      }
    });
    return pripojeni;
  }

  if (typeof Etalon.gh?.pripojRelaci === "function") Etalon.gh.pripojRelaci();
  snimek = ctiStav();

  return Object.freeze({
    cti: () => snimek,
    odber,
    spust,
  });
}
