# The receipt artefact — design spec (30 Dec 2026)

> The product design consequence of the lemons-market frame (`consumer-feel.md`
> §1a). If secondhand is a market for lemons and the sealed receipt is the
> anti-lemons artefact, then the artefact's *lifecycle* — drafted, signed,
> shared, checked — is the product's real surface area. This spec covers the
> three surfaces in that lifecycle and what ships inside the Stellar Hacks
> window versus what waits.

## Principles (researched 30 Dec)

From certificate-of-authenticity UX (Entrupy, StockX) and verification-flow
design literature:

1. **Answer the three questions every authentication surface must answer.**
   What exactly was verified? Does the evidence belong to *this* item? What
   happens when the evidence is inconclusive? Interfaces that blur these
   create false confidence — the exact failure jejak's honesty rules exist to
   prevent. jejak already has the architectural answers (the receipt proves
   the record, the fingerprint binds evidence to item, the unverified state
   exists); the design job is making them *legible*.
2. **Design for confidence, not completion.** Verification is a tense moment
   for a second party — they are implicitly accusing someone of lying. Steps
   land one at a time, success is visible per step, and inconclusive states
   are honest rather than papered over.
3. **The root of trust is the differentiator — say it.** Entrupy certificates
   validate against Entrupy's servers: the company is the root of trust, and
   the certificate dies with the company. jejak's checks ask the ledger and a
   verifier contract — public infrastructure nobody controls. This is the
   single most important copy point on the verify surface: *this check does
   not ask jejak — it asks the ledger.*
4. **Progressive disclosure over density.** One thing at a time; edge cases
   behind "why"; the same rule as the desk consolidation.
5. **Deposits before withdrawals.** The checker has already received value
   (the check itself) before any ask. The only ask on the surface is at the
   very end, and it is an invitation, not a gate.

## Surface A — the share link (in-window)

**The primitive:** the receipt envelope is self-contained — everything
verification needs travels inside it. Therefore a receipt can *be* a URL:

```
https://jejak.base44.app/verify#r=<base64url(gzip(minified JSON))>
```

- The payload sits in the **hash fragment**, which browsers never send to any
  server. jejak literally cannot see who checks what — a privacy property no
  server-hosted certificate (Entrupy et al.) can offer, and worth one line of
  copy.
- Measured on the sample receipt: 3.6KB JSON → ~1.8KB gzip → ~2.5k chars in
  the full URL. Long, and honest about why: *the link is long because the
  receipt travels inside it.* Works in all modern browsers and mainstream
  chat/mail clients.
- Degrades gracefully: corrupt or truncated payloads produce the honest
  error state, never a crash or a false verdict.
- The file download remains — the link is the consumer path, the file is the
  judge/archivist path.

**Honesty boundary:** the link proves the same thing the file proves — no
more. It does not prove condition, wear, or the seller's honesty. Copy near
the share affordance must say what the check shows.

## Surface B — the verify ceremony (in-window, partial)

The check is the second party's first contact with jejak and the moment the
anti-lemons value is actually delivered. It should feel like an assay, not a
form upload.

> **Revised 30 Dec** under the just-in-time rule (`consumer-feel.md` §2a). The
> first version put 13 raw fields above the result and pushed the verdict below
> the first phone screen.

- **Arrival**: if the URL carries a receipt, checking begins automatically —
  no buttons, no forms. The item and one plain sentence of what was recorded
  appear first (`receiptStory`), beside a reserved place for the verdict.
- **Evidence before verdict, in time.** Checks land one at a time in trust
  order (fingerprint → ledger → signature → verifier contract) and the verdict
  stamps last. Its *place* is at the top, so the answer is on the first screen;
  its *moment* is after the evidence. Never the reverse.
- **Each row claims only what it checked.** A forger can recompute the hash, so
  the first row says the copy matches *its own* fingerprint; the ledger row is
  what shows it is the one that was sealed. If either fails, the story is
  withdrawn and replaced with a warning.
- **The figures are one tap away**, labelled as such, with internal fields
  (cost stage, offer id) left out. The receipt file still carries everything.
- **Always visible with the verdict**: what the receipt does not prove, and
  that the checks asked the public ledger, not jejak.
- **Payment caveats arrive at the step they affect.** The offer shows the
  price. Choosing to pay shows what gets locked, how to pull it back, and what
  the receipt can't tell you about the garment, directly above the button that
  locks the money. The seller's own risk is told to the seller, in
  the "Sell it" sheet, before they turn payment on.
- **The seller's words sit apart from what was checked**, labelled "Seller
  says". Locked words are shown with their date; altered words are withheld and
  payment is refused; if the ledger can't be read, payment waits.
- **Loop-closer**, last and quiet: *seal your own decisions* → the desk. An
  invitation after value, never a gate.

Out for now: full artefact-first redesign (receipt as specimen card with
piece imagery). The ceremony sequencing and copy ship in-window; the visual
redesign is post-deadline.

## Surface C — the seal moment (in-window, small)

The dimmer already made sealing a marquee moment. What it lacks is the
*reason*. Post-seal:

- The line the artefact deserves: **anyone can check this — forever, no
  account, even if jejak is gone.**
- The handoff affordance: **copy the checkable link** (Surface A), next to
  the existing envelope download. Consumer path first, archivist path second.
- What-it-proves honesty line stays exactly as it is.

## Post-deadline (recorded so nobody re-decides)

- Desk-as-document consolidation: the receipt visibly assembling in the
  margin as assumptions change, the seal as signing rather than exporting.
- Full artefact-first verify redesign.
- Wear/usage provenance (the receipt's missing half) — direction, honestly
  disclosed everywhere, never implied in copy.
