# Consumer feel — product, copy and motion spec

> Why the app felt verbose and flat, and the rules that fix it. Diagnosis
> (Dec 2026): the code had motion and haptics, but no consumer hierarchy to
> animate — three products competed on every screen, caveats rode inline next
> to every claim, transitions were directionless fades, and `navigator.vibrate`
> silently no-ops on iOS Safari.

## 1 · One consumer loop

Everything serves one job: **"Should I buy this, and at what price does it make sense?"**

```
Capture → Verdict → Flip → (optional) Proof
```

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

## 2 · Copy budget (enforced per screen)

- Headline ≤ 6 words. Supporting line ≤ 12 words.
- **One** caveat/limitation line per claim, next to it — the rest lives behind
  "why" (details/drawer/pull-up). The first-person honesty voice stays, but in
  the why layer, not stacked on the verdict.
- Benchmark from the desk restructure (`docs/progress.md`, 22 Dec): keep the
  first viewport near ~180 words and falling; Wise ≈100 is the reference.
- Every screen answers exactly one question. If a screen needs a paragraph to
  explain itself, it's two screens.

## 3 · Motion language

Motion is wayfinding, not decoration. Shared tokens live in
`src/lib/motion.js` (`SPRING`, `SPRING_SNAP`, `TAP`); screens must use them
rather than one-off durations.

| Moment | Motion |
|---|---|
| Route change | Directional slide (forward ←, back →) derived from tab order; exit/enter **overlap** (`popLayout`, never serial `wait` — serial exit+enter reads as a ~400ms blank) |
| Button press | Spring scale 0.96 → 1 (`whileTap={TAP}`); hover-lift is desktop-only garnish, never the touch feedback |
| Trace steps landing | Each line springs in as the step completes (already in `TraceSteps`/`Identifying`) + tick haptic |
| Wear slider drag | Per-wear figures spring toward the new value (`useSpring`); crossing break-even fires the stamp |
| Verdict flip | "Lower" stamp thuds in (scale 1.5→1, rotate settle — `.fd-stamp` keyframes) + success haptic + coin-clink |
| Photo → identifying | *(fast-follow)* shared-element morph of the snapped photo into the polaroid. Blocked today: `Home.handleFiles` navigates in the same tick, so there is no preview frame to morph from — needs a one-frame preview state first |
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
same preference gate but aren't renamed to the vocabulary yet; the photo
shared-element morph (§3) still needs a preview frame in `Home`; standalone
routes outside `AppLayout` (Shop, auth) don't get the directional slide.

## 6 · Measure

Time-to-verdict (capture → first verdict seen), slider drags per visit,
% of desk visits that reach a flip, seal rate. If the flip moment isn't being
reached, no amount of entrance animation will save the demo.
