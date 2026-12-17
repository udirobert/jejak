# Burn the Chat — Jejak field brief

> Submission working document for the OpenUI buildathon. The implementation is deployed; the public post and entry form are still the final step.
>
> **17 Dec:** this document describes the hoodie entry, which is now the
> **fallback** path — the verified hoodie capture/copy stands if the Lucy & Yak
> market demo is not ready in time. The unified plan in
> `docs/unified-build-plan.md` is the current spec; do not present hoodie
> evidence as Lucy & Yak evidence, and re-shoot the video for the new demo.
>
> **Lucy & Yak flow:** one curated SKU linked
> through `/trace?sample=lucy-yak-original` → `/field?piece=lucy-yak-original` →
> `/market?piece=lucy-yak-original`. The trace is a labelled curated specimen,
> not a photo scan. The field brief is a labelled local OpenUI example
> (`src/openui/featuredBrief.js`) built on the brand's public listing and
> supplier list — https://lucyandyak.com/pages/our-supplier-partners (checked
> 17 Dec) — with an optional explicit **Generate live brief** that must use
> the curated scan context and match the shared facts contract or it fails
> closed to the labelled example. The desk shows the £59.00 + £4.95 brand
> quote, an editable break-even, and zero resale.
>
> **No market rows are claimed for this variant.** A free search found no
> verified dated matching sale: eBay UK 178344756382 is out of stock (does not
> establish a sale, date or style match) and 278445314909 is floral, not plain
> black — both excluded. Live public entry:
> https://jejak.base44.app/trace?sample=lucy-yak-original

## Production proof · 17 Dec 2026

- [Field brief](https://jejak.base44.app/field?piece=lucy-yak-original): **Generate live brief** used the curated £59 UK 12 Regular input. [Trimmed response](./evidence/burn-the-chat/lucy-yak-live-brief.json) and [locked guess](./evidence/burn-the-chat/lucy-yak-live.png) show `scan_context`, one attempt, zero renderer errors and a 10% guess against a 2% illustrative split. This was not a camera scan.
- Use the sidebar **Check cost per wear** for the [same garment](https://jejak.base44.app/market?piece=lucy-yak-original). Both generated handoff buttons in this capture target `/atlas`; only the curated program directly links the desk from its handoff card.
- One authenticated Base44 CLI SDK invocation of `openuiMarket` with `{"mode":"buy","asks":false,"sold":false,"basket":false}` returned `root = MarketSheet([TrueCost("wear"), EvidenceGap("listings")])`. This verifies the production function, not a signed-in browser recording. The public default is locally composed.
- The production guest journey showed £63.95 delivered, 52 wears initially and 103 when alternative wears doubled. Reload restored the starting scenario at 320px. No sale evidence was imported.

## Curated walkthrough (local build)

Preview capture: `docs/evidence/burn-the-chat/jejak-wears-preview.mp4` —
a silent, captioned ~1 minute walkthrough of the curated Lucy & Yak flow
recorded from the real local build (no staged responses).

**What it proves:** the same variant carries through specimen → curated OpenUI
field brief → price desk; the brand's £59 + £4.95 figures are attributed; the
break-even comparison reverses when one assumption changes; resale starts at
zero with the gap named.

**What this preview alone does not prove:** live model generation for this SKU,
signed-in browser market composition, any second-hand sale or asking price, and
Monid evidence for this variant. Production generation and the authenticated
`openuiMarket` function were verified separately in the production-proof section
above; the preview is still a local walkthrough, not the final submission cut.

**Submission prep (not submitted):** ~60s cut outline per
`docs/unified-build-plan.md`; gates before posting — live proof or the hoodie
fallback, Monid opt-in only if actually used, public post verified against
the actual repo link.

## Entry

| Field | Value |
|---|---|
| Project name | **Jejak — How many wears make it worth it?** |
| Track | **Application** |
| One line | Scan a product and get a generated evidence interface, then change the ownership assumptions and watch the purchase verdict reverse. |
| Live app | https://jejak.base44.app/trace?sample=lucy-yak-original |
| Continuity flow | Specimen → `/field?piece=lucy-yak-original` → sidebar **Check cost per wear** → `/market?piece=lucy-yak-original` |
| Repo | https://github.com/udirobert/jejak |
| Demo video | **Pending final production cut.** Local preview source: `docs/evidence/burn-the-chat/jejak-wears-preview.mp4`; hoodie fallback: `docs/evidence/burn-the-chat/jejak-openui-demo.mp4` |

## What the demo proves

1. **The answer is the interface.** A scan or typed object becomes a field brief with route evidence, a cost receipt, an interactive labour-share guess, an evidence ledger and a next action. There is no chat transcript.
2. **OpenUI is doing the UI generation.** The backend prompt asks the model for exactly one `FieldBrief` root in OpenUI Lang using the custom component library in `src/openui/library.jsx`.
3. **Facts are not improvised by the renderer.** Trace facts are normalized first in `base44/shared/fieldBrief.ts`; server-side and browser-side validation require exact product, price, route-stage, cost-percentage, labour-percentage and handoff-URL matches before rendering.
4. **The surface is interactive.** `@LockGuess()` round-trips through the host app and reveals the estimate; `@OpenUrl(poolUrl)` navigates into Jejak's live comparison pool.
5. **The scan flow carries continuity.** From the sample hoodie trace, **Compose field brief** deep-links to `/field?object=Everyday%20Hoodie%2C%20%C2%A3120&autostart=1`; production reports `facts source: scan_context` and preserves `£120`, labour `2%` and `/pool/6110`.

## Production evidence

| Artifact | What it shows |
|---|---|
| `docs/evidence/burn-the-chat/jejak-openui-demo.mp4` | Captioned production walkthrough: scan/money context → live generation → validated interface → lock-guess action → comparison-pool handoff. |
| `docs/evidence/burn-the-chat/field-live-action-roundtrip.png` | Production scan-context brief with proof panel visible: source `live`, contract `parser + facts validated`, renderer errors `0`, generation attempts `1`, facts source `scan_context`, action round-trip `Guess locked at 18%`. |
| `docs/evidence/burn-the-chat/live-scan-context-response.json` | Direct production `openuiFieldBrief` response for the seeded scan-context path; generated program validated locally with zero errors. |
| `docs/evidence/burn-the-chat/live-traceanything-response.json` | Direct production response for a fresh object trace; generated program validated locally with zero errors. |

Verified production facts:

- Fresh text trace: `ok: true`, `attempts: 1`, `factsSource: traceAnything`.
- Scan-context handoff: `ok: true`, `attempts: 1`, `factsSource: scan_context`.
- Browser render: zero renderer errors after parser + exact-facts validation.
- Handoff: **Open comparison** navigates to `/pool/6110`.

## Architecture note for judges

```text
scan / typed object
  → deterministic trace or sanitized scan context
  → normalized facts JSON
  → LLM writes OpenUI Lang against the custom component schema
  → server parser + exact-facts contract validation, one repair retry
  → browser parser validates again
  → React renderer composes FieldBrief, ScanHero, RouteStrip,
    MoneyReceipt, GuessChallenge, EvidenceLedger and HandoffCard
  → host actions round-trip back into Jejak
```

The honesty boundary is deliberate: route and cost data remain estimates with confidence labels; the ledger must include at least one `limit` note; the labour reveal is framed as an estimate rather than a verified wage or factory payment.

## Verification commands

```bash
npm run validate:openui
npm run lint
npm run build
deno test base44/shared/
deno test src/lib/
DENO_NO_PACKAGE_JSON=1 deno check base44/functions/*/entry.ts base44/shared/*.ts
```

Current local status: all pass. Shared + frontend Deno suites: 78 tests.


## Entry-form copy

The live form asks for these fields. Maker name and email/sign-in are intentionally left for the user.

| Field | Paste / choose |
|---|---|
| Your name | **User to fill** |
| Email | **User to fill / sign in** |
| Project title | `Jejak — How many wears make it worth it?` |
| One line | `Open a product and get a generated evidence interface, then change the ownership assumptions and watch the purchase verdict reverse.` |
| Track | `Application` |
| Repo or package link | `https://github.com/udirobert/jejak` |
| Demo video, 2 min | **Pending final production capture on YouTube or Loom.** Do not use the hoodie fallback for the Lucy & Yak entry. |
| Leaderboard selection | Checked |
| Monid selection | Unchecked by default — opt in only if the entry actually shows a dated Monid capture/import on screen. Never claim it off the Nike snapshot alone. |

Record the new ~1-minute demo on YouTube or Loom and supply that URL — do not reuse the hoodie `.mp4` for the Lucy & Yak demo, and caption the actual audited path rather than passing mocks off as live. (The form did accept a GitHub `.mp4` blob link for the old video.) Sign-in is email OTP or Google inside the entry modal. After details are saved, the second step asks for the public X/LinkedIn post link.

## Submission checklist

- [x] Application deployed and publicly reachable.
- [x] Production live-generation evidence captured.
- [ ] Final production demo video captured and captioned (local preview exists).
- [x] Repo implementation present locally.
- [x] Commit and push the implementation so the repo link contains this work (`ff8ff40`).
- [ ] Post publicly on X or LinkedIn tagging `@openuidev` / OpenUI.
- [ ] Save the build on https://www.burnthechat.com/ with name, one-liner, track, repo link, video and live link.

## X post draft

```text
The price tag is only half the story.

Jejak turns a product into the interface for the decision: route evidence, a labour-guess challenge, then a break-even price desk.

Change the wears or resale assumptions and the verdict can reverse.

Live: https://jejak.base44.app/trace?sample=lucy-yak-original
@openuidev
```

## LinkedIn post draft

```text
Jejak's Burn the Chat entry turns a product into the interface for the decision, not a chat reply.

The featured example follows one pair of Lucy & Yak Original dungarees through a generated field brief and into a break-even price desk. The field brief shows route evidence, a cost receipt, an interactive labour-share guess and what the evidence cannot establish. The desk then asks the question a shopper can actually answer: how many times would you wear it?

Change the expected wears, resale assumption or alternative and the verdict can reverse. That matters more to me than a calculator with a predetermined winner.

The model writes OpenUI Lang against a custom component schema, but Jejak normalizes and validates the facts before rendering. Locking a guess is a real action round-trip; missing resale evidence remains a visible gap rather than becoming an invented forecast.

Live: https://jejak.base44.app/trace?sample=lucy-yak-original

Built for Burn the Chat by OpenUI. @openuidev
```

## Demo narration guide

If the entry form or post needs a spoken caption, use this 45-second script:

> This is Jejak. The featured garment is a labelled example, not a camera scan: Lucy & Yak Original dungarees, black cotton, UK twelve regular. Jejak generates a field brief around the evidence: a possible route, an illustrative cost split, and a labour-share challenge. I lock a guess, the action round-trips through the app, and the estimate appears beside its limitations. Then the same garment moves into the Price Desk. The delivered cost is sixty-three pounds ninety-five; resale starts at zero because no matching sale was verified. At twenty wears for a twenty-five-pound alternative, the threshold is fifty-two wears. Change the alternative to forty wears and the answer reverses. The point is not that the expensive garment wins. The point is that you can see when it does.
