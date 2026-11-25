/* D108b - test-first Web Push sifrovani (RFC 8291/8292) a VAPID.
   Overeni: nezavisle vypocty klicu podle RFC a dekryptovaci zrcadlo. */
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import {
  encryptPushPayload,
  buildVapidJwt,
} from "./push-crypto.mjs";

const subtle = globalThis.crypto.subtle;
const encoder = new TextEncoder();

function b64url(bytes) {
  return Buffer.from(bytes).toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function fromB64url(text) {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(padded, "base64");
}
function concatBytes(...arrays) {
  const total = arrays.reduce((sum, a) => sum + a.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const a of arrays) { out.set(a, offset); offset += a.length; }
  return out;
}
async function importRawPublic(raw) {
  return subtle.importKey("raw", raw, { name: "ECDH", namedCurve: "P-256" }, true, []);
}
async function hkdfExtract(salt, ikm) {
  const key = await subtle.importKey("raw", salt, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await subtle.sign("HMAC", key, ikm));
}
async function hkdfExpand(prk, info, length) {
  const key = await subtle.importKey("raw", prk, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const out = new Uint8Array(length);
  let previous = new Uint8Array(0);
  let offset = 0;
  let counter = 1;
  while (offset < length) {
    const input = concatBytes(previous, info, new Uint8Array([counter]));
    previous = new Uint8Array(await subtle.sign("HMAC", key, input));
    out.set(previous.slice(0, Math.min(32, length - offset)), offset);
    offset += Math.min(32, length - offset);
    counter += 1;
  }
  return out;
}

async function generateUaKeypair() {
  const pair = await subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  const raw = new Uint8Array(await subtle.exportKey("raw", pair.publicKey));
  const secret = crypto.getRandomValues(new Uint8Array(16));
  return { pair, raw, secret };
}

/* Nezavisly rechain RFC 8291: ze znameho receiver inputu spocita CEK+nonce
   a overi, ze sifra z implementace se da cele dekriptovat. */
async function decryptMirror(ciphertext, salt, serverPublicRaw, ua, uaSecretBytes) {
  const serverKey = await importRawPublic(serverPublicRaw);
  const bits = await subtle.deriveBits({ name: "ECDH", public: serverKey }, ua.pair.privateKey, 256);
  const authSecret = uaSecretBytes;
  /* RFC 8291 key derivation chain, recomputed independently. */
  const keyInfo = concatBytes(encoder.encode("WebPush: info\0"), ua.raw, serverPublicRaw);
  const prkKey = await hkdfExtract(authSecret, new Uint8Array(bits));
  const ikm = await hkdfExpand(prkKey, keyInfo, 32);
  const prk = await hkdfExtract(salt, ikm);
  const cek = await hkdfExpand(prk, encoder.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdfExpand(prk, encoder.encode("Content-Encoding: nonce\0"), 12);
  const body = ciphertext.slice(86 + salt.length - salt.length); /* header layout checked separately */
  const record = ciphertext.slice(86);
  const key = await subtle.importKey("raw", cek, { name: "AES-GCM" }, false, ["decrypt"]);
  const padded = await subtle.decrypt({ name: "AES-GCM", iv: nonce }, key, record);
  return new Uint8Array(padded);
}

test("encryptPushPayload round-trips through independent RFC 8291 mirror", async () => {
  const ua = await generateUaKeypair();
  const payload = JSON.stringify({ title: "Hi", body: "There" });
  const result = await encryptPushPayload({
    payload,
    uaPublicKey: b64url(ua.raw),
    uaAuthSecret: b64url(ua.secret),
  });
  assert.ok(result.salt.length === 16, "salt is 16 bytes");
  assert.ok(result.serverPublicKey.length === 65, "server public key uncompressed P-256");
  /* aes128gcm content coding header: salt(16) + rs(4 big endian) + idlen(1) + keyid(65) */
  assert.equal(result.body.length, 16 + 4 + 1 + 65 + result.ciphertextLength);
  assert.deepEqual([...result.body.slice(0, 16)], [...result.salt]);
  const rs = ((result.body[16] << 24) | (result.body[17] << 16) | (result.body[18] << 8) | result.body[19]) >>> 0;
  assert.equal(rs, 4096, "record size rs = 4096");
  assert.equal(result.body[20], 65, "keyid length");
  const decrypted = await decryptMirror(result.body, result.salt, result.serverPublicKey, ua, ua.secret);
  /* RFC 8291 padding: jeden byte 0x02 oddeluje plaintext; pred nim same nuly. */
  const delim = decrypted.lastIndexOf(2);
  assert.ok(delim >= 0, "padding delimiter present");
  assert.ok(decrypted.slice(0, delim).every((b) => b === 0), "padding is zero-filled");
  assert.equal(Buffer.from(decrypted.slice(delim + 1)).toString("utf8"), payload);
});

test("buildVapidJwt signs valid ES256 jwt verifiable with public key", async () => {
  const pair = await subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const jwk = await subtle.exportKey("jwk", pair.privateKey);
  const jwt = await buildVapidJwt({
    audience: "https://push.example.test",
    subject: "mailto:dev@example.test",
    privateKeyJwk: jwk,
    expiresInSeconds: 3600,
  });
  const [header, payload, signature] = jwt.split(".");
  assert.deepEqual(JSON.parse(fromB64url(header).toString()), { typ: "JWT", alg: "ES256" });
  const claims = JSON.parse(fromB64url(payload).toString());
  assert.equal(claims.aud, "https://push.example.test");
  assert.equal(claims.sub, "mailto:dev@example.test");
  assert.ok(claims.exp > Math.floor(Date.now() / 1000), "exp in future");
  const data = encoder.encode(`${header}.${payload}`);
  const valid = await subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    pair.publicKey,
    fromB64url(signature),
    data
  );
  assert.equal(valid, true, "signature verifies");
});
