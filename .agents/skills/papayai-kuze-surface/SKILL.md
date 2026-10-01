---
name: papayai-kuze-surface
description: Use only when explicitly editing the legacy Surface material in Papayai. The active default is neumorphism; consult D12 and apple-hig for current skins.
---

# Kůže Surface

Zdroj pravdy je `docs/material.md`. Tenhle skill je jeho zkratka.

## Aktualni stav vzhledu

D12 v `docs/rebuild/decisions.md` urcuje neumorfismus jako vychozi kuzi a
Liquid Glass jako volitelnou druhou vrstvu pro ovladani a navigaci. Tento
skill plati pouze pro legacy Surface pravidla, ne pro obecne zmeny vzhledu.
`body:is(.skin-den,.skin-noc)` dnes znamena neumorfni zaklad a `app.js` ho vzdy
stara ulozena hodnota `plochy:false` se kvuli kompatibilite ponecha, ale
nesmi kuzi vypnout. Pro Liquid Glass pouzij `apple-hig` a `liquid-vrstva.css`.

## Pět stupňů hmoty

| Stupeň | Token | Co to je | Co na něm leží |
| --- | --- | --- | --- |
| ZEM | `--sk-zem` | podklad obrazovky | všechno ostatní |
| PLÁT | `--sk-plocha`, vrh `--sk-1` | deska s obsahem | list, studna, klávesa |
| LIST | `--sk-list`, bez vrhu | lehká plocha NA plátu | text, řádky |
| STUDNA | `--sk-studna`, vrh `--sk-v` | okno zapuštěné DO plátu | graf, dráha, pole |
| KLÁVESA | `--sk-klavesa`, vrh `--sk-2` | to, co se dá zmáčknout | nápis, ikona |

**Plocha v ploše se ruší.** Plát na plátu není hlubší plát, je to jeden
rozbitý. Uvnitř plátu se odlišuje LISTEM nebo STUDNOU.

**Studna se kreslí jen v plátu, nikdy na zemi.** Jas země je 0,714
a vršek studny 0,656, tedy na zemi drží studna 1,08:1 a oko ji nenajde.

Pomocné třídy `.sk-plat`, `.sk-list`, `.sk-studna`, `.sk-klavesa` jsou
v `preview/etalon.css` pro dráhy bez vlastní rodiny.

## Stín

1. Píše se VÝHRADNĚ tokenem, nikdy v bodech. Recepty mimo žebřík počítá
   `preview/elevace.js`, strop je 2 (`STROP_MIMO_SKEU`), a rohatka smí
   klesat, ne růst.
2. Každé pravidlo kůže začíná `body:is(.skin-den,.skin-noc)` a každý stín nese
   `!important`. `preview/pohyb.css` má
   `body:is(.skin-den,.skin-noc) *, body:is(.skin-den,.skin-noc) *::before,
   body:is(.skin-den,.skin-noc) *::after { box-shadow: none
   !important; text-shadow: none !important }`, takže bez `!important`
   stín vůbec nevznikne a pozná se to jen snímkem.
3. Jeden zdroj světla, vlevo nahoře, pod 145 stupni. Všechny výplně
   jsou `linear-gradient(145deg, ...)`.
4. Stín se nepřechází. Změna stupně je skoková.

## Rohy

V Surface platí vlastní rádiusy: `--r-s` 12px, `--r-m` 18px, `--r-l`
26px, `--r-sklo` 30px (sklo si drží 8, 12, 16, 24). Důvod je měřený:
obloukem o poloměru r prochází světlo pod 145 stupni po délce r krát pí
lomeno dvěma, tedy 12,6 bodu při r 8 a 40,8 bodu při r 26; na dvanácti
bodech je hrana vidět jako lom, na čtyřiceti se roh stane plochou.
Soustředné rádiusy se počítají z týchž tokenů: vnitřní kus je vnější
mínus odsazení.

## Písmo na plastu

Text je třetí vrstva hmoty. Na ovládacích rolích je nápis rytý
(`--sk-ryt-barva`), velké číslo lisované (`--sk-lis`), směr je zase
145 stupňů, tedy `1px 1px`, ne `0 1px`. Rytina je opak tuše: pod tmavou
tuší světlá, pod světlou tmavá. Na běžné sazbě v odstavci NE, odstavec
není ovládací prvek. Kontrastu se rytina nedotýká, stín leží pod
písmenem.

## Telefon rovná se stůl

`node preview/stul.js` měří nula rozdílů povrchu mezi 402 a 1440. Kdo
kreslí jen pro jednu šířku, rozbije shodu.
