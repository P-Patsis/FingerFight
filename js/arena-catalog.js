export const BACKGROUNDS = Object.freeze([
  'Dojo', 'Cyberpunk', 'Rooftop Sunset', 'Volcano Arena', 'Space Station',
  'Midnight Express', 'Snow Summit', 'Desert Ruins', 'Forest Canopy',
  'Toy Room', 'Open Ocean', 'Freefall', 'Endless Staircase', 'Assembly Line',
]);
export const ARENA_AUDIO = Object.freeze([
  'dojo','neon','rooftop','volcano','space',
  'midnight-express','snow-summit','desert-ruins','forest-canopy','toy-room',
  'open-ocean','freefall','endless-staircase','assembly-line',
]);
// Arena numbers are saved and sent over the network. Keep the retired slot reserved.
const RETIRED_ARENA=11;
export const PLAYABLE_ARENAS=Object.freeze(BACKGROUNDS.map((_,index)=>index).filter(index=>index!==RETIRED_ARENA));
export const playableArena=index=>index===RETIRED_ARENA?4:Number.isInteger(index)&&BACKGROUNDS[index]!==undefined?index:0;
export const arenaTrack=playableArena;

// Index-aligned with the backward-compatible arena IDs, including the retired slot.
const FRAME_THEMES=['stone','neon','sunset','ember','orbital','steel','frost','sand','forest','toy','water','orbital','stone','steel'];
export const arenaFrameTheme=index=>FRAME_THEMES[playableArena(index)];
