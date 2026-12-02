import test from "node:test";
import assert from "node:assert/strict";
import { attachmentPreviewKind, canInlinePreview, isPreviewableAttachment } from "./attachments.js";

test("image mime -> image kind", () => {
  assert.equal(attachmentPreviewKind({ mime: "image/png", name: "receipt.png" }), "image");
  assert.equal(attachmentPreviewKind({ mime: "image/jpeg", name: "scan.jpg" }), "image");
  /* Pripona jako fallback, kdyz mime chybi. */
  assert.equal(attachmentPreviewKind({ mime: "", name: "photo.webp" }), "image");
});

test("application/pdf -> pdf kind", () => {
  assert.equal(attachmentPreviewKind({ mime: "application/pdf", name: "invoice.pdf" }), "pdf");
  /* item.type jako fallback pole (externi zaznamy). */
  assert.equal(attachmentPreviewKind({ type: "application/pdf", name: "doc.bin" }), "pdf");
  assert.equal(attachmentPreviewKind({ mime: "", name: "faktura.pdf" }), "pdf");
});

test("text/plain a .txt/.md -> text kind", () => {
  assert.equal(attachmentPreviewKind({ mime: "text/plain", name: "notes.txt" }), "text");
  assert.equal(attachmentPreviewKind({ mime: "text/plain; charset=utf-8", name: "n.txt" }), "text");
  assert.equal(attachmentPreviewKind({ mime: "", name: "poznamky.md" }), "text");
  /* octet-stream s textovou priponou je stale text (nektere systemy hlasi obecne mime). */
  assert.equal(attachmentPreviewKind({ mime: "application/octet-stream", name: "log.txt" }), "text");
});

test("unknown mime -> other fallback", () => {
  assert.equal(attachmentPreviewKind({ mime: "application/zip", name: "archive.zip" }), "other");
  assert.equal(attachmentPreviewKind({ mime: "application/json", name: "data.json" }), "other");
  assert.equal(attachmentPreviewKind(null), "other");
  assert.equal(attachmentPreviewKind({}), "other");
  assert.equal(attachmentPreviewKind({ mime: "", name: "noext" }), "other");
});

test("isPreviewableAttachment odpovida kindu", () => {
  assert.equal(isPreviewableAttachment({ mime: "image/png", name: "a.png" }), true);
  assert.equal(isPreviewableAttachment({ mime: "text/plain", name: "a.txt" }), true);
  assert.equal(isPreviewableAttachment({ mime: "application/zip", name: "a.zip" }), false);
});

test("canInlinePreview: image s blobem/data true, bez false", () => {
  assert.equal(canInlinePreview({ mime: "image/png", name: "r.png", blob: new Blob(["x"]) }), true);
  assert.equal(canInlinePreview({ mime: "image/png", name: "r.png", data: "abc" }), true);
  /* Lazy zaznam bez binarniho obsahu - zadna miniatura, jen ikona. */
  assert.equal(canInlinePreview({ mime: "image/png", name: "r.png" }), false);
});

test("canInlinePreview: neobrazky a neplatne vstupy false", () => {
  assert.equal(canInlinePreview({ mime: "application/pdf", name: "f.pdf", blob: new Blob(["x"]) }), false);
  assert.equal(canInlinePreview(null), false);
  assert.equal(canInlinePreview({}), false);
});
