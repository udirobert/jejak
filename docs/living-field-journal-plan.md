# Jejak: a living field journal

**Temporary execution checklist. Not a shipped spec.** Work through one complete Lucy & Yak journey first; keep the deployed experience and original 51.96 s master as fallbacks. No collection, spending or publication is implied by this plan. Remove this file at closeout, not before.

**The test:** Can a shopper see the evidence, make a prediction, change the answer and act on it? Can a judge tell what OpenUI generated without reading the proof panel? Every motion should reveal evidence, connect two states or explain a consequence.

### Research revision · P0 before filming

See [decision research and limits](./price-desk.md#decision-research-and-limits-17-dec-2026). These checks supersede the original shot list, not the production record.

- [x] Stamp reverse: fit, size and returns. Ask occasion and realistic frequency × horizon, not just a bare wear forecast. Offer a half-use stress test.
- [ ] Use authorised photography only for the stamp artwork; the current working-tree stamp is an original illustration, not a photograph.
- [x] Show both options equally. At 60 wears, £25/23 loses to £63.95/60 but £25/24 wins. Demonstrate **four more alternative wears** before trying 40 and £37.50. Never confuse the modelled price with an offer or a declared budget.
- [x] Compare [standard £4.95, locker £4.50 and local collection £3.95](https://lucyandyak.com/pages/delivery) for this under-£99 order. Show [eligible UK return charges](https://help.lucyandyak.com/en-US/wondering-about-return-costs-672070) separately. Keep store credit, Re:Yak and resale distinct.
- [x] Add an editable session-only shopping brief now: explicit budget vs delivered cost, optional intent, constraints and pass reason; no profile, tracking or simulated alerts.
- [ ] Observe shoppers trying their own items before investing in matched offers or persistence.
- [ ] [Test five equally prominent questions](./second-opinion-study.md) in shuffled order; distinguish first choice, decision change, sharing and pressure. Keep the value path independent of the optional illustrative labour reveal. [Rationale](./social.md#the-second-opinion).

## 1. The shopper's story

*Prior working plan — the existing flow and film below are retained as reference, not a commitment.*

**Can a £59 pair cost less per wear than a £25 pair?** Follow one illustrated garment stamp from specimen to generated brief to decision. Keep the paper, Fraunces headlines, mono figures, handwritten notes and vermilion ink. Give each screen one focal point and one useful next action. No chat sidebar, empty waiting panel or wall of status chips.

| Beat | What changes on screen | What the shopper can do |
|---|---|---|
| Discover | A cut-out garment lands on perforated paper; its ticket shows a dated £59 listing. | Turn it over for the source, open the brief or go straight to cost. |
| Investigate | Known inputs appear beside a live activity strip. Unverified factory and wages stay visibly unresolved. | Inspect a source or enter expected wears while the request runs. |
| Predict | The generated challenge asks how much of £59 might go to factory labour. | Drag to 8% (£4.72), lock or skip. No spoiler in the headline. |
| Reveal | A receipt unfolds; a pen circles the illustrative 2% (£1.18). | Inspect a segment, its basis and what it cannot establish. This is not verified pay. |
| Compare | The ticket becomes £63.95 delivered. A marker crosses a cost-per-wear curve. | Try 60 wears, then double the alternative's life. See the winner change. |
| Act | The verdict explains what would change the decision. | Check the listing, test a target price, compare another option or pass. |

## 2. What is commercially useful?

**Hypothesis:** the most useful information is what would make this particular purchase work. A shopper who says “I'd consider this second-hand under £38 delivered” has given us a brief we can act on. A person dragging a slider has not. Give value back in the same interaction; do not build a profile in the background.

| Question / signal | How we know | Immediate utility and action |
|---|---|---|
| Shopping now, comparing, waiting or just exploring? | Optional explicit choice, never inferred from time spent. | Prioritise the brand link, a side-by-side comparison, a price test or simply the evidence. Do not gate the brief. |
| Which item and constraints matter? | Dated product attributes are context. Only shopper-selected size, colour, material, new/used condition and deal-breakers are preferences. | Keep the variant visible; use confirmed constraints to narrow alternatives. Show why a mismatch was excluded. Never treat example UK 12 as the person's size. |
| How much use and compared with what? | Expected wears, alternative total and lifespan are editable scenarios. Distinguish untouched defaults, experiments and explicitly confirmed inputs. | Carry forward the scenario, compute cost per wear and show the one assumption that flips the result. Expected wears are not actual use. |
| What price would work? | Separate the calculated break-even price from an optional shopper-entered delivered budget, currency and market. | Let the shopper try the calculated price or enter their own. Show the gap to today's scenario, not a fictional deal or an inferred willingness to pay. |
| What's stopping the decision? | Optional reason after “Not now”: price, fit, evidence, already own similar, other. No required survey. | Offer a relevant action: try a lower price, inspect sizing/source, draft a brand question or keep wearing what they own. Respect dismissal. |
| What happened next? | Explicit action, separate from its outcome. | Opening a listing is a referral, not a sale. Comparing is not a saved preference. A self-reported purchase is not a merchant-confirmed order. |

### The signature commercial moment

- [x] Lead with the reversal, then answer **“What price would change my mind?”** At 60 wears versus £25 over 40, the alternative costs £0.625 per wear before rounding. With £0 resale, the matching price is **£37.50 delivered** (60 × 2,500p / 40). That's **£26.45 below** £63.95. Never multiply by the rounded £0.63.
- [x] Show **Try £37.50 delivered** and **Set my own limit**. A trial updates only the scenario, labels it hypothetical and offers undo/reset. Keep the dated quote visible. Use integer minor units, floor the maximum matching total; explicitly assume zero resale for this example. Do not quote a sticker price without known delivery or present a target as inventory.
- [x] For the first slice, pair this with **View brand listing**, **Compare another price** and **Not for me**. Open the real attributed listing only on request; don't imply checkout, stock, discounts or active monitoring. No fake watchlist or alert-success screens.

### Data and business boundaries

- [x] **Now: session utility only.** Keep optional decision context per item in app memory alongside `featuredBuy`, not in URLs, persistent storage, model prompts or new analytics. Separate source facts, editable assumptions, derived results and explicit intent. Let people skip, edit and clear. Reload restores defaults; changing items never leaks another item's choices. No raw photo, receipt, guessing behaviour or labour estimate in a marketing profile.
- [ ] **Later, opt-in only:** offer a reviewable shopping brief (item, market/currency, confirmed constraints, delivered ceiling, time window). Saving, monitoring and receiving alerts are separate choices. Before persistence, define purpose, retention/expiry, access, deletion and unsubscribe; verify a permitted source and a real delivery channel. Never send contact details or preferences to a merchant by default.
- [ ] **Test business value in order:** qualified outbound referrals with clear affiliate disclosure if monetised; relevant price/second-hand matches for opted-in shoppers; only then aggregate unmet demand by category, price band and blocker with privacy review and small-group suppression. No sale of personal profiles. Commission must never affect the verdict, ordering or visibility of cheaper/non-purchase options.
- [ ] **Validate before instrumenting:** in observed usability sessions, ask shoppers what flipped the answer and what they'd do next. Later, with consent, distinguish comparison started → meaningful scenario edited → explicit decision → chosen action → separately verified outcome. Assess useful decisions including “pass”, not just clicks. Exclude demos, defaults and automated QA from demand estimates. No tracking pipeline in this pass.

## 3. Build order and acceptance gates

### A. One recognisable garment (P0)

- [ ] Secure an authorised, variant-matched product cut-out. Keep its provenance and reuse rights. If unavailable, use the existing original drawing, never a lookalike presented as the actual garment. User scans use the user's own image.
- [x] Build a reusable `GarmentStamp` with `GarmentArt`. Layer the illustration, tactile edge, printed field, serial, dated listing postmark and attached price ticket. Carry the same identity through `FeaturedTrace`, `FieldBrief` and `Market`. Keep “curated example, not a photo scan” visible.
- [x] **Pass:** recognisable at phone size; source side opens by touch or keyboard; no broken image or empty placeholder; movement has a reduced-motion equivalent.

### B. Useful waiting and honest activity (P0)

- [x] In `src/pages/FieldBrief.jsx`, replace the spinner over the stale example with `TraceWorkbench`. Reuse journal `TraceSteps` patterns: ink pixel wave, low-key shimmer, real elapsed time, expandable evidence rows, linked context cards. Put known inputs and gaps on screen immediately. Keep an optional wear control available before, during and after generation; preserve an edit even if the response arrives mid-drag.
- [x] Model actual states: curated → request pending → response received → local validation → live render or clearly labelled fallback. The current call is not streaming. Stagger known facts for readability, never timed claims of searches, progress percentages, retries or server stages. Only mark success after checks; report actual attempts and renderer errors in expandable proof. No model reasoning transcript. Never delay a fast response for animation.
- [x] **Pass:** fast, slow, failed and invalid replies tested with local stubs; no duplicate request, stale winner or false live badge. The activity collapses to an inspectable record, not a blank panel. Stop timers on exit; don't announce every timer tick to screen readers.

### C. Generated discovery, not a document swap (P0)

- [x] In `src/openui/library.jsx` and the featured program, preserve meaningful model-chosen emphasis while preventing the hero, receipt, evidence, accessibility text or other pre-lock copy from giving away the answer. Support explicit skip/reveal. Lock must still round-trip through the host. Show the guess, estimate and limitation together; let users inspect the split.
- [x] Use a dashed route and tentative postmark for possible assembly in India, a distinct UK listing mark and expandable source cards. Do not imply a verified shipment or factory. Show reported, inferred, assumed and missing evidence in words as well as colour.
- [x] Fix the featured generated handoff in the shared facts/allowed destination contract, not with a blanket `/atlas` redirect. Both featured paths must reach `/market?piece=lucy-yak-original`; preserve generic pool handoffs and strict validation. Keep the direct sidebar route.
- [x] **Pass:** fixture and representative validated program both preserve the reveal; unsupported output fails closed. The visual transition is obvious without presenting the deterministic guest Price Desk as model-generated.

### D. The decision instrument (P0)

- [x] Use the existing `wearComparison` and Buy scenario in `src/lib/priceDesk.js`, `src/openui/market.jsx` and `src/pages/Market.jsx`. Plot adjusted cost divided by wears against the alternative's fixed per-wear rate, not a fictitious time series. Label axes, current marker, first whole matching wear and winner. Keep an equivalent text result, keyboard sliders and direct edits.
- [x] Make the winning stamp switch sides only on a real change. Show **8 wears past break-even** at 60 vs 20, then **43 more wears needed** at 60 vs 40. Add undoable “Double the alternative's wears” and “No resale” controls where applicable. Surface the price test and actions from section 2, not another questionnaire.
- [x] **Pass:** 20 → 60 wears changes £3.20 → £1.07; threshold stays 52. Doubling the £25 alternative from 20 → 40 moves 52 → 103 and reverses the verdict. Check ties, missing delivery, fractional pennies, hypothetical resale, thresholds beyond 200, clearing, back navigation and reload. No imported Nike evidence, no voucher deduction, no implied resale forecast.

### E. Verify, then recut (P0)

- [x] Use Daytona CLI for installations, build, browser QA and rendering. Run repository checks per `AGENTS.md`; regenerate OpenUI artifacts if library/instructions change. Test desktop, 320px, touch, keyboard, reduced motion, failure fallback and specimen isolation. Check there are no new intent writes or analytics requests. Review the working interaction before recording.
- [ ] Verify the Base44 build path and injected app ID before any release.
- [ ] Review gate: can a fresh viewer explain the reversal, distinguish an estimate from a verified fact and choose a useful action without narration? If not, simplify before adding motion. Keep the current master untouched; use a new filename. Metered production generation, paid evidence, deployment, public hosting, social post and submission each wait for approval. No automatic retakes.

## 4. Film treatment (45–60 seconds)

| Time | Focus |
|---|---|
| 0–4 s | £59 vs an illustrative £25. Flash the winner changing, then ask why. |
| 4–12 s | Stamp opens; known sources land. Set 60 wears while the live request runs. Cut idle time transparently. |
| 12–20 s | Validated OpenUI brief assembles. Inspect one source and its limit. |
| 20–28 s | Prior plan: lock a guess; unfold the receipt, keeping “illustrative” in the close-up. A future shot may instead choose an optional story or contrast £59 vs £25 without a required wage question. |
| 28–38 s | Follow the same ticket to £63.95 delivered. At 60 wears the pair beats the 52-wear threshold. |
| 38–47 s | Show the flip at 24 alternative wears, then drag to 40. Hold on 103. |
| 47–55 s | Test £37.50 delivered, a hypothetical tie. Close on the editable shopping brief. |

Use real captured interactions, intentional crops, short captions and optional paper, stamp and slider sounds. Readable on mute. Preserve a visible distinction between curated inputs, live composition and local calculations. Verify the new cut's actual proof, resolution, duration, playback and captions before replacing any submission reference.

## 5. Later, not launch blockers

- [ ] **P1:** extend the stamp collection to landing, Journal and Atlas; show evidence changes as before/after chips when a care label changes confidence. Expand the source map and multi-item comparisons only where real inputs exist.
- [ ] **P2:** assess saved briefs, qualified alerts, a wardrobe records table and aggregated demand insights against real shopper use. Do not build a generic agent dashboard or invent interactions to fill space.

## Closeout — retire this plan

- [ ] Once the agreed slice and film have been reviewed, transfer only durable behaviour to [Price Desk](./price-desk.md) and [agentic rules](./agentic.md), verified state to [progress](./progress.md), and actual film/proof plus remaining submission gates to [Burn the Chat](./burn-the-chat.md). Record deferred decisions there only if still useful. Keep original evidence intact.
- [ ] Confirm completion with the owner, then remove **only this temporary file** and check for dangling links. Do not leave a second permanent roadmap.
