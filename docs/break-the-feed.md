# Break the Feed — Mindcase contest assessment and entry plan

> Status: **first slice deployed and live-verified 23 Dec 2026**, not yet a submitted entry; Gate 1 data and Gate 2 speed passed on 23 Dec. This file owns the contest-specific wedge, scope, gates, distribution and operations. Operational status stays in [`progress.md`](./progress.md); consumer behaviour stays in [`consumer-feel.md`](./consumer-feel.md); social boundaries stay in [`social.md`](./social.md).

Contest: <https://mindcase.co/break-the-feed>. Official timeline: **register from 22 Dec 2026**, submit the tool link **26 Dec 2026 → 17 Jan 2027 11:59 PM PT**, winners announced **25 Jan 2027**, and the public tool must stay live until winners are announced. Ranking is by **verified real users** — Mindcase verifies counts, and bots, fake accounts and paid or rewarded sign-ups are disqualified. One tool per person; teams enter once and share the prize. Registration includes **$20 in Mindcase API credits**. Posting on X or elsewhere is optional; only users count. Owners keep 100% of their work.

## Verdict

Jejak is the **best pure Mindcase-data fit** in the current portfolio. The product question — **is it worth it for me?** — is universal, and the missing ingredient is exactly the kind of live product, price and review data Mindcase exposes.

It is not the safest viral candidate. OnPoint has the stronger consumer game loop and measurement foundation; Plotwist has the faster comic hook. Jejak can still win if the entry is reframed around a simple, evidence-backed shopping verdict rather than the full provenance/wager/receipt surface — and only if the data access, share preview and organic distribution are proven in the first timebox.

## Recommended entry concept: Should you buy the viral product?

> **Paste a product. Get Buy, Wait or Pass — with the evidence and assumptions visible.**

The strongest version is a consumer-speed second opinion for products already travelling through the feed. Mindcase supplies the current commercial evidence; Jejak supplies the judgment structure, cost-per-use reasoning and honest separation of fact, assumption and unknowns.

### Mindcase-powered loop

1. **Start with a supported product.** Launch curated-first with 3–5 featured products; add one paste-link input only where link resolution works reliably across the supported source.
2. **Collect the evidence once.** Use `amazon/products`, `amazon/reviews`, `google/shopping`, `asos/products`, TikTok Shop products and `tiktok-shop/reviews` as appropriate. Cache hot products with a visible fetched-at timestamp so repeated visitors do not multiply cost.
3. **Return a verdict quickly.** Buy / Wait / Pass, with cost-per-use, review red flags, alternatives, uncertainty and what would change the answer. If evidence is missing, return a labelled insufficient-evidence state — never fabricated certainty.
4. **Keep the field-journal honesty.** Reviews are owner-reported experience, not manufacturing truth. Prices are dated observations, not forecasts. Marketplace data does not prove labour or environmental conditions. Every strong claim carries its tier: observed, reported, assumed or unknown.
5. **Make the verdict shareable.** A compact receipt card carries the verdict, the strongest evidence and the key assumption — not a wall of provenance detail. The shareable moment is **“what would change my mind?”**: a use/price assumption the recipient can test.
6. **Let proof trail the loop.** Decision receipts and passkey/ledger proof may remain available elsewhere, but never block the first verdict and never appear as a visible dependency of the contest slice.

### Why the wedge is defensible

“Buy / Wait / Pass” alone is becoming commodity output for shopping AIs. Jejak's difference is the **assumption flip**: the verdict visibly changes when the shopper says how often they will use it or what they consider worth paying per use, and the app separates what was observed (price, rating, review sample), what was reported (owner reviews) and what was assumed. That is the artifact people screenshot, test and send to a friend.

## First acceptable slice

The minimum contest entry should be narrower than the current product surface:

- signed-out and usable without scanning a physical item;
- one clear input: paste an Amazon product link/ASIN (first slice) or choose a featured product once the curated shelf is live;
- verdict appears in under 30 seconds where possible, with progressive evidence while slower calls run;
- no visible dependency on Stellar, a wager pool or a passport signature;
- a shared verdict has crawler-visible preview material and opens the exact verdict context and assumptions;
- repeated checks of the same product use cached evidence with a visible timestamp;
- analytics distinguish a pageview from a completed verdict;
- failure states are labelled: API outage/rate limit/quota, stale cached snapshot, product not found, or insufficient evidence.

### Curated-first, not paste-anything

The first 48 hours should not be spent building a universal product-link parser. Launch the contest slice with a small, curated shelf of products already being discussed, fetched through Mindcase and cached. Add a pasted product URL as a second path only after at least 8–10 products across at least two sources flow through without manual repair. State supported inputs in the UI instead of failing silently on unsupported marketplaces.

## Explicit non-goals for the contest slice

- expanding provenance tracing or supply-chain inference beyond what the evidence supports;
- adding comments, profiles, followers, ratings or popularity mechanics;
- scaling the wager/social room before the consumer-speed lock exists;
- making cryptographic proof the front door;
- broad category expansion where the app cannot resolve truthful comparisons;
- implying that review sentiment establishes labour conditions, durability or environmental impact;
- uncached per-user scraping with no cost ceiling;
- inventing a verdict when price, rating or review evidence is thin.

## Measurement contract

Define a user conservatively before submitting, and keep analytics privacy-respecting: event name, product key, and a random device-local visitor id only — no email, IP, user agent, review content or fingerprinting. If Mindcase needs to verify users against these events, agree the method with them before launch.

| Event | Meaning |
|---|---|
| `verdict_start` | A person submits a product or starts a featured verdict |
| `verdict_complete` | The Buy / Wait / Pass result and evidence finish rendering |
| `assumption_changed` | The person tests a use/price assumption |
| `verdict_shared` | The person copies/shares the verdict receipt |
| `shared_arrival` | A different person opens the shared verdict |
| `shared_activation` | That recipient completes a verdict or meaningfully tests the shared one |

The count to discuss with Mindcase should be unique real people reaching `verdict_complete` (and act on it), not scans started, pageviews or social impressions. If Base44 analytics are insufficient, add a small first-party event table or privacy-respecting external analytics before acquisition begins. Build event tracking before the first acquisition post, not after.

## Validation gates

Do not commit the entry until these pass. Gate numbers are deliberately concrete so a soft “looks good” cannot pass them.

0. **Access and eligibility proof (by 24 Dec):** Mindcase API key is configured as a Base44 secret (`MINDCASE_API_KEY`, never in the client); wallet balance and $20 credits are visible; current contest rules and verified-user verification method are confirmed with Mindcase; one entry per person/team is respected. If the key or terms are still unresolved by the timebox deadline, stop and do not force the entry.
1. **Data proof:** at least **8–10 real products across at least 2 sources** flow from Mindcase rows into a verdict without manual repair, with **≥80% clean ingestion** (price, rating and review/text coverage where the source provides them). The first 3-product check is a smoke test, not the entry gate.
2. **Speed proof:** cold signed-out visitor gets an honest first verdict with cached product p50 **≤ 5s** and cold paste/lookup p95 **≤ 15s** (excluding upstream jobs that honestly report still-running); the interaction must feel like a consumer tool, not an audit.
3. **Comprehension proof:** at least **7 of 10 testers** can say whether the answer was Buy, Wait or Pass **and** name one assumption that could change it.
4. **Share proof:** a shared verdict opens with crawler-visible preview material in real chat clients (iMessage/WhatsApp/Discord/X/LinkedIn, not only a curl check) and preserves the exact evidence context and assumptions.
5. **Honesty proof:** every strong claim is tied to an observed, reported or assumed tier; unknowns remain visible rather than padded; review copy never claims labour conditions, durability or environmental truth; the insufficient-evidence state is tested.
6. **Cost proof:** hot-product caching (key, TTL, stale fallback) keeps expected API spend inside the $20 free-credit budget through 25 Jan; define a hard monthly cap and a simulated 100-user spike; include cache hits and row caps in the calculation.
7. **Failure proof:** API failure, rate limit, 401/402 quota exhaustion and product-not-found each produce a labelled insufficient-evidence state or a visibly dated cached snapshot, never fabricated certainty.

## Distribution and organic-user plan

Build is only half the contest. With verified real users as the ranking, distribution is a first-class failure mode. Posting is optional under the rules, but a repeated, specific, non-rewarded pattern is how real users arrive.

- **No incentives for sign-ups.** No paid or rewarded sign-ups, no referral rewards, no giveaway loops. They are disqualifying and would corrupt the measurement.
- **Pick what is already moving.** Seed with products already travelling through TikTok/Instagram/X conversations; publish the verdict when the product is being discussed, not on a generic launch day.
- **Post the artifact, not the app.** Each post shows one verdict and one testable assumption (“At 12 uses this flips to Wait — would you use it more?”), with the shared verdict link. Post updates and new findings as often as useful through 17 Jan; tag Mindcase as requested when posting.
- **Repeatable weekly cadence:** 3–5 verdict posts per week from 26 Dec, each aimed at a different product/community (fashion finds, gadget impulse buys, kitchen gadgets, viral TikTok Shop items), plus replies where someone is already asking “is this worth it?”.
- **Second-person loop:** a shared verdict must let a different person test the assumption without signing up. That recipient is the next `shared_activation`, not a sign-up funnel.
- **Track by source:** attach a non-personal `ref` code for each channel (X post, community, DM) so we know which community produces real verdict completions, without rewarding anyone.
- **Named owner:** one person owns the posting calendar and replies through 17 Jan; if nobody can own distribution, the entry is not ready.

## Operations through 25 Jan

The tool must stay live and public until winners are announced. Define who watches it and what happens when upstream breaks:

- Monitor `breakTheFeed` function errors, Mindcase balance/usage, cache age and site availability at least daily.
- Keep a hard spend ceiling and row caps; cache hot products and fall back to a clearly dated cached snapshot when Mindcase is unavailable or the wallet is exhausted.
- Keep a rollback path and a clear maintenance state; never let an upstream failure render a blank or fake verdict.
- Refresh any featured shelf data on a schedule and show the fetched-at date on every verdict.

## Current build slice — deployed and live-verified 23 Dec 2026

- **Access:** `MINDCASE_API_KEY` is configured in Base44 secrets (never in the client; the Mindcase console showed the account wallet with $20.00 credits). The function fails closed when the secret or upstream is unavailable.
- **Deployed:** backend/entities published via sandbox writes and checkpoint `6b2b3f747734bdf4e83d96d5` (`POST /api/apps/…/deploy`, 23 Dec 2026); site built with `npx base44 --app-id 6ace77fd3de4615d81326900 build` (bundle carries the app id) and deployed with `site deploy --no-build -y`.
- **What is live:**
  - `base44/shared/verdict.ts` — pure BUY / WAIT / PASS / INSUFFICIENT engine + Amazon and Google Shopping row normalisation, observed/reported/assumed/unknown tiers, cost-per-use flip, 16 tests.
  - `base44/functions/breakTheFeed/entry.ts` — Mindcase Amazon products + reviews, two-stage cold lookup (`stage:"product"` starts/polls the `amazon/products` job and returns the product row as a provisional verdict; `stage:"reviews"` folds the 50-review sample into the cached row). The cold lookup has a 14s server budget (15s with response margin): if the product job is still queued/running it stores a pending-job marker in `VerdictCache` and returns `still_checking: true`; the next `stage:"product"` call resumes that same job instead of starting and charging a new one. 12h `VerdictCache` with truthful stale fallback, honest not-found/unavailable/partial states, allowlisted `VerdictEvent` tracking. A diagnostic `gate1Proof` action runs five fixed Google Shopping queries through `normalizeGoogleShoppingProduct` and returns the normalized product + verdict; the query list is allowlisted so it is not an open Mindcase proxy, and Google Shopping is not exposed in the UI yet.
  - `src/pages/Verdict.jsx` + `/verdict` and `/verdict/:slug` routes — signed-out lookup, three-product curated shelf (`src/data/verdictFeatures.json`), verdict card, assumption sliders, evidence tiers, owner excerpts, unknowns and share copy.
  - Build-generated crawler previews for the three featured verdicts at `/verdict/<slug>.html` plus `/verdict/<slug>/index.html`; the browser tidies the URL to `/verdict/<slug>`. Featured shares use the `.html` link with `uses`, `cap` and `s=1`; pasted non-featured links still use `/verdict?url=…` and have no static crawler preview yet.
- **Live data smoke test (Amazon via Mindcase, 23 Dec 2026):**

| ASIN | Product | Observed row | Default call (20 uses, $2 mark) | Cold time |
|---|---|---|---|---|
| `B0BQPNMXQV` | JBL Vibe Beam | $29.95 · 4.2★ · 42,642 ratings · 50 sampled reviews · 30% ≤2★ | **Wait** — mixed reviews; flips to **Pass** at 4 uses ($7.49/use) | 25.66s first call; 2.07s cached |
| `B0BTYCRJSS` | Soundcore P20i | $22.99 · 4.4★ · 123,423 ratings · 50 sampled · 22% ≤2★ | **Wait** — mixed reviews | 26.37s |
| `B0FQFB8FMG` | AirPods Pro 3 | $149.99 · 4.5★ · 20,288 ratings · 50 sampled · 14% ≤2★ | **Pass** — $7.50/use is >3× the mark | 24.72s |

`B08N5WRWNW` returned the labelled `not_found` state after ~10s. The cached JBL call returned `cached: true` in 2.07s. Production browser checks: the shelf opens the cached AirPods verdict, `/verdict/jbl-vibe-beam.html` tidies to `/verdict/jbl-vibe-beam` with the dated snapshot, the JBL uses slider flips Wait → Pass, and the copied featured share link contains `/verdict/jbl-vibe-beam.html?uses=20&cap=200&s=1`.

- **Gate status after smoke test:**
  - Gate 0 access: passed (key in Base44 secrets, $20 credits visible; contest terms recorded above; verified-user method still to confirm with Mindcase).
  - Gate 1 data: **passed on 23 Dec 2026** — 10 live products across two Mindcase sources (5 Amazon via product + review stages, 5 Google Shopping via the allowlisted `gate1Proof` action), **9/10 clean ingestion (90%, gate ≥80%)**. Every row flowed to a verdict without manual repair; the one failure (Google `Apple AirPods Pro 3`, no rating/review count) rendered INSUFFICIENT instead of a guessed call. Full table below. Google Shopping is proof-only and not exposed in the UI yet.
  - Gate 2 speed: **passed on the 23 Dec sample** — 15s cold-lookup deadline + still-checking state deployed via checkpoint `6b2bdf182ec745ab9e275b7b` (git hash `a3536e820917d4b5701b88253977765322fdf421`, `deployed_at` `2026-12-23T14:48:18.097637Z`). `stage:"product"` now starts the `amazon/products` job and polls it server-side within a 14s budget; if still queued/running it returns `still_checking: true` and stores a pending-job marker so the next call resumes the same job (no duplicate charge). Live Mindcase cold sample of 14 fresh ASINs: first response p50 **9.48s**, p95 **14.20s** (all ≤15s); 3/14 returned the honest still-checking state at 14.10–14.20s and resumed to the product row 1.28–2.49s later on the same job; the other 11 returned a product row on the first call (8.71–11.17s). Cached product rows measured **0.30s, 0.34s, 1.23s**; cached full verdict `B09B8V1LZ3` **0.56s** (cached p50 well inside ≤5s). Earlier browser check on `B0D1XD1ZV3` still stands for provisional call (2.5s) and review firm-up (28.7s). Not yet exercised in a real browser: the new still-checking card (API state verified live; UI branch built and linted). Two fresh rows from the earlier sample (Echo Dot 3rd gen, MacBook Air M3) returned no price and would render INSUFFICIENT — kept as data-quality observations; the formal Gate 1 proof below passes.
  - Gate 3 comprehension: not run (needs 7/10 testers).
  - Gate 4 share: static preview pages exist and were checked by curl + browser, but real chat-client unfurling (iMessage/WhatsApp/Discord/X/LinkedIn) is still untested; non-featured pasted links have no static preview.
  - Gate 5 honesty: not-found and insufficient-evidence states verified live; partial/stale, API failure/rate-limit/quota states are implemented but not yet exercised live.
  - Gate 6 cost: live testing across the smoke test, speed sample and Gate 1 proof is roughly $0.65 at Mindcase list rates — confirm against billing; 12h cache, bounded polling and a 50-review cap are in place, but a hard monthly cap / simulated 100-user spike calculation remains.
  - Gate 7 failure: `not_found` and the missing-evidence INSUFFICIENT path verified; outage/quota/rate-limit states still need live fault tests.
- **Still pending:** comprehension test, real chat-client share test, cost/failure fault tests, organic distribution owner/calendar, and submission.

### Gate 1 data proof — 23 Dec 2026

Method: 5 Amazon ASINs through `stage:"product"` then `stage:"reviews"` (the fix ensures a freshly cached provisional row still fetches reviews), and 5 allowlisted Google Shopping queries through `gate1Proof`; each normalized row is passed through `computeVerdict` at the default assumptions (20 uses, $2.00 per-use mark). Clean ingestion means title, price, rating, rating/review count, and review coverage where the source provides it (Amazon review sample > 0; Google review count). The proof ran against checkpoint `6b2be3bfc27f865cfab44fc0` (git hash `1db0219d010aae03e1aaba23ae4a510f390a5428`, `deployed_at` `2026-12-23T15:07:54.719838Z`).

| Source | Product | Observed row | Default call | Clean |
|---|---|---|---|---|
| Amazon | AirPods 5 (`B0HJB69GJL`) | $99.99 · 4.5★ · 1,306 ratings · 50 sampled reviews · 14% ≤2★ | Wait | yes |
| Amazon | EarPods USB-C (`B0DCH8VDXF`) | $19.00 · 4.5★ · 21,624 ratings · 50 sampled · 20% ≤2★ | Wait | yes |
| Amazon | AirTag 2nd gen (`B0GJTFXNRX`) | $23.00 · 4.6★ · 15,320 ratings · 50 sampled · 24% ≤2★ | Wait | yes |
| Amazon | Roku Streaming Stick HD (`B0DXXYS4BJ`) | $19.00 · 4.6★ · 28,360 ratings · 50 sampled · 10% ≤2★ | Buy | yes |
| Amazon | iPad 11-inch A16 (`B0DZ77D5HL`) | $449.00 · 4.7★ · 31,455 ratings · 50 sampled · 8% ≤2★ | Pass | yes |
| Google | Apple AirPods Pro 3 (Apple) | $269.00 · rating and review count missing | INSUFFICIENT | **no** |
| Google | JBL Vibe Beam 2 (eBay) | $57.14 · 4.2★ · 2,900 reviews | Wait | yes |
| Google | Stanley Quencher H2.0 (Shop) | $18.00 · 4.4★ · 118,000 reviews | Buy | yes |
| Google | Dyson Airwrap i.d. (Dyson Official) | $499.99 · 4.6★ · 44,000 reviews | Pass | yes |
| Google | PlayStation 5 Slim Console (GameStop) | $689.99 · 4.6★ · 20,000 reviews | Pass | yes |

**Result: 9/10 clean (90%) — Gate 1 passes.** Ingestion failure: the Google Shopping row for `Apple AirPods Pro 3` returned no rating or review count; it was kept as a visible failure and produced INSUFFICIENT rather than a guessed verdict.

## Main risks

- **Complexity.** The full product currently contains scan, provenance, market, social, wager and proof concepts. The contest entry needs one loop.
- **Access and data reality.** API access, marketplace coverage, review depth, latency, terms and whether links resolve cleanly are unproven until the key is live. Do not mistake the product concept for data proof.
- **Ledger friction.** Proof is differentiated but too slow/fragile as a visible dependency of casual use. Keep it asynchronous or optional.
- **Data mismatch.** Marketplace reviews and prices do not answer Jejak's deepest provenance questions. The contest wedge should stay in the narrower “second opinion before you buy” lane.
- **Cost and latency.** Pulling many reviews per user can become expensive and slow. Cache aggressively, bound row counts and budget through 25 Jan, not just through launch.
- **Share previews.** Client-side OG injection is not enough for feed distribution; this was already identified in the progress log and is a known stack constraint. A shared verdict needs a crawler-visible static/prerendered page.
- **Distribution.** The product needs a repeatable organic posting pattern and a named owner; no rewarded sign-ups. Reach is a contest input, not an afterthought.

## Timebox and decision rule

- **23 Dec (done):** key configured and wallet/terms recorded; Gate 1 data proof passed (10 products across Amazon + Google Shopping, 90% clean) and Gate 2 speed passed (cold first response p95 14.2s, cached p50 sub-second); one-loop verdict page, cached transport, share link and featured crawler previews live.
- **24–26 Dec:** browser-exercise the still-checking state, start the comprehension test, run real chat-client share, honesty/fault and cost gates; name a distribution owner; submit on 26 Dec if remaining gates pass or have a dated bounded plan.
- **26 Dec:** go/no-go. **Go** only if gates 0–7 pass or have a dated, bounded plan for the remaining gap, a curated shelf works end to end, and a named owner has the posting calendar. Then submit the link and start organic distribution.
- **No-go:** if Mindcase access, link ingestion, share previews or honest failure handling are still unresolved by the timebox, do not force the entry. Choose OnPoint or Plotwist if the primary objective is maximum feed-native sharing; the contest rewards verified users, not the completeness of the existing product vision.
