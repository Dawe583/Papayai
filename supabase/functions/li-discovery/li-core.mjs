/* D110 C2 - ciste pomocne funkce li-discovery edge fn. Bez IO na sit/db,
   runtime-agnostic (Node i Deno) - sdilene index.ts a node:test kontraktem
   (stejny pattern jako digest-core a fio-core). */

/* Fixed-length digest comparison - tajemstvi se nesrovnavat string equality,
   ta prozrazuje delku i prefix pres timing. SHA-256 digesti jsou vzdy stejne
   dlouhe, takze XOR loop je konstantni vzhledem k obsahu. */
export async function sameSecret(a, b) {
  if (!a || !b) return false;
  const digest = async (s) =>
    new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let different = 0;
  for (let i = 0; i < x.length; i++) different |= x[i] ^ y[i];
  return different === 0;
}

export const BODY_LIMIT_BYTES = 16384;

/* Cteni JSON body s cap 16 KB a timeoutem. Chyby: 'large' (prekroceny limit),
   'json' (neni objekt / neparsovatelne), 'timeout' (body se necte).
   Prazdne body je validni objekt {}. */
export async function readBody(request) {
  if (Number(request.headers.get("content-length")) > BODY_LIMIT_BYTES) throw new Error("large");
  const reader = request.body?.getReader();
  if (!reader) return {};
  let timer;
  try {
    const read = async () => {
      const chunks = [];
      let size = 0;
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > BODY_LIMIT_BYTES) throw new Error("large");
        chunks.push(part.value);
      }
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      const body = size ? JSON.parse(new TextDecoder().decode(bytes)) : {};
      if (!body || Array.isArray(body) || typeof body !== "object") throw new Error("json");
      return body;
    };
    return await Promise.race([
      read(),
      new Promise((_resolve, reject) => {
        timer = setTimeout(() => reject(new Error("timeout")), 5000);
      }),
    ]);
  } finally {
    clearTimeout(timer);
    await reader.cancel().catch(() => {});
  }
}
