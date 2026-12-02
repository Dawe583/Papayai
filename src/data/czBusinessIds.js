/* Validace ceskych podnikatelskych identifikatoru pro faktury:
   ICO (mod 11), DIC (CZ prefix + ICO nebo FO format) a CZ IBAN (mod 97).
   Zadne blokujici chyby - jde o varovnou vrstvu, protoze ne kazdy klient
   je platce DPH a ICO/DIC muze u nekterych subjektu chybet zcela.
   Zdroje algoritmu: MFCR popis ICO checksumu, ISO 13616 pro IBAN.
   Ciste funkce bez I/O. */

function strip(input) {
  return String(input == null ? "" : input).replace(/\s+/g, "");
}

/* ICO: 8 cislic, vahy 8..2 zleva na prvnich 7 cifer, kontrolni osma:
   zbytek po deleni 11 -> 0 znamena kontrolni 1, 1 znamena 0, jinak 11-zbytek. */
export function validateIco(ico) {
  const normalized = strip(ico);
  if (!/^\d{8}$/.test(normalized)) return { valid: false, normalized };
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += Number(normalized[i]) * (8 - i);
  const r = sum % 11;
  const expected = r === 0 ? 1 : r === 1 ? 0 : 11 - r;
  return { valid: expected === Number(normalized[7]), normalized };
}

/* Vahovany soucet FO DIC: vahy 2..8 na ciferach 1-7, u 10mistneho i 9 na
   osme cifre; kontrolni cislice = soucet mod 11 (platne jen pro zbytek 0-9). */
function foChecksum(digits) {
  const weights = [2, 3, 4, 5, 6, 7, 8];
  let sum = 0;
  for (let i = 0; i < 7; i++) sum += Number(digits[i]) * weights[i];
  if (digits.length === 10) sum += Number(digits[7]) * 9;
  return sum % 11;
}

/* DIC: prefix CZ + 8/9/10 cislic.
   - 8 cislic = ICO, plati ICO checksum.
   - 9 cislic = stary FO format. Kontrolni je devata cifra jako vahovany
     soucet prvnich sedmi mod 11; osma cifra se do souctu nezapocitava
     (zjednoduseni - skutecna evidence starych DIČ zahrnuje rozsahy dle
     treti cifry, ktere nelze overit bez registru, proto jen checksum).
   - 10 cislic = FO DIC rodneho typu; vahy 2..8 na 1-7 a 9 na osmou,
     kontrolni desata = soucet mod 11.
   Zjednoduseni: zbytek 10 po mod 11 nema kontrolni cislici, takove DIC
   vyhlasime za neplatne - v praxi se neprideluje. */
export function validateDic(dic) {
  const normalized = strip(dic).toUpperCase();
  const m = /^CZ(\d{8,10})$/.exec(normalized);
  if (!m) return { valid: false, normalized };
  const digits = m[1];
  if (digits.length === 8) return { valid: validateIco(digits).valid, normalized };
  const r = foChecksum(digits);
  if (r > 9) return { valid: false, normalized };
  const checkPos = digits.length - 1;
  return { valid: Number(digits[checkPos]) === r, normalized };
}

/* CZ IBAN: CZ + 22 cislic, ISO 13616 mod 97 = 1. Rearrangement: prvnich 8
   znaku (CZ + kontrolni cislice) se presune na konec, C->12 Z->35, zbytek mod 97.
   Pro velke cislo se pocita prubezne modulo, abychom se vesla do double. */
export function validateIbanCz(iban) {
  const normalized = strip(iban).toUpperCase();
  if (!/^CZ\d{22}$/.test(normalized)) return { valid: false, normalized };
  const rearranged = normalized.slice(4) + normalized.slice(0, 4);
  let remainder = 0;
  for (const ch of rearranged) {
    const code = ch >= "A" && ch <= "Z" ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of code) remainder = (remainder * 10 + Number(d)) % 97;
  }
  return { valid: remainder === 1, normalized };
}
