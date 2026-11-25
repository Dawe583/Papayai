/* D108b - Web Push payload sifrovani (RFC 8291 aes128gcm) a VAPID JWT (RFC 8292).
   Runtime-agnostic pres globalThis.crypto.subtle: bezi v Node i v Deno.
   Zadne vymyslene hodnoty, kazdy byte info retezcu odpovida RFC. */

const encoder = new TextEncoder();

function b64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  const base64 = typeof btoa === "function" ? btoa(binary) : globalThis.Buffer.from(binary, "binary").toString("base64");
  return base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(text) {
  const base64 = String(text).replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  let binary;
  if (typeof atob === "function") {
    binary = atob(padded);
  } else {
    binary = globalThis.Buffer.from(padded, "base64").toString("binary");
  }
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) { out.set(a, offset); offset += a.length; }
  return out;
}

const subtle = () => globalThis.crypto.subtle;

async function hkdfExtract(salt, ikm) {
  const key = await subtle().importKey("raw", salt, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await subtle().sign("HMAC", key, ikm));
}

async function hkdfExpand(prk, info, length) {
  const key = await subtle().importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const out = new Uint8Array(length);
  let previous = new Uint8Array(0);
  let offset = 0;
  let counter = 1;
  while (offset < length) {
    const input = concatBytes(previous, info, new Uint8Array([counter]));
    previous = new Uint8Array(await subtle().sign("HMAC", key, input));
    out.set(previous.slice(0, Math.min(32, length - offset)), offset);
    offset += Math.min(32, length - offset);
    counter += 1;
  }
  return out;
}

/* RFC 8291 + RFC 8188 aes128gcm content coding. Payload se zabaluje do
   jednoho zaznamu: plaintext padding predchazi delimiter 0x02. */
export async function encryptPushPayload({ payload, uaPublicKey, uaAuthSecret, recordSize = 4096 }) {
  const subtleApi = subtle();
  const uaPublicBytes = fromB64url(uaPublicKey);
  const authSecret = fromB64url(uaAuthSecret);
  if (uaPublicBytes.length !== 65) throw new Error("ua public key must be uncompressed P-256 (65 bytes)");
  if (authSecret.length !== 16) throw new Error("ua auth secret must be 16 bytes");

  /* Server ephemeral keypair pro ECDH. */
  const serverPair = await subtleApi.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const serverPublicRaw = new Uint8Array(await subtleApi.exportKey("raw", serverPair.publicKey));

  /* ECDH shared secret. */
  const uaKey = await subtleApi.importKey("raw", uaPublicBytes, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await subtleApi.deriveBits({ name: "ECDH", public: uaKey }, serverPair.privateKey, 256));

  /* RFC 8291 chain: ecdh_secret + auth_secret -> ikm pres key_info, pak HKDF salt->cek+nonce. */
  const keyInfo = concatBytes(encoder.encode("WebPush: info\0"), uaPublicBytes, serverPublicRaw);
  const prkKey = await hkdfExtract(authSecret, shared);
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);

  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(prk, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(prk, encoder.encode("Content-Encoding: nonce\0"), 12);

  /* Padding: libovolny pocet nulovych bytu, pak delimiter 0x02, pak plaintext. */
  const plainBytes = encoder.encode(String(payload));
  const padded = concatBytes(new Uint8Array([2]), plainBytes);

  const aesKey = await subtleApi.importKey("raw", cek, { name: "AES-GCM" }, false, ["encrypt"]);
  const ciphertext = new Uint8Array(await subtleApi.encrypt({ name: "AES-GCM", iv: nonce }, aesKey, padded));

  /* aes128gcm header: salt(16) + rs(4 BE) + idlen(1) + keyid(uncompressed server key). */
  const header = new Uint8Array(16 + 4 + 1 + 65);
  header.set(salt, 0);
  header[16] = (recordSize >>> 24) & 0xff;
  header[17] = (recordSize >>> 16) & 0xff;
  header[18] = (recordSize >>> 8) & 0xff;
  header[19] = recordSize & 0xff;
  header[20] = 65;
  header.set(serverPublicRaw, 21);

  const body = concatBytes(header, ciphertext);
  return {
    body,
    salt,
    serverPublicKey: serverPublicRaw,
    ciphertextLength: ciphertext.length,
  };
}

/* VAPID JWT: ES256, aud = push service origin, exp, sub = mailto kontakt.
   Vstupem je JWK privatniho klice, vystupem compact serialization. */
export async function buildVapidJwt({ audience, subject, privateKeyJwk, expiresInSeconds = 3600, now = null }) {
  if (!privateKeyJwk || typeof privateKeyJwk !== "object") throw new Error("vapid private key jwk required");
  if (typeof audience !== "string" || !/^https?:\/\//.test(audience)) throw new Error("audience must be an origin url");
  if (typeof subject !== "string" || !subject) throw new Error("subject required");
  const subtleApi = subtle();
  const key = await subtleApi.importKey(
    "jwk",
    privateKeyJwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["sign"]
  );
  const header = b64url(encoder.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const nowSeconds = now instanceof Date && Number.isFinite(now.getTime())
    ? Math.floor(now.getTime() / 1000)
    : Math.floor(Date.now() / 1000);
  const claims = b64url(encoder.encode(JSON.stringify({
    aud: audience,
    exp: nowSeconds + expiresInSeconds,
    sub: subject,
  })));
  const data = encoder.encode(`${header}.${claims}`);
  const signature = new Uint8Array(await subtleApi.sign({ name: "ECDSA", hash: "SHA-256" }, key, data));
  return `${header}.${claims}.${b64url(signature)}`;
}
