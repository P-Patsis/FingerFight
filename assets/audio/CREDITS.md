# Music credits

The five tracks below are licensed **CC0 1.0 (public domain dedication)**: https://creativecommons.org/publicdomain/zero/1.0/
The licence was read from each OpenGameArt page on 2026-10-27 (the page shows "License(s): CC0"). No credit is required by CC0;
it is given here anyway. The sound effects are synthesised in code (js/audio.js) and use no files.

| File | Arena | Track | Author (as shown on the page) | Source page | Size |
|---|---|---|---|---|---|
| `dojo.ogg` | Dojo | Looping Japanese fight track | Pepsidog | https://opengameart.org/content/looping-japanese-fight-track | 524 KB |
| `neon.ogg` | Neon Street | Blue Ants | cinameng | https://opengameart.org/content/blue-ants | 210 KB |
| `rooftop.ogg` | Rooftop Sunset | Sunset Walk / Ambient / Quiet / Sweet / Loop | KiluaBoy | https://opengameart.org/content/sunset-walk-ambient-quiet-sweet-loop | 185 KB |
| `volcano.ogg` | Volcano Arena | Dark Shrine Loop | yd (qubodup collection) | https://opengameart.org/content/dark-shrine-loop | 663 KB |
| `space.ogg` | Space Station | Another space background track | StumpyStrust | https://opengameart.org/content/another-space-background-track | 768 KB |

Total: about 2.3 MB.

Notes
- `dojo.ogg` and `neon.ogg` are the OGG versions that OpenGameArt itself generated from the authors' uploads (a WAV and an MP3);
  the other three are the authors' own OGG files. The files are used unmodified (no re-encoding tools were available).
- Loop lengths: dojo 64 s, neon 17 s, rooftop 10 s, volcano 57 s, space 134 s. The player loops each file; whether the seam is
  perfectly clean has not been checked by ear.
- To change or add a track: put an OGG in this folder and list its filename in `ARENA_AUDIO` in js/arena-catalog.js. A missing file means that arena has no music.

## Original arena loops

These nine tracks were composed for Finger Fight and rendered as stereo Ogg Vorbis.
The arrangement and rendering source is [make_arena_music.py](../../tools/make_arena_music.py).
They contain only synthesized instruments and percussion.

| File | Arena | Arrangement |
|---|---|---|
| `midnight-express.ogg` | Midnight Express | Rail-like percussion, electric lead and a driving bass pulse |
| `snow-summit.ogg` | Snow Summit | Bell lead, soft chord beds and a ski-glide rhythm |
| `desert-ruins.ogg` | Desert Ruins | Plucked mode, reed bass and syncopated percussion |
| `forest-canopy.ogg` | Forest Canopy | Wood-mallet tune and gently syncopated low drums |
| `toy-room.ogg` | Toy Room | Toy keys, pizzicato-like offbeats and a bouncing rhythm |
| `open-ocean.ogg` | Open Ocean | Warm plucked lead with rolling chords and light percussion |
| `freefall.ogg` | Freefall | Descending synth phrases and fast breakbeat-style drums |
| `endless-staircase.ogg` | Endless Staircase | Climbing organ figures over an odd-feeling bass pattern |
| `assembly-line.ogg` | Assembly Line | Metallic strikes, mechanical rhythm and a repeating synth bass |
