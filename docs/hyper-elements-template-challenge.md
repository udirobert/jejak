# Hyper Elements Template Challenge — opportunity note

> **Status:** built and ready to submit; not yet published or entered.
> **Built:** 29 Nov 2026, in the sibling repo `../quittance` — renamed from "Field Receipt" to Quittance (the receipt that discharges a debt); four outputs, all fixtures rendering clean.
> **Deadline:** November 29, 2026, 23:59 UTC.
> **Official announcement:** <https://github.com/hyper-elements/hyper-elements/discussions/209>
> **FAQ:** <https://unlayer.notion.site/Hyper-Elements-Template-Challenge-FAQ-4170ceb4c8e180ddb512d69e3792585d>
> **Submission:** the challenge's submission form (linked from the announcement), after publishing the repo and starring `hyper-elements/hyper-elements`. Entries can be updated until the deadline.
> **Decision rule:** this note is evidence for a go/no-go decision, not approval to build.

## Opportunity

Hyper Elements is running a small template challenge: five $100 prizes, winning templates added to the official gallery. A valid entry needs a public repository, a clear README with a screenshot/GIF/video, an explanation of how Hyper Elements is used, reproduction instructions, and a submission discussion. Live deployment is optional; entries can be updated until the deadline.

Judging is originality, design quality, practical value, effective use of Hyper Elements, and execution. Complexity is not the goal. When assessed on November 28, the field was crowded with generic receipts, invoices, provenance-ish product cards, and “one data file → email + page + PDF + image” kits. Jejak should not enter a generic receipt template.

## Why Jejak fits

Jejak already has a distinctive artifact: the field receipt that shows where the money went while admitting what is estimated. That is directly aligned with the product rule in `docs/agentic.md`: **show the work, or don't claim it.**

The reusable concept is:

> **Field Receipt** — one traced product becomes a provenance-and-money receipt that preserves ranges, confidence, route evidence, and uncertainty across formats.

This also has a natural technical story. `src/components/ShareReceipt.jsx` currently builds a share image through a hidden DOM node plus `html2canvas`, and turns that raster image into a PDF with `jsPDF`. A Hyper Elements version can replace that capture-the-DOM workaround with one typed design rendered intentionally as image, page, print document, or email. The migration is a meaningful use of the library, not a bolt-on.

Useful existing material:

- `src/components/ShareReceipt.jsx` — current share/PDF workaround and compact receipt content.
- `src/components/journal/Receipt.jsx` — the field-journal receipt primitive.
- `src/lib/money.js` — `computeSplit`, ranges, `sumMid`, currency formatting.
- `docs/agentic.md` — honesty and first-person limitation copy rules.
- `docs/legitimacy.md` — what the provenance claims may and may not mean.
- `docs/progress.md` — what is live and what remains open.

## Template thesis

Do not lead with blockchain, the wager, or “four output formats.” Lead with **the receipt as an honest field artifact**.

Natural outputs, in priority order:

1. **Canvas** — the shareable field receipt image; this is the strongest replacement for the current `html2canvas` path.
2. **Page** — the fuller provenance receipt with route, basis, and uncertainty visible.
3. **Document** — printable field receipt, only if the paper/stamp visual language survives print cleanly.
4. **Email** — optional brand/user follow-up receipt, only if it adds a real use case.

A smaller, excellent Canvas + Page entry is better than four rushed outputs.

## Guardrails the template should enforce

These should be encoded through Hyper Elements `template()` fields, validation, themes, and CLI checks:

- Money split mid-percentages must sum to 100 within a declared tolerance.
- Every figure carries low/mid/high or is explicitly labelled as not estimated.
- The rendered mid amount must be derived from the same input as the range; no independent hand-written totals.
- Estimated, label-read, trade-data-backed, and AI-inferred facts must remain visually distinct.
- A sample label is labelled as a sample and never counts as evidence.
- The trade-data source and year travel with any import-share claim.
- Route-stop count must match the supplied route; no rounded “six stops” copy when the data says otherwise.
- No false precision: ranges do not collapse into a single confident amount.
- No unverified living-wage, factory, or maker-impact claims.
- No emoji; blockchain/hash vocabulary stays out of the main receipt unless a proof drawer/output explicitly needs it.

Use fixtures for at least: a complete garment trace, a trace with a label-read correction, a sample-label demo case, a trace with missing evidence, and an invalid split that the template refuses.

## Visual/copy posture

The field-journal identity is the design advantage: paper, ink, stamps, dotted leaders, careful typography, and a margin-note voice. But it must remain a reusable template, not a screenshot of the app. Work within Hyper Elements' supported layout and output model rather than rasterizing the existing DOM.

Copy should keep Jejak's restraint:

- first person only where the artifact is speaking as the tracer;
- name the limitation next to the claim;
- “estimated”, “label-read”, and “not verified” are part of the design, not disclaimers hidden at the bottom;
- no greenwashing verdicts and no consumer-guilt framing.

## Packaging guidance

Prefer a small dedicated public repository over asking judges to understand the whole Base44 app. It may copy the narrow product/split fixtures and link back here as the source project. If the work happens inside this repository, keep it isolated from the production frontend and Base44 functions; Hyper Elements is not automatically a product dependency merely because it is useful for the challenge.

The README is part of the artifact. Put the strongest render near the top, make reproduction work in a few commands, include the exact Hyper Elements usage, and commit example outputs so a judge does not need a Base44 backend, login, Stellar, or live AI trace.

## Competitive posture

The field already has product/provenance-adjacent entries. Jejak's defensible edge is the combination of:

- cost split as structured data with ranges;
- provenance uncertainty as a first-class template state;
- field-journal visual identity;
- an honest migration away from `html2canvas`/screenshot-generated documents;
- refusal states for impossible or overconfident receipts.

If the template loses those constraints, it becomes another attractive receipt mockup and should not be submitted.

## Go/no-go gate

Enter only if all are true:

1. A first Hyper Elements render is working within about two hours of starting.
2. Validation/refusal states are central, not an afterthought.
3. The receipt remains recognizably field-journal without relying on app-only CSS or screenshots.
4. The final README can honestly explain the schema and reproduction without live services or secrets.
5. The entry can be submitted before the deadline and improved afterward if time remains.

If the result becomes a generic sustainability receipt or a static picture of the Jejak app, stop. That is not sufficiently differentiated and does not serve Jejak's honesty mission.

## Build outcome (29 Nov 2026)

The go/no-go gates were met. `../field-receipt` holds:

- Three templates from one `template()` field schema: `jejak.FieldReceipt` (Canvas, 1080×1350 @2×), `jejak.FieldReceiptPage` (self-contained HTML with embedded fonts) and `jejak.FieldReceiptDocument` (A5 print PDF — the finished migration from the app's html2canvas/jsPDF workaround).
- The honesty gate in `render()`: `receipt/split-sum`, `receipt/range-order`, `receipt/range-collapsed`, `receipt/trade-data-source`, `receipt/sample-as-evidence`, `receipt/banned-claim`, `receipt/price`. A refused fill renders the refusal naming its failed checks; `npm run check` asserts every check fires.
- Five fixtures (three issued, two refused) × three outputs, all with zero render diagnostics — verified by layout checks and pixel sampling, not by eye.
- A fourth root (Email, with transactional lint and seven email-client previews), a coffee fixture proving the schema is not apparel-shaped, a live "sneak a lie past the gate" demo in `docs/` (bundled to run `render()` in the browser; six sabotage buttons, each verified in a real browser to fire exactly its named check, zero console errors), CI (typecheck + build + check) and an honest-limits section in the README.
- Amounts, stop counts and the impact line are derived, never fields — the structural guardrails hold without a check.

Submitted 29 Nov 2026: repo public at https://github.com/udirobert/quittance, live demo at https://udirobert.github.io/quittance/, the challenge repo starred, and the entry posted at https://github.com/hyper-elements/hyper-elements/discussions/417 — before the 23:59 UTC deadline. Entries can be updated until the deadline.
