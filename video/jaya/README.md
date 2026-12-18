# video/jaya — "Style with Jaya" film recipe

Reproducible sources for `jejak-jaya-review.mp4` (1280×720, 64 s) and
`jejak-jaya-short.mp4` (720×1280, 30 s). All binaries/audio/frames are generated
remotely in the QA sandbox; nothing here is a build artifact of the app.

## Tooling note

The brief suggested `@editframe/elements` if usable; the sandbox Chromium
(@sparticuz build) lacks WebCodecs and there is no paid/cloud encode path, so
the sanctioned fallback is used: a deterministic DOM stage rendered
frame-by-frame via Playwright + ffmpeg. No Editframe runtime was evaluated.

## Pipeline

1. `capture.mjs` — Playwright on the built `/shop` (`:4173`; API routes stubbed
   with `{ok:true}`, app state is memory-only anyway). Saves real element crops
   (`assets/*.png`) and Jaya `outerHTML` per outfit/fabric state into
   `assets/assets.json`. Resets the input caret so the URL reads from the start.
2. `gen-audio.mjs` — phrase-by-phrase narration via piper
   (`tts/piper/` + `tts/alba.onnx[.json]`, rhasspy/piper-voices
   `en_GB-alba-medium`; provenance/model card:
   https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_GB/alba/medium/MODEL_CARD —
   personal preview use only). `say` fields are respellings so "Jejak" =
   juh-JACK and "Jaya" = JAI-ah; `cap` fields are the exact captions. Writes
   `phrases.json` with measured durations + 40 ms RMS mouth envelopes.
3. `music.mjs` — original bed synthesized in node (Karplus-Strong pizzicato at
   100 bpm + brushed clicks + bass + paper flicks + end thump).
4. `build-timeline.mjs` — scene timing derived from actual audio durations
   (+pad/tail per scene; tails trimmed proportionally if over target — phrase
   cues are never touched). Emits `timeline-{film}.json` and self-contained
   `stage-{film}.html` (Jaya SVGs + cue data inlined).
5. `stage.js` — deterministic compositor: `window.render(ms)` positions every
   element; mouth openness is driven by the phrase RMS envelope (closed smile
   in gaps), eyes blink on a 3.7 s cycle, curious raised brow for the reviews
   scene; captions sit in a reserved bottom zone (≥110 px long / ≥215 px short).
6. `frames.mjs` — Playwright renders `stage-<film>.html` frame-by-frame to PNGs
   (30 fps) in `frames-<film>/`.
7. `mix.mjs` — one full-length mono 44.1 kHz program WAV: phrases placed at cue
   times, per-phrase active RMS ~0.14 (peak cap 0.83), music ~0.018 RMS under
   speech lifting to ~0.04 in holds (100 ms attack / 350 ms release), final
   gain caps peak at 0.89. No ffmpeg mixing.
8. `assemble.sh` — ffmpeg: frames + `mix-<film>.wav` → x264 yuv420p + AAC
   +faststart, `-t` = timeline duration exactly.

## Remote render commands (sandbox)

    cd /tmp/qa/film
    node gen-audio.mjs .          # once — narration wavs + phrases.json
    node capture.mjs              # app must be serving on :4173
    node build-timeline.mjs . .   # timelines + stage-{film}.html
    node frames.mjs $PWD/stage-long.html  $PWD/frames-long
    node frames.mjs $PWD/stage-short.html $PWD/frames-short
    bash assemble.sh . long       # writes jejak-jaya-long.mp4
    bash assemble.sh . short      # writes jejak-jaya-short.mp4

## Fixed copy / story beats

Long: intro → link→stamp → reviews caveat (4,732 reviews, multiple versions) →
outfit (tee → red hoodie → +bag, "Already mine") → £41/UK 6 DIFFERENT SIZE then
green £54.95 vs black £63.95 delivered (UK 12 Regular · 17 Dec 2026, "£9 less
up front") → payoff Green 20 w £2.75 vs Black 60 w £1.07, "Black wins at 24
wears", "My estimates" → end card URL. Short: same story trimmed. `PROTOTYPE`
corner on every frame; `jejak.base44.app` prominent on first and last card.

## Limits

- Mouth is a stylized open/close morph synced to measured amplitude — simple,
  visible, in sync; not full viseme animation.
- Music ducking is a smooth envelope (lifts in holds), not a compressor.
