# Prime Agent v Hunteru: historicky zaznam

Tento dokument je prekonany. Prime Agent ani OpenRouter nejsou soucasti
aktualniho Hunter runtime a tenhle soubor neni provozni navod.

Aktualni architekturu, datovy tok, bezpecnostni hranice a pravdivy stav drzi
`hunter/README.md`. Strucne:

- `hunter/mozek.js` vola primo NVIDIA HTTP API,
- jediny nakonfigurovany model je presne
  `deepseek-ai/deepseek-v4-flash-0731`,
- neni povolen fallback na jiny model nebo poskytovatele,
- kanonicke nalezy se publikuji do Supabase `li_leads.data.hunter`, ne do
  statickeho souboru v koreni repozitare,
- GitHub Actions Hunter workflow byl odstranen a neni produkcni planovac,
- systemd runtime pro Raspberry Pi je pripraveny v repozitari, ale nebyl
  nasazen ani spusten.

## Externi blokator modelu

Zivy worker pozadavek vratil 21. zari 2026 HTTP 410 Gone. NVIDIA ukoncila
model `deepseek-ai/deepseek-v4-flash-0731` v
`2026-09-21T08:00:00Z`. Konfigurace zustava podle zadani beze zmeny a bez
fallbacku, takze dnes nelze tvrdit, ze modelove kroky umeji zive dobehnout.
Repozitarova konfigurace a zkousky nasucho nedokladaji dostupnost
poskytovatele.

## Co z historie neprebirat

Neprebirat stare navody pro:

- instalaci nebo prihlaseni Prime Agenta,
- `PRIME_PROVIDER`, `PRIME_MODEL`, mapy modelu nebo OpenRouter klice,
- planovani Hunteru pres GitHub Actions,
- commitovani nebo verejne servirovani `nalezy.json`,
- tvrzeni o provozu 24/7.

Volitelny diagnosticky rezim `HUNTER_MOZEK=soubor` je pouze rucni souborova
predavka popsana v `hunter/ODPOVIDAC.md`. Neni to Prime Agent runtime ani
produkce.
