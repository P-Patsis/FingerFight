// The rendered surface and the navigation model use the same pixel coordinates.
export const TERRAIN = {
  // x start, x end, surface y (from the bottom of the strip).
  2: { width: 962, height: 132, speed: 62, kind: 'roof',
    surfaces: [[0,274,63],[334,605,80],[660,962,63]],
    obstacles: [[83,105,22],[417,439,22],[743,765,22]] },
  5: { width: 854, height: 110, speed: 34, kind: 'train',
    surfaces: [[0,237,48],[279,544,48],[586,854,48]], obstacles: [[365,427,8]] },
  8: { width: 744, height: 93, speed: 47, kind: 'forest',
    surfaces: [[0,744,37]], obstacles: [[152,211,23],[474,560,18]] },
  9: { width: 698, height: 102, speed: 45, kind: 'toys',
    surfaces: [[0,698,39]], obstacles: [[146,189,28],[400,453,33]] },
  12: { width: 896, height: 167, speed: 54, kind: 'stairs',
    surfaces: [[0,140,46],[140,179,56],[179,218,66],[218,257,76],
      [257,296,86],[296,335,96],[335,487,106],[487,526,96],[526,565,86],
      [565,604,76],[604,643,66],[643,682,56],[682,896,46]] },
  13: { width: 630, height: 91, speed: 54, kind: 'belt',
    surfaces: [[0,630,43]], obstacles: [[202,251,26],[460,508,33]] },
};

export function sampleTerrain(terrain, worldX){
  const {width,surfaces,obstacles=[]}=terrain;
  const x=((worldX%width)+width)%width;
  const index=surfaces.findIndex(([,end])=>x<end);
  const [start,end,height]=surfaces[index];
  const previous=surfaces[(index+surfaces.length-1)%surfaces.length];
  const next=surfaces[(index+1)%surfaces.length];
  const jump=(takeoff,landing,from,to)=>{
    const phase=(x-takeoff)/(landing-takeoff);
    return {height:from+(to-from)*phase,airborne:true,lift:Math.sin(Math.PI*phase)*35};
  };
  if(previous[1]<start&&x<start+17)return jump(previous[1]-17,start+17,previous[2],height);
  if(end<next[0]&&x>end-17)return jump(end-17,next[0]+17,height,next[2]);
  for(const [first,last,high] of obstacles){
    if(x>=first-13&&x<last+15){
      const t=(x-first+13)/(last-first+28);
      return {height,airborne:true,lift:Math.sin(Math.PI*t)*(high+12)};
    }
  }
  return {height,airborne:false,lift:0};
}

const roomWindows=(start,end,y)=>Array.from({length:Math.floor((end-start-35)/42)},(_,i)=>{
  const x=start+23+i*42;
  return `<path d="M${x} ${y}h16v22h-16z" fill="#151b2b"/><path d="M${x+3} ${y+3}h10v15h-10z" fill="${i%3===0?'#f1b277':'#68546c'}"/><path d="M${x+8} ${y+3}v15m-5-8h10" stroke="#423546"/>`;
}).join('');
function roof(start,end,y,index){
  const width=end-start;
  return `<path d="M${start} ${y}h${width}V132H${start}Z" fill="url(#masonry)"/>
  <path d="M${start} ${y}h${width}m-${width} 6h${width}" stroke="#ba9295" stroke-width="3"/>
  ${roomWindows(start-42,end,y+17)}
  <g transform="translate(${start+83} ${y})"><path d="M0-2v-20h22v20" fill="#593d48" stroke="#b5847d" stroke-width="2"/><path d="M-3-22h28v4H-3z" fill="#b5847d"/><path d="M4-12h15m-13-5h10" stroke="#8f5d63"/></g>
  <g transform="translate(${start+width-67} ${y})"><path d="M0 0v-32m-18 9h35m-14-7h18m-24 31 13-13" stroke="#7e7187" stroke-width="2"/>
    <path d="M-31 0v-12h26V0m-24-10h22m-22 4h22" fill="#4e4c61" stroke="#a08da5" stroke-width="2"/></g>
  ${index===1?`<path d="M${start+120} ${y-2}v-20h70v20m-68-14h68m-59-6v20m16-20v20m16-20v20m16-20v20" stroke="#9b849a" fill="none"/>`:''}`;
}
function carriage(start,end,y,index){
  const width=end-start;
  return `<path d="M${start} ${y+7}q5-7 15-7h${width-30}q10 0 15 7v43H${start}Z" fill="url(#steel)" stroke="#91a6b5"/>
  <path d="M${start} ${y+9}h${width}m-${width} 27h${width}" stroke="#b19565" stroke-width="2"/>
  ${roomWindows(start+7,end,y+12)}
  <path d="M${start+15} ${y+49}h${width-28}" stroke="#15202a" stroke-width="8"/>
  <path d="M${start+34} ${y+50}h26m${width-115} 0h26" stroke="#475564" stroke-width="11"/>
  <path d="M${end} ${y+41}h42v7h-42" fill="#40505e"/>
  ${index===1?`<path d="M${start+86} ${y}v-8h62v8" fill="#52677c" stroke="#a1a9ad"/>`:''}`;
}
function stairway(surfaces,height){
  const stairs=surfaces.map(([start,end,floor])=>`L${start} ${height-floor}H${end}`).join('');
  const banister=surfaces.map(([start,end,floor])=>`L${start} ${height-floor-32}H${end}`).join('');
  return `<path d="M0 ${height} ${stairs}V${height}Z" fill="url(#stone)" stroke="#c1ac9d" stroke-width="2"/>
    <path d="M0 ${height-surfaces[0][2]-32}${banister}" fill="none" stroke="#9e7452" stroke-width="3"/>
    ${surfaces.map(([start,end,floor])=>`<path d="M${start+5} ${height-floor}v-32m${Math.min(22,end-start-12)} 32v-32M${start+6} ${height-floor+15}h${end-start-12}" stroke="#a18472" opacity=".77"/>`).join('')}`;
}

function trail(kind,width,height,obstacles){
  const y=kind==='forest'?height-37:height-39;
  const floor=kind==='forest'?'#345043':'#76524f';
  const decoration=kind==='forest'?'#53684d':'#a57354';
  return `<path d="M0 ${y}H${width}V${height}H0Z" fill="${floor}"/>
    <path d="M0 ${y}h${width}m-${width} 10h${width}m-${width} 13h${width}" stroke="${decoration}" stroke-width="3" stroke-dasharray="23 8"/>
    ${obstacles.map(([x,end,high],i)=>{
      const top=y-high;
      if(kind==='forest')return `<path d="M${x} ${y}v-${high}h${end-x-8}q10 2 10 13v10Z" fill="#73523f" stroke="#93775c" stroke-width="2"/><path d="M${x+7} ${top+6}h${end-x-18}m-${end-x-28} 6h${end-x-24}" stroke="#4d3b33" stroke-width="2"/><ellipse cx="${x+5}" cy="${y-high/2}" rx="5" ry="${high/2}" fill="#a98559"/>`;
      const color=i?'#719eb4':'#d79565';
      return `<path d="M${x} ${y}v-${high}h${end-x}v${high}Z" fill="${color}" stroke="#eed4a5" stroke-width="2"/><path d="M${x+7} ${top+6}h${end-x-14}v${high-12}h-${end-x-14}Z" fill="none" stroke="#f8e1b7" opacity=".55"/>`;
    }).join('')}`;
}

export function terrainImage(terrain){
  if(!terrain)return '';
  const {width,height,surfaces,kind,obstacles=[]}=terrain;
  const samples=surfaces.map(([start,end,floor],i)=>{
    const y=height-floor;
    if(kind==='roof')return roof(start,end,y,i);
    if(kind==='train')return carriage(start,end,y,i);
    return '';
  }).join('');
  const details=kind==='stairs'?stairway(surfaces,height):['forest','toys'].includes(kind)?trail(kind,width,height,obstacles):kind==='belt'?
    `<path d="M0 48h630v43H0z" fill="url(#steel)" stroke="#8a9499" stroke-width="3"/>
       ${Array.from({length:21},(_,i)=>`<circle cx="${15+i*30}" cy="70" r="9" fill="#40505e" stroke="#8f9e9e"/><path d="M${12+i*30} 70h6" stroke="#b5b6a5"/>`).join('')}
       ${obstacles.map(([x,end,high])=>`<path d="M${x} 48v-${high}h${end-x}v${high}z" fill="#927449" stroke="#d1a36d" stroke-width="2"/><path d="M${x+6} 44 ${end-6} ${52-high}m0 ${high-8} ${x+6} ${52-high}" stroke="#c8a276" stroke-width="2"/>`).join('')}`:samples;
  const defs=`<defs>
    <pattern id="masonry" width="26" height="12" patternUnits="userSpaceOnUse"><rect width="26" height="12" fill="#533e55"/><path d="M0 0h26m-13 0v6m-13 0h26m-20 0v6" stroke="#926b76" stroke-opacity=".38"/></pattern>
    <linearGradient id="steel" x2="0" y2="1"><stop stop-color="#40556d"/><stop offset="1" stop-color="#192636"/></linearGradient>
    <linearGradient id="stone" x2="0" y2="1"><stop stop-color="#645769"/><stop offset="1" stop-color="#322b43"/></linearGradient></defs>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${defs}${details}</svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
