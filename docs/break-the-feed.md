# Break the Feed — Mindcase contest assessment and entry plan

> Status: **committed sole candidate 23 Dec 2026; verdict slice deployed and live-verified**, not yet submitted because the submission window opens 26 Dec. Gate 1 data and Gate 2 speed passed on 23 Dec; a nine-product shelf across six categories is live with a verdict-card share CTA, first-party completion measurement and crawler previews verified for all nine. This file owns the contest-specific wedge, scope, gates, distribution and operations. Operational status stays in [`progress.md`](./progress.md); consumer behaviour stays in [`consumer-feel.md`](./consumer-feel.md); social boundaries stay in [`social.md`](./social.md).

Contest: <https://mindcase.co/break-the-feed>. Official timeline: **register from 22 Dec 2026**, submit the tool link **26 Dec 2026 → 17 Jan 2027 11:59 PM PT**, winners announced **25 Jan 2027**, and the public tool must stay live until winners are announced. Ranking is by **verified real users** — Mindcase verifies counts, and bots, fake accounts and paid or rewarded sign-ups are disqualified. One tool per person; teams enter once and share the prize. Registration includes **$20 in Mindcase API credits**. Posting on X or elsewhere is optional; only users count. Owners keep 100% of their work. **Live page re-read 23 Dec 2026:** 321 participants; FAQ defines a user as “A real person who uses your tool. We check counts with you before winners are announced.” Direct confirmation of the verification method was requested by X DM on 23 Dec; reply pending.

## Verdict

Jejak is the **best pure Mindcase-data fit** in the current portfolio and, as of 23 Dec, the committed sole candidate. The product question — **is it worth it for me?** — is universal, and the missing ingredient is exactly the kind of live product, price and review data Mindcase exposes.

Plotwist still has the faster comic hook, but it has no equivalent Mindcase implementation. Jejak now has the lower execution risk: a signed-out live loop, cached real product data, measurement, verdict-specific share cards, a cost guard and a public X unfurl. The remaining contest risk is not whether the tool can be built; it is whether strangers understand it and whether the user-owned distribution calendar is executed honestly.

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

The count to discuss with Mindcase should be unique real people reaching `verdict_complete` (and act on it), not scans started, pageviews or social impressions. The first-party `VerdictEvent` table now records the contract above. Build event tracking before the first acquisition post, not after.

Operational count:

```sh
cat scripts/breakfeed-metrics.mjs | npx base44 exec --privileged
```

The script counts only events inside the contest window, **26 Dec 2026 00:00 UTC → 18 Jan 2027 07:59:59.999 UTC** (17 Jan 2027 11:59 PM PT), so pre-launch agent testing cannot inflate the contest metric and post-deadline traffic cannot extend it. It reports unique visitors, verdict-start and verdict-complete visitors, completion rate, shares, shared arrivals/activations, and breakdowns by `ref` and product. Overall and per-bucket unique visitors are deduped within each bucket, so a visitor with multiple refs or products is counted in each bucket. Undated, pre-window, post-window and missing-`visitor_id` rows are reported separately with warnings; if the 20,000-row cap truncates the read, the script sets `truncated: true`, emits a warning and exits 2 rather than presenting a silently incomplete count. Live verification on 23 Dec: production wrote all six event types, including a featured Roku `verdict_complete` at 17:25 UTC; a separate cached JBL click from `/verdict?ref=measurement-check` wrote `verdict_start` and `verdict_complete` rows with `ref="measurement-check"` at 18:51 UTC, proving channel refs survive featured-shelf activation. The metrics script read the pre-launch rows and correctly counted **0 contest-window users** because all were before 26 Dec.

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

### Gate 3 comprehension test — five-minute script

Run with 10 people who have not seen the page. Do not explain the product before they finish; record only what they say. Pass = at least 7/10 can state the call (Buy, Wait or Pass) and name one assumption that changes it.

1. Send them a featured verdict link (for example `/verdict/jbl-vibe-beam.html?uses=20&cap=200&s=1&ref=gate3`). Do not name the verdict.
2. Ask: “What is this page telling you to do with this product?” Record the call: Buy / Wait / Pass / unsure.
3. Ask: “What would have to be true for that answer to change?” Record any assumption — uses, price per use, review share — in their words.
4. Let them move one slider or change one value. Ask: “Did the answer change? Why?”
5. Ask: “What part of this is a guess, and what part comes from the product data?” Optional diagnostic; not required for a pass.
6. Thank them and do not coach an answer mid-task.

Score each tester pass/fail and keep raw notes privately; do not publish tester identities. Current score: **0/10**.

### Gate 3 recruitment plan — owner: Buffy

**Objective:** recruit and score 10 first-time testers; pass at 7/10. A tester counts only after opening the page and answering both core questions without coaching.

**Rules for every recruitment post**

- Link the neutral `/verdict` shelf, not a verdict preview page, so a Reddit link card cannot reveal the call. Ask the tester to choose JBL Vibe Beam.
- State the ask plainly: about 5 minutes, one page, no sign-up, no email, no personal data, no reward or incentive. Never offer an incentive; rewarded sign-ups are disqualifying and would contaminate the test.
- Do not name the verdict or the assumption in the public ask. Ask testers not to read other replies before answering.
- Read each community's rules before posting; use the required title tags and format; one post per community; do not cross-post the same link in a burst.
- Keep identities private: log only a tester ID (T1–T10), channel, date, call, assumption quote and pass/fail.

**Live recruitment posts — 23 Dec 2026**

| Community | Post | Ref | Status |
|---|---|---|---|
| r/alphaandbetausers | https://www.reddit.com/r/alphaandbetausers/comments/1ys0nmd/web_beta_need_10_people_to_blindtest_a_5minute/ | `gate3_reddit_alpha` | Live; 0 replies |
| r/SideProject | https://www.reddit.com/r/SideProject/comments/1ys0obg/jejak_i_need_10_people_to_blindtest_a_5minute/ | `gate3_reddit_sideproject` | Live; 0 replies |
| r/betatests | https://www.reddit.com/r/betatests/comments/1ys0ocb/opportunity_blindtest_a_5minute_buywaitpass/ | `gate3_reddit_betatests` | Live; AutoModerator guide reply only |

**Public ask**

> I built a free web tool that reads the current price and owner reviews for an Amazon product, then calls it Buy, Wait or Pass and shows what would change the answer. I need 10 people who have not seen it before to try one page for about 5 minutes. No sign-up, no email, no personal data, no reward or incentive. Open the verdict page and choose JBL Vibe Beam from the featured shelf, then reply with: (1) What is this page telling you to do with this product — Buy, Wait or Pass? (2) What would have to be true for that answer to change? (3) Optional: move one slider or change one value. Did the answer change, and why?

**Follow-up cadence**

- Check Reddit comments and DMs at least twice daily while recruiting; answer clarifying questions without revealing the call or coaching the answer.
- Thank each tester; do not argue with their reading.
- If fewer than 5 completed testers by 24 Dec, add one more rule-checked community and a tester ask from @persidiandotcom; do not duplicate-spam the same link.
- If a tester has already seen the page or read the call, record them as excluded, not as a pass.
- Stop at 10 scored testers and publish only the aggregate pass rate; raw notes stay private.

**Tracker:** use the private scoring sheet below (T1–T10); log the channel and date for each tester. Recruitment status: **0/10 completed**; three Reddit posts live, awaiting first replies (23 Dec 2026).

Copy-paste recruitment note:

> I am testing a five-minute shopping page, not you. Could you open this page as if you had found it online, choose **JBL Vibe Beam** from the featured shelf, and use it without asking me anything first? https://jejak.base44.app/verdict?ref=gate3 — afterwards I will ask two quick questions. The shelf link is deliberate so the chat preview cannot reveal the call.

Private scoring sheet:

| Tester | Call correctly named? | Assumption named? | Moved a control? | Pass? | Exact confusing words |
|---|---|---|---|---|---|
| 1 | Buy / Wait / Pass / unsure | | | yes/no | |
| 2 | Buy / Wait / Pass / unsure | | | yes/no | |
| 3 | Buy / Wait / Pass / unsure | | | yes/no | |
| 4 | Buy / Wait / Pass / unsure | | | yes/no | |
| 5 | Buy / Wait / Pass / unsure | | | yes/no | |
| 6 | Buy / Wait / Pass / unsure | | | yes/no | |
| 7 | Buy / Wait / Pass / unsure | | | yes/no | |
| 8 | Buy / Wait / Pass / unsure | | | yes/no | |
| 9 | Buy / Wait / Pass / unsure | | | yes/no | |
| 10 | Buy / Wait / Pass / unsure | | | yes/no | |

## Distribution and organic-user plan

Build is only half the contest. With verified real users as the ranking, distribution is a first-class failure mode. Posting is optional under the rules, but a repeated, specific, non-rewarded pattern is how real users arrive.

- **No incentives for sign-ups.** No paid or rewarded sign-ups, no referral rewards, no giveaway loops. They are disqualifying and would corrupt the measurement.
- **Pick what is already moving.** Seed with products already travelling through TikTok/Instagram/X conversations; publish the verdict when the product is being discussed, not on a generic launch day.
- **Post the artifact, not the app.** Each post shows one verdict and one testable assumption (“At 12 uses this flips to Wait — would you use it more?”), with the shared verdict link. Post updates and new findings as often as useful through 17 Jan; tag Mindcase as requested when posting.
- **Repeatable weekly cadence:** 3–5 verdict posts per week from 26 Dec, each aimed at a different product/community (fashion finds, gadget impulse buys, kitchen gadgets, viral TikTok Shop items), plus replies where someone is already asking “is this worth it?”.
- **Second-person loop:** a shared verdict must let a different person test the assumption without signing up. That recipient is the next `shared_activation`, not a sign-up funnel.
- **Track by source:** attach a non-personal `ref` code for each channel (X post, community, DM) so we know which community produces real verdict completions, without rewarding anyone.
- **Named owner:** one person owns the posting calendar and replies through 17 Jan; if nobody can own distribution, the entry is not ready.

### Launch post drafts — X live, TikTok/YouTube held for 26 Dec

X, TikTok and YouTube are logged in via ego-browser. The X launch post below went live on 23 Dec 2026 from @persidiandotcom and rendered the verdict card; the TikTok and YouTube drafts are ready for the 26 Dec window. Copy rules: no emojis, no stake language, no fake counts or urgency, no claims about labour, durability or environmental truth. Use one featured link per channel with its `ref` code; send the reader to a specific verdict and one testable assumption.

**X (launch, posted 23 Dec 2026 — https://x.com/persidiandotcom/status/2135781717457973702):**
> Paste an Amazon link. Jejak reads the current price and owner reviews, then calls it Buy, Wait or Pass — and shows the assumption that changes the answer. Here is Roku Streaming Stick HD at 20 uses and a $2 per-use mark: https://jejak.base44.app/verdict/roku-streaming-stick-hd.html?uses=20&cap=200&s=1&ref=x
> Is $0.95 a use worth it to you?

**X follow-up:**
> Apple AirPods 5 at 20 uses is $5.00 a use, so Jejak says Wait; it gets under a $2 mark at 50 uses. Move the slider and see what changes: https://jejak.base44.app/verdict/airpods-5.html?uses=20&cap=200&s=1&ref=x

**TikTok (caption; pair with a screen recording of the JBL slider flipping Wait to Pass):**
> $29.95 JBL Vibe Beam at 20 uses is $1.50 a use. Jejak says Wait because 30% of the sampled owner reviews sit at 2 stars or below. Change the uses to 4 and it flips to Pass. Would you actually use it that much? Link in bio: https://jejak.base44.app/verdict/jbl-vibe-beam.html?uses=20&cap=200&s=1&ref=tiktok

**YouTube (Community post / Shorts description):**
> A 30-second look at Jejak's Break the Feed check: one Amazon product, current price, owner evidence, and one assumption that can flip the verdict. Try the Roku Streaming Stick HD check: https://jejak.base44.app/verdict/roku-streaming-stick-hd.html?uses=20&cap=200&s=1&ref=youtube
> What would you need to know before buying it?

### Submission package and 26 Dec–17 Jan calendar

**Owner:** the user, confirmed through 17 Jan. The agent can prepare copy, screenshots, measurement reads and reconciliation, but the user owns account posting and replies.

Submission package to copy when the window opens:

- **Tool URL:** `https://jejak.base44.app/verdict`
- **Best first artifact for channel posts:** `https://jejak.base44.app/verdict/roku-streaming-stick-hd.html?uses=20&cap=200&ref=submission`
- **Short description:** “Paste an Amazon link or open a featured product. Jejak reads the current price and owner-review evidence through Mindcase, calls it Buy, Wait or Pass, and shows the use or price assumption that can change the answer.”
- **Measurement statement:** “We count privacy-preserving unique device-local visitors who reach `verdict_complete`; channel/product breakdowns use non-personal `ref` codes. We do not count pageviews, shares, bots, paid sign-ups or rewarded sign-ups as users.”
- **Question sent to Mindcase on 23 Dec by X DM from `@thisyearnofear`:** “Can you confirm how you want verified user counts reported? We count privacy-preserving unique device-local visitors who reach `verdict_complete`, with channel/product `ref` breakdowns. Is that sufficient, and do you need a raw event export or live dashboard access?” Reply pending; check that X inbox before submission. Do not turn this into a public post.

Calendar — 3–5 useful posts or distribution actions per week, not random volume. Every post uses one product, one assumption and one channel-specific `ref`; no incentives, fake counts or urgency.

| Date | Action | Product / ref | Success check |
|---|---|---|---|
| Fri 26 Dec | Submit the tool link; publish the held TikTok and YouTube drafts; post the X follow-up rather than reposting the same Roku card | TikTok JBL `ref=tiktok-jbl`; YouTube Roku `ref=yt-roku`; X AirPods `ref=x-airpods` | submission receipt saved; each post opens the correct verdict; first contest-window events visible |
| Sat 27–Sun 28 Dec | light replies only while SmartSpectra/Full Orbit deadlines finish | existing posts | no new feature work; answer real questions |
| Mon 29 Dec | after the Full Orbit deadline, post one slider-flip clip/screenshot | JBL `ref=x-jbl-flip` | clip shows Wait → Pass assumption flip |
| Wed 31 Dec | TikTok/Short post | Echo Dot `ref=tiktok-echo` | completion events arrive with that ref |
| Fri 2 Jan | X post | AirTag `ref=x-airtag` | compare completion rate with Roku/AirPods posts |
| Mon 5 Jan | YouTube Community/Short | iPad Pass example `ref=yt-ipad` | shared arrivals and activations measured |
| Wed 7 Jan | TikTok post | EarPods `ref=tiktok-earpods` | completion events arrive with that ref |
| Fri 9 Jan | X post | Soundcore `ref=x-soundcore` | compare product/channel performance |
| Mon 12 Jan | reply where people are already asking “is this worth it?”; do not spray links into unrelated threads | best-performing product `ref=community` | shared activations, not just clicks |
| Wed 14 Jan | repeat the best-performing product/channel format with a fresh assumption question | winner `ref=best-followup` | completion rate equal or better than first post |
| Fri 16 Jan | final comparison post: one Buy, one Wait, one Pass | Roku/JBL/iPad `ref=x-final` | final-week activation push |
| Sat 17 Jan | verify submission link, public availability, balance, cached shelf and final metrics before 11:59 PM PT | no new feature | final evidence snapshot recorded |

Daily ten-minute operations check during the window:

```sh
cat scripts/breakfeed-metrics.mjs | npx base44 exec --privileged
```

Also check the Mindcase console balance/run history, open `/verdict` signed out, and scan Base44 function errors. Record anomalies in `docs/progress.md`; do not inflate the count with the owner's own test events after launch.

## Operations through 25 Jan

The tool must stay live and public until winners are announced. Define who watches it and what happens when upstream breaks:

- Monitor `breakTheFeed` function errors, Mindcase balance/usage, cache age and site availability at least daily.
- Keep a hard spend ceiling and row caps; cache hot products and fall back to a clearly dated cached snapshot when Mindcase is unavailable or the wallet is exhausted.
- Keep a rollback path and a clear maintenance state; never let an upstream failure render a blank or fake verdict.
- Refresh any featured shelf data on a schedule and show the fetched-at date on every verdict.

### Failure-state verification runbook

Already live-verified: `not_found` (`B08N5WRWNW`), unsupported input, missing-evidence INSUFFICIENT (Google AirPods Pro 3), and the successful budget-check path on live runs. The remaining failure paths need controlled upstream or secret conditions; do not mutate production secrets or cache rows while users may be active.

- **Missing/invalid key:** in a staging function or maintenance window, unset or replace `MINDCASE_API_KEY` with a non-`mk_live_` value → expect `evidence_unavailable` and a labelled unavailable UI, never a verdict.
- **401 / 402 / 429 / outage:** point a staging function at a failing mock or induce an upstream error → expect `evidence_unavailable` (or `upstream_code`), optionally a visibly dated stale snapshot when a cached product exists.
- **Budget cap:** in staging, set `MINDCASE_BALANCE_FLOOR_USD` above the live balance → expect `budget_capped` on a cold product and a dated stale snapshot when a cached product exists; no new paid Mindcase run.
- **Record for each:** request, response code, `upstream_code`, `stale`, `fetched_at`, and whether the UI showed a labelled unavailable/stale state. Add the result to this file and `docs/progress.md`; do not mark Gate 7 passed until all four upstream classes are exercised.

## Current build slice — deployed and live-verified 23 Dec 2026

- **Access:** `MINDCASE_API_KEY` is configured in Base44 secrets (never in the client). The Mindcase console was rechecked on 23 Dec: **$18.73 available, $1.27 used (6%) of the $20.00 credit**. The function fails closed when the secret or upstream is unavailable.
- **Deployed:** the initial backend/entities slice was published via sandbox writes and checkpoint `6b2b3f747734bdf4e83d96d5` (`POST /api/apps/…/deploy`, 23 Dec 2026). The **latest backend checkpoint is `6b2be8268360010c591eb212`** (deployed `2026-12-23T15:26:58.883284Z`), which includes the cold-lookup deadline (`6b2bdf182ec745ab9e275b7b`), Google Shopping proof action (`6b2be3bfc27f865cfab44fc0`) and budget guard/24h cache. The site was built with `npx base44 --app-id 6ace77fd3de4615d81326900 build` (bundle carries the app id) and deployed with `site deploy --no-build -y`.
- **What is live:**
  - `base44/shared/verdict.ts` — pure BUY / WAIT / PASS / INSUFFICIENT engine + Amazon and Google Shopping row normalisation, observed/reported/assumed/unknown tiers, cost-per-use flip, 16 tests.
  - `base44/functions/breakTheFeed/entry.ts` — Mindcase Amazon products + reviews, two-stage cold lookup (`stage:"product"` starts/polls the `amazon/products` job and returns the product row as a provisional verdict; `stage:"reviews"` folds the 50-review sample into the cached row). The cold lookup has a 14s server budget (15s with response margin): if the product job is still queued/running it stores a pending-job marker in `VerdictCache` and returns `still_checking: true`; the next `stage:"product"` call resumes that same job instead of starting and charging a new one. 24h `VerdictCache` with truthful stale fallback, honest not-found/unavailable/partial states, allowlisted `VerdictEvent` tracking. Before every new paid Mindcase run it checks `GET /v1/balance` and refuses with `budget_capped` if the run would leave less than a $2.00 wallet floor (configurable via `MINDCASE_BALANCE_FLOOR_USD`); cached hits and resumed pending jobs skip that check, and an unreadable balance fails closed as `budget_unavailable`. A diagnostic `gate1Proof` action runs five fixed Google Shopping queries through `normalizeGoogleShoppingProduct` and returns the normalized product + verdict; the query list is allowlisted so it is not an open Mindcase proxy, and Google Shopping is not exposed in the UI yet.
  - `src/pages/Verdict.jsx` + `/verdict` and `/verdict/:slug` routes — signed-out lookup, nine-product curated shelf across six categories (`src/data/verdictFeatures.json`: wireless earbuds, wired earbuds, Bluetooth tracker, streaming device, tablet, smart speaker), verdict card with the share CTA inside it, assumption sliders, evidence tiers, owner excerpts and unknowns. Hook copy tightened to “Paste an Amazon link. I'll read the current price and owner evidence, call it Buy, Wait or Pass, and show the assumption that changes my mind.”
  - Build-generated crawler previews for all nine featured verdicts at `/verdict/<slug>.html` plus `/verdict/<slug>/index.html`; the browser tidies the URL to `/verdict/<slug>`. Featured shares use the `.html` link with `uses`, `cap` and `s=1`; pasted non-featured links still use `/verdict?url=…` and therefore keep the generic site OG card — fallback is the share text itself, which carries the verdict headline, per-use figure and “test the assumption” link (documented limitation, no static per-ASIN page).
- **Live data smoke test (Amazon via Mindcase, 23 Dec 2026):**

| ASIN | Product | Observed row | Default call (20 uses, $2 mark) | Cold time |
|---|---|---|---|---|
| `B0BQPNMXQV` | JBL Vibe Beam | $29.95 · 4.2★ · 42,642 ratings · 50 sampled reviews · 30% ≤2★ | **Wait** — mixed reviews; flips to **Pass** at 4 uses ($7.49/use) | 25.66s first call; 2.07s cached |
| `B0BTYCRJSS` | Soundcore P20i | $22.99 · 4.4★ · 123,423 ratings · 50 sampled · 22% ≤2★ | **Wait** — mixed reviews | 26.37s |
| `B0FQFB8FMG` | AirPods Pro 3 | $149.99 · 4.5★ · 20,288 ratings · 50 sampled · 14% ≤2★ | **Pass** — $7.50/use is >3× the mark | 24.72s |

`B08N5WRWNW` returned the labelled `not_found` state after ~10s. The cached JBL call returned `cached: true` in 2.07s. Production browser checks: the shelf opens the cached AirPods verdict, `/verdict/jbl-vibe-beam.html` tidies to `/verdict/jbl-vibe-beam` with the dated snapshot, the JBL uses slider flips Wait → Pass, and the copied featured share link contains `/verdict/jbl-vibe-beam.html?uses=20&cap=200&s=1`.

**Nine-product featured shelf — verified live 23 Dec 2026.** Expanded `src/data/verdictFeatures.json` from 3 earbuds to 9 Amazon products across 6 categories; all 9 rows were already cached from the 23 Dec checks (no new Mindcase spend). Production browser check: `/verdict` lists the shelf (including AirTag, Roku Streaming Stick HD, iPad 11-inch and Echo Dot), clicking Roku renders **Buy** and the verdict card shows “Share this verdict”. All nine `/verdict/<slug>.html` pages return verdict-specific `og:title` / `og:description` live.

| Featured product | ASIN | Category | Observed row | Default call |
|---|---|---|---|---|
| JBL Vibe Beam | `B0BQPNMXQV` | Wireless earbuds | $29.95 · 4.2★ · 42,642 ratings · 50 sampled · 30% ≤2★ | Wait |
| Soundcore P20i | `B0BTYCRJSS` | Wireless earbuds | $22.99 · 4.4★ · 123,423 ratings · 50 sampled · 22% ≤2★ | Wait |
| AirPods Pro 3 | `B0FQFB8FMG` | Wireless earbuds | $149.99 · 4.5★ · 20,288 ratings · 50 sampled · 14% ≤2★ | Pass |
| Apple AirPods 5 | `B0HJB69GJL` | Wireless earbuds | $99.99 · 4.5★ · 1,306 ratings · 50 sampled · 14% ≤2★ | Wait |
| Apple EarPods (USB-C) | `B0DCH8VDXF` | Wired earbuds | $19.00 · 4.5★ · 21,624 ratings · 50 sampled · 20% ≤2★ | Wait |
| Apple AirTag (2nd gen) | `B0GJTFXNRX` | Bluetooth tracker | $23.00 · 4.6★ · 15,320 ratings · 50 sampled · 24% ≤2★ | Wait |
| Roku Streaming Stick HD | `B0DXXYS4BJ` | Streaming device | $19.00 · 4.6★ · 28,360 ratings · 50 sampled · 10% ≤2★ | Buy |
| Apple iPad 11-inch (A16) | `B0DZ77D5HL` | Tablet | $449.00 · 4.7★ · 31,455 ratings · 50 sampled · 8% ≤2★ | Pass |
| Amazon Echo Dot (5th gen) | `B09B8V1LZ3` | Smart speaker | $39.99 · 4.7★ · 203,853 ratings · 50 sampled · 22% ≤2★ | Wait |

- **Gate status after smoke test:**
  - Gate 0 access: passed (key in Base44 secrets; console reconciled 23 Dec at **$18.73 available / $1.27 used**; contest terms recorded above; live FAQ defines a user as “A real person who uses your tool. We check counts with you before winners are announced.” Direct confirmation of the verification method was requested from @mindcase_co by X DM on 23 Dec; reply pending).
  - Gate 1 data: **passed on 23 Dec 2026** — 10 live products across two Mindcase sources (5 Amazon via product + review stages, 5 Google Shopping via the allowlisted `gate1Proof` action), **9/10 clean ingestion (90%, gate ≥80%)**. Every row flowed to a verdict without manual repair; the one failure (Google `Apple AirPods Pro 3`, no rating/review count) rendered INSUFFICIENT instead of a guessed call. Full table below. Google Shopping is proof-only and not exposed in the UI yet.
  - Gate 2 speed: **passed on the 23 Dec sample** — 15s cold-lookup deadline + still-checking state deployed via checkpoint `6b2bdf182ec745ab9e275b7b` (git hash `a3536e820917d4b5701b88253977765322fdf421`, `deployed_at` `2026-12-23T14:48:18.097637Z`). `stage:"product"` now starts the `amazon/products` job and polls it server-side within a 14s budget; if still queued/running it returns `still_checking: true` and stores a pending-job marker so the next call resumes the same job (no duplicate charge). Live Mindcase cold sample of 14 fresh ASINs: first response p50 **9.48s**, p95 **14.20s** (all ≤15s); 3/14 returned the honest still-checking state at 14.10–14.20s and resumed to the product row 1.28–2.49s later on the same job; the other 11 returned a product row on the first call (8.71–11.17s). Cached product rows measured **0.30s, 0.34s, 1.23s**; cached full verdict `B09B8V1LZ3` **0.56s** (cached p50 well inside ≤5s). Earlier browser check on `B0D1XD1ZV3` still stands for provisional call (2.5s) and review firm-up (28.7s). A fresh Ninja BlendPro browser run later on 23 Dec exercised the provisional “review sample loading” state: the product row rendered by ~14.5s and the 50-review sample firmed the card by ~42s. The upstream `still_checking` branch itself remains unexercised in a real browser because this product row arrived just inside the deadline. Two fresh rows from the earlier sample (Echo Dot 3rd gen, MacBook Air M3) returned no price and would render INSUFFICIENT — kept as data-quality observations; the formal Gate 1 proof below passes.
  - Gate 3 comprehension: recruitment started 23 Dec 2026 — three rule-checked Reddit posts live; **0/10 completed** (needs 7/10 testers).
  - Gate 4 share: **passed on X 23 Dec 2026** — all nine featured `.html` URLs serve verdict-specific title/OG metadata and `twitter:card=summary_large_image`, the share CTA is inside the verdict card, and a live post from @persidiandotcom (https://x.com/persidiandotcom/status/2135781717457973702) rendered the Roku Streaming Stick HD card with title “Jejak — Roku Streaming Stick HD: should you buy it?” and source “From jejak.base44.app”. X, TikTok and YouTube are logged in via ego-browser; TikTok/YouTube launch copy is drafted and held for 26 Dec. Other chat clients (iMessage/WhatsApp/Discord/LinkedIn) are untested; non-featured pasted links fall back to generic site OG metadata with the verdict headline/per-use in the share text.
  - Gate 5 honesty: not-found and insufficient-evidence states verified live; partial/stale, API failure/rate-limit/quota and `budget_capped`/`budget_unavailable` states are implemented but not yet exercised live.
  - Gate 6 cost: **guard implemented and wallet reconciled 23 Dec** — 24h cache, 50-review cap and the $2.00 balance floor hard stop are deployed; console shows **$18.73 available / $1.27 used**. With 9 featured products, worst-case daily shelf refresh is $23.41, the 100-unique-product spike is $7.65, and the remaining additional spend available before the floor is **$16.73**. Full reconciliation and an important shared-wallet limitation are below.
  - Gate 7 failure: `not_found` and the missing-evidence INSUFFICIENT path verified; outage/quota/rate-limit and budget-refusal states still need live fault tests (the balance check itself ran successfully on live cold/proof calls).
- **Still pending:** comprehension test (**0/10 scored; three Reddit tester posts live and awaiting replies**), cross-client share check beyond X, live outage/quota/rate-limit fault tests, a Mindcase verification-method reply (requested 23 Dec), owner execution of the distribution calendar, and submission. Wallet reconciliation and the measurement script are now in place.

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

### Gate 6 cost proof — 23 Dec 2026

Deployed in checkpoint `6b2be8268360010c591eb212` (git hash `561b91ec6a0b713b581582db838e4348f055e350`, `deployed_at` `2026-12-23T15:26:58.883284Z`).

**Pricing and caps.** Mindcase list rates: Amazon products $0.0015/product; Amazon reviews $0.0015/review; Google Shopping $0.003/result. The function caps reviews at 50 rows, so one cold Amazon product with a full review sample costs at most **$0.0765** ($0.0015 + 50 × $0.0015). Product cache TTL is **24h**; repeated checks inside the TTL are $0. The proof-only Google action requests one result ($0.003).

**Hard ceiling.** Before every new paid Mindcase run the function reads `GET /v1/balance`; if the run would leave less than the **$2.00** floor it returns `budget_capped` (or a dated cached snapshot), and an unreadable balance fails closed as `budget_unavailable`. That caps total contest-window spend at **$18.00** of the $20 credits and, unlike a monthly cap, does not reset at a month boundary. `MINDCASE_BALANCE_FLOOR_USD` can raise the floor. Cached hits and resumed pending jobs do not start a new charge and skip the check. Limitation: the balance check is pre-flight, not an atomic ledger — concurrent in-flight runs could overshoot by at most their own cost (≤$0.0765 each for Amazon).

**Shelf cost update — 9 featured products (23 Dec 2026).** The shelf grew from 3 to 9 products, all already cached from the earlier Gate 1/speed checks; no new Mindcase spend was needed to populate it.
- Worst-case daily refresh of all nine featured products for 34 days: 9 × $0.0765 × 34 = **$23.41** — above the $18.00 cap and the $20 credits, so if every featured product were refreshed every day the $2.00 balance floor would stop new paid runs before 25 Jan (cached/stale snapshots still serve; no overspend).
- Realistic shelf cost depends on which featured checks people open: one full day of all nine is **$0.69**; one hot product refresh is **$0.0765**. Featured product rows already cached today are $0.
- 100-user spike where every user pastes a unique cold Amazon product: 100 × $0.0765 = **$7.65**.
- **Console reconciliation, 23 Dec 2026:** available balance **$18.73**; **$1.27 used (6%)** of the $20 credits. The exported first 50 run rows before the final browser test (03:28–15:27 UTC) totalled **$1.112**: Amazon products+reviews **$0.708**, Google Shopping **$0.108**, TikTok posts **$0.096**, Twitter trends **$0.200**. The remaining roughly $0.078 is consistent with one earlier full Amazon product+review run outside the first-50 export. A subsequent fresh Ninja BlendPro browser validation cost about $0.08 (product row plus 50 reviews), bringing the wallet from $18.81/$1.19 used to **$18.73/$1.27 used**; treat the export as reconciliation evidence, not exact per-feature attribution.
- Important limitation: the Jejak function's balance floor guards only runs started through `breakTheFeed`. Mindcase keys on the account share one wallet, so console/playground or other agents using the same account can still spend outside that guard. Daily reconciliation is therefore required; if the balance approaches the floor, stop non-contest Mindcase use and let cached/stale featured snapshots serve.
- Combined worst-case shelf + 100 unique cold products: **$31.06** (corrected arithmetic: $23.41 + $7.65), which the $2.00 floor caps at $18.00 of total spend from the original $20 credit. Because **$1.27 is already used**, only **$16.73** of additional spend remains before that floor; the function returns the labelled capped/stale state rather than overspending. Monitor usage and consider trimming/aging the shelf if refresh spend runs hot before 25 Jan.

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
- **24–26 Dec:** run the comprehension test, finish any bounded fault/share-client checks that do not endanger production, and prepare the submission. The provisional review-loading path is browser-verified; only the rarer upstream `still_checking` card remains unexercised. Real X share card verified 23 Dec; wallet and measurement are reconciled; TikTok/YouTube posts hold for 26 Dec.
- **26 Dec:** go/no-go. **Go** if the curated shelf works end to end, comprehension is at least directionally strong with a dated plan to reach 7/10, the named owner is ready to execute the posting calendar, and no unresolved honesty/cost failure is active. Then submit `https://jejak.base44.app/verdict` and start organic distribution.
- **No-go:** if Mindcase access, link ingestion, share previews or honest failure handling regresses, do not force the entry. Jejak is now the sole candidate; do not reopen OnPoint or Plotwist inside the submission window unless this entry is explicitly abandoned.
