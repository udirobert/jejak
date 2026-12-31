// Evidence photo upload — one seam, swappable backend.
//
// The record carries hashes, not URLs; the copy's location is a fungible
// convenience pointer. That means where the bytes sit is a CONFIG decision,
// not a code decision — this helper is the only place that knows.
//
// Backends, in resolution order:
//   1. VITE_EVIDENCE_UPLOAD_URL — a self-hosted evidence shelf (the R2 worker
//      specced in docs/evidence-worker.md). POSTs the exact bytes; the worker
//      re-hashes server-side and keys the object by content — the response
//      URL embeds the same hash the client committed.
//   2. Base44 integration storage — the default while no shelf is configured.
//      Bills against integration credits shared with the LLM features, which
//      is exactly why the seam exists.
//
// The contract either way: bytes in, public URL out. The caller committed to
// the content hash before upload, so a backend returning bytes-different-from-
// what-was-sent is caught by every future pixel check, honestly.

import { base44 } from "@/api/base44Client";

const WORKER_URL = import.meta.env?.VITE_EVIDENCE_UPLOAD_URL || null;

/** @param {{ blob: Blob, sha256: string, prefix?: string }} input
 *  @returns {Promise<string>} the public URL of the stored copy */
export async function uploadEvidencePhoto({ blob, sha256, prefix = "jejak" }) {
  if (WORKER_URL) {
    const res = await fetch(WORKER_URL, {
      method: "POST",
      headers: { "content-type": "image/jpeg", "x-photo-sha256": sha256 },
      body: blob,
    });
    if (!res.ok) throw new Error(`evidence shelf returned ${res.status}`);
    const out = await res.json().catch(() => null);
    if (!out?.url || typeof out.url !== "string" || !out.url.startsWith("https://")) {
      throw new Error("evidence shelf returned no public URL");
    }
    return out.url;
  }
  const uploadFile = new File([blob], `${prefix}-${sha256.slice(0, 12)}.jpg`, { type: "image/jpeg" });
  const res = await base44.integrations.Core.UploadFile({ file: uploadFile });
  const url = res?.file_url;
  if (typeof url !== "string" || !url.startsWith("https://")) {
    throw new Error("upload returned no public URL");
  }
  return url;
}
