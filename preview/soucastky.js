/* Chování součástek. Ne vzhled, ten drží knihovna.css, ale to, co
   součástka DĚLÁ: past na zaostření v dialogu, vrstva, která se zavírá
   klávesou Escape a ťuknutím vedle, putovní tabindex ve skupině, hledání
   psaním v nabídce a sdílené zpoždění skupiny nápověd.

   Přepis chování z Radix UI a receptů z shadcn/ui do vanilla. Kód se
   nepřebírá, přebírá se chování: obojí je React a Papayai je jeden
   soubor bez Reactu, viz docs/20-upgrade.md, oddíl 2.

   Plní agent B1 ve vlně 1. Prázdný soubor je dovolený stav. */
