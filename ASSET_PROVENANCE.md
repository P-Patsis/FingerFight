# Finger Fight asset provenance

| Category | Files or source | Classification and evidence |
| --- | --- | --- |
| Fighter outfits, heads, accessories, victory poses | js/fighters.js, js/poses.js if present | Project-authored drawings, geometry and pose definitions. Compare the on-screen “Matrix code runner” name and its glasses/coat/face treatment with the commercial property and intended actor reference before release. Rights clearance is unresolved. |
| Puppets and skeleton styles | assets/skins, assets/items, js/puppet.js, js/special-skins.js, js/hand-surfaces.js | Project-authored recipes and generated Canvas effects. Chameleon and Ghost also use transient player pixels in permitted local contexts. Those pixels are user data, not distributed assets. Review prominent resemblance of gauntlet, claws and toy-brick themes alongside outfit clearance. |
| Arena paintings | assets/arenas/*.webp | AI-generated in ImageGen. Detailed prompts and provenance in assets/arenas/README.md. Freefall is retired. Keep prompts and original outputs in the owner archive. |
| Foreground, particles, visual effects | js/arena-art.js, js/arena-terrain.js, js/fx.js, js/particles.js | Project-created drawable geometry and procedural movement. |
| Quick Emotes | js/quick-emotes.js, puppet and fighter renderers | Project-created reaction catalogue. Rendering uses the existing equipped cosmetics and generated poses. |
| Title and icons | assets/title.svg, assets/rooftop-strip.svg, icons/, Android drawables/launcher variants | Project-created SVG and launcher artwork. Web and Android use different icon variants. Visual and name clearance for public promotion remains open. |
| Music loops | assets/audio/*.ogg, assets/audio/CREDITS.md | Five third-party OpenGameArt tracks labelled CC0 1.0 on the linked author pages and nine project-created procedural loops from tools/make_arena_music.py. CC0 dedication concerns copyright; confirm any independent branding and publicity issues separately. |
| Sound effects | js/audio.js | Procedural synthesis. |
| Fonts | css/style.css | Platform font stack. No font files or font CDN were identified in staged exports. Platform emoji glyphs are device-rendered. |
| Promo and review images | artifacts/ and external release materials | Repository review files are excluded from the staged shell. Owner-supplied promotions and external listing media were unavailable for clearance. |

No specific incompatible asset licence was established. The candidate retains
existing outfits, audio and illustrations. Review the named inspiration/likeness
and any unresolved promotional assets before publication.

## P04 staging closure review

- **Circuit runner** (fighter preset `digital`). The former direct film-title label combined with dark glasses, a dark coat and a long-haired face created the strongest association. The preset now uses an original name, a coloured visor, and plum/gold clothing. Existing saved outfit IDs remain usable. The standalone hair option is generically named and can still be freely combined.
- **Gauntlet** (hand `gauntlet`). The gold articulated glove can suggest the Infinity Gauntlet if combined with multicoloured gems. Keep the armour silhouette. If clearance flags it, use a steel finish and a single offset emblem, and avoid a six-stone layout in promotions.
- **Toy brick** (hand `toybrick`). Studded blocks can suggest a construction-toy trade dress. No brand label is used. Preserve the interlocking-block concept. If flagged, use irregular square fasteners rather than regular round studs and avoid real brand packaging.
- **Knuckle claws** (item `knuckleclaws`). The specific combination of three silver knuckle blades suggests a named comic character. Keep the attachment option. If flagged, use unequal ceramic blades or a single wrist-mounted blade and avoid that character's costume palette in promo art.
- **Claws, long claws, hook, knight, retro comics and neon racer**. Common genre motifs in isolation. Keep existing ids and designs. Review actual screenshots against references before selecting promotional combinations.

This assessment identifies visual associations and potential clearance work. It does not determine infringement or trademark availability.
