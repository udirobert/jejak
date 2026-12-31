# v9 review — "Buy it, wear it, pass it on"

Reviewed 31 Dec 2026 against the draft render `fullorbit-hf_2026-12-31_00-35-10_3a41e8ff1156.mp4` (116.8s).

## Method
- 58 frames at 2s intervals across the whole film, reviewed as five contact strips plus full-resolution frames at key beats
- Audio presence verified per region with ffmpeg volumedetect (max −2 to −5 dB in all sampled VO regions)
- `hyperframes check` — 0 errors; remaining warnings are pre-existing v8 cosmetics (texture text size, sfx slot lengths) plus Studio-lane noise, since cleared

## Verified working
- Lemons opening: listing cascade, price chipping (£45 → sold £14), margin notes, captions in sync ("Worn twice." / "Nobody can check it." / "So nobody pays for it.") — **the v8 silent-opening defect is fixed** (L0a–d are real George-voice audio; v8's were 167/192-byte error JSON)
- Title: "Will you wear it?" + receipt card, "gut says yes — but the gut doesn't do maths"
- Desk: 91p answer with typical-life framing, chips Monthly £5.33 / Weekly £1.23, slider returns to 70/91p, "Worn well" stamp — matches live product
- Ritual: seal click → "Kept. Dated 31 Dec 2026." with XLM stamp, fingerprint copy row
- Explorer: transaction `6480d867…06ced`, ledger 6530345 — **the same transaction sealed in the ritual scene** (recaptured for v9; the v8 segment showed a stale hash)
- Wear: journal garment row, wears → 2, cost falls to £31.98/wear
- Sell: two-clip cut compresses the 8s testnet wait; locked rows "Checked: Recorded 31 Dec 2026" / "Seller says: Worn about 2 times. small scuff on left knee" with "Copied. Send it to your buyer" framed and legible after the camera rework (crop simulation driven, not blind iteration)
- Verify: "Checks out" stamp, seller-says block visually separate, "own browser, nothing to install"
- Terminal: five checks pass, `sed` one-penny tamper, fail cascade, red margin note "one penny different — and nothing verifies"
- End: "Check every hash yourself." + command + URLs + "buy it, wear it, pass it on — with the record to prove it"

## Accepted imperfections (not blocking)
- Verify-scene framing sits high-left with empty cream below; content legible, motion fine
- Wear-scene camera looser than desk's; acceptable
- End-card brand line sits slightly right of optical centre in some frames; reads as a margin note
- Music bed is the 96s loop extended with a seam at 96s; inaudible under VO at 0.14 volume
- `sed` in the terminal scene verifies the repo's sample receipt (ledger 6507326), not the film's garment — intentional: it's the README judge artifact, independent of the capture
