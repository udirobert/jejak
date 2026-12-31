# Category research — provenance, passports, and the graveyard

> Researched 31 Dec 2026 with Tavily. Feeds `docs/life-records.md`. Sources
> linked inline. The question: who else is building life-records for objects,
> what do the best do, why did the dead die, and what do we adopt whilst
> stamping our own identity on the category?

## The living: three shapes of player

**Brand-issued passports (top-down, enterprise).**
[Arianee](https://www.arianee.com) is the closest thing to our vision in
spirit: a passport per product — acquisition, use, care, transfer — activated
by the owner scanning QR/NFC **with no app**, with an owner-to-owner transfer
flow and history recorded on-chain. "Verified authenticity that travels with
the product, not with the paper invoice." But it is B2B: brands issue the
passport at production. [Aura Blockchain Consortium](https://aura-blockchain.com)
(LVMH, Prada, Cartier/Richemont, OTB — 50+ member brands) and
[EON](https://www.eonpass.com) (Balenciaga, Coach, H&M — 100+ brands) are the
same shape: enterprise SaaS selling compliance and CRM to houses.

**Human authentication (the trust that scales down no further than ~$200).**
[eBay Authenticity Guarantee](https://www.ebay.com/authenticity-guarantee)
physically routes eligible items (sneakers, watches, bags, cards, apparel
over ~$200) through professional authenticators — free to buyer and seller,
funded by the platform's take. [Vestiaire Collective](https://vestiairecollective.com)
runs 80 experts × 750 hours of training across five centres, digital pre-check
plus optional physical inspection. This is the correct trust solution where
counterfeits are rampant and margins absorb human labour — and it cannot
scale into the £80–800 middle, which is exactly why the middle is unserved.

**Branded resale infrastructure (adjacent, not competitive).**
[Archive](https://archiveresale.com), [Trove](https://trove.com) and
[Treet](https://treet.co) power brand-owned secondhand shops (Patagonia Worn
Wear, REI Used Gear, Lululemon Like New) — $100M+ of brand-captured resale
revenue, trade-in with gift-card reward loops. Brands are capturing resale
themselves — validation that resale is infrastructure now, not a fringe.
They cover one brand at a time, through that brand's channel only.

**The wardrobe apps (single-player validation).**
[Whering](https://whering.app) claims 10M+ users on free wardrobe
digitisation with cost-per-wear, wear-rate and longevity analytics — our
single-player mode, already validated at scale. Stylebook has sustained a
small business since 2009 at $4.99 once. Crucially: **their features end at
the owner's own insight.** Nobody carries the record across a sale. That is
the empty seat.

## The dead, and why

| Who | Raise | What happened | Lesson |
|---|---|---|---|
| [Everledger](https://www.smartcompany.com.au/startupsmart/news/everledger-collapse-tencent/) | $51.7M + Tencent | Voluntary administration; diamonds then luxury/art/wine | Investor runway is not a business model; provenance alone didn't close revenue |
| [Codex Protocol](https://github.com/codex-protocol) | Pantera-backed | Defunct; ERC-721 art registry with a token | [Token-economics models carry elevated collapse risk](https://www.mdpi.com/) vs institutional or user value |
| [Chronicled](https://medium.com/chronicled) | — | Pivoted from sneakers to pharma | Hardware dependency (PKI chip tags) burdened the consumer vision; they abandoned it |
| Supply-chain blockchain generally | billions | [Pilot purgatory](https://medium.com) | No regulatory driver or buyer requirement; blockchain-for-everything was consultancy monetising hype |

The pattern: **token economics, hardware dependencies, brand-permission cold
starts, and runway-dependent pricing killed every consumer-provenance attempt
of 2015–2021.** Not one of them failed because the provenance premise was
wrong — the adjacent markets (watches, sneakers, cards, cars) prove the
premium exists wherever the record is trusted.

## The regulatory tailwind — why now, precisely

[ESPR (EU 2024/1781)](https://www.arianee.com): textile delegated act expected
Q4 2027, requirements applying ~2029. Every garment sold in the EU will carry
a Digital Product Passport **issued by its brand at production**. This is the
best possible news for the category — and structurally incapable of filling
the gap we occupy:

- Brand DPPs cover **new production only**. Everything already owned — the
  entire existing stock of the world's wardrobes, which is 100% of what is
  actually being resold today — is permanently outside their reach.
- DPPs exist for compliance and CRM, not for the person's relationship with
  their stuff. They are the brand's voice about the item, not the owner's
  life with it.
- When they arrive, they make jejak *stronger*, not redundant: a jejak record
  can reference a brand DPP as corroborating evidence (a grade boost), while
  covering everything DPPs never will.

## The identity stamp — what we are that nobody else is

| | Them | jejak |
|---|---|---|
| Who creates the record | The brand, at production | **The person, at purchase** |
| What it covers | New items, participating brands | **Anything, from anyone, already owned or not** |
| Whose voice | The brand's compliance data | **The owner's life with the object** |
| Permission needed | Consortium membership, chips, SaaS contracts | **None — a browser** |
| Token / hardware / runway | Variously fatal | **None, by design constraint** |

Four nevers, written as permanent constraints: **no token, no hardware, no
brand permission, no feature that only works when a network exists.**

And the honest tier position: jejak does not authenticate. eBay and Vestiaire
employ experts; **we employ time.** Ours is the layer below authentication —
the evidence trail that makes lying expensive — for the vast middle they
cannot economically reach.

## What we adopt from the best-in-class

1. **Arianee's zero-friction activation.** Owner scans, no app, passport opens.
   jejak already matches this (account-free checking); the transfer flow must
   match it too — continuing a record must be one tap, never a signup.
2. **eBay/Vestiaire positioning honesty.** They say exactly what inspection
   covers and doesn't. Our evidence grades copy this discipline — already in
   the plan, now validated as industry practice.
3. **Whering's single-player proof, not their centre of gravity.** Wardrobe
   analytics retain users — but social styling is *their* engagement play,
   not ours. Ours is the record compounding toward sale. Do not chase their
   feature set; mine the same validated behaviour.
4. **Trove's gift-card loop as evidence resale value concentrates in brands.**
   Brands capturing resale margin is a future partnership shape, not a threat:
   a jejak record travelling with an item into a brand's trade-in channel is
   worth money to both sides.
5. **The failures' four nevers** — ratified above as permanent constraints.

## Game-jam evidence, applied to the hackathon

The empirical study ([FDG 2020](https://arxiv.org/), 1,290 itch.io jams,
3,752 submissions) plus judging guides converge on:

- **"Weird idea + tiny scope + finished polish > ambitious idea + broken
  build."** Judges score engagement, theme fit, polish, innovation — in that
  order for most jams.
- **Quality of description measurably predicts ranking** — the writeup is
  part of the product.
- **A judge understands within seconds or never.** One-click demo, no signup,
  test credentials inline, README that explains itself. (jejak's
  "try it live, no account" is already the right shape — keep it sacred.)
- **Theme execution is scored.** "Full Orbit" should be argued explicitly in
  the submission, not left implicit.

Adopted: polish-and-writeup over new scope whenever they conflict; the v10
film leads with the mirror, not the mechanism (already decided); the
submission explicitly narrates the theme.
