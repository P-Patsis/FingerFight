# Audio credits and provenance — P04

## P04 attack audio

All P04 attack sounds are original procedural Web Audio synthesis generated from source code in `src/base-audio-generators.mjs`, `src/revision7-audio.mjs` and `src/polish-audio.mjs`. The generated OGG Vorbis files are rendered locally by `tools/render-audio.mjs` at 24 kHz mono. No third-party recording bytes, commercial music, film/game audio, branded riffs or runtime external URLs are used.

- `audio-assets-manifest.json` lists every generated OGG, its generator, duration, seed, origin and animation usage.
- `src/polish-audio.mjs` contains 54 procedural cue generators, including the added glove, elastic, orchestra/cymbal, piano, aerial combo, arc pulse, shuriken, ghost hand, UFO laser, hammer bong and bird chirp sounds.
- `src/audio-cues.mjs` defines timeline-synchronised static cues. Ghost Hand Slap is an event-triggered cue recorded at the actual slap time and retained for pause/resume rescheduling.
- `src/cue-player.mjs` applies shared timeline normalisation, tracks active sources, stops on cancellation and resumes dynamic events at the correct logical offset.
- `assets/sfx/` contains 62 generated OGG assets required by this registry, including the dynamic `ghostSlap.ogg`.

No external audio attribution is required for these generated sounds. This does not grant or claim a licence for inherited arena music, voice or other game assets.

## Inherited assets

The review studio embeds the existing game/arena artwork and arena music from the owner-supplied 0.2.78 source package. Their original notices are retained in `archive/BASELINE_AUDIO_CREDITS.md` and `archive/CC0-1.0.txt`. No inherited arena audio has been relabelled as newly created or licence-free.

## R2
No new external audio recordings were introduced. The 62 existing local OGG assets and procedural generator sources are reused. Cue timing is revised in `src/audio-cues.mjs`. The Ghost Hand dynamic cue fires at contact and uses the active playback rate. No new third-party licences or asset attributions are claimed.

## Final handoff
The R4/R5 generator added original `springBoing` and `pianoMelody` (twelve notes). Both corresponding OGGs are included now. The final piano layering change does not change any cue or audio generator. The current manifest lists 62 required OGGs; the assets directory additionally contains historical unused cues. All remain original synthesis. Use the root AUDIO_CREDITS and current manifest rather than historical counts above.
