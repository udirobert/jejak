# video/judges — Burn the Chat / OpenUI review films

Reproducible recipe for `jejak-openui-judges.mp4` (1440x810, 60.5 s),
`jejak-openui-stamps.mp4` (same + clearly marked PROTOTYPE · NOT LIVE
interlude, 74.5 s), `jejak-signature.wav` (~3 s music-stem signature) and the
four-frame Instagram carousel (1080x1350, `ig/01–04.png`).

Narration timings/copy are authored in `../judge-script.json`
(`[start, end, say, caption]`; `end` group offsets from 55 s / 69 s). The
source recording is `docs/evidence/burn-the-chat/jejak-wears-production.mp4`
(1440x810, 25 fps); its old caption band is cropped away (top 722 px) and a
fresh ink band with new captions is drawn at y722–810.

## Pipeline

1. `cards.py` (Pillow, local or any python3) — renders all still artboards
   into `JUDGES_ASSETS` (default `/tmp/jejak-qa/judges-assets`): title card,
   OpenUI Lang card, three price-desk left panels, end card, the labelled
   prototype interlude frames (incl. the 14 drag frames), and `ig/01-04.png`.
   Fonts: repo `video/jejak-vid/media/DMSans-Medium.ttf`,
   `IBMPlexMono-Medium.ttf`, system Georgia.
2. `gen-audio.mjs` (sandbox) — one piper phrase per cue
   (`tts/p11/piper/piper` + `tts/alba-old.onnx[.json]`, rhasspy/piper-voices
   `en_GB-alba-medium` at pre-retrain rev `5041a7a49a` — piper 1.1 can't load
   the current multi-codepoint phoneme map; provenance: MODEL_CARD on HF,
   personal preview only). "Jejak" is respelled `juh-JACK`. Phrases longer
   than their window minus a 0.26 s pad get a per-phrase ffmpeg `atempo`
   (≤2×). Emits `timeline-{judges,stamps}.json` (mix.mjs-compatible:
   cues `{s,e,file,say,cap}`, `e = s + actual duration`, 0.12 s lead-in) and
   `caps/cap-*.txt` for drawtext.
3. `music.mjs` + `mix.mjs` — reused verbatim from `../jaya/` (copied into the
   remote film dir): original 100 bpm bed, ducked ~0.018 RMS under speech,
   lifted ~0.04 in holds, peak cap 0.89.
4. `assemble.sh` (sandbox) — deterministic ffmpeg cut: PNG loops + master
   trims (1–11, 17–37, desk inset 36.8–51 overlaid at x840 on the editorial
   left panels), concat, `drawtext` captions per cue window (none on the
   final URL hold), x264 yuv420p + AAC +faststart, `-t` = timeline duration.

## Remote setup + render commands

Remote layout `/tmp/qa/judges/` (copy these in):

- `master.mp4` — the production recording `docs/evidence/burn-the-chat/jejak-wears-production.mp4`
- `assets/` — all PNGs from `JUDGES_ASSETS` output (step 1)
- `DMSans-Medium.ttf` — repo font, used by drawtext captions
- `caps/`, `audio/`, `timeline-{judges,stamps}.json` — from step 2
- `tts/` — piper binary + `alba-old.onnx[.json]`
- `mix.mjs`, `music.mjs`, `wav.mjs` — copied verbatim from `video/jaya/`. Also put `wav.mjs` in `../jaya/` for the narration import, and copy `video/judge-script.json` to `../judge-script.json`.
- `fgen.mjs`, `assemble.sh`, `gen-audio.mjs` — this directory

Then, on the sandbox:

    cd /tmp/qa/judges
    node gen-audio.mjs .                    # once: TTS + timeline-*.json + caps/
    node mix.mjs . judges                 # generates music-judges.wav and mix-judges.wav
    node mix.mjs . stamps                 # generates music-stamps.wav and mix-stamps.wav
    FF=/tmp/qa/node_modules/@ffmpeg-installer/linux-x64/ffmpeg bash assemble.sh . judges
    FF=/tmp/qa/node_modules/@ffmpeg-installer/linux-x64/ffmpeg bash assemble.sh . stamps

Signature (stamps build only): `assemble.sh` cuts `music-stamps.wav` at
69.2 s for 3.0 s with a 2 s fade-out (covers the thump + resolve chord at
`DUR-5`).

## Prerequisites and replayability

The interlude uses pre-recorded Ego screenshots stored at the absolute host
paths `/tmp/jejak-qa/shots/judge-{brief,wrong,green,applied,desk-final,drag-1..14}.png`
and `finished-trace.png`; `cards.py` reads them from `SHOTS`. These are
one-off captures — if `/tmp` is cleaned they cannot be replayed, so re-run
`cards.py` (or commit the generated `assets/`) before wiping.

## Limits

- Interlude is labelled `PROTOTYPE · NOT LIVE` on every frame; "NEW SCENARIO"
  marks the desk state after applying the green ticket.
- Captions are drawtext (single line, DM Sans 30 px) — no auto-wrap; all
  authored captions fit at 1440 px.
- Voice is a stylized read; atempo used only where a phrase overran its slot.
