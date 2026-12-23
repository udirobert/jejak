// Usage: cat scripts/breakfeed-metrics.mjs | npx base44 exec --privileged
// Counts the Break the Feed contest window in UTC, so pre-launch agent testing
// does not inflate the user metric.
const WINDOW_START = new Date("2026-12-26T00:00:00.000Z");
const PAGE_SIZE = 500;
const MAX_ROWS = 20000;

async function readEvents() {
  const rows = [];
  let skip = 0;
  while (rows.length < MAX_ROWS) {
    const page = await base44.entities.VerdictEvent.filter({}, "-created_date", PAGE_SIZE, skip);
    rows.push(...page);
    if (page.length < PAGE_SIZE) break;
    skip += page.length;
  }
  return rows;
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

const rows = await readEvents();
const rowsWithDates = rows.map((row) => ({ row, date: timestamp(row) }));
const contestRows = rowsWithDates.filter(({ date }) => date && date >= WINDOW_START).map(({ row }) => row);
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

const orderedDates = rowsWithDates.map(({ date }) => date).filter(Boolean).sort((a, b) => a - b);
const productSummaries = [...byProduct.entries()]
  .map(([product, bucket]) => ({ product, ...summarise(bucket) }))
  .sort((a, b) => b.verdictCompleteVisitors - a.verdictCompleteVisitors || b.events - a.events);

console.log(JSON.stringify({
  windowStartUtc: WINDOW_START.toISOString(),
  rowsRead: rows.length,
  rowsBeforeWindow: rows.length - contestRows.length,
  rowsInContestWindow: contestRows.length,
  truncatedAt: rows.length >= MAX_ROWS ? MAX_ROWS : null,
  firstEventUtc: orderedDates[0]?.toISOString() || null,
  latestEventUtc: orderedDates.at(-1)?.toISOString() || null,
  overall: summarise(overall),
  byRef: Object.fromEntries([...byRef.entries()].map(([ref, bucket]) => [ref, summarise(bucket)])),
  byProduct: productSummaries.slice(0, 25),
}, null, 2));
