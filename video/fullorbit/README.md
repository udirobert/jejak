# video/fullorbit — Full Orbit demo film recipe

Reproducible sources for `jejak-fullorbit-demo-v3.mp4` (1280×720, 75.7 s) — the
Stellar Hacks: Full Orbit submission video. Beats in escalation-of-independence
order: the desk answers live (verdict-first, adjust drawer) → the seal ritual —
a real testnet transaction created on camera, sealed straight from the browser
with no jejak server → the explorer shows the SAME transaction the film just
sealed (the capture rig reads the tx hash off the page for continuity) → the
/verify second-party beat: a stranger checks the sample receipt in their
browser, four rows green including the on-chain verifier contract → the
terminal closer: clone, five green checks on the passkey-signed sample receipt,
one penny, three red failures. `terminal.html` stages real captured stdout
verbatim (29 Dec 2026 runs) — only the typography is staged.

The capture and assembly run in a **Daytona sandbox** (the Mac is space-
constrained): browser, encode and intermediate files never touch local disk.
Only the final mp4 is pulled down.

## Pipeline

1. `capture.mjs` — Playwright `recordVideo` at 1280×720, one browser context
   per beat so each segment lands as its own webm. Cursor overlay + DOM clicks
   ported from `../ego/lib.mjs`; `#base44-edit-badge` hidden by CSS. The seal
   in seg-verify is a real testnet transaction created on camera.
   `node capture.mjs [segment]` — omit the name to run all four. Segments: seg-desk, seg-ritual, seg-explorer, seg-verify, seg-terminal.
2. `render-cards.mjs` — title/end cards (journal aesthetic, Fraunces + Plex
   Mono on paper `#F3EDE2`) screenshotted to PNG at exactly 1280×720.
3. `assemble.sh` — ffmpeg: trim + caption lower-thirds (Plex Mono, ink on
   paper box), concat title → desk → seal → explorer → verify → terminal → end, music
   bed (`../jejak-vid/assets/music-bed.mp3`, volume 0.14, fades). Trim points
   are env vars (`DESK_SS` etc.) — review the raw segments and tune.

## Sandbox commands (as run 21 Dec 2026, re-run 29 Dec 2026)

    daytona sandbox start <id>            # node22 image, jejak-qa-3 reused
    daytona sandbox update <id> --idle-timeout off   # it auto-pauses mid-run otherwise
    # inside: apt-get install ffmpeg; npm install playwright; npx playwright install chromium --with-deps
    daytona sandbox cp <file> <id>:/tmp/film/<file>  # one file per call
    daytona sandbox exec <id> -- bash -c "cd /tmp/film && node capture.mjs"
    daytona sandbox cp <id>:/tmp/film/jejak-fullorbit-demo.mp4 /tmp/

## Limits

- No narration — captions carry the voice. The winner research says concise
  beats ornate; a voiced cut is a re-edit away if wanted.
- The desk's two-column layout leaves quiet space on the left when scrolled
  to the seal card — honest product capture, not a cropped composition.
