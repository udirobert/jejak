# Price desk (`/market`)

A commercial-first OpenUI buying surface: check a fashion price against real
listings, see what sold, and work out a buy/resell/stock decision. It reuses
the same OpenUI Lang composition pipeline as the field brief, but the sheet is
commercial — price rails, margin tickets, a stock run, basket mix and sale
history — driven by the shared contract in `base44/shared/marketSheet.ts`.

## What it does

- Pieces land on the desk from a scan (`/trace` → "Check the price"), a live
  receipt (journal → "Analyse priced items"), a journal entry, a manual
  piece, the reviewed eBay UK snapshot (see below), or the built-in
  illustrative sample.
- Buy leads with the TrueCost receipt: sticker → delivered → after resale →
  per wear, scrubbed with the four-stage red control. Asking/sold rails show
  item prices only; the receipt keeps delivery separate and never invents a
  postage figure — enter `0` explicitly for free delivery. Net resale and
  wears are user assumptions, clearly labelled; care and taxes are excluded.
  Selecting an offer row applies its item price and delivery; excluding it
  detaches the citation. The delivered median counts only asks with known
  postage (minimum three).
- Resell defaults its acquisition cost to the Buy desk's delivered total
  (item + delivery); when delivery is unknown the resell desk asks for the
  full buy cost instead of assuming free postage — "Use sticker only" is an
  explicit fallback. Resell and stock show editable margin scenarios. Stock uses
  `stockScenario`: realised price after markdown, landed cost (unit cost plus
  inbound), and a max supplier price net of inbound — the £0 inbound / 0%
  markdown defaults are illustrative, not retail delivery costs. All maths
  comes from `src/lib/priceDesk.js`.
- `Compose with OpenUI` (signed-in only) asks `openuiMarket` to re-order the
  sheet; the answer is revalidated locally before it renders. The default
  sheet is deterministic local composition — not model output.

## Dated eBay snapshot

`src/lib/marketSnapshot.js` ships two reviewed BV2654-010 pieces (black,
sizes M and L) captured via Monid on **16 December 2026** — asking offers
only, no sold rows and no usable Google Shopping matches. They render as
`eBay UK · 16 Dec 2026 · snapshot` — a dated capture, **not live prices**.
Each piece's default ticket is one highlighted offer; the rest sit in the
managed offer list with item price, postage (free/unknown/amount), delivered
total and a listing link. Availability and authenticity are not verified.
Snapshot pieces never join the basket mix.

## Comparables: local import workflow

No Monid runs happen in the browser. Export JSON files with the Monid CLI
first, then import them on the desk via **Add comparisons**.

```sh
# Optional, billable: each command is one independent UK lookup. Use fresh output names.
monid run -p everyinfra -e /ebay/search -i '{"keyword":"Nike Club Fleece BV2654 black","domain":"ebay.co.uk","condition":"New","sold_only":false,"limit":10}' --wait 120 -o "$HOME/Downloads/jejak-asks.json"
monid run -p everyinfra -e /ebay/sold -i '{"keyword":"Nike Club Fleece BV2654 black","site":"ebay.co.uk","days":30,"sort":"newest","limit":10}' --wait 120 -o "$HOME/Downloads/jejak-sold.json"
```

- Use a generic product keyword only — never personal receipt data.
- These calls are billable ($0.001389 per result, billed in blocks of 20).
  Check the current quote before running, save outputs outside the repo, and
  don't rerun after a timeout — resume by run id.
- `/ebay/search` exports must be captured with `sold_only:false`; the sold
  feed (`/ebay/sold`) is for closed sales. Google Shopping products exports
  from DataForSEO via Monid are also accepted — review titles carefully,
  they are loose matches.
- Import up to 2 MB per file. The importer (`readComparables`) accepts only
  rows matching the piece's currency, drops undisclosed best offers, dedupes
  by id across files, and reports a skipped count. Sold rows with a parseable
  `sold_at` become dated comparisons; sold rows without one are kept as
  undated sale records — labelled "Undated sale (review only)" with postage
  where known, inspectable in the row lists, but never fed into medians,
  rails, the sale trail or resale assumptions. Every accepted row goes
  through an unchecked review checklist before it reaches the desk — match
  on model, size and condition; they are not guaranteed exact matches.
- On the first real import for a piece, the illustrative sample rows are
  cleared entirely. Later imports append and rows can be excluded/re-added.

## Unsupported inputs and limitations

- Currencies are GBP and SGD only; rows in other currencies are skipped.
- The sample rows (`Illustrative sample`) are fictional — they are not real
  or historic prices, and they are never attributed to Monid.
- With fewer than three comparable rows there is no median; rows are shown
  individually. Undated sale records do not count toward that minimum — a
  desk holding only undated records reports "No dated sales" and no
  benchmark or sale trail.
- Stock and resell figures are editable scenarios, not demand predictions.
  Unsold stock is not revenue; break-even assumes no cash recovery yet.
- The `Evidence only` toggle hides scenarios and synthetic evidence; real
  line items and reviewed imports stay inspectable.
- Router history keeps the starting scan or receipt snapshot. Imported
  comparisons, manual pieces and scenario edits live in page memory only and
  clear on refresh. No comparison files are uploaded.
