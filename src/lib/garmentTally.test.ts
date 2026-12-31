import { assertEquals } from "jsr:@std/assert";
import {
  GARMENTS_KEY,
  blankTally,
  localDay,
  markWorn,
  undoToday,
  wornToday,
  setWearCount,
  markSold,
  undoSold,
  getTally,
  updateTally,
  markBought,
} from "./garmentTally.js";

const T = { boughtAt: "2026-12-30T10:00:00Z", wears: 11, lastWorn: "2026-12-29" };

Deno.test("localDay formats in local time", () => {
  assertEquals(localDay(new Date(2026, 11, 30, 23, 59)), "2026-12-30");
  assertEquals(localDay(new Date(2026, 0, 5)), "2026-01-05");
});

Deno.test("markWorn adds one, once per day", () => {
  const t = markWorn(T, "2026-12-30");
  assertEquals(t.wears, 12);
  assertEquals(t.lastWorn, "2026-12-30");
  assertEquals(markWorn(t, "2026-12-30"), t); // same day → no double count
});

Deno.test("undoToday only removes today's mark", () => {
  const worn = markWorn(T, "2026-12-30");
  const undone = undoToday(worn, "2026-12-30");
  assertEquals(undone.wears, 11);
  assertEquals(undone.lastWorn, null);
  assertEquals(undoToday(worn, "2026-12-31"), worn); // yesterday's stays
  assertEquals(undoToday({ ...T, wears: 0, lastWorn: "2026-12-30" }, "2026-12-30").wears, 0);
});

Deno.test("wornToday", () => {
  assertEquals(wornToday(T, "2026-12-29"), true);
  assertEquals(wornToday(T, "2026-12-30"), false);
  assertEquals(wornToday(null, "2026-12-30"), false);
});

Deno.test("setWearCount clamps and validates", () => {
  assertEquals(setWearCount(T, 40).wears, 40);
  assertEquals(setWearCount(T, -3), T);
  assertEquals(setWearCount(T, 2.5), T);
  assertEquals(setWearCount(T, 10001).wears, 10000);
});

Deno.test("sold + undo", () => {
  const s = markSold(T, 3000);
  assertEquals(s.soldFor, 3000);
  assertEquals(undoSold(s), T);
  assertEquals(markSold(T, -5), T);
  // a sold garment stops tallying
  assertEquals(markWorn(s, "2026-12-30"), s);
});

// ── storage with an injected fake ──
function fakeStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => map.set(k, String(v)),
    removeItem: (k: string) => map.delete(k),
  };
}

Deno.test("markBought creates once, storage round-trips", () => {
  const st = fakeStorage();
  const t = markBought("hash1", "2026-12-30T12:00:00Z", st);
  assertEquals(t, { boughtAt: "2026-12-30T12:00:00Z", wears: 0, lastWorn: null, trailPhotos: [] });
  const again = markBought("hash1", "2026-12-31T12:00:00Z", st);
  assertEquals(again.boughtAt, "2026-12-30T12:00:00Z"); // keeps the first date
  assertEquals(getTally("hash1", st).wears, 0);
  assertEquals(getTally("missing", st), null);
  assertEquals(Object.keys(JSON.parse(st.getItem(GARMENTS_KEY) ?? "")), ["hash1"]);
});

Deno.test("updateTally mutates and clears", () => {
  const st = fakeStorage();
  markBought("h", "2026-12-30T12:00:00Z", st);
  updateTally("h", (t: unknown) => markWorn(t as never, "2026-12-30"), st);
  assertEquals(getTally("h", st).wears, 1);
  updateTally("h", () => null, st);
  assertEquals(getTally("h", st), null);
});

Deno.test("blankTally shape", () => {
  assertEquals(blankTally("2026-12-30"), { boughtAt: "2026-12-30", wears: 0, lastWorn: null, trailPhotos: [] });
});

Deno.test("trail photos append in order and survive the storage roundtrip", async () => {
  const { blankTally, addTrailPhoto, trailPhotosOf, markBought, updateTally, getTally } = await import("./garmentTally.js");
  let tally = blankTally("2026-12-22T10:00:00Z");
  assertEquals(trailPhotosOf(tally), []);
  const entry = { sha256: "bb".repeat(32), url: "https://files.example/w1.jpg", tx: "cc".repeat(32), ledger: 100, anchoredAt: "2026-12-31T04:00:00Z" };
  tally = addTrailPhoto(tally, entry);
  tally = addTrailPhoto(tally, { ...entry, sha256: "dd".repeat(32) });
  assertEquals(trailPhotosOf(tally).length, 2);
  assertEquals(trailPhotosOf(tally)[0].sha256, "bb".repeat(32));

  // malformed entries are refused
  const unchanged = addTrailPhoto(tally, { sha256: null, tx: null });
  assertEquals(trailPhotosOf(unchanged).length, 2);

  // storage roundtrip through a memory stand-in
  const mem = new Map();
  const mem2 = mem as Map<string, string>;
  const storage = { getItem: (k: string) => mem2.get(k) ?? null, setItem: (k: string, v: string) => void mem2.set(k, v) };
  const hash = "aa".repeat(32);
  markBought(hash, "2026-12-22T10:00:00Z", storage as any);
  updateTally(hash, (t: any) => addTrailPhoto(t, entry), storage as any);
  assertEquals(trailPhotosOf(getTally(hash, storage as any)).length, 1);

  // tallies written before the trail existed read as empty, never crash
  mem.clear();
  storage.setItem("jejak:garments:v1", JSON.stringify({ [hash]: { boughtAt: "x", wears: 3, lastWorn: null } }));
  assertEquals(trailPhotosOf(getTally(hash, storage as any)), []);
});
