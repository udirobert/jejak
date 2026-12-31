import { assertEquals } from "jsr:@std/assert";
import { evidencePhotoEntry, photosFromRecord } from "./evidencePhotos.js";

const valid = evidencePhotoEntry({
  kind: "receipt",
  sha256: "ab".repeat(32),
  url: "https://files.example/copy.jpg",
  width: 1200.4,
  height: 1600.2,
});

Deno.test("evidencePhotoEntry normalises dimensions to integers", () => {
  assertEquals(valid.width, 1200);
  assertEquals(valid.height, 1600);
  assertEquals(valid.mime, "image/jpeg");
});

Deno.test("photosFromRecord keeps well-formed entries", () => {
  const out = photosFromRecord({ photos: [valid] });
  assertEquals(out.length, 1);
  assertEquals(out[0].kind, "receipt");
});

Deno.test("photosFromRecord drops malformed entries rather than rejecting the record", () => {
  const cases = [
    null,
    [],
    "not-an-object",
    { ...valid, kind: "passport" },              // unknown kind
    { ...valid, sha256: "not-hex" },             // no content hash, no evidence
    { ...valid, url: "http://insecure.example/x.jpg" },  // https only
    { ...valid, url: "javascript:alert(1)" },    // never executable
  ];
  for (const bad of cases) {
    assertEquals(photosFromRecord({ photos: [bad] }).length, 0, `should drop: ${JSON.stringify(bad)}`);
  }
  // the good entry survives alongside the junk
  assertEquals(photosFromRecord({ photos: [...cases, valid] }).length, 1);

  // Dimensions are display metadata, never evidence — nonsense dims sanitise
  // to null but the entry itself survives, because the evidence is the hash.
  const oddDims = photosFromRecord({ photos: [{ ...valid, width: -5, height: 0 }] });
  assertEquals(oddDims.length, 1);
  assertEquals(oddDims[0].width, null);
  assertEquals(oddDims[0].height, null);
});

Deno.test("photosFromRecord tolerates records with no photos at all", () => {
  assertEquals(photosFromRecord({}), []);
  assertEquals(photosFromRecord(null), []);
  assertEquals(photosFromRecord({ photos: "nope" }), []);
});
