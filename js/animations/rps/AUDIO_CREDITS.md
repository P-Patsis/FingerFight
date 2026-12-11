# Finger Fight P03 — audio licensing register

Baseline 0.2.78; prepared 2026-12-09. This package is a review candidate, not an approved game release. No external attack recordings, third-party guitar riffs, film/game samples, AI voice recordings, CC BY or non-commercial assets were added. All 58 attack cue OGGs are original procedural recordings created for this assignment, from `src/audio-generators.mjs` and `src/revision7-audio.mjs` (24 kHz mono, deterministic seeded noise, plucked-string, filtered noise and oscillator synthesis); `tools/render-audio.mjs` and `tools/render-r7-audio.mjs` render them through FFmpeg/libvorbis. The HTML synthesises the same cues locally and schedules them individually; it does not fetch the OGG files. The OGGs are optional packaged assets for the eventual game. The owner has not granted an external public licence to the new Finger Fight assets in this assignment. No third-party attribution is required for these newly generated sounds. See `audio-assets-manifest.json` for each exact local filename, generator, length, seed and animation usage; `animation-registry.json` contains exact timed cue definitions.

## Existing external arena music retained in the review HTML

These four recordings are inherited from the supplied APK and Revision 4; they are arena ambience only, not attack sounds. The APK register records an earlier licence check on 2026-10-27. The exact original download date is not recorded; do not infer one from the prior licence-check date. Existing bytes were re-extracted/reused 2026-12-09. The source pages were independently rechecked on 2026-12-09 and showed CC0. The full CC0 1.0 Universal notice is in `licenses/CC0-1.0.txt`. No new downloads or edits of the inherited OGG bytes were made. See `docs/baseline-assets-verification.json` for byte comparison with the supplied APK.

| Local embedded filename | Original asset / title | Creator | Source URL | Exact licence | Download date | Attribution | Modifications / usage |
|---|---|---|---|---|---|---|---|
| `assets/audio/dojo.ogg` | Looping Japanese fight track (`BeepBox-Song.wav` on source page) | Pepsidog | https://opengameart.org/content/looping-japanese-fight-track | CC0 1.0 Universal | Original unknown; reused 2026-12-09 | None required; Pepsidog credited voluntarily | Inherited OGG conversion and existing mixer gain; Dojo only |
| `assets/audio/rooftop.ogg` | Sunset Walk / Ambient / Quiet / Sweet / Loop (`SunsetWalk.ogg`) | KiluaBoy | https://opengameart.org/content/sunset-walk-ambient-quiet-sweet-loop | CC0 1.0 Universal | Original unknown; reused 2026-12-09 | None required; KiluaBoy credited voluntarily | Inherited OGG and baseline mixer gain; Rooftop Sunset only |
| `assets/audio/volcano.ogg` | Dark Shrine Loop (`qubodup-yd-DarkShrineLoop-OpenGameArt.ogg`) | qubodup, remix of yd's Shrine | https://opengameart.org/content/dark-shrine-loop | CC0 1.0 Universal | Original unknown; reused 2026-12-09 | None required; both credited voluntarily | Inherited OGG and mixer gain; Volcano Arena only |
| `assets/audio/space.ogg` | Another space background track / Observing The Star (`ObservingTheStar.zip` containing OGG) | yd | https://opengameart.org/content/another-space-background-track | CC0 1.0 Universal | Original unknown; reused 2026-12-09 | None required; yd credited voluntarily | Inherited OGG and mixer gain; Space Station only |

The original APK register mistakenly listed StumpyStrust for the space track. The source page names yd as author, StumpyStrust is a commenter, and the inherited OGG metadata says `ARTIST=YD`, `TITLE=Observing The Star`. The table corrects this for this review package only.

## Exclusions and original arena music

- `neon.ogg` (Blue Ants, cinameng; legacy source https://opengameart.org/content/blue-ants): original APK credits state CC0 but the source page was not independently accessible on 2026-12-09. The legacy recording is **not included** in the new studio. A short original synth loop was rendered for Neon review instead (`assets/neon-review-original.ogg`, embedded under the review-only `assets/audio/neon.ogg` key). Generator: `tools/make_neon_review.py`, 2026-12-09. This does not replace the real game's arena track.
- Original Finger Fight arena loops for Midnight Express, Snow Summit, Desert Ruins, Forest Canopy, Toy Room, Open Ocean, Endless Staircase and Assembly Line are retained from the provided APK/Revision 4. The baseline register describes their original composition and generator `tools/make_arena_music.py`; that original generator was not supplied in the APK. No new external licensing claim or new licence is attached to these existing project-owned assets. The baseline register is reproduced under `licenses/BASELINE_AUDIO_CREDITS.md` for provenance. Their usage is arena music only, controlled separately from RPS effects.
- Unused baseline announcer recordings, Lightning music and retired Freefall arena music were removed from the review HTML payload; they are not redistributed as part of this package.
- No licence based solely on a free download was accepted. No Freesound/Kenney downloads were necessary for attack SFX because the original synthesis provides every requested sound cue. No commercial riffs used; Rock Star's riff is a newly composed five-chord pattern E2–G2–Bb2–D3–A2, rendered using plucked strings, saturation and a cabinet-style lowpass. Newspaper news sting uses a newly composed four-note motif.

## Revision 7: recording candidates (not downloaded or included)

Licence and author statements were checked on the pages below on 2026-12-09. These are candidate sources, not a list of licensed files delivered in this package. Freesound original downloads require login; container DNS and attempted direct OpenGameArt downloads failed. No source bytes were obtained, no edits or attribution obligations were incurred, and no download date exists. CC0 1.0 is a public-domain dedication; retain creator credit as courtesy if the files are later used. Verify the source again and document exact downloaded file/hash, trimmed segment, modifications and usage before integration.

| Intended local name | Original title | Creator | Source | Licence | Intended use |
|---|---|---|---|---|---|
| TBD | Scissors / cutting / hair cutting | Breviceps | https://freesound.org/people/Breviceps/sounds/445965/ | CC0 1.0 | Giant Scissors; possible Haircut alternate |
| TBD | Paper | Breviceps | https://freesound.org/people/Breviceps/sounds/447932/ | CC0 1.0 | Paper Storm, Gift Wrapped, Origami |
| TBD | Single bowling pin knock.mp3 | Rvgerxini | https://freesound.org/people/Rvgerxini/sounds/499788/ | CC0 1.0 | Bowling collision, layered pin impacts |
| TBD | Bowling Ball Rolling | qubodup | https://opengameart.org/content/bowling-ball-rolling | CC0 1.0 | Bowling ball roll |
| TBD | Plane Flyby | deadrobotmusic | https://freesound.org/people/deadrobotmusic/sounds/609944/ | CC0 1.0 | Paper Air Force flyby, trimmed/compressed |
| TBD | Scissors | themightyglider (derivative from weyhingj) | https://opengameart.org/content/scissors | CC0 listed; verify upstream before use | Alternate Giant Scissors |
| TBD | Various Paper Sound Effects | Luckius | https://opengameart.org/content/various-paper-sound-effects | CC0 1.0 | Alternate paper Foley |

### Delivered alternatives

Nine original procedural Foley-style cue generators were added: `laneroll`, `pincrash`, `scissorcut`, `scissorfine`, `paperfoley`, `papercrease`, `paperwindfoley`, `planepass`, `planefinal`. They are synthetic, not actual recordings. They are generated deterministically, rendered locally to OGG at 24 kHz mono, and listed with exact usage in `audio-assets-manifest.json`. No approved previous cue waveform or OGG byte was changed. Extreme Haircut audio remains approved and unchanged: the latest review contains a question about scissors sound, but its explicit approval was retained; a recorded variant can be reviewed separately.
