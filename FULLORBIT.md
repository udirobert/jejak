# Jejak — Stellar Hacks: Full Orbit submission plan

**Event:** [Stellar Hacks: Full Orbit](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules) (virtual, SDF × DoraHacks)
**Submission window:** 14–29 Dec 2026 · **Deadline:** 29 Dec 2026, 20:00 UTC
**Judging (100 pts):** working product 30 · innovation 25 · market fit 25 · code quality 20. Judges clone and run the project; ties break on the working-product score.

> **The scoring rule that shapes everything below:** only work done during the
> hackathon window is scored. Pre-existing work is a legitimate base, but
> anything judges cannot confirm as in-window counts as not done. This document
> is therefore split into *what already existed* (§ Prior-work disclosure) and
> *what is being built in-window* (§ The build). Both are stated plainly; the
> commit log is the evidence.

---

## The pitch in one sentence

> *"Jejak shows what each wear will really cost before you buy, and gives you a record nobody can backdate when you sell."*

Current story, evidence and limits: [`docs/one-garment.md`](./docs/one-garment.md).

## The positioning reframe (30 Dec, after judge feedback)

Mid-programme judge feedback: the integration seems cool, but it was not clear
what problem it solves, how big the opportunity is, or how it compounds. The
honest answer — now live on the DoraHacks page — is the **acute pain
downstream of the decision**, and it reorders the pitch:

> **Secondhand is a market for lemons.** Every claim is unverifiable, so
> everything sells at a discount — honest sellers eat the same price cut as
> liars. The pain is acute enough that authentication businesses exist purely
> to check claims by hand at double-digit commissions. jejak's sealed receipt
> makes part of it checkable for sub-cent: what price was recorded, what was
> assumed, when — anchored where neither jejak nor the seller can edit it.

Substantiation cited on the submission (all linked sources): US retail returns
**$890B in 2024, 16.9% of sales** (NRF/Happy Returns); secondhand apparel
**$197B in 2023 growing 15× faster than retail → $350B by 2028**
(ThredUp/GlobalData); **EU Digital Product Passport mandatory for textiles
from 2027**, with mandated content explicitly covering resale-relevant
information (European Commission, ESPR).

The compounding story the judges asked for: every receipt is a permanent
zero-cost acquisition loop (verification is deliberately account-free);
resale is where the artefact appreciates rather than decaying; the corpus of
assumed-vs-realised cost-per-wear records is a dataset nobody else has; the
DPP mandate is the regulatory pull. Honest boundary stated everywhere: neither
the receipt nor the locked seller statement proves condition or wear — the
statement is the seller's word, dated and undeniable, not verified. The resale
handoff itself is shipped (30 Dec): the "Sell it" sheet, the locked
`jejak.seller_statement.v1` description, and the buyer's page that keeps what
was checked apart from what the seller says. Product implications live in
`docs/consumer-feel.md` §1a and `docs/one-garment.md`.

---

## Why Stellar, and why this is not a bolt-on

Jejak already anchors *supply-chain estimates* on Stellar (`jejak.provenance.v1`).
The in-window work extends the same primitive to the two things the product
actually produces now:

1. **Decisions.** The Price Desk (`/market`, shipped 16 Dec — inside the window)
   produces a buy/wait/walk-away verdict under editable, clearly-labelled
   assumptions. Today that verdict is ephemeral by design: held in app memory,
   cleared on reload, nothing stored. Sealing it — freezing the inputs, the
   evidence citations and the verdict into a canonical record, hashing it, and
   anchoring the hash — turns a shopping calculator into a verifiable decision
   receipt. Anyone can later re-hash the receipt JSON and check the ledger
   timestamp: *this is what you knew, this is when you knew it.*
2. **Crowd priors.** The wager pools already commit individual guesses on-chain
   before the reveal. What is *not* anchored today is the field itself — the
   distribution of what everyone believed. Attesting the settled pool makes the
   crowd's prior a permanent, falsifiable dataset: the anchor either matches the
   published distribution or it doesn't.

Neither is a generic "hash on chain" demo. The anchor is only meaningful because
the product produces real, structured, honestly-labelled records worth sealing —
and because the ledger is the one place neither Jejak nor the user can edit
afterwards.

## The build (in-window scope)

### Core — decision receipts (`jejak.decision.v1`)

| Piece | Where | What |
|---|---|---|
| Canonical schema + hashing | `src/lib/decisionReceipt.js` (new) — **built, 7 deno tests** | Schema version, piece id, desk mode, the exact inputs (price, delivery, wears, resale), the evidence citations *with their dates* (snapshot rows, brand quote, assumptions labelled as assumptions), the computed verdict and thresholds, timestamp. Canonical JSON serialization → SHA-256. Same honesty rules as `jejak.provenance.v1`: assumptions are labelled assumptions, never market data. |
| Anchor action | `base44/functions/stellarMakerPayout` — new `anchor_decision` action — **built, testnet-verified** | Reuses the existing Memo.hash anchor path (sha256 fits the 32-byte hash memo exactly). The path is pre-existing infrastructure; the schema, integration and in-window testnet evidence are the new work — disclosed as such. |
| Verify action | extend `verify_provenance` | Given a tx hash, fetch the memo from Horizon, recompute the receipt hash client-side, report match / mismatch / not-a-hash-memo. Already the established pattern; extended to the decision schema. |
| Price Desk UI | `/market` — "Seal this decision" — **built, browser-verified** | A stamp interaction in journal style: sealing freezes the current scenario into the receipt, anchors it, renders the explorer link. Unsealed scenarios stay ephemeral exactly as today — sealing is an explicit act, never automatic. Copy follows the first-person honesty rules: the receipt says what was assumed, not what is true. |
| Passport co-sign | `signTraceRecord` extended with a `kind` param (`decision:<hash>`), PassportSign wired under the seal — **built, real-device verified 22 Dec** | The passkey signs the decision hash so the receipt is *yours*, not just anchored by Jejak. Reuses the existing relayer + PassportSign machinery on a new object type. Known limitation, disclosed: the relayer journals the transaction on the fee-sponsoring account — the passkey signs a challenge in the browser, the signature itself is not yet verified on-chain by the WebAuthn verifier contract. |

### Stretch — pool field attestations

When a wager pool settles, hash the canonical field distribution (category,
commits, reveal, median, settlement tx) and anchor it as
`jejak.field.v1`. Small addition to the `guessPool` resolve path. Only after
the core is verified end-to-end.

### Out of scope (stated so nobody expects it)

- No mainnet. Testnet only, labelled "Demo wallet (testnet)" everywhere.
- On-chain passkey verification shipped 29 Dec: the signature is simulated
  against a Soroban WebAuthn/secp256r1 verifier contract (live at
  `CC7EKIHQ…OM3F`) and the verification is recorded on the ledger, all from
  the browser. The remaining scope line is narrower: no smart-account
  `__check_auth` path where the account itself authorizes invocations — that
  is future work, disclosed.
- Payments are testnet-only demonstrations, off by default and labelled "test
  money": the CAP-23 escrowed payment through a receipt shipped in-window
  (28–30 Dec). No mainnet value moves; the buyer-protection gap (no on-chain
  referee) is stated in the product itself.

## Demo beats (30 Dec — the one-garment story)

1. **Buy.** "Will you wear it?" — the desk answers in cost per wear against
   the garment type's typical life; one slider redraws it.
2. **Seal.** The record freezes; the hash lands on the ledger. Check the
   fingerprint: match. Change one penny: mismatch — the whole point in ten
   seconds.
3. **Wear.** The journal tally: "Wore it today", the cost per wear falls.
4. **Pass on.** "Sell it" locks the seller's words beside the record; the
   buyer's page shows what was checked apart from what the seller says —
   and refuses payment if the words were altered.
5. The optional testnet payment: locked, mirrored timelocks, pulled back.

## Prior-work disclosure

| Existed before 14 Dec | Built in-window |
|---|---|
| Provenance anchoring (`anchor_provenance`, `jejak.provenance.v1` schema, Memo.hash path) — HackMeridian, Oct | Price Desk itself (`/market`, TrueCost receipt, break-even comparison) — shipped 16 Dec |
| Wager pools: commit-reveal anchoring, CAP-23 claimable-balance settlement, passkey smart account + fee relayer — HackMeridian/Oct–Nov | **Decision receipts**: `jejak.decision.v1` schema, sealing UI, anchor + verify integration, in-window testnet evidence |
| `signTraceRecord` / PassportSign co-sign machinery | Passport co-sign applied to decisions |
| **in-window 21 Dec** | Stretch shipped: `jejak.field.v1` pool attestations — canonical field snapshot hashed onto the ledger when a pot moves, snapshot stored with the winner, read back on every re-resolve |

The `@ts-nocheck` banner in `stellarMakerPayout`/`stellarFeeRelayer` marks the
pre-existing Stellar code. New files carry no banner. The commit log timestamps
everything else.

## Verification evidence

Verified 21 Dec 2026 against the local Base44 backend (`npx base44 dev`), both
transactions independently confirmed on Horizon — memo_type `hash`, memo bytes
equal to the receipt SHA-256, timestamped inside the window:

- [x] Decision anchor tx (CLI round-trip): `6ffad47e0154a1372b77dbf715fd7c55278056c90b969370c3f7f3f055be9ef4` — ledger **6366790**, 2026-12-21T12:53:26Z · [explorer](https://stellar.expert/explorer/testnet/tx/6ffad47e0154a1372b77dbf715fd7c55278056c90b969370c3f7f3f055be9ef4)
- [x] Decision anchor tx (browser-driven, clicked through the real UI): `9d799fff3c201004ac682178553bc7f44bfd4680fa8133b99cb793e399a6d92f` — ledger **6366804**, 2026-12-21T12:54:36Z · [explorer](https://stellar.expert/explorer/testnet/tx/9d799fff3c201004ac682178553bc7f44bfd4680fa8133b99cb793e399a6d92f)
- [x] Verify round-trip: the sealed receipt re-hashes to the anchored memo — **match**, browser-verified ("exactly what was sealed, down to the penny")
- [x] Tamper test: one penny added to the sealed price — **mismatch**, browser-verified ("edit anything and the seal no longer speaks for it")
- [x] Passport-signed decision receipt: `4a641304b84845abd15c6ba1a35228220e90be23eb3f2105dfc1e0c62ce1dbc2` — ledger **6390845**, sealed in the live UI on 22 Dec and signed with a real Touch ID passkey; the exact envelope is `examples/sample-receipt.json`. `node scripts/verify-receipt.mjs examples/sample-receipt.json` passes all four checks — receipt hash, ledger memo, receipt-registry contract entry, and the WebAuthn signature offline · [explorer](https://stellar.expert/explorer/testnet/tx/4a641304b84845abd15c6ba1a35228220e90be23eb3f2105dfc1e0c62ce1dbc2).
- [x] Stretch — field attestation tx: `2f95ceb903dd0ebda9dba1f2095b1f86d62605bdc5d6aff3b081b0a9ba921af5` — ledger **6369490**, memo hash `9e188b5b…`, manageData `jejak_field` · [explorer](https://stellar.expert/explorer/testnet/tx/2f95ceb903dd0ebda9dba1f2095b1f86d62605bdc5d6aff3b081b0a9ba921af5) — canonical `jejak.field.v1` re-hashes byte-for-byte to the ledger memo (verified 21 Dec)


**Deadline-day additions — 29 Dec 2026, verified in production:**

- [x] Soroban receipt-registry contract written in Rust, deployed to testnet:
  `CAO4SIOFRRSDATFUP63IUVKKK7ECNYHQYFCFIGAQHTPXEL7R7FXRQY6M` — source in
  `contract/jejak-receipt-registry`. `anchor(hash)` stores the fingerprint
  with its ledger sequence; `check(hash)` reads it back. The sample receipt's
  fingerprint is anchored in it — `check` returns ledger **6507326**; unknown
  hashes return 0.
- [x] Client-direct seal architecture (`src/lib/stellarDirect.js`): the
  browser funds its own throwaway testnet keypair and writes the same memo
  transaction — no jejak backend in the loop. Production-verified on
  jejak.base44.app with every backend function returning 402: seal in ~13s,
  "Check the fingerprint" → match, "Change one penny" → no match (browser
  automation, real Chromium).
- [x] On-chain passkey verification: WebAuthn/secp256r1 verifier contract live
  at `CC7EKIHQP3TN4CARQDND6CEOY2UXLWWC2X5GHTD5NLAT7BG5GPZIOM3F`; the browser
  simulates the signature against it and records the verification on the
  ledger.
- [x] `/verify` second-party page: anyone can drop a receipt JSON and get an
  independent verdict — fingerprint, ledger memo, on-chain passkey simulation
  — no account, no jejak backend.
- [x] Verifier hardened: genuine sample exits 0 with four passes; one penny
  changed exits 1; a fully self-consistent forgery with stripped anchors exits
  3 unverified instead of passing.

**Verified in production the same day** (21 Dec 2026), app-domain invoke path
on `jejak.base44.app`, both transactions independently confirmed on Horizon:

- [x] Production anchor tx (CLI round-trip): `b5ae57190776a2f0ca0317547163ce9a384524bf62b54174f101a397be0f0362` — ledger **6367152**, 2026-12-21T13:23:37Z, memo hash `9f51dab6b98812f7154852f8fcdbaccc05db532a2e688d35f39ed3dc664625cd` · [explorer](https://stellar.expert/explorer/testnet/tx/b5ae57190776a2f0ca0317547163ce9a384524bf62b54174f101a397be0f0362)
- [x] Production anchor tx (clicked through the live UI): `a79f7937e3ec5b1636b0669a97de587f9b268c158869075b80ea88e071a0b711` — ledger **6367163** · [explorer](https://stellar.expert/explorer/testnet/tx/a79f7937e3ec5b1636b0669a97de587f9b268c158869075b80ea88e071a0b711)
- [x] Production verify round-trip: **match** ("exactly what was sealed, down to the penny") · tamper: **mismatch** ("one penny changed and the fingerprint broke") — both in the live UI

Production deploy note: CLI resource deploys upload function source but do not
publish it for builder-managed apps. Publishing is a separate act —
`POST /api/apps/{app_id}/app-checkpoints` then `POST /api/apps/{app_id}/deploy`
with the checkpoint id (see `docs/deploy.md`).

## Competition intel (researched 21 Dec)

What past winners of this series did, and what it means for the remaining days.

**The field.** 658 builds from 1,554 hackers as of 21 Dec — nearly 3× the
Agents hackathon (258 subs), because Full Orbit is wide-open. Submissions are
**private** this time: competitors can't be scouted, and neither can we be.
Top-10 of a field this size means marginal polish matters more, not less.

**The repeat winner's playbook.** Ash Francis won three of these hackathons
(Splicers — Scaffold, Chickenz.io — ZK Gaming, Cards402 — Agents). His stated
method: **scope 70% of the build in week one**, rely on reproducible code,
deliver concise demo videos. Applied to us: the core was production-verified
on day 7 of 15 — ahead of schedule — so the remaining days are for evidence,
README, video and polish. Not features.

**Winners ship working products, not testnet demos.** Cards402 issues real
Visa cards; DeFi Quest was live on Vercel with every quest marked Live; every
Real-World ZK winner had on-chain proof verification a judge could execute.
Working product is 30 points and the tiebreaker. Jejak's live production app
with browser-clickable verification is genuinely rare in the field — it is
our strongest card and the demo must lead with it.

**Consumer passkey products win, but the primitives are table stakes now.**
DeFi Quest (1st, Swaps & Vaults) is structurally the same pitch as Jejak's
wallet layer: passkeys kill seed phrases, sponsored gas, chain invisible,
gamified rest. Validated niche — but "passkey + sponsored fees" alone is no
longer novel. The differentiator must be what Jejak anchors: *reasoning*, not
transactions.

**Winner writeups are product narratives.** DeFi Quest's buidl page opens
"The Problem: DeFi's Great Wall" → solution → how it works. The submission
text should open with the consumer pain — you can't prove what you knew when
you bought — then the receipt, then the tech. Problem → solution → how it
works, in plain language.

**The organizers say what they want.** The hackathon page: *"or something
that connects two tracks from the mixtape."* The decision receipt is exactly
a cross-track composition and the submission should say so, naming them:
smart-account passkeys (Protocol 27 Smart Account deployments) + sub-cent
anchoring at scale + CAP-23 claimable balances.

**Honesty is explicitly rewarded.** *"If something is unfinished or mocked,
say so… anything the judges can't confirm counts as not done."* No other
entrant will have a prior-work disclosure table — but this also makes the
in-window split scoring-critical, not housekeeping. Every significant commit
from here stays inside the window and gets pushed promptly; the disclosure
table cites the commit log and judges may check it.

**The demo video is required-in-practice.** Officially optional — but every
winner has one, and DeFi Quest's was a YouTube *Short* (<60s). In an 800-entry
field the video is what a judge watches before deciding whether to clone
anything. 60–90 seconds is enough; the four demo beats are already the live
product flow.

## Risks

| Risk | Mitigation |
|---|---|
| Testnet slow/down during demo | Existing cached-fallback pattern with clear UI notice |
| Scope creep into the co-sign protocol work | Explicitly out of scope; the honest limitation is documented, not hidden |
| "Anchor a hash" reads as a bolt-on to judges | The demo leads with the *decision*, not the hash: the seal only matters because the record is real. Show the mismatch test. |
| The field is 3× past hackathons, submissions private | Win on working product (the tiebreaker): production verification, clean-clone instructions, dense short video — exactly the repeat winner's playbook |
| 8 days minus competing deadlines | Core is done and production-verified; remaining work is evidence and presentation, ordered below |

## Remaining work, in priority order

The original evidence/presentation queue is complete. What remains before the
deadline is deliberately small:

1. **Judge-path freeze** — the clean-clone zero-login path, live seal, verify
   and tamper flow were re-verified on 23 Dec (ledger 6404536). After any
   further copy or documentation change, rerun lint/build/verify and stop.
2. **One stranger mock-judge pass** — watch someone use only the repo, video
   and live link; fix comprehension, not architecture.
3. **Submission-page consistency check** — completed 23 Dec. The public
   DoraHacks page now tells judges to open the URL Vite prints and cites the
   23 Dec clean-clone re-verification at ledger 6404536 alongside the original
   21 Dec proof.
4. **No new feature work** — the pool-attestation stretch and passport-signed
   sample are already shipped. Remaining ideas are post-deadline product work,
   not contest work.

## Submission checklist

- [x] Repo public (`udirobert/jejak`)
- [x] README section: Full Orbit architecture, in-window/prior-work split, tx hashes, run instructions — done 21 Dec
- [x] Fresh in-window testnet txs cited above with explorer links
- [x] Run instructions verified from a clean clone — 21 Dec: fresh clone → `npm install` → `.env` with the two public values → `npm run dev` → sealed on testnet, ledger 6367631. Found and fixed: `base44 dev` dead-ends at login for judges; the zero-login path is now documented first
- [x] Demo video: 53.5s, the four beats captured in the live production app — 21 Dec, `video/fullorbit/` (recipe tracked; published unlisted: https://youtu.be/CCPXTlBPa4w, output gitignored). Superseded by v2 (65s): https://youtu.be/NyQjgfrDV_w — superseded again by v7 (80s, HyperFrames rebuild with synced VO/captions): https://youtu.be/7hj2uo7fKhg — superseded by v8 (95s, lemons cold open + real-capture world montage + the live verify ceremony): https://youtu.be/wEX8wc8bXB0 — superseded by v9 (117s, buy-it-wear-it-pass-it-on recut: fixed the silent lemons opening, wear tally + Sell it sheet + locked seller statement, explorer continuity on the film's own seal tx): https://youtu.be/lKLlhSiRupo

**31 Dec — direction change, post-v9:** review of v9 concluded it demonstrates mechanism without arguing why a viewer should care, which surfaced the structural question underneath the product. The answer — the provenance/life-record bet is load-bearing — is now canonical in `docs/life-records.md` with a six-phase implementation plan (registration moment → evidence grades → photo-first journal → transfer flow → provenance-premium experiment → v10 film). **The v10 film and any further submission copy wait on the structural work; v9 stays live as the submission video meanwhile.** Note for planning: the hackathon page shows "Submission deadline extended" — new key dates unchecked at time of writing.
- [x] Real-device passkey proof — 22 Dec: `examples/sample-receipt.json` signed with a real Touch ID passkey; the independent verifier passes all three checks
- [x] **Submitted on DoraHacks** — 21 Dec: build page https://dorahacks.io/build/55816 (video auto-embeds at top), status "under review", editable until judging. Contact: user's Telegram/Discord on file with organizers.
