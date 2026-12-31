# v9 — "buy it, wear it, pass it on"

The product re-cut around the one-garment story (30 Dec 2026). The desk, seal,
verify, sell and journal UI all changed after v8 was shot; the film must match
what a judge sees live or it reads as fiction.

## VO reuse audit (George voice)

| line | text | v9 verdict |
|---|---|---|
| L0a-d | lemons ("worn twice, barely used" …) | KEEP — the pain is unchanged |
| L1 | "hovering over the buy button… gut doesn't do maths" | KEEP |
| L2 | "against the alternative" | RE-RECORD — the £25 alternative is gone; desk anchors on typical lifetime |
| L3 | "when you seal it, the fingerprint… no server, no account" | KEEP |
| L4 | "timestamped, public, nobody can edit it" | KEEP |
| L5 | "send the receipt to anyone… nothing to install" | KEEP |
| L6 | "five checks pass, then change one penny" | KEEP |
| L7 | "a second opinion before you buy" | RE-RECORD — new tagline |

## New VO lines

- L2v9: "jejak does the maths. What it really costs per wear, over the life a
  garment like this typically gets. Move the slider — the answer moves."
- L5w (wear): "Then life happens. Every wear you log brings the real cost down."
- L6s (sell): "When you pass it on, your own words get locked too — dated,
  and impossible to quietly edit after."
- L7v9: "jejak — buy it, wear it, pass it on, with the record to prove it."

## Beat map (target ~100s)

| # | beat | time | footage | audio | status |
|---|---|---|---|---|---|
| 1 | lemons | 0–10.5 | reuse v8 | L0a-d reuse | done |
| 2 | open | 10.5–14 | reuse, check copy | — | review |
| 3 | title | 14–17 | reuse | — | done |
| 4 | desk | 17–29 | **NEW seg-desk-v9** | L1 reuse + L2v9 | capture |
| 5 | ritual | 29–42 | **NEW seg-seal-v9** | L3 reuse | capture |
| 6 | explorer | 42–48 | reuse | L4 reuse | done |
| 7 | wear | 48–56 | **NEW seg-wear-v9** | L5w new | capture |
| 8 | sell | 56–66 | **NEW seg-sell-v9** | L6s new | capture |
| 9 | verify | 66–76 | **NEW seg-verify-v9** | L5 reuse | capture |
| 10 | terminal | 76–91 | reuse | L6 reuse | done |
| 11 | world | 91–96 | reuse | — | done |
| 12 | end | 96–101 | reuse, update tagline | L7v9 | review |

## Capture spec (production jejak.base44.app, 1600×900, webm)

1. **seg-desk-v9** — /market?piece=lucy-yak-original. Land on answer ("91p a
   wear… typically lasts about 70 wears"). Cursor taps "Monthly" chip → cost
   becomes £5.33/wear. Drags slider a little → headline updates. Settle on the
   answer.
2. **seg-seal-v9** — same desk, click "Seal this decision". Capture the sealing
   rail, then the sealed state ("Kept. Dated.") with fingerprint. Real testnet
   anchor — keep the receipt URL for verify.
3. **seg-wear-v9** — /journal with the just-sealed garment under "Your things".
   Tap "Wore it today" twice — tally marks land, cost per wear falls
   (£63.95 → … → lower). Catch the gate-of-five language if easy.
4. **seg-sell-v9** — same garment, "Sell it". Type condition words, pick price,
   lock the words (real testnet anchor), copy link. Keep the link for verify.
5. **seg-verify-v9** — the buyer link in a FRESH browser profile (no shared
   localStorage). The ceremony: checks land, "Checks out", then the
   "Seller says" block separated from checked facts.

All captures: hide Base44 badge/chrome, inject the cursor dot/ring rig from
fullorbit/capture.mjs, smooth slow cursor moves, hold key moments 1.5–2.5s.
