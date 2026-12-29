// Reads VerdictEvent blob keys via `netlify blobs:list verdict-events --json`
// and prints unique-visitor counts for started/completed verdict lookups —
// overall, per day, per ref, and inside the contest window.

import { execFileSync } from "node:child_process";

const CONTEST_START = "2026-12-26T00:00";
const CONTEST_END = "2027-01-18T08:00";

let list;
try {
  const out = execFileSync("netlify", ["blobs:list", "verdict-events", "--json"], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  list = JSON.parse(out);
} catch (e) {
  console.error("blobs:list failed — run inside the linked verdict-proxy dir (netlify link) or pass --site.");
  process.exit(1);
}

const keys = (list?.blobs ?? list ?? []).map((b) => b.key ?? b).filter(Boolean);
const events = keys.map((k) => {
  const [day, event, visitor, ref, product] = k.split("/").map(decodeURIComponent);
  return { day, event, visitor, ref, product };
});

function summarise(rows) {
  const started = new Set(rows.filter((e) => e.event === "verdict_start").map((e) => e.visitor));
  const completed = new Set(rows.filter((e) => e.event === "verdict_complete").map((e) => e.visitor));
  return `${started.size} started · ${completed.size} completed`;
}

const byDay = new Map();
const byRef = new Map();
for (const e of events) {
  byDay.set(e.day, [...(byDay.get(e.day) ?? []), e]);
  byRef.set(e.ref, [...(byRef.get(e.ref) ?? []), e]);
}

console.log(`overall: ${summarise(events)} (${events.length} events)`);
console.log("\nper day:");
for (const [day, rows] of [...byDay.entries()].sort()) {
  console.log(`  ${day}: ${summarise(rows)}`);
}
console.log("\nper ref:");
for (const [ref, rows] of [...byRef.entries()].sort()) {
  console.log(`  ${ref}: ${summarise(rows)}`);
}
const contest = events.filter((e) => e.day >= CONTEST_START.slice(0, 10) && e.day <= CONTEST_END.slice(0, 10));
console.log(`\ncontest window ${CONTEST_START}Z..${CONTEST_END}Z: ${summarise(contest)}`);
