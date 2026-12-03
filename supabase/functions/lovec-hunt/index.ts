// OPS09: legacy cesta je vypnuta bez aktivační proměnné či náhradního modelu.
// Jde pouze o zdroj; stav dříve nasazené Edge Function se tím neověřuje.
import { legacyDisabledResponse } from './lovec-core.mjs';
Deno.serve(() => legacyDisabledResponse());
