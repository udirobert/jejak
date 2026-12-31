# Buy it, wear it, pass it on

> The product story and build plan, agreed 30 Dec 2026. Where another doc
> describes the buy or sell experience differently, this one wins.
> The larger bet this story serves — transferable life-records for objects —
> is in [`docs/life-records.md`](./life-records.md), agreed 31 Dec 2026.

**One line:** a second opinion before you buy, and a record you can't backdate
when you sell.

One person, one garment, one number. **Cost per wear** starts high, falls every
time the thing is worn, and settles when it is sold on:

> £63.95 today → £5.33 a wear after 12 wears → sold for £30, it cost £2.83 a wear.

| Moment | The question | What Jejak does |
|---|---|---|
| Buy | How much will I really use this? | Turns price and use into a cost per wear, against how long things like it typically last |
| Wear | Is it earning its keep? | One tap a wear; the number falls |
| Pass on | Why should anyone believe me? | A dated record from before it was for sale, plus a description the seller can't quietly change |

Everything else (Atlas, guessing rooms, brand letters, supply-chain traces) is
"also in Jejak", never a competing pitch.

## 1 · Buy: a fact instead of an opinion

"Worth it" was our judgement, measured against a £25 alternative we made up.
Now the desk states what the price works out to and lets the shopper judge.

- **Typical life** comes from `src/lib/garmentLife.js`: EU averages by garment
  type (T-shirt 45 wears, shirt 40, trousers or dress 70, jumper 85, coat or
  closed shoes 100). Source: Table 7 of the
  [PEFCR representative-product study](https://www.goodstag.com/a-fw-pefcr-v3.1-rp-study.pdf).
- **Always "typically", never "will".** The numbers are averages used for
  footprint calculations, not a test of this item. They do not vary by material;
  we found no usable figures for suede against other materials. An unknown
  garment type gets no lifetime claim.
- **Never imply that dearer lasts longer.**
  [Leeds tested 65 garments](https://www.leeds.ac.uk/news-working-business/news/article/5346/why-price-does-not-indicate-how-long-clothes-will-last)
  and price did not predict durability.
- **Ask in life terms:** once, monthly, fortnightly, weekly. Shoppers
  [rarely consider use unprompted](https://doi.org/10.1002/jcpy.1155), and
  prompting changes what they choose.
- **Comparing is optional.** The alternative appears only if the shopper adds
  one. No invented default.
- **Rent** is raised only at three wears or fewer, for things people hire. We
  point to independent guidance; we don't run rental.
- **Upkeep** is raised only for leather and suede. Professional cleans are
  quoted at roughly [£30](https://thecobblersstudio.com/repair-prices) to
  [£90](https://blancliving.co/services/leather-bag-shoe-repair/).

## 2 · Pass on: one sheet, plain words

What testers met before: "fingerprint", "passport", "margin ticket", "Stock" and
"−£15.85 contribution per sale". A trader's tool, shown to someone selling one
pair of dungarees.

- **"Sell it" opens a sheet on the journal item.** Not a new page. Three steps:
  what it's like now, your price, copy the link, with a preview of what the
  buyer sees.
- **No fee estimate.** Vinted and eBay charge UK private sellers
  [no selling fees](https://sellmaths.co.uk/ebay-vs-vinted-fees/). Show the
  final cost per wear instead.
- **Two parts that never blur.** *Checked*: when the record was made, that it is
  unchanged. *Seller says*: wears and marks, in their words.
- **The description is locked** (`src/lib/sellerStatement.js`): hashed and
  anchored like the receipt, tied to it by fingerprint. That does not make it
  true. It means the seller can't deny or quietly edit it later. Condition is
  buyers' [top worry, at 43%](https://www.just-style.com/news/clothing-second-hand-sales-uk/).
- **Traders keep the resell and stock desks** at `/market?mode=resell`. Nobody
  selling their own clothes is sent there.

## What we do not claim

- That the item was bought, or by whom. A receipt records a price and an
  intention on a date. It is not proof of purchase.
- That wears or condition are true. They are the seller's word, dated.
- That buyers will pay more because of a record. Untested.
- That paying through a link is ready for real money. It is testnet, and a buyer
  could receive the item and still pull the payment back. Vinted and eBay
  already offer buyer protection; ours matters only where there is none.

## Words

Say: record, dated, checked, seller says, cost per wear, wears.
Avoid on consumer surfaces: fingerprint, seal (outside the button judges are
told to press), passport, scenario, contribution, margin.

## Order

1. The buying answer. **Done 30 Dec.**
2. The "Sell it" sheet, with the locked description. **Done 30 Dec.**
3. The "wore it" tally. **Done 30 Dec.**
4. README, page titles and DoraHacks. **All done 30–31 Dec, including the v9 film.**

Next is the life-records build, in the phased order in
[`docs/life-records.md`](./life-records.md): the registration moment (photos
anchored with the record), evidence grades, photo-first journal, the transfer
flow, and the provenance-premium experiment that everything depends on.

Later: renting out your own clothes (needs deposits, damage cover and returns).
