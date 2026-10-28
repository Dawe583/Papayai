// Náhrada balíčku uuid pro examples/Tables/Table.
//
// Table potřebuje jen stabilní klíč řádku. crypto.getRandomValues je dostupné
// i mimo secure context, takže shim nespadne ani při otevření přes file:.
export function v4() {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export default { v4 };
