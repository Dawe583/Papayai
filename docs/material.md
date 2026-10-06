# Materiály a vizuální vrstvy Papayai

Aktualizováno 6. října 2026. Aktivní návrh a odkazy na Apple zdroje jsou v
[`docs/design/apple-liquid-glass.md`](design/apple-liquid-glass.md).

Liquid Glass je výchozí pro spodní navigaci a plovoucí ovládací vrstvy.
Datové karty, tabulky, seznamy a formulářová pole zůstávají na plných
standardních plochách. Tmavý vzhled, omezená průhlednost, vyšší kontrast,
omezený pohyb a vynucené barvy mají vlastní systémové fallbacky.

Aktivní implementace je v `preview/apple-liquid.css`; starší materiálové
styly dodávají chování součástek, ale jejich paleta a plošné efekty jsou
přepsané aktivním systémem. Změny prováděj ve zdrojích `preview/` a potom
sestav `python3 preview/build.py`.
