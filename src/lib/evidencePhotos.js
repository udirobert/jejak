// Evidence photos — the registration moment (see docs/life-records.md, phase 1).
//
// A sealed decision receipt can carry photos: the receipt or order
// confirmation, and the thing itself on day one. The photos ride inside the
// canonical record as content hashes, so the existing single anchor covers
// them with zero new transactions — one penny different in the record, one
// pixel different in a photo, and the fingerprint no longer speaks for it.
//
// What this proves, honestly: THESE EXACT PIXELS were committed to at seal
// time and cannot be swapped later without breaking the record. What it never
// proves: that the pixels depict the item truthfully. The strength of the
// record is anti-backdating — you cannot retroactively fabricate a trail
// anchored months ago.
//
// The URL inside an entry is a convenience pointer to a copy, nothing more.
// Verification is always by content hash — fetch the bytes, hash them,
// compare. If the URL rots the evidence is undisplayable but the commitment
// stands; if the bytes at the URL differ, they are simply not the evidence.
//
// Privacy: every photo is re-encoded on-device through a canvas before
// upload, which strips EXIF — location data never leaves the device.

export const PHOTO_KINDS = ["receipt", "firstday"];
const MAX_EDGE = 1600;
const JPEG_QUALITY = 0.85;

// Downscale + re-encode a captured photo to the exact bytes that will be
// uploaded, then hash those bytes — consistency is the whole point: anyone
// who later downloads the stored file must recompute the same hash.
// Browser-only (canvas); the pure helpers below are unit-tested in Deno.
export async function processPhotoFile(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    bitmap = await createImageBitmap(file);
  }
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, width, height);
  if (typeof bitmap.close === "function") bitmap.close();
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("photo re-encode failed"))),
      "image/jpeg",
      JPEG_QUALITY,
    );
  });
  const bytes = await blob.arrayBuffer();
  const sha256 = await sha256HexBytes(bytes);
  return { blob, width, height, sha256, byteLength: bytes.byteLength };
}

export async function sha256HexBytes(buffer) {
  const buf = await crypto.subtle.digest("SHA-256", buffer instanceof ArrayBuffer ? buffer : buffer.buffer);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// The canonical entry shape. `captured` is the processPhotoFile result;
// `url` is where one copy of those exact bytes lives. Only integers and
// strings — nothing locale-shaped, nothing floats.
export function evidencePhotoEntry({ kind, sha256, url, width, height }) {
  return {
    kind,
    sha256: String(sha256),
    url: String(url),
    width: Math.round(width),
    height: Math.round(height),
    mime: "image/jpeg",
  };
}

// Untrusted-input sanitiser for rendering and checking. Accepts only entries
// that carry everything verification needs; drops the rest silently — a
// malformed entry is not evidence, and never a reason to reject the record.
export function photosFromRecord(record) {
  if (!Array.isArray(record?.photos)) return [];
  const out = [];
  for (const p of record.photos) {
    if (!p || typeof p !== "object") continue;
    if (!PHOTO_KINDS.includes(p.kind)) continue;
    if (!/^[0-9a-f]{64}$/.test(String(p.sha256 || ""))) continue;
    const url = typeof p.url === "string" ? p.url : "";
    if (!/^https:\/\/.+/.test(url) || url.length > 600) continue;
    const width = Number.isSafeInteger(p.width) && p.width > 0 && p.width <= 10000 ? p.width : null;
    const height = Number.isSafeInteger(p.height) && p.height > 0 && p.height <= 10000 ? p.height : null;
    out.push({
      kind: p.kind,
      sha256: String(p.sha256),
      url,
      width,
      height,
      mime: p.mime === "image/jpeg" ? "image/jpeg" : "image/jpeg",
    });
  }
  return out.slice(0, 8);
}

// Pixel-check one entry: fetch the copy, hash the bytes, compare. Returns a
// verdict object — never throws for network failure; "unverifiable" is an
// honest state, distinct from "fail".
export async function pixelCheckPhoto(entry, fetchImpl = fetch) {
  try {
    const res = await fetchImpl(entry.url);
    if (!res.ok) return { state: "unverifiable", reason: `copy returned ${res.status}` };
    const bytes = await res.arrayBuffer();
    const hash = await sha256HexBytes(bytes);
    return hash === entry.sha256
      ? { state: "pass", byteLength: bytes.byteLength }
      : { state: "fail", reason: "the bytes at the copy do not hash to the committed fingerprint" };
  } catch (e) {
    return { state: "unverifiable", reason: String(e?.message || e).slice(0, 100) };
  }
}
