# Where the project is

> **A status document, not a plan.** What's live, what's verified, what isn't, and what comes next. Updated as things actually ship.

**As of:** 23 Dec 2026 · consumer-feel pass deployed (site-only) and production-verified; Burn the Chat Application entry submitted; post verification pending.

> **23 Dec · landing reordered to the docs' arc; scan flow made Price-Desk-first; pool room asks buy/wait/pass.** Landing now runs Hero (per-wear tickets, paste-a-link CTA) → social loop with the real `GuessField` (illustrative label) → journal film → legwork → one consumer-framed seal → evidence layer (follow-one-hoodie + money-split receipt + Atlas under one header); the duplicate proof section and For-brands block are gone (brands link in footer). The pool room opens with a local-only buy/wait/pass call (`jejak:pool-call:v1`, one call per room, never counted, attributed or ranked) before the existing maker-share guess, and its intro now leads with the call. The scan flow promotes the Price Desk: Journey's primary action is "Check the price →" with the split secondary; MoneySplit's header and post-split CTAs are primary and its sealed guess box offers "Just check the price first"; the scan home copy leads with whether the price makes sense. Journal lists Watching and uploaded receipts above observations/entries, and its empty state leads with the buying decision. **Deployed and browser-verified 23 Dec** (see the next entry). Checks: `npm run lint`, `npm run build`, `deno test base44/shared/` (47) and `deno test src/lib/` (64) pass.

> **23 Dec · consumer-speed guess lock, local decision history, crawler-visible room previews (deployed).** The social game no longer waits on the ledger: `guessPool` now records a commit and returns at once, `anchor_commit` writes the proof behind the reveal, `resolve` with `defer_settle` opens the field from the records already written, and `settle` lands the pot and field attestation in the background (`PublicPool` and `MoneySplit` both use this; the old synchronous path is kept for scripts). `DecisionSeal` now saves a local summary of each sealed scenario (`jejak:decision-receipts:v1`, cap 30); the Journal shows a **Your decisions** section with sealed scenarios and the pool-room buy/wait/pass calls even when signed out — local-only data, never sent anywhere. Shared pool links now use `/pool/<category>.html`, a build-generated page with the room's own title/description/OG tags for chat crawlers; the browser tidies the address to `/pool/<category>` on boot. Deployed by writing `guessPool` through `npx base44 sandbox write`, creating checkpoint `6b2b29e777ffd863fe01ac20`, publishing it through the deploy API, then building with the app id and deploying the site. Production-verified in a browser: `/pool/392690.html` landed on `/pool/392690`, the buy/wait/pass call saved, the guess reveal showed the field and background proof link, a fresh seal landed on testnet (ledger 6393518, tx `a2c394c8…`), and `/journal` showed **Your decisions** with the sealed scenario, proof link and **Phone cases WAIT**; landing checked at 390px and 1280px. Deferred resolve measured ~1.3s. A failed background anchor is now stated plainly in the room and split views — the guess counts, its ledger timestamp did not land, and there is no proof link yet — with a retry button for the proof; a failed commit rolls back honestly, and a failed field load can be retried. Not physically device-tested.

> **23 Dec · best-in-class kit (§7) adopted, deployed.** Live camera viewfinder with framing corners, torch and native `BarcodeDetector` SKU scan (picker fallback) in a shared Vaul `JournalSheet` — also backing "How we work it out"; snapped photos morph into Identifying (`layoutId`). Desk sticky verdict bar (Watch + Open listing) above the tab bar; localStorage watchlist with honestly-labelled watched-time prices (Journal "Watching" section; push still needs a VAPID backend); service worker registered (installable, network-first). Journal skeleton cards + touch pull-to-refresh; PublicPool guess lock optimistic like MoneySplit's. Deployed site-only (`index-DaVyvtX8.js`); production browser-verified: sticky bar on the mobile desk, camera sheet + no-camera fallback, `sw.js` served. Not physically device-tested — camera/torch/barcode and PTR feel need a real phone.

> **23 Dec · photo gallery everywhere, deployed.** Following user feedback that the app lacked best-in-class fashion primitives (spec §7 in [`consumer-feel.md`](./consumer-feel.md)), every hero-size product surface now uses one `ProductGallery` + shared `productSlides()` builder — `/shop`, journal entry sheet, public trace, desk piece header, Atlas detail sheet: Embla swipe, counter/dots, tap-to-zoom lightbox (pinch/wheel/double-tap), in journal skin (dashed paper frames, mono counters, labelled illustration slides — never a stock photo passed off as the product). `saveTrace` now persists `photo_url`, which it previously dropped, so journal/atlas entries keep the snapped photo. Deployed site-only the same day; production HTML references the new bundle and the desk header gallery is browser-verified live. Still open: retailer photos await piece data with licensed URLs; live camera/barcode, draggable Vaul sheets, sticky decision bar, wishlist/price-watch and push remain the §7 adoption order.

> **23 Dec · consumer-feel pass: one loop, one motion language, one haptic vocabulary (deployed).** Full spec in [`consumer-feel.md`](./consumer-feel.md). Diagnosis: the app had motion and haptics but no consumer hierarchy — three products (buy decision, provenance trace, guess-and-seal proof) competed on every screen, caveats rode inline next to every claim, route transitions were directionless serial fades, and `navigator.vibrate` silently no-ops on iOS Safari. Shipped in the slice: landing hero reduced to one primary CTA with quiet text links; Demo/Field brief out of primary nav (routes kept); "Trace" tab renamed "Scan"; `JournalButton` press is now a spring scale on every variant; tab routes transition directionally with overlapping `popLayout` exits; the desk flip moment springs its per-wear figures, ticks on slider detents, and fires success haptic + clink when the cheaper side changes; a shared `AnimatedFigure` and `useSliderTick` hook then carried the same behaviour to every remaining surface (Flow screens, MoneySplit, Identifying, Shop, TraceWorkbench, PublicPool, OpenUI guess, wear brief), and `.pressable`/chip CSS gave raw buttons the same touch press. `npm run lint`, `npm run build` and `deno test src/lib/` (64) pass; local browser smoke (featured desk desktop, `/trace` at 390px) renders clean. **Deployed 23 Dec, site-only** (`npx base44 --app-id … build`, bundle verified carrying the real app id, `site deploy --no-build -y`): production HTML references the new bundle (`index-Dcm-_t8v.js`), and a production browser pass confirms the one-CTA landing hero, the diet nav (Prices/Scan/Atlas/Journal) and the desk's spring figures. **Not physically device-tested** — slider feel on a real phone remains the open question, as does the photo shared-element morph (needs a preview frame in `Home` first). Secondary sheets (bank/passport/explore) still use numeric `vibrate()` patterns behind the same preference gate.

> **21 Dec · landing money copy corrected and deployed.** The homepage hoodie story no longer says "roughly £9 reached the people who made it". It now derives the receipt figures from the same `computeSplit` data as the product: "I estimate £2.40 for the people who made it — somewhere between £0.60 and £4.80." The receipt margin note now keeps the exact £2.40 rather than rounding to £2. `npm run lint`, `npm run build`, `deno test base44/shared/` (47), `deno test src/lib/` (64) and `DENO_NO_PACKAGE_JSON=1 deno check …` pass; the site was rebuilt with `npx base44 --app-id 6ace77fd3de4615d81326900 build`, deployed site-only, and production browser-verified with the corrected copy visible.

> **18 Dec · decision layer deployed.** Pushed all four commits to origin/main and deployed with `npx base44 --app-id 6ace77fd3de4615d81326900 deploy -y` (12 functions; `openuiFieldBrief` redeployed with the featured-SKU handoff, `openuiMarket` unchanged). Production-verified as a signed-out guest: `/field?piece=lucy-yak-original&question=wear` renders the saved OpenUI comparison, the 60-wears + twice-as-often shortcuts flip the verdict to "£25 pair costs less per wear", and `/trace?sample=lucy-yak-original` is intact. The wear comparison is now genuinely live — the submitted film's PROTOTYPE PREVIEW label remains accurate for the footage itself, which was captured locally and replays the saved program rather than a fresh generation.

> **18 Dec · submission video replaced.** The entry's demo video is now the 36-second Jaya decision film ([unlisted](https://youtu.be/aZW_hA6wMPY)): Hana's Malaysian-English narration over the interactive wear comparison, verdict flipping live when the £25 pair goes 20→40 wears. Frames are labelled PROTOTYPE PREVIEW / SAVED OPENUI EXAMPLE — the footage is the working local wear-question build, not production. Upload note: the first upload (`FI6dtXu707E`) never became playable because ego's browser could not read files from `~/Downloads` (macOS TCC) — re-uploading from `/tmp` fixed it; the dead upload remains on the channel unlisted, nothing links to it. Entry status unchanged: VERIFYING, #250.

> **18 Dec · private review only.** The featured OpenUI brief now offers a comparison after locking or skipping the guess. In Ego, the local curated example excluded the UK 6 ticket, accepted the green cord ticket at £54.95 delivered, and carried the 60/20 scenario into the Price Desk (24 wears to break even). This is a host interaction, not model-provided prices. The OpenUI schema stayed unchanged. No new production generation or deployment. The [two narrated cuts](../video/judges/README.md) and [Jaya pilot](jaya-campaign.md) are drafts; the submitted demo remains the 52-second recording.

> **Working tree, 17 Dec 2026:** the featured Lucy & Yak slice (GarmentStamp, TraceWorkbench + WearPlanner, single featured reveal tree, featured Price Desk decision + shopping brief) is implemented and verified in a Daytona sandbox against the built app with a **simulated** `openuiFieldBrief` response — `lint`, `build`, `validate:openui`, `validate-market`, `deno test base44/shared` (47), `deno test src/lib` (41) and `deno check` all pass; Playwright checks cover reveal, chart, undo, failure, 320px and reduced motion. **Not** published or verified against production; no fresh live generation; no approved garment photograph — the stamp is an original illustration.
> Visual review: the illustrated stamp carries through the three screens. Pending requests expose three source slips, and the featured Buy desk puts the chart and both wear sliders in the first 1280×800 viewport. The private QA recording uses a stubbed response; it is not submission footage. `npm run typecheck` still reports pre-existing JSX inference errors (234 vs 309 diagnostics at HEAD); none introduced by this slice. The featured stamp album displays twelve illustrated import categories, filtered by leading UK trading partners in the bundled UN Comtrade snapshot. It never assigns an origin to a product or changes a price scenario.
> **Five lenses · development only:** The featured Trace page now offers Value (a 20/60 wear trial shared with the desk), People (dated group reviews, mixed versions and fit), Popularity (attention versus missing owner/sales evidence), Style (illustrated swaps that reorder the album), and Origins (an optional supplier lead). These are local interactions, not live review analysis, new OpenUI generation or a completed shopper study. No new tracking. [Research](./shopping-evidence.md) · [Direction](./social.md#the-second-opinion).
> **Jaya shopping prototype (development only):** /shop recognises five dated Lucy & Yak variant links; other UK listings need shopper input. Photos stay in the tab. Jaya illustrates outfits, not fit. Prices are snapshots or assumptions; go back to the exact listing to recheck. No automatic checkout or tracking.

> **Prototype evidence:** the featured page’s wear notes and pair tickets come from the dated [wear and price check](./shopping-evidence.md#wear-and-price-check) — a local prototype, not a live feed.
> **Desk research:** [The featured rating pools variants](./shopping-evidence.md#a-concrete-mismatch-on-the-featured-pair). [Shopper pilot](./second-opinion-study.md) ready to run; no participant outcomes yet.

**Live app:** https://jejak.base44.app
**Base44 app id:** `6ace77fd3de4615d81326900`

---

## 1 · What the product is now

A product-evidence instrument that **shows its work**. The current proof surface is scan/open object → generated field brief → interactive price desk: establish what the evidence can support, then test the purchase decision under editable assumptions. The social comparison game remains part of the product — guess, reveal, compare and challenge — but the differentiator is broader than the map or receipt alone: the app tells you how sure it is, why, and what would change its mind.

Five behaviours, in the order they matter:

| | |
|---|---|
| **It shows its labour** | The identifying screen renders the trace one step at a time — *I read your photo → I matched it to a product type → I pulled import data for the UK → I built the route → I estimated the split* — each line read from the same helpers the rest of the app uses, closing with a first-person verdict whose reasoning actually follows from the data. |
| **It speaks as a someone** | *"I'm fairly sure. Bangladesh supplies 20.9% of the UK's jumpers, sweatshirts & hoodies (knitted), so I routed the final stage there — that's the category though, not your item."* |
| **It changes its mind** | A care tag moves the origin from *fairly sure* to *sure*, and says what did **not** change: one label doesn't price a factory. |
| **It takes things off your plate** | A brand letter becomes a task with a clock-derived state — *drafted → sent → awaiting reply → flagged after 14 days*. The follow-up is drafted; the send button stays yours. |
| **It says something you didn't ask for** | The journal opens with what it noticed — two of your items from the same country, a letter nobody answered, a set of traces with no label. All derived from your own records. |
| **It prices the decision** | `/market` answers *what is it really worth* — delivered cost, resale assumptions and stocking maths as editable scenarios next to dated market evidence, never as forecasts. |

Specs: [`agentic.md`](./agentic.md) · [`social.md`](./social.md)

---

## 2 · What's live and verified

Checked against production, not against the repo.

| Thing | Status | Evidence |
|---|---|---|
| Frontend deploy | **Live** | The deployed bundle contains the trace steps, the wager panel, the observations, the shared-trace route and the corroboration line. |
| `guessPool` deploy | **Live** | `POST /api/apps/6ace77fd3de4615d81326900/functions/guessPool` returns the new response shape (`eligible_count`, `revealed`, `field_pcts`, `settlement`). |
| Guess commit | **Verified on testnet** | Tx `61b78270e882612c2b3c7d9ebdc469a043bc867e5f06b1da59af0bbcb185ae36`, **ledger 5399535**, `memo_type: hash` — the guess hash is on the public ledger before the reveal. |
| Pool resolve | **Verified** | Returns the field, the distribution, the median, your rank, and `you_won` computed server-side. |
| Reveal lock | **Verified** | `pool_state` returns the *count* of guessers before the reveal but an empty `distribution` — the crowd can't be copied before the answer is out. |
| Claim path | **Verified end-to-end on testnet** | 2026-11-07. First claim ever: tx `9065eaadc46ccb724160c72d871e767e3c0fbd3eda8de53d5bc9f18e57e8fa13` — 10 XLM, `JEJAK-CLAIM:6110` (done outside the app path by re-deriving the winner's key). After the capture fix deployed, `node scripts/test-wager-claim.mjs` ran the full app path — commit A 3% / commit B 11% → resolve → settle tx `1cec1f86…` → **claim ok**, tx `714b150aa40d598ef3a89fb0bbc6a6458c0440b845105aa8feb4706ed426855b`. |
| Sign-up-free competing | **Live** | Deployed 2026-11-07 with the flywheel commit. |
| Category-wide pools | **Live** | Same deploy. |
| Reveal bridge + guess-first pool page | **Live** | `WagerPanel` offers "Scan something of yours" at the reveal; `/pool/:category` is a guess-first public room served from `PublicPool.jsx`, shareable via `poolUrl()`. |
| Oriane evidence layer | **Live and verified** | `orianeEvidence` deployed 2026-11-07 with `ORIANE_API_KEY` set as an app secret. Verified against production: anonymous `category_pulse` returns `available:true` with real posts; auth'd actions correctly 401 for signed-out callers (fixed post-deploy — `auth.me()` throws rather than returning null). The "Seen in the brand's own posts" card renders on a traced brand when posts exist, absent otherwise. |
| Price Desk | **Live and verified** | `/market` deployed 16 Dec 2026. Production browser pass (signed out): the desk renders the Nike BV2654-010 snapshot with the deterministic local sheet — no model needed; the £26.44 delivered comparison CTA applies the cheaper offer and the lowest-delivered state responds correctly. |
| Featured Lucy & Yak flow | **Live and verified** | Deployed 17 Dec 2026. Signed-out production journey passes from `/trace?sample=lucy-yak-original` through the field brief to `/market?piece=lucy-yak-original`: £63.95 delivered, 52-wear starting threshold, verdict reversal at changed assumptions, and reset after a 320px reload. One authorized live field-brief generation succeeded in one attempt with zero renderer errors. |
| `openuiMarket` function | **Live and verified** | Deployed 16 Dec 2026. Unauthenticated POST returns `401 Unauthorized`, GET returns `405` — auth enforced before any model call. **Signed-in composition verified in production 17 Dec 2026**: buy mode returned `MarketSheet([TrueCost("wear"), PriceRail("ask")])`, stock mode `MarketSheet([MarginTicket("stock"), StockRun("batch"), PriceRail("ask")])` — correct per-mode ordering, both rendered as model-composed sheets, `POST → 200` in function logs. The first attempts 422'd because the model drops the `root =` assignment; the validator now canonicalizes a bare root expression (semantics unchanged) and rejected outputs are logged for diagnosis. |
| OpenUI field brief | **Live and verified** | `/field` is deployed for the Burn the Chat Application track. Production generation succeeded on both paths — fresh object trace (`traceAnything`) and scan-context handoff (`scan_context`) — each in one attempt. Generated OpenUI Lang passed parser + exact-facts validation, rendered with zero renderer errors, `LockGuess` round-tripped in the browser, and `@OpenUrl` handed off to `/pool/6110`. Evidence and demo capture live in `docs/evidence/burn-the-chat/`. |

**Checks:** lint clean · `base44 build` clean · 86 deno tests pass · data validation OK · `deno check` OK on every backend function · `npm run validate:openui` passes parser, fixture and exact-facts contract validation · release browser QA passed 29/29 assertions in Daytona.

---

## 3 · What changed most recently

**23 Dec 2026 — landing, scan flow, pool room and Journal aligned to the commercial-first arc (working tree, not deployed).** The landing was reordered from provenance-led to Decide → Compare → Act → Evidence: hero visual is the two per-wear tickets, the social loop moved directly under the hero with the real `GuessField` and a prominent "Guess in the hoodie room" / "Challenge a friend" CTA, the two proof sections merged into one consumer-framed seal, and Follow-one-hoodie + receipt + Atlas now sit under one "evidence layer, honestly labelled" header. The public pool room (`/pool/:category`) now asks buy, wait or pass before the maker-share guess; the call is local to the device, one per room, with no counts and no attribution (docs/social.md keeps the boundaries). The generic scan loop now treats the Price Desk as its next step: `Home` copy leads with whether the price makes sense, `Journey` makes "Check the price →" primary and the money split secondary, `MoneySplit` promotes the desk in its header, below the revealed split, and as a quiet "Just check the price first" link before the guess. `Journal` moved Watching and the uploaded-receipt card above observations and entries, and its empty state now leads with the buying decision. `npm run lint`, `npm run build`, `deno test base44/shared/` (47) and `deno test src/lib/` (64) pass locally. Pending: production deploy and browser verification.

**21 Dec 2026 — decision receipts built and testnet-verified locally (Full Orbit core, not yet deployed).** The Price Desk can now seal a scenario: `src/lib/decisionReceipt.js` builds a canonical `jejak.decision.v1` record (inputs, evidence basis, computed verdict — assumptions labelled as assumptions), serializes it with key-sorted stable JSON, and the new `anchor_decision` action in `stellarMakerPayout` writes its SHA-256 as a MEMO_HASH to testnet (manageData label + hash memo, no payment op, no fake fallback — anchor failure is reported honestly). The `DecisionSeal` card on `/market` seals, verifies against Horizon, runs the one-penny tamper demo, downloads the receipt JSON and offers the passport co-sign (`signTraceRecord` gained a `kind` param). Editing any input remounts the seal — a seal belongs to one exact scenario. Verified end-to-end in the browser through the local backend: seal → ledger 6366804 (tx `9d799fff…`), check → match, one penny changed → mismatch. Plan, disclosure and evidence: [`../FULLORBIT.md`](../FULLORBIT.md). **Deployed and production-verified the same day** — with one important discovery: CLI deploys upload function source but do not publish it for this builder-managed app. Production seals against the stale runtime until the app is published via checkpoint (`POST …/app-checkpoints` then `POST …/deploy` — the exact recipe is now in [`deploy.md`](./deploy.md)). After publishing: CLI round-trip anchor tx `b5ae5719…` ledger **6367152** (memo hash `9f51dab6…` confirmed byte-for-byte on Horizon) and a browser-driven seal clicked through the live UI, tx `a79f7937…` ledger **6367163** — verify reads **match** ("exactly what was sealed, down to the penny"), the one-penny tamper reads **mismatch**, all in production. During the half-published hour the seal UI was live against the stale function, so the card now rejects seal responses missing `recordHashHex` — visitors saw an honest "could not seal" rather than a false seal.

**17 Dec 2026 — the curated Lucy & Yak flow is live and production-verified.** One featured SKU (`lucy-yak-original`) now carries the same garment through `/trace?sample=lucy-yak-original` (labelled curated specimen) → `/field?piece=lucy-yak-original` (curated OpenUI brief, optional explicit live generation that fails closed to the labelled example) → `/market?piece=lucy-yak-original` (£59 + £4.95 brand quote, editable break-even, zero resale). Verified in production as a signed-out guest: the full guest journey (£63.95 delivered, 52→103 wear thresholds, reload reset at 320px) plus one authorized live generation (`scan_context`, one attempt, zero renderer errors) and one authenticated CLI `openuiMarket` call returning the expected sheet. Captures and the exact scope are in [`burn-the-chat.md`](./burn-the-chat.md) § Production proof · 17 Dec 2026. The final captioned production video is ready at `docs/evidence/burn-the-chat/jejak-wears-production.mp4`; its generation summary reports two backend attempts under the built-in repair retry, so it must not be described as a one-attempt capture. Public video hosting, the required social post and the entry form remain open.

**16 Dec 2026 — production incident: auth broken by a wrongly-built site bundle, fixed same day.** The Price Desk deploy shipped a site built with `npm run build`, which — with no `.env.local` present — bakes `appId: undefined` into the bundle. Every SDK call hit `/api/apps/undefined/…` and all sign-in paths failed with `{"message":"App not found"}`; the Price Desk kept rendering because it is computed locally, which masked the breakage. Not a plan/tier issue: the app, functions and auth APIs were healthy throughout (verified by direct probes). Fixed by rebuilding with `npx base44 build` (which injects the app id) and redeploying the site; both sign-in paths re-verified in production (email returns invalid-credentials for bad input, Google redirects to accounts.google.com). Runbook updated in [`deploy.md`](./deploy.md) — never deploy a plain `npm run build` bundle.

**16 Dec 2026 — the commercial Price Desk ships in this round.** `/market` turns a scan, receipt line or journal piece into a buying decision rather than a chat answer: a TrueCost receipt (sticker → delivered → after resale → per wear), asking/sold price rails, a resell margin ticket and a stocking desk (inbound, landed cost, markdown, max supplier price, break-even). It leads with real market evidence: six title-matched, brand-new `BV2654-010` eBay UK asking offers captured through Monid on 16 December 2026 ship as a **dated snapshot** (`src/lib/marketSnapshot.js`) — item price and postage kept separate, delivery never assumed free, undated sold rows review-only, no median under three observations, unsold stock never counted as revenue. The resell desk inherits Buy's delivered cost as its acquisition figure and refuses to assume free postage when delivery is unknown. The sheet is an OpenUI composition: `openuiMarket` (signed-in only) picks and orders instruments from an allowlist, validated server-side and browser-side — the model never supplies numbers. Google Shopping comparison data is importable but was unusable for this SKU (zero matches in the paid capture). Verified locally (lint, build, 85 deno tests, 24 OpenUI composition combinations, desktop/mobile/320px browser passes) **and in production** (signed-out render plus interaction pass, correct 401/405 auth semantics on the function). Signed-in composition was subsequently verified on 17 Dec (see above). Total Monid spend for the evidence captures: $0.004778. Spec: [`price-desk.md`](./price-desk.md).

**16 Dec 2026 — the OpenUI field-brief proof is live for Burn the Chat.** Jejak now has an Application-track proof surface at `/field`: an object scan or typed object becomes a generated evidence interface rather than a chat response. The backend normalizes the trace facts, asks the model for one `FieldBrief` program in OpenUI Lang, validates the program server-side and browser-side against the parser, component contract and exact normalized facts, then renders it through a custom React component library. The generated interface carries the route, cost receipt, labour-guess challenge, evidence ledger and next action; `LockGuess` is a real round-trip action and `Open comparison` hands off into the live category pool. The scan flow now deep-links into the field brief with the scanned product context, so `Everyday Hoodie, £120` stays `Everyday Hoodie, £120` instead of being traced again. OpenUI source files live in `src/openui/` and `base44/functions/openuiFieldBrief/`; evidence captures and the demo recording are in `docs/evidence/burn-the-chat/`.

**13 Dec 2026 — social-shopping front door pass, deployed to production.** The landing page now explains the scan → guess → reveal → compare loop as *the fit check with receipts*; the scan entry copy leads with the hidden-label question; challenge links prefer guess-first category rooms where a stable room exists (other categories fall back to the trace link); public pool copy is category-aware and shareable before guessing; the main flow uses crowd/locked-in language instead of leading with wager mechanics; and Atlas rows can link into stable guessing rooms. No outfit feeds, profiles, followers, comments or ratings were added — the product is the object and the hidden evidence is the game.

**The first on-chain claim happened — and caught the bug that had been blocking every claim.** During a scripted end-to-end run (two commits, one resolve), the settle transaction landed fine and Horizon showed 10 XLM claimable by the winner, but the function saved the settlement row with an **empty `claim_balance_id`**, so every claim refused with `nothing_to_claim`. Root cause: the capture read `settle.result.operations[0].createClaimableBalanceResult.id` — a field the Horizon transaction response has never exposed (reading the raw XDR result by union arm was tried empirically and abandoned as too fiddly; `parsed.result().txresult()` is not the API this SDK version ships). The fix reads the balance back from Horizon instead: `GET /claimable_balances?claimant=<winner>&sponsor=<pool>` — the pool account is the only sponsor of any pot, so the newest native balance is unambiguously this settle's pot. `node scripts/test-wager-claim.mjs` is the repeatable check; §2.3 of [`deploy.md`](./deploy.md) tells you when to run it. The stranded balance itself was claimed legitimately on testnet by re-deriving the winner's key from its anonymous id (deterministic sha256, documented in the function header).

**The social layer was correct but unusable.** Four things stopped people meeting each other in it, all now fixed:

1. **Pools were keyed by product instance.** An AI-traced id is `ai-${slug}-${hash(description)}` — so two people photographing *the same jacket* landed in different pools. Pools are now keyed by **HS code**, which is what "the same kind of product" actually means. And because everyone in a pool must be compared against the same truth, the truth is the category's estimate rather than whichever person's trace resolved it.
2. **A solo pool settled instantly.** The first person through the door won a contested-looking pot alone, which makes the wager a note to yourself. A pool of one now doesn't settle — it says so and offers a share button right there.
3. **Signed-out visitors couldn't win.** A booth where nobody signs up had a permanently empty field. Competing now needs no account.
4. **Every shared link was dead.** The code pointed at `jejak-trace-flow.base44.app`; the app is served from `jejak.base44.app`. The origin is now read at runtime so it can't drift again.

Plus two discoverability fixes: the count of guessers shows **before** you guess, and publishing to the Atlas is offered where the trace has just proved itself (it was a toggle in the far column, which is why the shared map stayed empty).

**A design-system bug worth knowing about:** the `journal` palette was defined as plain CSS vars, so Tailwind could not apply an opacity modifier to it — every `bg-journal-ink/60` / `border-journal-stamp/40` rule in the app was silently dropped. **97 usages across 28 files** were rendering transparent. Fixed by defining the palette through `--j-*-rgb` channel vars; 44 opacity variants now generate where there were none.

---

## 4 · What's still open

| | |
|---|---|
| ~~`ORIANE_API_KEY`~~ | **Done 2026-11-07** — key set as an app secret; `category_pulse` verified live. To see the evidence card, trace a brand with an active social presence (e.g. Asket). |
| **The pot needs two people** | By design. Two private windows are enough — no sign-up needed. |
| **Kudos tips to another person** | The pot is claimable by a demo cause wallet, never by a Jejak user. Making a user claimable needs the passport to be a *claimant* on a claimable balance, which the fee relayer can't do — it journals on the sponsor account. The Stellar primitives are right; the plumbing isn't. |
| **No profiles, comments, followers, ratings** | Deliberate. They need moderation, moderation needs a team, and a traceability app has no reason to become a network. Corroboration gets the value without the cost. |
| **Fashion rooms are still narrow** | Direct challenge links exist only where the room has a stable category estimate: hoodies/jumpers, trainers, coffee and phone cases. Other HS categories fall back to trace links until their truth is stable. |
| ~~**The guess lock is proof-first, not consumer-speed**~~ | **Fixed 23 Dec 2026** — `guessPool` records the guess and opens the field at once; `anchor_commit` and `settle` land the ledger proof and pot behind the reveal. The legacy synchronous path is kept for scripts; `claim` is unchanged. |
| **Burn the Chat verification pending** | [Jejak is on the leaderboard](https://www.burnthechat.com/leaderboard/?project=209c8c85-4805-4383-9877-c43b93205ec8). The [X post](https://x.com/thisyearnofear/status/2133721582459629874) was submitted. Voting is open; prize eligibility awaits verification. [Entry details](./burn-the-chat.md). |
| **Social copy is client-side** | The OG tags are injected by JavaScript, which crawlers don't run. The share *card image* is what carries the preview. A real server-rendered OG card needs a prerender step this stack doesn't have. |

---

## 5 · The next things

1. **Stable fashion rooms.** Extend the direct guessing-room loop beyond the four stable categories without inventing truth: either curate labelled category estimates with explicit uncertainty, or persist a canonical room estimate the first time a category is resolved. T-shirts, jeans/trousers, dresses, bags and leather shoes matter more than more coffee/phone-case polish.
2. ~~**A consumer-speed lock.**~~ **Shipped 23 Dec 2026** — the lock is fast and the proof/settlement land behind the reveal. A failed background anchor now says the guess counts but its timestamp did not land, with a retry for the proof; a failed field load can also be retried.
3. **A denser fashion loop.** Origin or price guesses are natural extensions only where they can be resolved honestly. Do not build outfit rating, comments, followers or popularity mechanics.
4. **Real share previews.** Server-rendered or otherwise crawler-visible OG cards would make challenge links sell the game before the recipient opens them.
5. **Real traffic.** The loop now needs actual scans, guesses, shares and return visits — not more positioning language.

The one-line version:

> *"Jejak turns product evidence into interactive decision interfaces: open something, see what the evidence supports, test what it costs to own, and change the assumptions until the decision is yours."*

---

## 6 · Where everything lives

| | |
|---|---|
| Design system primitives | `src/components/journal/` |
| The agentic layer — spec | [`agentic.md`](./agentic.md) |
| The social layer — spec | [`social.md`](./social.md) |
| Demo script | [`demo.md`](./demo.md) |
| Deploy + testnet runbook | [`deploy.md`](./deploy.md) |
| Hackathon submission | [`hackmeridian.md`](./hackmeridian.md) · [`../HACKMERIDIAN.md`](../HACKMERIDIAN.md) |
| Full Orbit submission plan | [`../FULLORBIT.md`](../FULLORBIT.md) |
| Provenance audit | [`legitimacy.md`](./legitimacy.md) |
| Polish plan | [`polish.md`](./polish.md) |
| Wager field maths | `base44/shared/guess.ts` |
| OpenUI component library + validator | `src/openui/` |
| Price Desk spec | [`price-desk.md`](./price-desk.md) |
| Burn the Chat submission + featured demo spec | [`burn-the-chat.md`](./burn-the-chat.md) |
| Product Hunt GPT-6.3 Astra Challenge kit | [`product-hunt-astra.md`](./product-hunt-astra.md) |
| Price Desk maths + intake | `src/lib/priceDesk.js` |
| eBay evidence snapshot | `src/lib/marketSnapshot.js` |
| OpenUI generation function | `base44/functions/openuiFieldBrief/entry.ts` |
| Burn the Chat evidence | `docs/evidence/burn-the-chat/` |


## 21 Dec 2026 — demo video published

- The 53.5s Full Orbit demo film is live on YouTube, unlisted: https://youtu.be/CCPXTlBPa4w — title "Jejak — verifiable decision receipts | Stellar Hacks: Full Orbit", description carries the app URL, repo, and both proof transactions. Uploaded through the user's own channel via ego browser.


## 21 Dec 2026 — submitted to Stellar Hacks: Full Orbit

- Build page live: https://dorahacks.io/build/55816 — problem/solution/how-it-works narrative, proof table, disclosure split, demo video auto-embedded. Status: submitted, under review; editable until judging. Submission confirmed in the DoraHacks UI ("Build Submitted! … now under review").


## 21 Dec 2026 — the co-sign becomes real, and independently verifiable

- The passkey signature is no longer ceremonial: the assertion is captured whole over the full 32-byte receipt hash as the WebAuthn challenge, and the receipt download is now a self-contained envelope (canonical record · chain of custody · signatures) — the earlier merge of proof metadata into the hashed record is gone.
- `scripts/verify-receipt.mjs`: zero-dependency independent verification — recomputes the fingerprint, reads the memo off Horizon, verifies the passkey ECDSA offline. Proven end-to-end against production: fresh seal tx `f5ae4cc50ac3cdf894d972903e86567d90df6a2015b79a26ed39bebe4f5ab40f` (ledger 6369133), one-penny tamper fails all three checks. Crypto verified by 6 new deno tests (64 total in src/lib).
- Landing page now carries the decision-receipt story ("Proof of what you knew, when you knew it"); the desk points at the seal card when a verdict exists. Both live in production.
- Remaining confirmation: one real-device passkey end-to-end (capture is implemented and unit-tested; the browser ceremony needs a real biometric — ego's Chromium has no usable virtual authenticator).


## 21 Dec 2026 (evening) — pool field attestations, live and ledger-verified

- The wager's settlement now attests its own evidence: when a pot moves, the exact field that produced the outcome freezes into a canonical `jejak.field.v1` record (commit hashes only, never user ids) whose SHA-256 lands on the ledger as memo hash + discoverable `jejak_field` manageData. The canonical snapshot is stored with the winning guess and read back on every re-resolve, so the proof surfaces every time the field is revealed.
- Production proof: attestation tx `2f95ceb903dd0ebda9dba1f2095b1f86d62605bdc5d6aff3b081b0a9ba921af5` (ledger 6369490) beside settlement tx `26ceb5c75256896a51c1fc6364928ecd368df7e1a364a982f64ac71c22cd715b`. The recompute of the canonical matches the ledger memo byte-for-byte — checked independently against Horizon.
- Deploy-mechanism correction, now in `docs/deploy.md`: for this builder-managed app, CLI function uploads never reach the builder workspace that checkpoints snapshot. Functions and entities must be written with `npx base44 sandbox write`, then checkpointed and published. The morning's half-published state was this mechanism, not propagation lag.

## Desk verdict restructure (22 Dec 2026, live)

The Price Desk first screen is restructured around verdict isolation: the
worksheet (wear sliders, shortcuts, change-my-mind, alternative cost,
delivery, returns, shopping brief) sits behind one "What would change my
mind? — adjust" drawer with a dynamic teaser naming the flip condition.
The verdict is the two per-wear figures, the chart, the break-even
headline and one plain sentence. Measured first-viewport text: 213 -> 187
words (benchmarks: Wise 100, StockX 129); total visible 446 -> 351. The
stamp album stays in the first viewport by explicit product decision.

## Desk visual primitives + mobile pass (22 Dec 2026, live)

Second restructure round, user-directed: the right column was chrome-heavy
and visually flat against the specimen column. Now live:

- The two per-wear figures render as paper tickets (eyelet punch, counter-
  rotation, hard shadow) echoing the PriceTag motif — the spread's two
  sides rhyme. Winner carries the "Lower" rubber stamp.
- Cost-stages stepper + price/delivery/resale slip merged into one sheet
  door, "The maths — price, delivery & resale" (stagePanel crosses the
  shell/sheet boundary via `desk.stagePanel`; the shell's ModeSwitch box
  is tabs-only in featured buy mode).
- Chart legend is colour keys only; chart max-height raised to 240px.
- Measured: first viewport 213 -> 178 words, total visible 446 -> 347.

Mobile (390px emulation): adjust teaser no longer orphans mid-phrase
(drops to its own line under 720px), fd-chip min-height 44px, range
inputs 32px hit height. Verdict-first hierarchy holds on phones; the
shell has always been mobile-first (bottom tab bar). Untested on a
physical device as of this note — slider feel is the open question.
