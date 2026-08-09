# Pojmenování sekcí

Zadavatel: názvy sekcí mají být srozumitelné, klidně anglické, a "Kasa" je
špatně. Tenhle dokument je závazná mapa. Platí pro viditelné popisky, ne pro
vnitřní identifikátory.

## Zásada

**Mění se jen to, co je vidět.** Vnitřní jména pohledů (`data-go="kasa"`),
jména souborů (`09-kasa.html`), funkce v `data.js` a složka `lovec/` zůstávají,
jak jsou. Přejmenovat displej je bezpečné, přejmenovat identifikátory znamená
riskovat rozbití odkazů a historie bez užitku pro uživatele.

Texty vět zůstávají české. Anglický je jen název sekce, což je v českých
technických nástrojích běžná kombinace. Název sekce se píše stejně v liště,
v nabídce, v mikropopisku obrazovky i v galerii.

## Mapa

| Dnes | Nově | Proč |
| --- | --- | --- |
| Panel | **Panel** | funguje v obou jazycích, je to deska přístroje |
| Zakázky | **Projects** | standardní pojem, kterému rozumí i klient |
| Výhled | **Runway** | hlavní číslo obrazovky je runway, tak ať se tak jmenuje |
| Kasa | **Cash** | krátké, přesné, žádná pokladna z večerky |
| Zápis | **Capture** | gesto rychlého sběru, přesnější než zápis |
| Nezařazené | **Inbox** | zavedený pojem přesně pro tuhle hromádku |
| Klienti | **Clients** | |
| Nabídky | **Proposals** | nabídka ve smyslu dokumentu s cenou |
| Sliby | **Promises** | drží osobitost, v angličtině je to stejně doslovné |
| Termíny | **Deadlines** | regulatorní termíny s datem |
| Výkaz | **Timesheet** | |
| Revize | **Audit** | David audity prodává, symetrie se hodí |
| Hledání | **Search** | |
| Nastavení | **Settings** | |
| nová sekce | **Radar** | nálezy Lovce zvenku, kruhový přístroj sedí k metafoře |
| nová sekce | **Outreach** | návrhy oslovení z nálezu nebo z klienta |

Appka se dál jmenuje **Etalon**. Složka `lovec/` a jména skriptů v ní
zůstávají česky, jsou vnitřní.

## Kontroly při přejmenování

1. Popisky v liště (`.slot .nm`) se nesmí zalomit ani přetéct. PROJECTS má
   osm znaků, ověřit přes `dev.js`. Kdyby se nevešel, náhrada je "Jobs",
   a musí se to zapsat sem.
2. Název sekce se skloňuje jen tam, kde to čeština unese ("v Inboxu"), jinak
   přeformulovat větu, ne komolit slovo.
3. Galerie (`build.py`, `POPISKY` a `SEKCE`) používá stejná jména.
4. Dokumentace používá nové názvy, u první zmínky s českým vysvětlením.
