# Lovec-hunt: vypnutá legacy Edge Function

Zdroj této funkce vždy vrací HTTP 410:

```json
{"disabled":true,"code":"LEGACY_HUNT_DISABLED"}
```

Funkce nečte credentials, tělo požadavku ani konfiguraci modelu.
Nevolá Serper, model, databázi ani jinou síť. Nemá aktivační proměnnou
ani fallback. Stejná odpověď platí pro všechny HTTP metody.

Původní alternativní sběr a OpenRouter posudek byly odstraněny.
Nenahrazuje je druhý Nemotron runtime. Jediná podporovaná cesta je
samostatně řízený Hunter s pevným modelem; jeho provozní a autorizační
brány se tímto souborem nemění. Funkce nevrací prázdný návrh jako
zdánlivě úspěšný sběr. Volající musí HTTP 410 považovat za vypnutou cestu.

## Zdroj není důkaz nasazení

Tato změna je pouze source-disabled. Nebyl proveden deploy, změna secrets,
cronů ani zásah do vzdálené Edge Function. Její nasazená verze a plánované
volání zůstávají neověřené. Staré nasazení může stále obsahovat původní
placené volání. Ověření a případné vypnutí vzdálené verze vyžaduje zvláštní
provozní krok; lokální zelený test to nedokazuje.

## Ověření bez sítě a credentials

Z kořene repozitáře:

```sh
deno test supabase/functions/lovec-hunt/nasucho_test.ts
deno check supabase/functions/lovec-hunt/index.ts
deno lint supabase/functions/lovec-hunt/index.ts supabase/functions/lovec-hunt/nasucho_test.ts
node --test zpravy/opener-nasucho.js
```

Deno test nemá žádná allow oprávnění. Zachytí registraci HTTP handleru
bez otevření portu. Mock prostředí nabízí pouze falešný klíč a přepsaný
model, mock fetch nikdy neotevře síť. Import i GET, POST, OPTIONS a DELETE
musí přečíst nula proměnných a provést nula síťových volání. Tělo POST
nesmí být čtené ani při podstrčeném enabled/model. Zdrojový test Node
hlídá vypnutý legacy generátor a zachování validatoru pro Hunter.
