import { PLAYABLE_ARENAS, playableArena } from './arena-catalog.js';

const paintings=['dojo','neon','rooftops','volcano','orbit','train','snow','desert','forest','toys','ocean',null,'stairs','factory'];
export const ARENA_PAINTINGS=PLAYABLE_ARENAS.map(index=>paintings[index]);
export const arenaImage=index=>new URL('../assets/arenas/'+paintings[playableArena(index)]+'.webp',import.meta.url).href;

export function arenaThumbnail(index){
  return `<img class="arena-thumbnail" src="${arenaImage(index)}" alt="" decoding="async">`;
}

export function panoramaHTML(index,{scroll=false}={}){
  const arena=playableArena(index);
  const frame=`<img class="painted-frame" src="${arenaImage(arena)}" alt="" decoding="async" draggable="false">`;
  const weather=arena===1?'<div class="city-rain"></div>':arena===6?'<div class="snow-flurry"></div>':arena===3?'<div class="volcano-glow"></div>':'';
  const artwork=scroll?`<div class="painted-track">${frame.repeat(4)}</div>`:frame;
  return `<div class="painted-panorama">${artwork}</div>${weather}`;
}
