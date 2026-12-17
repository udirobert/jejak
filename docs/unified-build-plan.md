# One garment, one decision: how many wears make it worth buying?

> 17 Dec 2026 · **Site live · submission pending** · Burn the Chat / Application track
>
> **The price tag is only half the story.** Scan something. See where it came from, where your money goes, and what it could cost you to own.

A UK shopper compares a garment with their own alternative. The test is whether changing one assumption can reverse the answer, not whether a more expensive garment wins. No claims of novelty, quality, labour conditions or environmental benefit from resale.

## One identity, different questions

- **Where did it come from?** A generated field brief with an attributed claim, a limitation, route and category estimates. No verified factory, wages or label without evidence. Never imply an endorsement.
- **Is it worth buying?** TrueCost, delivery, cost per wear and an editable break-even comparison. `/market?piece=lucy-yak-original` opens a curated example, not a fresh scan.
- **What if I sell it?** Only show dated sold evidence if available, otherwise an explicit scenario. Keep the voucher separate. Leave Stock, wallets and the social game out of the video.
- Keep a single variant key through scan → field → desk and back, preserving currency, user overrides and source; never attach exact comps to a lookalike. Use a refreshable featured link. Distinguish curated input, generated brief, local OpenUI sheet and authenticated model composition. The host supplies all numbers. Prove signed-in market composition before claiming it; use the already verified hoodie field brief as fallback, not as Lucy & Yak evidence.

## Evidence and gates

### Sources (checked 17 Dec 2026)

| Input | Value | Source |
|---|---|---|
| Product | Lucy & Yak Original Dungarees, black cotton, UK 12 Regular — variant `ORI-BLA-COT-000-12R` | https://lucyandyak.com/products/original-organic-cotton-dungarees-black?variant=39267551707239 |
| Item price | £59.00 | product page |
| UK standard delivery | £4.95 | https://lucyandyak.com/pages/delivery |
| Re:Yak return | £25 **voucher**, not cash: UK only, washed garment, neck/back label intact, £60 minimum spend, valid 12 months | https://help.lucyandyak.com/en-US/how-does-your-reyak-scheme-work-1111592 |
| Programme scale | 50,000 **returns** since 2023 — returns, not sales | https://lucyandyak.com/pages/ss26-re-yak-preloved |

Unverified repost, volume and competitor assumptions are not dependencies.

### Evidence tiers

- **Observed** — date and link each reviewed observation; split asking vs completed.
- **Reported** — attribute brand prices, programme and materials to the brand.
- **Assumed** — editable net resale after expenses, alternative total and wears; care and taxes not modelled separately.

### The arithmetic (show it)

First whole wear at or below the alternative rate, no rounding until display:

- 6395p delivered vs 2500p / 20 wears → **52 wears** to match or beat.
- At 20 wears the alternative costs less; at 60 this pair does.
- At 60 wears with the alternative at 40 wears, it flips back.

This is not a forecast.

### Sales-evidence rules

Review dated UK used sales first: match variant/condition, exclude duplicates, bundles, undisclosed accepted offers and wrong editions. Show surviving count, dates, range; no median under 3, aim 5–10. Undated sales are review-only; active listings never imply retention. No usable sales? Leave the gap visible, net resale zero by default.

### Spend gate

Monid ceiling set by the owner: **$0.02.** Confirm the actual quote, per-result/block billing, and obtain explicit approval before each paid lookup. Never send private receipts. Only opt into *Best Use of Monid* if actual use is shown (dated import/capture, not live); never transplant Nike evidence.

17 Dec: Monid EveryInfra /ebay/sold lists $0.001389 per result with 20-row blocks rounded up. A full block at that rate is $0.02778, not a guaranteed invoice. The owner kept the $0.02 ceiling; no paid lookup ran.

## 60-second shot list

| Time | Beat |
|---|---|
| 0–5 | The question + the garment |
| 5–12 | Open labelled example or real scan → generate |
| 12–19 | Show the limitation |
| 19–27 | Same item to Buy |
| 27–35 | Inspect the source; Monid only if actually used |
| 35–45 | Scrub TrueCost |
| 45–53 | Cross break-even, reverse by changing the alternative |
| 53–57 | The voucher isn't cash |
| 57–60 | Close |

Caption the actual audited path — no mocks passed off as live.

## Delivery checklist

- [x] **Thu 17** — sources locked; public example and editable break-even deployed; plan revised.
- [x] **Thu 17** — verified the signed-out production flow: [specimen](https://jejak.base44.app/trace?sample=lucy-yak-original) → `/field?piece=lucy-yak-original` → `/market?piece=lucy-yak-original`, including the verdict reversal and 320px reload. Tested scenario persistence across navigation and recovery from generation failure on the release build in Daytona.
- [x] **Thu 17 (done)** — live generation verified once in production (guest browser click → `scan_context`, one attempt, zero renderer errors); `openuiMarket` verified via one authenticated CLI SDK call returning `MarketSheet([TrueCost("wear"), EvidenceGap("listings")])` — an authenticated function check, not a signed-in browser recording. Proof captured in `docs/burn-the-chat.md` § Production proof.
- [ ] **Fri 18** — finish evidence review; test a stranger on fresh signed-out mobile, reload, desktop, 320px, assumptions, missing data, generation failure and identity.
- [ ] **Sat 19** — freeze; record ~1 min (YouTube/Loom); save entry; public X/LinkedIn post tagging `@openuidev` / OpenUI with project link; supply URL and verify acceptance with owner's approval.
- [ ] **Sun 20** — contingency only; entries and edits close 11:59 PM PT. Voting closes Mon 21 11:59 PM PT.
- [ ] Optional follow-up: ask owners how many times they've worn theirs. Repost is upside only.

[Official rules](https://www.burnthechat.com/): usefulness, interface fit and polish equally weighted; *Hottest Build* by votes is separate. Changing the repo link needs a new post/review.
