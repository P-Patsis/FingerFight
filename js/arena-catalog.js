export const BACKGROUNDS = Object.freeze([
  'Dojo', 'Neon Street', 'Rooftop Sunset', 'Volcano Arena', 'Space Station',
  'Midnight Express', 'Snow Summit', 'Desert Ruins', 'Forest Canopy',
  'Toy Room', 'Open Ocean', 'Freefall', 'Endless Staircase', 'Assembly Line',
]);
export const ARENA_AUDIO = Object.freeze([
  'dojo','neon','rooftop','volcano','space',
  'midnight-express','snow-summit','desert-ruins','forest-canopy','toy-room',
  'open-ocean','freefall','endless-staircase','assembly-line',
]);
export const arenaTrack=index=>ARENA_AUDIO[index]===undefined?0:index;
