# The evidence shelf — paste-and-deploy spec

The life-record path's only rented dependency is a dumb byte shelf for photo
copies. This document is everything needed to stop renting it. Total cost at
any conceivable test scale: **$0/month** (Cloudflare free tiers). Total new
infrastructure: one R2 bucket, one ~60-line Worker.

The evidence model is what makes this trivial: the record carries hashes,
not URLs. A copy anywhere verifies identically. Photos already uploaded to
Base44 storage keep verifying forever; photos uploaded to the shelf verify
the same way. There is no migration — the backend is a config value.

## Shape

- Uploads: `POST /` with the exact JPEG bytes as the body. The client has
  already re-encoded and hashed them; the worker **re-hashes server-side**
  and keys the object by the content hash — the URL embeds the hash,
  duplicates store once, and the object key is itself verifiable.
- Reads: public URLs, CORS-enabled (the buyer's pixel check fetches
  cross-origin from the verify page).
- Abuse caps: JPEG magic bytes checked, 2MB size cap, per-IP daily upload
  cap. At testnet-hackathon scale these are seatbelts, not armour — an open
  upload endpoint is theoretically free image hosting, and the caps are what
  make it useless for that.

## Setup

1. Cloudflare account → R2 → create bucket `jejak-evidence`.
2. Workers → create worker, paste the code below, deploy.
3. Bind the bucket: worker Settings → Variables → R2 bucket bindings →
   binding name `BUCKET`, bucket `jejak-evidence`.
4. Serve reads: either enable the bucket's public r2.dev domain, or — better,
   since it keeps one domain — route GETs through the worker itself (the code
   below does both upload and read).
5. Note the worker URL (`https://jejak-evidence.<account>.workers.dev`).
6. In this repo: set `VITE_EVIDENCE_UPLOAD_URL` to that URL in `.env.local`
   and in the Base44 site's environment config, rebuild, deploy. Every
   upload path (registration, wear photos, continuations) now uses the shelf.

## The worker

```js
// jejak evidence shelf — content-keyed photo copies.
// POST /           body: exact jpeg bytes → { url }
// GET  /<sha256>   the bytes, with open CORS
const MAX_BYTES = 2 * 1024 * 1024;
const DAILY_CAP = 50; // uploads per IP per day — seatbelt, not armour

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "GET") {
      const key = url.pathname.slice(1);
      if (!/^[0-9a-f]{64}$/.test(key)) return new Response("not found", { status: 404 });
      const obj = await env.BUCKET.get(key);
      if (!obj) return new Response("not found", { status: 404 });
      return new Response(obj.body, {
        headers: {
          "content-type": "image/jpeg",
          "cache-control": "public, max-age=31536000, immutable",
          "access-control-allow-origin": "*",
        },
      });
    }

    if (request.method !== "POST") return new Response("method", { status: 405 });

    // cheap abuse caps
    const len = Number(request.headers.get("content-length") || 0);
    if (len > MAX_BYTES) return new Response("too big", { status: 413 });
    const ip = request.headers.get("cf-connecting-ip") || "unknown";
    const day = new Date().toISOString().slice(0, 10);
    const rateKey = `rate:${day}:${ip}`;
    // rate markers stored as tiny objects beside the photos; they cost nothing
    const marker = await env.BUCKET.get(rateKey);
    const count = marker ? Number(await marker.text()) || 0 : 0;
    if (count >= DAILY_CAP) return new Response("slow down", { status: 429 });

    const bytes = await request.arrayBuffer();
    if (bytes.byteLength > MAX_BYTES) return new Response("too big", { status: 413 });
    const head = new Uint8Array(bytes.slice(0, 3));
    if (!(head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff)) {
      return new Response("not a jpeg", { status: 415 });
    }

    const hashBuf = await crypto.subtle.digest("SHA-256", bytes);
    const hash = [...new Uint8Array(hashBuf)].map((b) => b.toString(16).padStart(2, "0")).join("");

    // optional cross-check when the client sends its hash — a mismatch means
    // a buggy client, and honest failure beats silent divergence
    const claimed = request.headers.get("x-photo-sha256");
    if (claimed && claimed !== hash) {
      return new Response("hash mismatch", { status: 400 });
    }

    await env.BUCKET.put(hash, bytes, {
      httpMetadata: { contentType: "image/jpeg" },
    });
    ctx.waitUntil(
      env.BUCKET.put(rateKey, String(count + 1), { expirationTtl: 60 * 60 * 24 * 2 })
    );

    return new Response(JSON.stringify({ url: `${url.origin}/${hash}` }), {
      headers: { "content-type": "application/json" },
    });
  },
};
```


## What this does NOT solve

The LLM features' credit consumption is a separate conversation — usage
discipline, cheaper models, or accepting it as cost of goods. The point of
the shelf is narrower and more important: **the evidence layer never again
dies for a billing reason.**

## The floor beneath the floor

Even if every byte shelf on earth dies: the hashes in anchored records still
verify against any surviving copy. The verify page accepts photo files
dropped directly onto it (shipped with this spec) — the seller sends the
files beside the link, the buyer drops them in, the pixel check is the same
check with the same certainty. The evidence layer cannot fully die.
