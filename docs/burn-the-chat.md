# Burn the Chat — Jejak field brief

> Submission working document for the OpenUI buildathon. The implementation is deployed; the public post and entry form are still the final step.

## Entry

| Field | Value |
|---|---|
| Project name | **Jejak Field Briefs** |
| Track | **Application** |
| One line | Scan a product and get a generated evidence interface — route, cost receipt, labour-guess challenge and next action — not a chat reply. |
| Live app | https://jejak.base44.app/field |
| Continuity flow | https://jejak.base44.app/trace?sample=hoodie → money split → **Compose field brief** |
| Repo | https://github.com/udirobert/jejak |
| Demo video | https://github.com/udirobert/jejak/blob/main/docs/evidence/burn-the-chat/jejak-openui-demo.mp4 — local source at `docs/evidence/burn-the-chat/jejak-openui-demo.mp4` |

## What the demo proves

1. **The answer is the interface.** A scan or typed object becomes a field brief with route evidence, a cost receipt, an interactive labour-share guess, an evidence ledger and a next action. There is no chat transcript.
2. **OpenUI is doing the UI generation.** The backend prompt asks the model for exactly one `FieldBrief` root in OpenUI Lang using the custom component library in `src/openui/library.jsx`.
3. **Facts are not improvised by the renderer.** Trace facts are normalized first in `base44/shared/fieldBrief.ts`; server-side and browser-side validation require exact product, price, route-stage, cost-percentage, labour-percentage and handoff-URL matches before rendering.
4. **The surface is interactive.** `@LockGuess()` round-trips through the host app and reveals the estimate; `@OpenUrl(poolUrl)` navigates into Jejak's live comparison pool.
5. **The scan flow carries continuity.** From the sample hoodie trace, **Compose field brief** deep-links to `/field?object=Everyday%20Hoodie%2C%20%C2%A3120&autostart=1`; production reports `facts source: scan_context` and preserves `£120`, labour `2%` and `/pool/6110`.

## Production evidence

| Artifact | What it shows |
|---|---|
| `docs/evidence/burn-the-chat/jejak-openui-demo.mp4` | Captioned production walkthrough: scan/money context → live generation → validated interface → lock-guess action → comparison-pool handoff. |
| `docs/evidence/burn-the-chat/field-live-action-roundtrip.png` | Production scan-context brief with proof panel visible: source `live`, contract `parser + facts validated`, renderer errors `0`, generation attempts `1`, facts source `scan_context`, action round-trip `Guess locked at 18%`. |
| `docs/evidence/burn-the-chat/live-scan-context-response.json` | Direct production `openuiFieldBrief` response for the seeded scan-context path; generated program validated locally with zero errors. |
| `docs/evidence/burn-the-chat/live-traceanything-response.json` | Direct production response for a fresh object trace; generated program validated locally with zero errors. |

Verified production facts:

- Fresh text trace: `ok: true`, `attempts: 1`, `factsSource: traceAnything`.
- Scan-context handoff: `ok: true`, `attempts: 1`, `factsSource: scan_context`.
- Browser render: zero renderer errors after parser + exact-facts validation.
- Handoff: **Open comparison** navigates to `/pool/6110`.

## Architecture note for judges

```text
scan / typed object
  → deterministic trace or sanitized scan context
  → normalized facts JSON
  → LLM writes OpenUI Lang against the custom component schema
  → server parser + exact-facts contract validation, one repair retry
  → browser parser validates again
  → React renderer composes FieldBrief, ScanHero, RouteStrip,
    MoneyReceipt, GuessChallenge, EvidenceLedger and HandoffCard
  → host actions round-trip back into Jejak
```

The honesty boundary is deliberate: route and cost data remain estimates with confidence labels; the ledger must include at least one `limit` note; the labour reveal is framed as an estimate rather than a verified wage or factory payment.

## Verification commands

```bash
npm run validate:openui
npm run lint
npm run build
deno test base44/shared/
deno test src/lib/
DENO_NO_PACKAGE_JSON=1 deno check base44/functions/*/entry.ts base44/shared/*.ts
```

Current local status: all pass. Shared + frontend Deno suites: 78 tests.


## Entry-form copy

The live form asks for these fields. Maker name and email/sign-in are intentionally left for the user.

| Field | Paste / choose |
|---|---|
| Your name | **User to fill** |
| Email | **User to fill / sign in** |
| Project title | `Jejak Field Briefs` |
| One line | `Scan a product and get a generated evidence interface — route, cost receipt, labour-guess challenge and next action — not a chat reply.` |
| Track | `Application` |
| Repo or package link | `https://github.com/udirobert/jejak` |
| Demo video, 2 min | `https://github.com/udirobert/jejak/blob/main/docs/evidence/burn-the-chat/jejak-openui-demo.mp4` |
| Leaderboard selection | Checked |
| Monid selection | Unchecked — Jejak does not use Monid |

The form accepts a GitHub `.mp4` blob link and its project player resolves it to the raw video. Sign-in is email OTP or Google inside the entry modal. After details are saved, the second step asks for the public X/LinkedIn post link.

## Submission checklist

- [x] Application deployed and publicly reachable.
- [x] Production live-generation evidence captured.
- [x] Demo video captured and captioned.
- [x] Repo implementation present locally.
- [x] Commit and push the implementation so the repo link contains this work.
- [ ] Post publicly on X or LinkedIn tagging `@openuidev` / OpenUI.
- [ ] Save the build on https://www.burnthechat.com/ with name, one-liner, track, repo link, video and live link.

## X post draft

```text
Jejak burns the chat: scan a hoodie, get the interface.

OpenUI generates a field brief — route, cost receipt, labour-guess challenge, evidence ledger and handoff — with exact facts validated before render.

Live: https://jejak.base44.app/field
@openuidev
```

## LinkedIn post draft

```text
Jejak's Burn the Chat entry turns a product scan into the interface, not a chat reply.

Scan a hoodie and OpenUI generates a field brief: route evidence, a cost receipt, an interactive labour-share guess, an evidence ledger and a handoff into Jejak's crowd comparison pool.

The important part for me was making generation useful without letting the model invent the facts. Jejak first normalizes the scan/trace into facts, then the model writes OpenUI Lang against a custom component schema. The program is parser-validated and exact-facts-validated server-side and browser-side before it can render. Locking a guess is a real action round-trip, not a mock.

Live: https://jejak.base44.app/field
Continuity flow: https://jejak.base44.app/trace?sample=hoodie

Built for Burn the Chat by OpenUI. @openuidev
```

## Demo narration guide

If the entry form or post needs a spoken caption, use this 45-second script:

> This is Jejak. A scanned hoodie already has a route, a price and a confidence-shaped journey. Instead of asking a chatbot what that means, Jejak hands the scan context to a field brief. The model writes OpenUI Lang against a custom component schema, but the route, price, cost split, labour estimate and comparison link are validated against normalized facts before anything renders. The answer is therefore the interface: a route strip, a money receipt, an evidence ledger, and a labour-share challenge. I lock a guess, the action round-trips through the app, and the estimate is revealed with its uncertainty intact. The generated handoff then opens the live comparison pool. Scan in, interface out — no chat transcript.
