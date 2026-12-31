# AGENTS.md

## Project Context

This is a Base44 app repository. Treat it as user-owned application code, keep changes focused on the user's request, and preserve existing project conventions.

Start with `README.md` for local setup, environment variables, and publish workflow.

## Base44 References

- CLI overview: https://docs.base44.com/developers/references/cli/get-started/overview.md
- Agent skills: https://docs.base44.com/developers/backend/overview/skills.md

If your agent supports Agent Skills, install or update Base44 skills before Base44-specific work:

```bash
npx skills add base44/skills
```

## Key Files

- `src/`: frontend application source.
- `src/api/base44Client.js`: frontend Base44 SDK client.
- `vite.config.js`: Vite config and Base44 Vite plugin setup.
- `.env.local`: local-only environment values; never commit secrets.

## Working Notes

- Use `npx base44 dev` as the default local development command when you need the local Base44 backend. It can run the backend and frontend together with throwaway local data; `npx base44 dev --remote` uses production data.
- When docs or code mention the frontend being started automatically, that usually means the Base44 project config includes `site.serveCommand`, for example `"serveCommand": "npm run dev"` in `base44/config.jsonc`.
- Use `npm run dev` only for frontend-only rendering work; without the CLI-injected env vars, `/api` calls have nowhere to go.
- Prefer the existing Base44 CLI workflow over adding new npm scripts for Base44-specific tasks.
- Reuse the existing SDK client and Vite plugin patterns before adding new Base44 integration paths.
- Run the relevant checks from `package.json` before finishing code changes.

## Checks before finishing

- `npm run lint` and `npm run build`
- Before ANY site deploy: build with `npx base44 build` (never plain `npm run build` — it bakes `appId: undefined` into the bundle and silently breaks every SDK call in production; incident happened twice, 16 Dec and 22 Dec 2026) and verify the bundle carries the id before deploying. Deploy frontend-only changes with `npx base44 site deploy --no-build -y`.
- `deno test base44/shared/` (trace normalisation tests)
- `DENO_NO_PACKAGE_JSON=1 deno check base44/functions/*/entry.ts base44/shared/*.ts`. The env var lets Deno resolve the functions' exact `npm:` specifiers into its own cache instead of requiring those exact versions in `node_modules`; plain `deno check` can fail locally even when the function is valid. Never vendor node_modules into a function dir (deploy uploads every file in it).

## Docs

Read before changing behaviour — these are the specs, not suggestions.

| | |
|---|---|
| `docs/category-research.md` | Who else builds provenance, why the dead died, the EU DPP tailwind, the identity stamp, and game-jam evidence applied to judging. |
| `docs/life-records.md` | The vision jejak bets on: transferable life-records for objects, the evidence model, the testable beliefs, and the six-phase implementation plan. Read before any product, copy or film decision. |
| `docs/progress.md` | Where the project is: what's live, what's verified against production, what isn't |
| `docs/agentic.md` | The agentic layer — trace steps, first-person voice, confidence shift, delegated letters, observations |
| `docs/social.md` | The social layer — the wager, the field, corroboration, and where it deliberately stops |
| `docs/consumer-feel.md` | Consumer feel — one loop (capture → verdict → flip → proof), copy budget, motion language, haptic vocabulary |
| `docs/demo.md` | The four-beat demo script |
| `docs/deploy.md` | Deploy + testnet runbook, with the symptom table for each failure |
| `docs/hackmeridian.md` · `HACKMERIDIAN.md` | Hackathon submission and prior-work disclosure |
| `FULLORBIT.md` | Stellar Hacks: Full Orbit submission plan — decision receipts, in-window vs prior-work disclosure |
| `docs/hyper-elements-template-challenge.md` | Assessed opportunity: Field Receipt template, with go/no-go gates and honesty constraints |

## Design system ("field journal")

- Primitives: `src/components/journal/` (PaperGrain, Stamp, MarginNote, RouteMap, Receipt, JournalButton, Specimen, ProofDrawer, StoryCard, AskBrandSheet).
- Agentic primitives: `TraceSteps` (shows the trace's steps landing one at a time), `ConfidenceShift` (shows the estimate move when a label lands), `DelegationCard` (a handed-off letter with a state), `Observations` (what the app noticed), `PassportSign` (co-sign an anchored record), `GiveBackNote` (the maker payout, in the money flow).
- Social primitives: `GuessField` (the hand-inked axis of what everyone guessed), `WagerPanel` (the wager, its field, and the claim).
- Tokens: `journal-*` Tailwind colours / `--j-*` CSS vars; fonts `font-serif-display` (Fraunces), `font-grotesk`, `font-plexmono`, `font-hand` (Caveat, margin notes only).
- The `journal` palette is defined through `--j-*-rgb` channel vars so Tailwind can apply opacity modifiers (`bg-journal-ink/60`). A plain `var(--j-ink)` has no alpha channel and silently drops every rule that uses one — don't undo that.
- No emojis in UI. Plain copy: blockchain/hash terms only inside ProofDrawer and the Impact detail rows.
- Copy in the app speaks in the first person ("I'm fairly sure about Bangladesh") and always names the limitation next to the claim. See `docs/agentic.md`.
- Social copy rules: never attribute a belief to a person, never say the user staked anything (the pot is sponsored), and never show a count of one. See `docs/social.md`.
- AI prompts/schemas live in `base44/shared/prompts.ts`; their honesty rules are product requirements.

## OpenUI field brief

- `/field` is the OpenUI application-track proof surface. The custom library is `src/openui/library.jsx`; the labelled parser fixture is `src/openui/fixtures.js`.
- After changing the library or generation instructions, run `npm run generate:openui` to regenerate `base44/shared/openuiSystemPrompt.ts`, `base44/shared/openuiSchema.ts` and `openui.spec.json`, then `npm run validate:openui`.
- Live composition goes through `base44/functions/openuiFieldBrief/entry.ts`: normalize scan facts first, generate OpenUI Lang second, reject output that fails parser or exact-facts validation. Do not silently present the curated fixture as live generation.
- `Core.InvokeLLM` is not supported by the local Base44 backend, so live generation must be verified against the deployed function. The rest of the `/field` renderer and fixture can be verified locally with `npx base44 dev`.
- Keep `zod` on the v3 bridge line (`^3.25.76`): it supplies the `zod/v4` subpath OpenUI needs without moving the whole app to zod v4. The production build currently warns that `mergeDefs` is missing from that bridge; that symbol is in OpenUI's library-extension path, which `/field` does not use, and the fixture renderer is browser-verified. Do not "fix" the warning with a major zod bump without re-testing the app's existing zod v3 consumers.

## Checks before finishing

- `npm run lint` and `npm run build`
- Before ANY site deploy: build with `npx base44 build` (never plain `npm run build` — it bakes `appId: undefined` into the bundle and silently breaks every SDK call in production; incident happened twice, 16 Dec and 22 Dec 2026) and verify the bundle carries the id before deploying. Deploy frontend-only changes with `npx base44 site deploy --no-build -y`.
- `deno test base44/shared/` (trace normalisation + the wager's field maths)
- `deno test src/lib/` (delegation lifecycle, observations, corroboration)
- `DENO_NO_PACKAGE_JSON=1 deno check base44/functions/*/entry.ts base44/shared/*.ts`. The env var lets Deno resolve the functions' exact `npm:` specifiers into its own cache instead of requiring those exact versions in `node_modules`; plain `deno check` can fail locally even when the function is valid. Never vendor node_modules into a function dir (deploy uploads every file in it).

## GitHub push

The active keychain account may not have push access to `udirobert/jejak`. Use the existing `udirobert` GitHub CLI credential per command without changing git config:

```sh
git -c credential.helper= -c credential.helper='!f() { echo username=udirobert; echo "password=$(gh auth token --user udirobert)"; }; f' push origin main
```
