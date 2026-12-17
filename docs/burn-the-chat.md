# Burn the Chat — Jejak submission

> Canonical submission document for the OpenUI buildathon. Operational status stays in [`progress.md`](./progress.md); Price Desk behaviour stays in [`price-desk.md`](./price-desk.md). This file owns the featured demo spec, evidence gates, production proof, video plan and entry copy.
>
> **Status:** implementation deployed and pushed; final production video captured and captioned. Public hosting, public post and entry form remain pending.

## Featured proposition

**The price tag is only half the story.** Open a product. See where it came from, where your money goes, and what it could cost you to own.

A UK shopper compares a garment with their own alternative. The test is whether changing one assumption can reverse the answer — not whether the more expensive garment wins. Jejak makes no claim that resale proves manufacturing quality, labour conditions or environmental benefit.

## Featured flow

Live public entry: https://jejak.base44.app/trace?sample=lucy-yak-original

| Surface | Role | Boundary |
|---|---|---|
| `/trace?sample=lucy-yak-original` | Curated Lucy & Yak specimen | A labelled example, not a camera scan. |
| `/field?piece=lucy-yak-original` | OpenUI field brief | Starts as a labelled curated brief; explicit **Generate live brief** must use the curated scan context and exact shared facts or fail closed. |
| `/market?piece=lucy-yak-original` | Interactive Price Desk | £59.00 item plus £4.95 UK delivery, editable ownership assumptions, break-even comparison and zero resale by default. |

The correct handoff into the desk is the sidebar **Check cost per wear**. In the captured live generation, both generated handoff buttons targeted `/atlas`; only the curated program directly links the desk from its handoff card. Treat that as a known UX issue, not as evidence of failure in the desk itself.

The verified hoodie flow remains a fallback demonstration of generic scan-context continuity. Never present hoodie evidence as Lucy & Yak evidence.

## Evidence and gates

### Brand-published inputs (checked 17 Dec 2026)

| Input | Value | Source |
|---|---|---|
| Product | Lucy & Yak Original Dungarees, black cotton, UK 12 Regular — variant `ORI-BLA-COT-000-12R` | https://lucyandyak.com/products/original-organic-cotton-dungarees-black?variant=39267551707239 |
| Item price | £59.00 | Product page |
| UK standard delivery | £4.95 | https://lucyandyak.com/pages/delivery |
| Re:Yak return | £25 **voucher**, not cash: UK only, washed garment, neck/back label intact, £60 minimum spend, valid 12 months | https://help.lucyandyak.com/en-US/how-does-your-reyak-scheme-work-1111592 |
| Programme scale | 50,000 **returns** since 2023 — returns, not sales | https://lucyandyak.com/pages/ss26-re-yak-preloved |

Lucy & Yak publishes a supplier list at https://lucyandyak.com/pages/our-supplier-partners. It does not establish the exact factory, route, wages or conditions for this pair.

### Evidence tiers

- **Observed** — date and link each reviewed observation; split asking prices from completed sales.
- **Reported** — attribute brand prices, programme terms and material claims to the brand.
- **Assumed** — editable net resale, alternative cost and wear counts; care and taxes are not modelled separately.

### Arithmetic shown in the demo

First whole wear at or below the alternative rate, with no rounding until display:

- 6,395p delivered versus 2,500p / 20 wears → **52 wears** to match or beat.
- At 20 wears the alternative costs less; at 60 wears this pair does.
- If the alternative lasts 40 wears, the threshold becomes **103 wears** and the alternative wins again.

This is not a forecast.

### Resale evidence rules

Review dated UK used sales first: match variant, size, condition and edition; exclude duplicates, bundles, undisclosed accepted offers and mismatches. Show surviving count, dates and range. No median under three observations; aim for five to ten. Undated sales are review-only. Active listings never imply retention. Without usable sales, leave the gap visible and net resale at zero.

A free search found no verified dated matching sale for this exact variant. eBay UK 178344756382 is out of stock and does not establish a sale, date or style match; 278445314909 is floral rather than plain black. Both are excluded.

### Spend gate

Owner-set Monid ceiling: **$0.02.** Confirm the actual quote, per-result/block billing and approval before each paid lookup. Never send private receipt data.

On 17 Dec, Monid's EveryInfra `/ebay/sold` endpoint listed $0.001389 per result with 20-row blocks rounded up. A full block at that rate is $0.02778, not a guaranteed invoice. The owner kept the $0.02 ceiling; **no paid Lucy & Yak lookup ran**. Do not opt into *Best Use of Monid* unless a dated capture or import actually appears in the demo; never transplant Nike snapshot evidence.

## Production proof · 17 Dec 2026

- [Field brief](https://jejak.base44.app/field?piece=lucy-yak-original): **Generate live brief** used the curated £59 UK 12 Regular input. [Trimmed response](./evidence/burn-the-chat/lucy-yak-live-brief.json) and [locked guess](./evidence/burn-the-chat/lucy-yak-live.png) show `scan_context`, one attempt, zero renderer errors and a 10% guess against a 2% illustrative split. This was not a camera scan.
- One authenticated Base44 CLI SDK invocation of `openuiMarket` with `{"mode":"buy","asks":false,"sold":false,"basket":false}` returned `root = MarketSheet([TrueCost("wear"), EvidenceGap("listings")])`. This verifies the production function, not a signed-in browser recording. The public default is locally composed.
- The production guest journey showed £63.95 delivered, 52 wears initially and 103 when alternative wears doubled. Reload restored the starting scenario at 320px. No sale evidence was imported.
- Release browser QA on the exact deployed build passed 29/29 assertions in Daytona, including the featured route, curated brief render, verdict reversal, scenario persistence across navigation, reload reset, generation failure fallback and unknown-piece isolation.
- Final production video: [`docs/evidence/burn-the-chat/jejak-wears-production.mp4`](./evidence/burn-the-chat/jejak-wears-production.mp4) — 51.96 seconds, 1440×810, H.264, silent and captioned, SHA-256 `ac86456344318d0ad4722bab8f6dace1a7027ec255e852e32a379834f2211e65`. It was recorded against the deployed production journey in one browser pass. [The capture's generation summary](./evidence/burn-the-chat/jejak-wears-video-generation.json) reports `status: 200`, `ok: true`, `factsSource: scan_context` and `attempts: 2`: one explicit browser click, no manual retry, and two backend generation attempts under the function's built-in repair retry. The proof panel visible in the video reports parser + facts validation and zero renderer errors.

## Demo material

Final production master: [`docs/evidence/burn-the-chat/jejak-wears-production.mp4`](./evidence/burn-the-chat/jejak-wears-production.mp4) — a silent, captioned 51.96-second production walkthrough of the featured Lucy & Yak flow. It shows the labelled specimen, one explicit live-generation click, the validated generated brief, the interactive guess action, the Price Desk evidence gap, and the 52→103-wear reversal. It is ready to upload to YouTube or Loom; public hosting is still pending.

Earlier local preview: `docs/evidence/burn-the-chat/jejak-wears-preview.mp4` — retained as development evidence only. Do not submit it as the production demonstration.

### Sixty-second shot list

| Time | Beat |
|---|---|
| 0–5 | The question and the garment |
| 5–12 | Open the labelled example and generate the live brief |
| 12–19 | Show the evidence limitation |
| 19–27 | Move the same item to the Price Desk |
| 27–35 | Inspect sources; show the resale evidence gap |
| 35–45 | Scrub TrueCost |
| 45–53 | Cross break-even, then reverse the verdict by changing the alternative |
| 53–57 | Show that the £25 Re:Yak voucher is not cash |
| 57–60 | Close on “How many wears make it worth it?” |

Caption the actual audited production path. Do not pass mocks or local fixtures off as live output.

### Narration guide

> This is Jejak. The featured garment is a labelled example, not a camera scan: Lucy & Yak Original dungarees, black cotton, UK twelve regular. Jejak generates a field brief around the evidence: a possible route, an illustrative cost split, and a labour-share challenge. I lock a guess, the action round-trips through the app, and the estimate appears beside its limitations. Then the same garment moves into the Price Desk. The delivered cost is sixty-three pounds ninety-five; resale starts at zero because no matching sale was verified. At twenty wears for a twenty-five-pound alternative, the threshold is fifty-two wears. Change the alternative to forty wears and the answer reverses. The point is not that the expensive garment wins. The point is that you can see when it does.

## Entry

| Field | Value |
|---|---|
| Project name | **Jejak — How many wears make it worth it?** |
| Track | **Application** |
| One line | Open a product and get a generated evidence interface, then change the ownership assumptions and watch the purchase verdict reverse. |
| Live app | https://jejak.base44.app/trace?sample=lucy-yak-original |
| Continuity flow | Specimen → `/field?piece=lucy-yak-original` → sidebar **Check cost per wear** → `/market?piece=lucy-yak-original` |
| Repo | https://github.com/udirobert/jejak |
| Demo video | **Production master ready; public YouTube/Loom URL pending.** Local master: `docs/evidence/burn-the-chat/jejak-wears-production.mp4`; hoodie fallback: `docs/evidence/burn-the-chat/jejak-openui-demo.mp4` |

### Entry-form copy

Maker name and email/sign-in are intentionally left for the user.

| Field | Paste / choose |
|---|---|
| Your name | **User to fill** |
| Email | **User to fill / sign in** |
| Project title | `Jejak — How many wears make it worth it?` |
| One line | `Open a product and get a generated evidence interface, then change the ownership assumptions and watch the purchase verdict reverse.` |
| Track | `Application` |
| Repo or package link | `https://github.com/udirobert/jejak` |
| Demo video, 2 min | **Upload `docs/evidence/burn-the-chat/jejak-wears-production.mp4` to YouTube or Loom and paste the public URL.** Do not use the hoodie fallback for the Lucy & Yak entry. |
| Leaderboard selection | Checked |
| Monid selection | Unchecked — no Lucy & Yak Monid capture exists. |

### Submission checklist

- [x] Application deployed and publicly reachable.
- [x] Production live-generation evidence captured.
- [x] Final production demo video captured and captioned; public YouTube/Loom hosting still pending.
- [x] Repo implementation present locally.
- [x] Commit and push the implementation so the repo link contains this work (`ff8ff40`).
- [ ] Post publicly on X or LinkedIn tagging `@openuidev` / OpenUI.
- [ ] Save the build on https://www.burnthechat.com/ with name, one-liner, track, repo link, video and live link.

## Public post drafts

### X

```text
The price tag is only half the story.

Jejak turns a product into the interface for the decision: route evidence, a labour-guess challenge, then a break-even price desk.

Change the wears or resale assumptions and the verdict can reverse.

Live: https://jejak.base44.app/trace?sample=lucy-yak-original
@openuidev
```

### LinkedIn

```text
Jejak's Burn the Chat entry turns a product into the interface for the decision, not a chat reply.

The featured example follows one pair of Lucy & Yak Original dungarees through a generated field brief and into a break-even price desk. The field brief shows route evidence, a cost receipt, an interactive labour-share guess and what the evidence cannot establish. The desk then asks the question a shopper can actually answer: how many times would you wear it?

Change the expected wears, resale assumption or alternative and the verdict can reverse. That matters more to me than a calculator with a predetermined winner.

The model writes OpenUI Lang against a custom component schema, but Jejak normalizes and validates the facts before rendering. Locking a guess is a real action round-trip; missing resale evidence remains a visible gap rather than becoming an invented forecast.

Live: https://jejak.base44.app/trace?sample=lucy-yak-original

Built for Burn the Chat by OpenUI. @openuidev
```

## Technical note for judges

What the demo proves:

1. **The answer is the interface.** A product becomes a field brief with route evidence, a cost receipt, an interactive labour-share guess, an evidence ledger and a next action — not a chat transcript.
2. **OpenUI is doing the UI generation.** The backend asks the model for exactly one `FieldBrief` root in OpenUI Lang using the custom component library in `src/openui/library.jsx`; the Price Desk has a separate allowlisted `MarketSheet` composition contract.
3. **Facts are not improvised by the renderer.** Trace facts are normalized first in `base44/shared/fieldBrief.ts`; server-side and browser-side validation require exact product, price, route-stage, cost-percentage, labour-percentage and handoff-URL matches before rendering.
4. **The surface is interactive.** `@LockGuess()` round-trips through the host app and reveals the estimate. Price Desk calculations are deterministic and user-editable.
5. **Missing evidence stays visible.** The featured garment has no imported exact-match sale rows, so the live market composition chooses `TrueCost` plus `EvidenceGap` rather than inventing market evidence.

```text
scan / typed object / curated product context
  → deterministic trace or sanitized scan context
  → normalized facts JSON
  → LLM writes OpenUI Lang against the custom component schema
  → server parser + exact-facts contract validation, one repair retry
  → browser parser validates again
  → React renderer composes the field brief or market sheet
  → host actions round-trip back into Jejak
```

The honesty boundary is deliberate: route and cost data remain estimates with confidence labels; the ledger must include at least one limitation; the labour reveal is framed as an estimate rather than a verified wage or factory payment.

### Verification commands

```bash
npm run validate:openui
npm run lint
npm run build
deno test base44/shared/
deno test src/lib/
DENO_NO_PACKAGE_JSON=1 deno check base44/functions/*/entry.ts base44/shared/*.ts
```

Most recent recorded implementation status: lint, build, OpenUI validation, market validation, 86 Deno tests, Deno checks and 29/29 release browser assertions passed in Daytona.

## Hoodie fallback evidence

Use this only if the Lucy & Yak demonstration cannot be shown. It proves generic OpenUI scan-context continuity, not anything about Lucy & Yak.

| Artifact | What it shows |
|---|---|
| `docs/evidence/burn-the-chat/jejak-openui-demo.mp4` | Captioned production walkthrough: scan/money context → live generation → validated interface → lock-guess action → comparison-pool handoff. |
| `docs/evidence/burn-the-chat/field-live-action-roundtrip.png` | Production scan-context brief with proof panel visible: source `live`, contract `parser + facts validated`, renderer errors `0`, generation attempts `1`, facts source `scan_context`, action round-trip `Guess locked at 18%`. |
| `docs/evidence/burn-the-chat/live-scan-context-response.json` | Direct production `openuiFieldBrief` response for the seeded scan-context path; generated program validated locally with zero errors. |
| `docs/evidence/burn-the-chat/live-traceanything-response.json` | Direct production response for a fresh object trace; generated program validated locally with zero errors. |

Verified fallback facts:

- Fresh text trace: `ok: true`, `attempts: 1`, `factsSource: traceAnything`.
- Scan-context handoff: `ok: true`, `attempts: 1`, `factsSource: scan_context`.
- Browser render: zero renderer errors after parser + exact-facts validation.
- Handoff: **Open comparison** navigates to `/pool/6110`.

[Official rules](https://www.burnthechat.com/): usefulness, interface fit and polish equally weighted; *Hottest Build* by votes is separate. Changing the repo link needs a new post/review.
