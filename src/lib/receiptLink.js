// The receipt as a self-contained URL. The envelope already carries
// everything verification needs, so the link is just the envelope, gzipped
// and base64url-encoded, riding in the hash fragment — which browsers never
// send to any server. jejak cannot see who checks what; the check still asks
// only the ledger and the verifier contract.
//
// Dependency-free on purpose: CompressionStream/DecompressionStream are
// native in every evergreen browser, in Node 17+, and in Deno (which runs
// the unit tests).

function bytesToBase64Url(bytes) {
  let bin = "";
  const CHUNK = 8192;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function base64UrlToBytes(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function gzipBytes(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function gunzipBytes(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Encode a receipt envelope object into the URL payload string. */
export async function encodeReceiptPayload(envelope) {
  const json = JSON.stringify(envelope);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(await gzipBytes(bytes));
}

/** Decode a payload string back into the envelope object. Throws on any
 * corruption — callers must treat a throw as "not a receipt", never guess. */
export async function decodeReceiptPayload(payload) {
  if (typeof payload !== "string" || payload.length < 16 || payload.length > 20000) {
    throw new Error("payload size outside receipt bounds");
  }
  if (!/^[A-Za-z0-9_-]+$/.test(payload)) throw new Error("payload encoding invalid");
  const inflated = await gunzipBytes(base64UrlToBytes(payload));
  if (inflated.length > 200 * 1024) throw new Error("receipt too large");
  return JSON.parse(new TextDecoder().decode(inflated));
}

/** Build the full checkable URL for an envelope. `base` defaults to the
 * production verify page so links minted anywhere (including local dev)
 * still land somewhere a stranger can open them. */
export async function buildReceiptUrl(envelope, base = "https://jejak.base44.app/verify") {
  return `${base}#r=${await encodeReceiptPayload(envelope)}`;
}

/** Extract the payload from a location.hash string ("#r=..." or "r=..."),
 * or null when the hash carries no receipt. Pure — unit-tested directly. */
export function payloadFromHash(hash) {
  if (typeof hash !== "string") return null;
  const h = hash.startsWith("#") ? hash.slice(1) : hash;
  if (!h.startsWith("r=")) return null;
  const value = h.slice(2).split("&")[0];
  return value.length > 0 ? value : null;
}
