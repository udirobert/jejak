# Consumer feel — product, copy and motion spec

> Why the app felt verbose and flat, and the rules that fix it. Diagnosis
> (Dec 2026): the code had motion and haptics, but no consumer hierarchy to
> animate — three products competed on every screen, caveats rode inline next
> to every claim, transitions were directionless fades, and `navigator.vibrate`
> silently no-ops on iOS Safari.

> **Current story and plan:** [`one-garment.md`](./one-garment.md) — buy it, wear
> it, pass it on. It supersedes §1a where they differ: a receipt does not show
> what was *paid*, only the price someone recorded.

## 1 · One consumer loop

Everything serves one job: **"Should I buy this, and at what price does it make sense?"**

```
Capture → Verdict → Flip → (optional) Proof
```

### 1a · The frame the loop lives in (30 Dec 2026)

Judge feedback on the Stellar Hacks submission forced the positioning question
the product had been circling: *what problem does the ledger integration
actually solve, and for whom does it hurt?* The answer that survives honesty
review is the **acute pain downstream of the decision**, not the decision
itself:

> **Secondhand is a market for lemons.** Every listing is an assertion nobody
> can check — "worn twice, barely used" — so buyers rationally discount
> *every* claim, and honest sellers eat the same price cut as liars. The pain
> is proven by what people already pay to escape it: authentication services
> exist purely to verify claims by hand, at double-digit commissions, for the
> thin slice of the market that can afford them. A verifiable record checks
> the same class of claim for sub-cent.

This frame does not replace the loop — the desk still answers the buy/no-buy
question — but it changes what the loop *produces*:

- **The receipt is the product, not a byproduct.** The seal is not the end of
  the journey; it is the birth of an artefact whose value is realised by
  *other people* — resale buyers, partners, anyone who ever checks a claim.
- **The receipt's lifecycle is part of the UX.** Created at the decision,
  travelling with the garment, checked by strangers with no account — each
  stage is a design surface, not an implementation detail.
- **Verification is the front door for second parties.** `/verify` is where
  the anti-lemons value is actually delivered, and where every recipient of a
  receipt first meets jejak. It deserves first-class consumer design, not a
  utility page.
- **Honesty boundary, unchanged:** the receipt proves what was *recorded, assumed
  and when* — the garment's origin story — not its wear or condition. Wear
  history is direction, not product, and no copy may imply otherwise.

Open design questions this raises (undecided, 30 Dec — see the conversation
record before implementing): how the seal moment communicates the artefact's
future life; whether the receipt-in-progress should be visible on the desk as
it assembles (the seal as signing, not exporting); how a receipt reaches a
second party in practice (the JSON file is judge-grade but not consumer-grade
— a self-contained share link needs no server and fits the architecture);
what the verify ceremony feels like; how the desk's density consolidates when
"everything either answers the question or builds the artefact" is the
organizing rule. The decided version of these questions is specced in
[`docs/receipt-artifact.md`](./receipt-artifact.md) (30 Dec).

1. **Capture** — photo *or* paste a link. One primary action; the other a
   quiet alternative, never two equal buttons.
2. **Verdict** — one headline figure pair and one plain sentence above the
   fold. Nothing else competes with it.
3. **Flip** — drag the wear/price assumptions until the verdict changes. This
   is the delight moment (stamp thud, spring numbers, haptic success); spend
   the motion budget here, not on screen entrances.
4. **Proof (pull-up / details)** — route, money split, confidence, "read from
   label", the guess game, the seal. All one gesture away, none inline by
   default. Honesty is preserved; reading order becomes
   *answer → why → proof* instead of claim-and-caveat interleaved.

Provenance tracing and the scan-and-guess game remain first-class, but as the
"why" layer under a buying decision — not as parallel front doors.

### Navigation (consumer verbs only)

| Tab | Route | Job |
|---|---|---|
| Scan | `/trace` | capture something |
| Prices | `/market` | decide what it's worth |
| Atlas | `/atlas` | what other people traced |
| Journal | `/journal` | my things |

Removed from primary navigation (routes kept, reachable contextually):
`/demo` (event surface, not a user job), `/field` (proof surface). Landing
keeps exactly one primary CTA; demo/specimen entries become quiet text links.

## 1b · Wayfinding — one navigation, everywhere (30 Dec 2026)

The navigation model is a promise: **the four consumer verbs never change
shape, order or presence depending on how you arrived.** Scan / Prices /
Atlas / Journal — always that order (task frequency), always those words.

- **Desktop**: the verbs live in the shell header, with an active state that
  admits where you are. Designed surfaces with their own headers (the
  shopping journal) still carry the same four verbs in the same order.
- **Mobile**: the verbs are the bottom tab bar — app-level chrome mounted
  once at the root, present on every consumer surface. It steps aside only
  for the landing front door, the auth corridor, and immersive flows (the
  trace camera). Nothing may cover it; third-party fixed chrome (the
  Mindcase badge) steps up instead.
- **Destinations are not verbs.** /verify, a shared trace, the verdict — you
  arrive at these from outside, so no verb is active. They still carry the
  full wayfinding, because a stranger's first question is *where am I* —
  and the answer is the acquisition loop.
- **No dead ends.** The atlas map header carries the verbs on desktop;
  before this rule it carried none, and the only exit was the logo. If a
  page ever offers fewer exits than the model promises, that is a bug, not
  a design.

## 2 · Copy budget (enforced per screen)

- Headline ≤ 6 words. Supporting line ≤ 12 words.
- **One** caveat/limitation line per claim, next to it. Anything beyond that
  has to pass the just-in-time test below before it earns a place; a drawer is
  not a home for copy nobody has decided about.
- Benchmark from the desk restructure (`docs/progress.md`, 22 Dec): keep the
  first viewport near ~180 words and falling; Wise ≈100 is the reference.
- Every screen answers exactly one question. If a screen needs a paragraph to
  explain itself, it's two screens.

### 2a · Just in time, not just in case (30 Dec 2026)

Tester feedback after the first Price Desk consolidation: folding the detail
into drawers moved the overwhelm, it didn't remove it. People still hit all of
it at once when they opened one.

**The test for every item on a screen:** *could this change the answer in front
of the shopper right now?*

| Answer | Where it goes |
|---|---|
| Yes, always (an input to the verdict) | On the surface, as a value you can tap to edit |
| Yes, in this state only | One prompt, when that state occurs (`docs/agentic.md` §8) |
| No, but it matters at another moment | At that moment: resale once you own it, returns when you edit the price |
| No, it serves another audience | That audience's surface, not a "More" drawer |
| No | Delete it |

**When a drawer is still right:** secondary detail that few people need, one
level deep, behind a label that names what is inside. "The proof, in full"
qualifies. "More" never does.

**Where it is applied** (30 Dec): the desk's buy view, `/verify`, the landing
and the featured trace. Not yet: the resell and stock desks, the journey and
money split after a real scan, and the signed-in journal. Prompts belong where
someone is weighing a decision; most other screens just need less on them.

**What this rests on, and how far it goes**

- Nielsen Norman Group: progressive disclosure is for
  [advanced or rarely used options](https://www.nngroup.com/articles/progressive-disclosure/);
  [avoid accordions](https://www.nngroup.com/videos/avoid-accordions/) when
  people need most of the content, or it has several levels.
- [BIT for BEIS, 2018, n=1,867](https://www.bi.team/wp-content/uploads/2019/07/Final-TCs-technical-report-July-2019-compressed.pdf):
  just-in-time explanations raised comprehension
  [from 42% to 46%](https://www.bi.team/wp-content/uploads/2020/11/CDEI-Active-Online-Choices-Desk-Research-Write-up-FOR-PUBLICATION-1.pdf);
  expandable headings scored below plain text, not significantly.
- Limits: that experiment tested privacy policies, not shopping, and the effect
  is modest. We read extracts and abstracts, not every full paper. It supports
  the direction; only our own testers can confirm the result.

## 3 · Motion language

Motion is wayfinding, not decoration. Shared tokens live in
`src/lib/motion.js` (`SPRING`, `SPRING_SNAP`, `TAP`); screens must use them
rather than one-off durations.

| Moment | Motion |
|---|---|
| Route change | Directional slide (forward ←, back →) derived from tab order; exit/enter **overlap** (`popLayout`, never serial `wait` — serial exit+enter reads as a ~400ms blank). Each page wrapper owns its `Suspense` and a frozen outlet: a lazy page that suspends above the wrapper kills the exit and leaves the old wrapper mounted, doubling the page (found and fixed 30 Dec) |
| Button press | Spring scale 0.96 → 1 (`whileTap={TAP}`); hover-lift is desktop-only garnish, never the touch feedback |
| Trace steps landing | Each line springs in as the step completes (already in `TraceSteps`/`Identifying`) + tick haptic |
| Wear slider drag | Per-wear figures spring toward the new value (`useSpring`); crossing break-even fires the stamp |
| Verdict flip | "Lower" stamp thuds in (scale 1.5→1, rotate settle — `.fd-stamp` keyframes) + success haptic + coin-clink |
| Photo → identifying | Shared-element morph (`layoutId="trace-photo"`): `Home` shows a brief preview thumb and delays the screen switch ~280ms so the snapped photo flies into Identifying's polaroid (Flow's `popLayout` keeps the source mounted during handoff) |
| Screen entrance | Stagger only on a screen's first-ever view; repeat views render settled. `prefers-reduced-motion` disables all of it |

## 4 · Haptic vocabulary (`src/lib/haptics.js`)

One semantic scale, implemented once, called by meaning — not raw millisecond
guesses at each call site:

| Name | Pattern | Used for |
|---|---|---|
| `tap` | 6ms | meaningful button/tab press |
| `tick` | 2ms, only when crossing a step boundary (e.g. every 10 wears) | slider detents — never continuous |
| `select` | `[12]` | locking a choice |
| `success` | `[0,25,40,50]` | verdict flip, seal |
| `stamp` | `[0,30,40,60]` | anchor / co-sign landing |

Rules:
- **Preference**: `localStorage["jejak:haptics"] = "off"` disables all of it;
  reduced-motion users get no vibration either.
- **iOS reality**: Safari has no vibration API — `navigator.vibrate` no-ops
  there. Feel on iOS must be carried by the redundant channels (spring motion
  + optional sound tick/clink). Never make vibration the only feedback.
  Real iPhone haptics need a native shell (Capacitor) — out of scope for the
  web app; noted so nobody "fixes" this by adding more `vibrate()` calls.
- Sound (`coinClink`) pairs with success/stamp moments only, never with taps.

## 5 · What shipped in the Dec 2026 slice

- **P0 copy/IA**: landing hero → one primary CTA + quiet links; Demo/Field
  brief out of primary nav; "Trace" tab renamed "Scan".
- **P1 flip moment** (`src/openui/market.jsx` FeaturedDecision + slider):
  spring-animated per-wear figures, tick haptics on wear sliders, success
  haptic + clink when the cheaper side flips, stamp re-thuds on flip.
- **P1 press feel**: `JournalButton` is now a motion component
  (`whileTap` spring) on every variant.
- **P1 navigation**: directional, overlapping (`popLayout`) route transitions
  in `AppLayout`.
- **P2 vocabulary**: `HAPTIC` patterns + `tickHaptic`/`successHaptic` helpers
  and the on/off preference in `haptics.js`.

### Consistency pass (same slice, extended app-wide)

The language above was then carried to every remaining consumer surface, so
there is one way things move and buzz:

- **One spring figure**: `src/components/journal/AnimatedFigure.jsx` is the
  only animated-number implementation; the desk and the field wear brief both
  use it (duplicated copies deleted).
- **One slider tick**: `src/hooks/useSliderTick.js` (boundary-only detents)
  now backs every range input — desk wear/price/stage sliders, MoneySplit
  guess + price, Identifying guess, Shop wears, TraceWorkbench planner,
  PublicPool guess, OpenUI guess challenge. The old continuous `vibrate(4)`
  while dragging is gone everywhere.
- **One screen transition**: Flow's internal screens (home → identifying →
  journey → split) use the same directional overlapping spring as route
  changes in `AppLayout`; Identifying's phase swaps overlap (`popLayout`)
  instead of blinking serially.
- **One press feel**: `.pressable` utility (`src/index.css`) for raw buttons,
  plus the same CSS press on desk chips (`.fd-chip`), wear chips (`.wb-chip`)
  and shop buttons (`.sh-primary/.sh-mini/.sh-ticket`), all reduced-motion
  safe. `JournalButton` remains the motion-native path.
- **Semantic haptics in the core flow**: tab presses `tapHaptic()`, first-trace
  celebration `successHaptic()`.

Still open, honestly: numeric `vibrate(4–10)` calls remain in secondary
sheets (bank, passport, explore map, stellar cards) — they pass through the
same preference gate but aren't renamed to the vocabulary yet. The photo
shared-element morph (§3) and standalone-route entrances (`FadeRoute` in
`App.jsx` for shop/auth) shipped with the §7 pass below.

## 6 · Measure

Time-to-verdict (capture → first verdict seen), slider drags per visit,
% of desk visits that reach a flip, seal rate. If the flip moment isn't being
reached, no amount of entrance animation will save the demo.

## 7 · Best-in-class primitives & modalities (fashion)

User feedback (Dec 2026): the app "doesn't adopt the best-in-class primitives
and modalities one would expect from a consumer app in the fashion industry."
Decoded: users benchmark Jejak against Zara / SSENSE / Vinted / Shop — native
apps built from a standard kit. Polishing feedback *within* a web-form grammar
(springs on buttons, ticks on sliders) doesn't help when the kit itself is
missing. The kit, and where Jejak stands:

| Primitive / modality | Best-in-class expectation | Jejak today |
|---|---|---|
| **Product photo gallery** | Swipeable carousel, pinch-to-zoom, colour/size context on the image | **Shipped app-wide** (`ProductGallery` + shared `productSlides()` builder): `/shop`, journal entry sheet, public trace, desk piece header, Atlas detail sheet. Embla swipe + counter/dots + tap-to-zoom lightbox (pinch/wheel/double-tap, drag pan), journal-styled (paper frame, mono counter, stamp-red dot) — the *form* is best-in-class, the *skin* stays field-journal. Data gap remains: pieces carry no retailer photos yet, so slides are the shopper's own photo + a *labelled* illustration — never a stock photo passed off as the product. `saveTrace` now also persists `photo_url` (it previously dropped the snapped photo, so journal/atlas could only ever show illustration); signed URLs may expire, and the gallery degrades to a "Photo unavailable" slide rather than a broken image |
| **Live camera capture** | In-app viewfinder, framing guide, torch, live barcode/SKU scan | **Shipped**: `CameraCapture` in a Vaul sheet — viewfinder with framing corners, torch where offered, native `BarcodeDetector` SKU/QR scan (matched barcodes route to the desk/shop, unknown ones prefill the describe form), file-picker fallback on denial. Both Snap buttons open it; Upload/receipt still use the picker |
| **Draggable sheets** | Bottom sheets with handle, snap points, swipe-down dismiss (Vaul) | **Shipped**: shared `JournalSheet` (Vaul, journal skin) backs the camera and the migrated "How we work it out" drawer; remaining bespoke sheets migrate opportunistically |
| **Sticky action bar** | Decision/CTA pinned to bottom, hides on scroll-up | **Superseded by consolidation**: the fixed verdict bar duplicated the sheet's verdict and clipped on phones — the desk now keeps answer → slider → seal inside the first viewport instead, with Watch + Listing as a quiet row under the seal |
| **Loading grammar** | Skeleton cards/shimmer, pull-to-refresh, optimistic updates | **Shipped**: journal skeleton cards + touch pull-to-refresh (`usePullToRefresh`, window-level, top-only); PublicPool guess lock is now optimistic like MoneySplit's always was (instant "sealing…" state, rollback + toast on failure). Atlas/map surfaces keep their own loading (full-bleed map) |
| **Shared-element transitions** | Product image flies list → detail; photo morphs into scan | **Shipped for capture**: snapped photo previews and morphs (`layoutId="trace-photo"`) into Identifying's polaroid; list→detail image flights remain future work |
| **Fashion action primitives** | Size grid, wishlist heart, price-drop alert, delivery/returns summary, recently viewed | **Partly shipped**: wishlist/watchlist (`WatchButton` on desk bar + shop, "Watching" section in Journal with honestly-labelled watched-time prices). Size grid/fit signals remain absent — no invented data; they arrive only with evidence to fill them |
| **Notifications / install** | Push (price dropped, brand replied, pool settled), installable PWA, home-screen presence | **Install shipped, push not**: manifest was already linked; a network-first service worker (`public/sw.js`) now registers so the app is installable. Push still needs a VAPID subscription backend that doesn't exist — the watchlist never implies live monitoring |
| **Native haptics** | Taptic tick on every carousel snap, size pick, toggle | Web `navigator.vibrate` only — silent on iOS (§4) |

Deliberate non-adoptions stay deliberate (see `docs/social.md`): no profiles,
comments, followers or ratings. But restraint must be *legible* — users read
missing ratings as missing basics when the decision-grade equivalents (dated
evidence, fit/occasion notes, price rails) aren't surfaced in the familiar
shapes above.

**Adoption order:** (1) photo gallery + zoom — *shipped app-wide*; real
retailer imagery follows when piece data carries licensed photo URLs.
Thumbnails (cards, list rows, sheet headers) stay Specimen-as-avatar by
design — the gallery is the hero treatment, not every 56px thumb.
(2) Live camera viewfinder + barcode SKU scan — *shipped*, picker fallback.
(3) Vaul draggable sheets + in-sheet decision rail — *shipped* (JournalSheet,
seal directly under the wear slider). (4) Wishlist/price-watch — *shipped in-app* (localStorage,
honestly-labelled watched-time prices, SW install groundwork; push awaits a
subscription backend). (5) Pull-to-refresh + skeletons + consumer-speed lock
— *shipped* (journal PTR/skeletons, optimistic pool lock on both surfaces).
