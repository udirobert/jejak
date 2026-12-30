# Price desk (`/market`)

A commercial-first OpenUI buying surface: check a fashion price against real
listings, see what sold, and work out a buy/resell/stock decision. It reuses
the same OpenUI Lang composition pipeline as the field brief, but the sheet is
commercial — price rails, margin tickets, a stock run, basket mix and sale
history — driven by the shared contract in `base44/shared/marketSheet.ts`.

## What it does

- Pieces land on the desk from a scan (`/trace` → "Check the price"), a live
  receipt (journal → "Analyse priced items"), a journal entry, a manual
  piece, the reviewed eBay UK snapshot (see below), the curated retail
  example, or the built-in illustrative sample.
- **Buy answers one question: is it worth it, at how many wears?** A verdict
  line, the cost-per-wear curve, one wears slider, and the seal. Two rows under
  the curve show what the verdict rests on — this item and the alternative —
  and tapping either opens its inputs in place. There are no drawers. Net
  resale and wears are the shopper's assumptions; care and taxes are excluded;
  unknown postage stays unknown until entered (`0` means free).
- **One prompt at a time** (`src/lib/nextPrompt.js`, rules in
  [`agentic.md` §8](./agentic.md)): the desk raises something only if it could
  change the verdict, and otherwise says nothing.
- The alternative is an editable example (£25 over 20 wears, not market data)
  and is labelled as one until the shopper confirms it. `wearComparison`
  compares fractions before rounding, so a displayed tie can be a fraction of a
  penny apart.
- **Resell and stock are the seller desk**: `/market?mode=resell` or
  `?mode=stock`, reached from the journal once an item is yours. Comparison
  imports, exclusions, rails, sale history, evidence-only and OpenUI
  composition live there, not on the shopper's view.
- Resell defaults its acquisition cost to the Buy desk's delivered total
  (item + delivery); when delivery is unknown the resell desk asks for the
  full buy cost instead of assuming free postage — "Use sticker only" is an
  explicit fallback. Resell and stock show editable margin scenarios. Stock uses
  `stockScenario`: realised price after markdown, landed cost (unit cost plus
  inbound), and a max supplier price net of inbound — the £0 inbound / 0%
  markdown defaults are illustrative, not retail delivery costs. All maths
  comes from `src/lib/priceDesk.js`.
- `Compose with OpenUI` (signed-in, seller desk only) asks `openuiMarket` to re-order the
  sheet; the answer is revalidated locally before it renders. The default
  sheet is deterministic local composition — not model output. Production
  verification status lives in [`progress.md`](./progress.md) and the featured
  submission proof lives in [`burn-the-chat.md`](./burn-the-chat.md).

## Curated retail example

`/market?piece=lucy-yak-original` opens the desk on one curated brand listing —
Lucy & Yak Original Dungarees (black cotton, UK 12 Regular), brand-published
£59.00 item + £4.95 UK standard delivery checked 17 Dec 2026, with attributed
links to the product, delivery and Re:Yak terms (£25 voucher for eligible UK
returns, not cash — never deducted). It is an independent example, not a live
quote or a fresh scan, and carries `source: "retail"`: it never joins the
basket mix, the snapshot offers or the sample rows, and reuses no Nike data.
Without the parameter the desk still starts on the Nike snapshot, with the
example listed on the desk.

The desk remounts on every `?piece=` change, so navigating between pieces can
never show a stale desk. The featured example's Buy-scenario edits (price,
delivery, wears — never an offer id) are held in app memory via `featuredBuy`
in `AppContext`: they survive in-app navigation between trace, field brief and
desk, but a reload always returns to the brand's published figures — nothing
is stored.

**Working tree, not production.** Featured Buy puts the comparison before the expandable receipt. UK [delivery](https://lucyandyak.com/pages/delivery) choices for the £59 example are standard £4.95, locker £4.50 and local collection £3.95; [return costs](https://help.lucyandyak.com/en-US/wondering-about-return-costs-672070) are separate. `wearDecision` divides the adjusted cost by assumed use, not product durability. At 60 wears, £25 over 23 still loses, 24 wins. At 40 alternative wears the threshold is 103. Holding shipping and assumed net resale fixed, the delivered ceiling is `floor(alternativeCost * wears / alternativeWears) + netResale` in pence. With no resale, £37.50 delivered ties; this is a £26.45 hypothetical reduction, not a listing or a budget. Missing delivery blocks the comparison. The optional brief (expected use, limit, condition, size requirement, intent and pass reason) lives only in `featuredBuy`. Reset or reload clears it; no preference goes to a model, storage or analytics.

## Decision research and limits (17 Dec 2026)

These are design inputs, not evidence of Jejak conversion, product-market fit or savings.

- **Compare, don't predict.** [Eckmann & Reisch](https://doi.org/10.1002/mar.70061) ran six preregistered online experiments. Showing cost per wear shifted preference towards higher-quality options with lower stated cost per wear; the effect weakened without comparison and for special occasions. [Bath's summary](https://www.bath.ac.uk/case-studies/could-clothings-cost-per-wear-data-help-to-combat-fast-fashion/) also notes scepticism. The studies supplied usage information; our shoppers estimate use. [Leeds tested 65 garments](https://ahc.leeds.ac.uk/arts-humanities-cultures/news/article/2802/budget-jeans-more-durable-than-luxury-alternatives-ahc-researchers-find) in a Hubbub/Primark project: price did not reliably predict durability. Don't call a scenario a quality or sustainability score.
- **Ask about real life.** [WRAP's UK survey](https://www.wrap.ngo/resources/report/citizen-insights-clothing-longevity-and-circular-business-models-receptivity-uk) reported 31 of 118 wardrobe items unworn over the prior year on average. In [YouGov's 2021 British second-hand clothing research](https://yougov.com/en-gb/articles/39063-only-quarter-second-hand-clothes-shoppers-do-so-en), 67% of prior second-hand clothing buyers cited saving money and 27% environmental reasons. [YouGov 2024](https://yougov.com/en-gb/articles/50912-british-shoppers-views-on-fast-fashion-quality-and-sustainability) found 56% wanted to know product origin. Keep both affordability and evidence visible.
- **Fit and fees can reverse the choice.** [YouGov 2025](https://yougov.com/en-gb/articles/53017-free-returns-and-flexibility-what-uk-shoppers-expect-from-retailer-return-policies) surveyed 2,081 GB adults across retail: 51% said return policies had influenced a purchase; 46% of returners cited fit. [Baymard](https://baymard.com/research-articles/human-model) found cut-outs alone insufficient for judging fit. Link the brand's fit information; show delivered totals and distinguish contingent return costs from mandatory charges ([CMA](https://www.gov.uk/government/publications/price-transparency-cma209/providing-clear-and-accurate-information-about-prices-summary)).
- **Qualitative checks, not demand estimates.** Free Monid public Reddit/X searches returned noisy, overlapping discussions. Forty comment records across [slow fashion](https://www.reddit.com/r/slowfashion/comments/1xmnojh/), [capsule wardrobes](https://www.reddit.com/r/capsulewardrobe/comments/1wr03wp/), [Vinted](https://www.reddit.com/r/vinted/comments/1qkncw7/) and [UK charity shops](https://www.reddit.com/r/CharityShopFindsUK/comments/1ygug61/) suggest testing actual routines, condition and fees. [YouLookFab](https://youlookfab.com/welookfab/topic/cpw-cost-per-wear---really) supplies the counterexample: rationalising an unaffordable purchase. These are not independent survey respondents or exact-match sales.
- **What differentiates the desk?** [Euspree](https://euspree.com/blog/cost-per-wear-well-made-clothes/) already compares wear costs, [Whering](https://whering.co.uk/faq/shopping-and-wishlist) supports wishlists and [Google](https://blog.google/products-and-platforms/products/shopping/back-to-school-ai-updates-try-on-price-alerts/) announced US variant-specific price alerts. Test whether explaining the smallest change that reverses the decision is useful before adding monitoring.
- **No intent by inference.** A [77-study meta-analysis](https://doi.org/10.1007/s11747-019-00666-6) found 21% average hypothetical willingness-to-pay bias, not a correction factor. Calculated thresholds, explicit budgets, requested matches, referral clicks and confirmed orders are different. Follow [ICO minimisation guidance](https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/data-protection-principles/a-guide-to-the-data-protection-principles/data-minimisation/). [Affiliate attribution](https://partnernetwork.ebay.com/our-program/rate-card) depends on qualifying transactions, not clicks. Any paid links would need [clear disclosure](https://www.asa.org.uk/advice-online/affiliate-marketing.html) and must not influence ranking. Retention, consent to save preferences, referral economics and B2B demand are untested.

### Social signals are not price inputs

Keep attention, experiences and sales separate. Don't increase a resale assumption because a style is popular or rank offers by inferred preferences. A clicked stamp isn't intent. A calculated £37.50 tie isn't a declared budget; a declared limit isn't an order. Test referrals or second-hand matching only after people explicitly ask for alternatives; require real coverage and transparent incentives. Monitoring, paid advice and aggregate retailer insights remain separate, unvalidated hypotheses. See [the lens boundaries](./social.md#the-second-opinion).

## Dated eBay snapshot

`src/lib/marketSnapshot.js` ships two reviewed BV2654-010 pieces (black,
sizes M and L) captured via Monid on **16 December 2026** — asking offers
only, no sold rows and no usable Google Shopping matches. They render as
`eBay UK · 16 Dec 2026 · snapshot` — a dated capture, **not live prices**.
Each piece's default ticket is one highlighted offer; the rest sit in the
managed offer list with item price, postage (free/unknown/amount), delivered
total and a listing link. Availability and authenticity are not verified.
Snapshot pieces never join the basket mix, and neither does the curated
retail example.

## Comparables: local import workflow

No Monid runs happen in the browser. Export JSON files with the Monid CLI
first, then import them on the seller desk via **Add comparisons**.

```sh
# Optional, billable: each command is one independent UK lookup. Use fresh output names.
monid run -p everyinfra -e /ebay/search -i '{"keyword":"Nike Club Fleece BV2654 black","domain":"ebay.co.uk","condition":"New","sold_only":false,"limit":10}' --wait 120 -o "$HOME/Downloads/jejak-asks.json"
monid run -p everyinfra -e /ebay/sold -i '{"keyword":"Nike Club Fleece BV2654 black","site":"ebay.co.uk","days":30,"sort":"newest","limit":10}' --wait 120 -o "$HOME/Downloads/jejak-sold.json"
```

- Use a generic product keyword only — never personal receipt data.
- These calls are billable ($0.001389 per result, billed in blocks of 20).
  Check the current quote before running, save outputs outside the repo, and
  don't rerun after a timeout — resume by run id.
- `/ebay/search` exports must be captured with `sold_only:false`; the sold
  feed (`/ebay/sold`) is for closed sales. Google Shopping products exports
  from DataForSEO via Monid are also accepted — review titles carefully,
  they are loose matches.
- Import up to 2 MB per file. The importer (`readComparables`) accepts only
  rows matching the piece's currency, drops undisclosed best offers, dedupes
  by id across files, and reports a skipped count. Sold rows with a parseable
  `sold_at` become dated comparisons; sold rows without one are kept as
  undated sale records — labelled "Undated sale (review only)" with postage
  where known, inspectable in the row lists, but never fed into medians,
  rails, the sale trail or resale assumptions. Every accepted row goes
  through an unchecked review checklist before it reaches the desk — match
  on model, size and condition; they are not guaranteed exact matches.
- On the first real import for a piece, the illustrative sample rows are
  cleared entirely. Later imports append and rows can be excluded/re-added.

## Unsupported inputs and limitations

- Currencies are GBP and SGD only; rows in other currencies are skipped.
- The sample rows (`Illustrative sample`) are fictional — they are not real
  or historic prices, and they are never attributed to Monid.
- With fewer than three comparable rows there is no median; rows are shown
  individually. Undated sale records do not count toward that minimum — a
  desk holding only undated records reports "No dated sales" and no
  benchmark or sale trail.
- Stock and resell figures are editable scenarios, not demand predictions.
  Unsold stock is not revenue; break-even assumes no cash recovery yet.
- The `Evidence only` toggle hides scenarios and synthetic evidence; real
  line items and reviewed imports stay inspectable.
- Router history keeps the starting scan or receipt snapshot. Imported
  comparisons, manual pieces and scenario edits live in page memory only and
  clear on refresh. No comparison files are uploaded.
