// Usage: cat scripts/breakfeed-metrics.mjs | npx base44 exec --privileged
// Counts the Break the Feed contest window in UTC, so pre-launch agent testing
// does not inflate the user metric and post-deadline traffic does not extend it.
const WINDOW_START = new Date("2026-12-26T00:00:00.000Z");
// Submission closes 17 Jan 2027 11:59 PM PT (PST, UTC-8) = 18 Jan 2027 07:59 UTC.
const WINDOW_END = new Date("2027-01-18T07:59:59.999Z");
const PAGE_SIZE = 500;
const MAX_ROWS = 20000;

async function readEvents() {
  const rows = [];
  let skip = 0;
  let truncated = false;
  let stoppedAtWindow = false;
  while (rows.length < MAX_ROWS) {
    const page = await base44.entities.VerdictEvent.filter({}, "-created_date", PAGE_SIZE, skip);
    if (!page.length) break;
    const remaining = MAX_ROWS - rows.length;
    rows.push(...page.slice(0, remaining));
    if (page.length > remaining) {
      truncated = true;
      break;
    }
    if (page.length < PAGE_SIZE) break;
    const allBeforeWindow = page.every((row) => {
      const date = timestamp(row);
      return date && date < WINDOW_START;
    });
    if (allBeforeWindow) {
      stoppedAtWindow = true;
      break;
    }
    skip += page.length;
    if (rows.length >= MAX_ROWS) {
      truncated = true;
      break;
    }
  }
  return { rows, truncated, stoppedAtWindow };
}

function timestamp(row) {
  const value = row.created_at || row.created_date || "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function emptyBucket() {
  return {
    events: 0,
    visitors: new Set(),
    starts: new Set(),
    completions: new Set(),
    shares: 0,
    sharedArrivals: new Set(),
    sharedActivations: new Set(),
  };
}

function add(row, bucket) {
  const visitor = row.visitor_id || "unknown";
  bucket.events += 1;
  bucket.visitors.add(visitor);
  if (row.event === "verdict_start") bucket.starts.add(visitor);
  if (row.event === "verdict_complete") bucket.completions.add(visitor);
  if (row.event === "verdict_shared") bucket.shares += 1;
  if (row.event === "shared_arrival") bucket.sharedArrivals.add(visitor);
  if (row.event === "shared_activation") bucket.sharedActivations.add(visitor);
}

function summarise(bucket) {
  const startCount = bucket.starts.size;
  const arrivalCount = bucket.sharedArrivals.size;
  return {
    events: bucket.events,
    uniqueVisitors: bucket.visitors.size,
    verdictStartVisitors: startCount,
    verdictCompleteVisitors: bucket.completions.size,
    completionRate: startCount ? Number((bucket.completions.size / startCount).toFixed(3)) : null,
    shareEvents: bucket.shares,
    sharedArrivalVisitors: arrivalCount,
    sharedActivationVisitors: bucket.sharedActivations.size,
    sharedActivationRate: arrivalCount ? Number((bucket.sharedActivations.size / arrivalCount).toFixed(3)) : null,
  };
}

const { rows, truncated, stoppedAtWindow } = await readEvents();
const rowsWithDates = rows.map((row) => ({ row, date: timestamp(row) }));
const datedRows = rowsWithDates.filter(({ date }) => date);
const contestRows = datedRows
  .filter(({ date }) => date >= WINDOW_START && date <= WINDOW_END)
  .map(({ row }) => row);
const rowsBeforeWindow = datedRows.filter(({ date }) => date < WINDOW_START).length;
const rowsAfterWindow = datedRows.filter(({ date }) => date > WINDOW_END).length;
const rowsUndated = rowsWithDates.length - datedRows.length;
const rowsMissingVisitorId = rows.filter((row) => !row.visitor_id).length;
const overall = emptyBucket();
const byRef = new Map();
const byProduct = new Map();

for (const row of contestRows) {
  add(row, overall);
  const ref = row.ref || "direct-or-no-ref";
  if (!byRef.has(ref)) byRef.set(ref, emptyBucket());
  add(row, byRef.get(ref));
  const product = row.product_key || "unknown";
  if (!byProduct.has(product)) byProduct.set(product, emptyBucket());
  add(row, byProduct.get(product));
}

const orderedDates = datedRows.map(({ date }) => date).sort((a, b) => a - b);
const productSummaries = [...byProduct.entries()]
  .map(([product, bucket]) => ({ product, ...summarise(bucket) }))
  .sort((a, b) => b.verdictCompleteVisitors - a.verdictCompleteVisitors || b.events - a.events);
const warnings = [];
if (truncated) {
  warnings.push(`Reached the ${MAX_ROWS}-row cap; older events, including possible contest-window events, were not read and counts may undercount.`);
}
if (rowsUndated) {
  warnings.push(`${rowsUndated} event(s) had a missing or invalid timestamp and were excluded from the window counts.`);
}
if (rowsAfterWindow) {
  warnings.push(`${rowsAfterWindow} event(s) fell after the contest window and were excluded from contest counts.`);
}
if (rowsMissingVisitorId) {
  warnings.push(`${rowsMissingVisitorId} event(s) had no visitor_id and were grouped as "unknown".`);
}

console.log(JSON.stringify({
  windowStartUtc: WINDOW_START.toISOString(),
  windowEndUtc: WINDOW_END.toISOString(),
  rowsRead: rows.length,
  rowsBeforeWindow,
  rowsUndated,
  rowsAfterWindow,
  rowsInContestWindow: contestRows.length,
  truncated,
  truncatedAt: truncated ? MAX_ROWS : null,
  stoppedAtWindow,
  rowsMissingVisitorId,
  warnings,
  dedupeNote: "Overall and per-bucket unique visitor counts are deduped within each bucket; a visitor with multiple refs or products is counted in each bucket.",
  firstEventUtc: orderedDates[0]?.toISOString() || null,
  latestEventUtc: orderedDates.at(-1)?.toISOString() || null,
  overall: summarise(overall),
  byRef: Object.fromEntries([...byRef.entries()].map(([ref, bucket]) => [ref, summarise(bucket)])),
  byProduct: productSummaries.slice(0, 25),
}, null, 2));
if (truncated) process.exitCode = 2;
