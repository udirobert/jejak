# Product Hunt — GPT-6.3 Astra Challenge submission kit

> Paste-ready listing for the [GPT-6.3 Astra Challenge](https://www.producthunt.com/contests/gpt-6-3-astra-challenge)
> (Product Hunt × OpenAI × YC). Operational status belongs in [`progress.md`](./progress.md);
> this file owns the entry copy and the checks only the maker can do logged in.

## Status: draft complete on PH; contest entry via MCP today (18 Dec)

Verified live in Ego Browser (signed in as @papajams) on 18 Dec:

- Draft **“Jejak” (ID 1369892)** created at `/posts/jejak/edit` — **11/14 complete,
  all 7 required items done**, “Changes saved”.
- Filled: name, tagline, 485-char description (PH rejects the long version: “Your
  text is too long”), logo (PNG rendered from `public/jejak-icon.svg`), 3 gallery
  images (`lucy-yak-live.png`, `key-art.jpg`, `og-image.jpg`), YouTube video
  (`aZW_hA6wMPY`), pricing **Free**, tags **Fashion · Artificial Intelligence ·
  Shopping**, role **Maker**, first comment (below).
- **Web scheduling cannot take today:** the date picker starts **Sat Dec 19** and
  shows no contest opt-in field. Contest day is today (682 launches listed).
- Decision (18 Dec): try the **Product Hunt MCP** path today — PH states MCP
  submissions earn a boost today and its assistant step says MCP launches are
  3× more likely to be featured. Paste the augmented prompt in
  [MCP handoff](#mcp-handoff--paste-this-into-your-assistant) into Claude /
  ChatGPT / Codex connected to `https://mcp.producthunt.com/mcp`. If MCP also
  refuses today, fall back to scheduling Dec 19+ in the web editor (date is
  changeable later) or hold the draft.

Prize per Product Hunt/OpenAI announcements: five winners, $10,000 OpenAI API credits,
a year of ChatGPT Pro for up to two team members, promotion by OpenAI, and meetings
with OpenAI/YC framed as the headline opportunity.

## Fields (paste as-is)

| Field | Value |
|---|---|
| Name | `Jejak` |
| Tagline (32 chars) | `How many wears make it worth it?` |
| Link | https://jejak.base44.app/trace?sample=lucy-yak-original |
| Repo | https://github.com/udirobert/jejak |
| Topics | Artificial Intelligence · E-Commerce · Sustainability |

### Description

```text
Jejak turns a product into the evidence for your own decision — not a verdict.

Open a garment and Jejak generates a field brief: where it likely came from, where your money goes, and how sure it is about each. Then the Price Desk asks the question a shopper can actually answer: how many times would you wear it?

The featured example is a pair of £59 dungarees against a £25 alternative. At 20 wears for the cheap pair, the dungarees need 52 wears to cost less per wear. Give the cheap pair 40 wears and the answer flips back. Change one assumption and watch the verdict reverse — that's the point. Jejak shows its work: label facts are stamped "read from the label", everything else says "estimated", trade data is real UN Comtrade, and missing resale evidence stays a visible gap instead of an invented forecast.

Try the guest flow — no account needed: specimen → generated field brief → cost-per-wear desk.
```

### Gallery / video

PH media accepts **YouTube/Loom links only** for video (no native MP4 upload), so the
draft uses the unlisted Jaya film (below). The production MP4 is kept as evidence:

- **Video:** `docs/evidence/burn-the-chat/jejak-wears-production.mp4` — 52s, captioned,
  recorded against production on 17 Dec: specimen → one explicit live-generation click →
  validated brief → Price Desk → 52→103-wear reversal. Its generation summary records
  two backend attempts under the built-in repair retry; don't describe it as one attempt.
- **Fallback:** https://youtu.be/aZW_hA6wMPY (36s Jaya film). Its frames are labelled
  PROTOTYPE PREVIEW / SAVED OPENUI EXAMPLE — honest, but weaker production proof.
- **Images:** `docs/evidence/burn-the-chat/field-live-action-roundtrip.png`,
  `docs/evidence/burn-the-chat/lucy-yak-live.png`, `public/og-image.jpg`,
  `public/assets/adobe/key-art.jpg`.

### Contest field — “What did GPT-6.3 Astra make possible?”

Scoped to what is true: Astra (via Devin) was the recent builder, not Jejak's runtime.

```text
Jejak predates GPT-6.3 Astra — what Astra made possible was its most recent layer, built since Astra launched on 11 Dec using Astra through Devin (Cognition).

That work, in git history from 16–18 Dec, is: turning scan evidence into composable generated interfaces (OpenUI field briefs validated server- and browser-side against exact facts), the commercial Price Desk with its TrueCost evidence interface, and the featured Lucy & Yak flow where one garment carries through specimen → generated brief → break-even desk — including the wear comparison that reverses when you change a single assumption (52 wears becomes 103 when the alternative lasts longer).

Astra was the builder, not a runtime ingredient: Jejak's product AI runs on Base44 (InvokeLLM, no model pinned in our code), and I won't claim otherwise. What two days with Astra bought was shipping that decision layer — implementation, validators, tests and production proof (deployed 18 Dec, guest journey verified signed-out) — without diluting the honesty rules the product is built on: estimates labelled estimated, missing evidence shown as a gap, and every generated interface checked against normalized facts before it renders.
```

### Maker's first comment

```text
Hi PH 👋 I built Jejak because "sustainable or not?" is the wrong question at the shelf. The useful one is: is it worth it for me, at the price I'd actually pay, worn as often as I'd actually wear it?

So Jejak separates three kinds of fact — what your care label says, what trade data supports, and what we can only estimate — then lets you change the assumptions (wears, resale, the cheaper alternative) and watch the answer flip when it should. No moral verdict, no invented resale forecast: when there's no verified sale, the gap stays visible.

The featured pair needs 52 wears to beat a £25 alternative at 20 wears — and loses again if that pair gets 40. Try breaking it: https://jejak.base44.app/trace?sample=lucy-yak-original

Recent work was built with GPT-6.3 Astra via Devin; Jejak itself runs on Base44. Happy to answer questions on the generated-interface validation or the Price Desk maths.
```

## MCP handoff — paste this into your assistant

```text
Use the Product Hunt MCP server (https://mcp.producthunt.com/mcp) to help me with my Product Hunt launch. If it isn't connected yet, connect it first and have me sign in with Product Hunt. Setup steps for each AI tool: https://www.producthunt.com/mcp/install

Then open my launch "Jejak" (ID 1369892) — draft already 11/14 complete, all required items done. Show me what's filled in and what's still missing.

Enter it in the GPT-6.3 Astra Challenge (contest: gpt-6-3-astra-challenge) launching TODAY, Friday Dec 18, 2026, and schedule/publish it for today via MCP if the API allows. The web scheduler only offered Dec 19+, so contest entry is the reason for MCP. If today is rejected, tell me the earliest date MCP offers instead of silently picking one.

For the contest field "What did GPT-6.3 Astra make possible?", use this exact text:
"Jejak predates GPT-6.3 Astra — what Astra made possible was its most recent layer, built since Astra launched on 11 Dec using Astra through Devin (Cognition). That work, in git history from 16–18 Dec, is: turning scan evidence into composable generated interfaces (OpenUI field briefs validated server- and browser-side against exact facts), the commercial Price Desk with its TrueCost evidence interface, and the featured Lucy & Yak flow where one garment carries through specimen → generated brief → break-even desk — including the wear comparison that reverses when you change a single assumption (52 wears becomes 103 when the alternative lasts longer). Astra was the builder, not a runtime ingredient: Jejak's product AI runs on Base44 (InvokeLLM, no model pinned in our code), and I won't claim otherwise. What two days with Astra bought was shipping that decision layer — implementation, validators, tests and production proof (deployed 18 Dec, guest journey verified signed-out) — without diluting the honesty rules the product is built on: estimates labelled estimated, missing evidence shown as a gap, and every generated interface checked against normalized facts before it renders."

Do not rewrite the name, tagline, description, gallery, tags (Fashion · Artificial Intelligence · Shopping), Free pricing, or first comment — they are already set and saved. Confirm the final scheduled date and contest opt-in back to me before publishing.
```

## Launch-day checklist

- [x] Logged in (Ego): web form verified — today not selectable, earliest Dec 19, no contest field.
- [x] Draft 1369892 filled and saved: basics, logo, 3 gallery images, YouTube video, tags, Free pricing, Maker role, first comment.
- [ ] MCP contest entry for today (prompt above) — or fallback web schedule Dec 19+.
- [ ] Copy the live PH URL here and into `docs/progress.md`.
- [ ] Post the maker comment immediately after launch (already set as first comment in draft).
- [ ] X post linking the launch (draft below) — never claim a count of one or a stake; the pot is sponsored (see `docs/social.md`).

### X draft

```text
Can £59 dungarees beat a £25 pair? At 60 wears, yes — if the cheaper pair gets 20. Give it 40 and the answer flips.

I entered Jejak in the GPT-6.3 Astra Challenge on @Product Hunt. The recent decision layer was built with Astra via @DevinAI; Jejak itself runs on @Base44.

Try breaking the verdict: [PH link]
```

## Honesty boundaries (do not edit these out)

- Astra claim is scoped to the **recent builder work (16–18 Dec)** via Devin/Cognition,
  per the maker's account. Jejak's runtime AI is Base44 `InvokeLLM`
  (`base44/shared/trace.ts:180`, `base44/functions/openuiFieldBrief/entry.ts:151`) with
  no model pinned — never describe Astra as powering the product.
- Featured garment is a **labelled curated specimen**, not a camera scan; route/cost
  figures are estimates with confidence labels; resale starts at zero (no verified
  exact-match sale imported).
- Production video honesty scope is in [`burn-the-chat.md`](./burn-the-chat.md) § Demo material.
