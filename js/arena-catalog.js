export const BACKGROUNDS = Object.freeze([
  'Dojo', 'Neon Street', 'Rooftop Sunset', 'Volcano Arena', 'Space Station',
  'Midnight Express', 'Snow Summit', 'Desert Ruins', 'Forest Canopy',
  'Toy Room', 'Open Ocean', 'Freefall', 'Endless Staircase', 'Assembly Line',
]);
const tracks=[0,1,2,3,4,1,4,3,0,0,2,4,2,1];
export const arenaTrack=index=>tracks[index]??0;
