export const ARENA_PAINTINGS=['dojo','neon','rooftops','volcano','orbit','train','snow','desert','forest','toys','ocean','air','stairs','factory'];
export function panoramaHTML(index){
  const file=ARENA_PAINTINGS[index]??ARENA_PAINTINGS[0];
  const frame=`<i class="painted-frame" style="--painting:url('assets/arenas/${file}.webp')"></i>`;
  const weather=index===1?'<div class="city-rain"></div>':index===6?'<div class="snow-flurry"></div>':index===3?'<div class="volcano-glow"></div>':'';
  return `<div class="painted-panorama"><div class="painted-track">${frame.repeat(4)}</div></div>${weather}`;
}
