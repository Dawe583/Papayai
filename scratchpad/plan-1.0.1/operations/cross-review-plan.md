# Cross-review hlavniho planu: runtime a native

Stav: review aktualniho tasks/plan.md. Zadny app kod, build, SSH, env, DB nebo deploy. Nove uzivatelske opravneni k implementaci/main push nahrazuje obecne cekani na souhlas, nikoli verifikaci production prerequisites.

## Blockers a konkretni opravy

1. **P0 host blast radius, plan10.1/8 a vlna5:** povinny restart hostu a rizeny dependency outage na sdilenem Pi je v konfliktu s nedotknutelnosti ScalpFX/jinych sluzeb. Jako default testovat restart pouze Papayai service a izolovany simulated outage. Host reboot pouze v samostatnem celohostitelskem maintenance okne po potvrzeni vlastnika vsech dotcenych sluzeb. Neprovadet host firewall/DNS zmeny kvuli testu. Dolozit boot semantics testem jednotek; skutecny reboot muze zustat explicitne neovereny.
2. **P0 runtime vs tenant sequencing,10.1/4 a4.4/5:** samotna RPC0022 neni dostatecna readiness po tenantizaci. Canary musi zaviset na aplikovane a overene workspace migraci, pevnem runtime workspace, grants a CAS/opt-out kontraktu nove RPC. Pokud ma canary bezet drive v legacy workspace, vyzaduje explicitni legacy-only etapovy kontrakt a zakaz verejne registrace. Doplneni klicu samo neodblokuje write.
3. **P0 rollback text13.3:** zmena authorization env na0 neni revokace beziciho procesu. Presne poradi: zastavit/vypnout Papayai timery, zastavit services bounded cancel + overit child process/cgroup prazdno, pak ulozit auth0. Pri akutnim credential incidentu owner revokuje credential. Pouhe cekani na ukonceni90min jobu pri neopravnenem zapisu neni bezpecny rollback.
4. **P1 installer guard:** existujici install.sh kontroluje jen ActiveState, ne UnitFileState a zive procesy. Inactive ale enabled timer muze mezi checkem a copy nastartovat; failed unit sama nedoklada prazdnou cgroup. Runtime instalacni balicek musi overit vsechny4units fail-closed, nespoustet/zastavovat je samovolne, odmitnout enabled/transitional/unknown stav a neskoncit s castecne vymenenym stromem. Staging+atomic promotion po validaci, bez prohozeni env. Samostatny deployment lock neresi start timeru, proto je nutny prokazany stavdisabled. Nove guard testy rozsirujici32 stavajicich, nikoli jejich odstraneni.
5. **P1 nativni scope11.1:** rychle zachyceni pres systemove sdileni muze znamenat inbound Share Extension. Dnesni wrapper ma outbound export/share sheet a shortcuty. Neslibovat extension jako existujici funkci; pro1.0.1 nejmensi rozsah je spolehlivy Capture shortcut + outbound export. Pokud user opravdu chce inbound share, explicitni task/entitlements/AppGroup/privacy/testy, ne tichy drobny bridge patch.
6. **P1 release formulace14 vsD4:** konecny checkbox App Store a72h nemusi blokovat bezpecny web bugfix, ale nesmi se odskrtnout jako splnene. Uvest kanalovy status web/native/runtime a souhrn done pouze pri vsech zadanych kanalech. Chybejici Xcode/signing/keys/skutecny elapsed cas jsou realne externi blokace i po opravneni vse implementovat.
7. **P1 dokumentacni vykon12.4:** INP je field metrika; synteticky browser umozni interakcni latence, ne zamenu za reprezentativni fieldINP. Ponechat konkretni lab trace + fieldp75 pending, nedelat fullperfpass z jedineho lokalniho runu.
8. **P1 public SEO5.5:** vybrat skutecny existujici publikační kanal pred implementaci producer writeru. Dnes gitcommitseo.json spousti webdeploy, coz neni navrhovana oddelena publikace. Staticky kanal s atomic swap/ETag musi byt dolozen, ne predpokladany. Nezavadi se kvuli tomu neoverena nova sluzba automaticky.

## Prvni TDD balik A: prime/brany.js

Navrzene vlastnictvi operations draha: prime/brany.js + prime/brany-test.js. Root zatim needituje tytez soubory. Nyni pouze navrh, zadna editace.

- Minimalni test seam: export immutable manifest a funkci run/main s injectovanym spawn/fs nebo spustit VM se stub require. Preferovat maly module.exports + require.main guard pred slozitym frameworkem. Zadny novy balicek.
- RED: chybejici povinna brana dnes vraci success. Test manifest existence a missing child musi vratit nenulu a report NOT_RUN/FAIL; dalsi zavisle brany nespoustet. Preflight kompletni manifest pred buildem predejde pulhodine behu pred zjistenim chybejiciho souboru.
- RED: hunter namisto lovec, obe shoda --prisne/--skeu, skeu/regresni/runtime seznam z12.2. Zachovat existujici fikce/elevace, pokud platne; chybejici pravidlo explicitne vyresit, ne potichu smazat.
- Test presne nonzero child exit7 -> runner exit7 a zadny dalsi spawn; signal/nullstatus/spawn ENOENT -> nonzero; unknown gate ->64; prazdny manifest nepass.
- Test env: zdedene vsechny3 ZNOVU se odstrani, ostatni potrebne promenne zůstanou. Runner sam nezapisuje ratchets a nemeni thresholds.
- Test logu: stdout/stderr kompletni a oddelene znackou, velky vystup nezmeni exit; log error neni success. Jeden run ma unikatni logdir. Nepipe do tail.
- Test subset selection: jen explicitne zadane brany ve stabilnim poradi; podminka built artefaktu pro --built je viditelna, subset neni oznacen jako plny releasepass. Nepoustet skutecny build v jednotkovem testu runneru.
- GREEN nejmensi manifest/runner oprava; pak unit testy bez site/build. Skutecne plne brany az integrator nad jedinym stabilnim buildem.

## Prvni TDD balik B: izolovany NodeLTS/runtime

Navrzene vlastnictvi operations draha: hunter/systemd/install.sh, install-nasucho.js, nove runtime-node installer/test, dve Papayai services a dokumentace v operations scratchpadu. Secrets/envfiles a produkce mimo balik. Root prideli jmena novych souboru pred praci; prirozeny minimalni par install-node.sh/install-node-nasucho.js.

- Oddelit instalaci interpreteru od aktivace sluzeb. Preferovat vstupni offline archiv + explicitni pin/checksum (z oficialnich podepsanych SHASUMS), nikoli curl|sh nebo root download neovereneho latest. Nasucho nikdy nestahuje sit.
- RED pred prvnim zapisem: nonroot pro system prefix, jina arch nez linuxarm64, neplatna verze/path, checksum mismatch, nekompatibilni OS/glibc, enabled/active/unknown units, neocekavane symlinky/prefix. Bez existence overeneho artefaktu nic neprepinat.
- Test tar obsahu: absolutni cesty, ../ traversal, symlink/hardlink unik z prefixu, neocekavany root adresar musi byt odmitnuty nebo bezpecne vylouceny. Test pin URL/verze/checksumu jako jednoho kontraktu, ne libovolny shell string.
- Test cesty: pouze izolovany verzovany Papayai prefix a jeho staging, zadny /usr/bin/node, /usr/local/bin/node, globalnpm, cizi systemd units, PATH ostatnich procesu. ExecStart odkazuje explicitne na schvaleny interpreter; child process.execPath zachovan.
- Test atomicity: copy/extract/verify selhani ponecha predchozi runtime a jednotky, zadne partial promotion. Opakovani stejneho overeneho artefaktu idempotentni. Zadne chmod/chown mimo prefix. Existujici env hodnoty zustanou bajtove identicke.
- Test noactivation: zadne start/enable/restart/stop jinych ani vlastnich sluzeb behem instalace. Installer muze daemon-reload pouze po uspesne jednotkove instalaci, oddelit od samotneho node archive staging.
- Test audit/rollback: record version/sha/arch bez secrets; predchozi verze zustava do soak akceptace; navrat jednotek nemeni DB ani credentials. Rollback nepovoluje automaticky zapnout EOLruntime.
- Runtime nasucho s novym interpreterem, pokud je dostupny na izolovanem test hostu. Na Macu nelze linuxarm64 binarku prohlasit za executablepass. Lokalni testy dokazují command contract; skutecny Pi compatibility check zustava samostatna povinna brana.

## Navrh prvniho ownership handoff

Operations: nejdrive pouze runner+unit tests. Paralelni Node installer muze byt druhy maly commit az po runnerGREEN; neni nutne michat zmenu interpreteru s gate manifestem. Root/integrator vlastni build, tasks docs, git a finalrelease. Funkcni draha vlastni auth/sklad/workspaces; bez jejiho podepsaneho kontraktu se nepridava runtimeworkspacewrite. Native zdroje teprve po stabilnim auth kontraktu a toolchain readiness.
