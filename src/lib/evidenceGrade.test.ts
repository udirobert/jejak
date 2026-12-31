import { assertEquals } from "jsr:@std/assert";
import { computeEvidenceGrade, GRADE_NEVER_MEANS } from "./evidenceGrade.js";

const receiptPhoto = { kind: "receipt", sha256: "a".repeat(64) };
const firstdayPhoto = { kind: "firstday", sha256: "b".repeat(64) };
const T0 = "2026-12-01T10:00:00Z";

Deno.test("grade A: registration pair plus a verified trail spanning 30+ days", () => {
  const trail = [
    { sha256: "c".repeat(64), anchoredAt: "2026-12-20T10:00:00Z" },
    { sha256: "d".repeat(64), anchoredAt: "2027-01-15T10:00:00Z" }, // 45d after T0
  ];
  const out = computeEvidenceGrade({
    photos: [receiptPhoto, firstdayPhoto],
    receiptAnchoredAt: T0,
    statementLockedAt: "2027-01-16T10:00:00Z",
    trailPhotos: trail,
    now: "2027-01-16T12:00:00Z",
  });
  assertEquals(out.grade, "A");
  assertEquals(out.facts.verifiedTrailCount, 2);
  assertEquals(out.facts.spanDays, 45);
  assertEquals(out.copy.label, "A documented life");
});

Deno.test("grade B: the registration pair alone — no verified trail", () => {
  const out = computeEvidenceGrade({
    photos: [receiptPhoto, firstdayPhoto],
    receiptAnchoredAt: T0,
    statementLockedAt: "2027-02-15T10:00:00Z",
    trailPhotos: [],
  });
  assertEquals(out.grade, "B");
  assertEquals(out.facts.registrationComplete, true);
  // the record-age context still surfaces in the table even without a trail
  assertEquals(out.facts.recordDaysBeforeSale, 76);
});

Deno.test("grade B via trail alone: two verified photos spanning 7+ days, no registration", () => {
  const out = computeEvidenceGrade({
    photos: [],
    receiptAnchoredAt: null,
    trailPhotos: [
      { sha256: "c".repeat(64), anchoredAt: "2027-01-01T10:00:00Z" },
      { sha256: "d".repeat(64), anchoredAt: "2027-01-10T10:00:00Z" },
    ],
  });
  assertEquals(out.grade, "B");
  assertEquals(out.facts.spanDays, 9);
});

Deno.test("grade C: bare record — the seller's word alone", () => {
  const out = computeEvidenceGrade({
    photos: [],
    receiptAnchoredAt: T0,
    statementLockedAt: "2027-01-01T10:00:00Z",
  });
  assertEquals(out.grade, "C");
  assertEquals(out.copy.label, "Mostly their word");
});

Deno.test("grade C: one registration photo is not a pair", () => {
  const out = computeEvidenceGrade({
    photos: [receiptPhoto],
    receiptAnchoredAt: T0,
    trailPhotos: [],
  });
  assertEquals(out.grade, "C");
});

Deno.test("no verified times, no span — claimed dates never enter the computation", () => {
  // a trail entry whose anchoredAt is garbage contributes nothing
  const out = computeEvidenceGrade({
    photos: [receiptPhoto, firstdayPhoto],
    receiptAnchoredAt: T0,
    trailPhotos: [{ sha256: "c".repeat(64), anchoredAt: "not-a-date" }],
  });
  assertEquals(out.grade, "B"); // the pair carries it, the bad entry adds nothing
  assertEquals(out.facts.verifiedTrailCount, 0);
  assertEquals(out.facts.spanDays, 0);
});

Deno.test("registration photos without a verified receipt anchor have no time point", () => {
  const out = computeEvidenceGrade({
    photos: [receiptPhoto, firstdayPhoto],
    receiptAnchoredAt: null, // ledger unreachable — nothing verified
    trailPhotos: [],
  });
  // still B: the photos ARE committed in the record — the grade is about what
  // evidence exists; the table simply can't show dates this time.
  assertEquals(out.grade, "B");
  assertEquals(out.facts.spanDays, 0);
  assertEquals(out.facts.recordDaysBeforeSale, null);
});

Deno.test("the never-means row always rides with the grade", () => {
  const out = computeEvidenceGrade({});
  assertEquals(out.grade, "C");
  assertEquals(out.neverMeans, GRADE_NEVER_MEANS);
  assertEquals(/can't have been changed/.test(out.neverMeans), true);
});
