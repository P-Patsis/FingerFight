// The rendered surface and the navigation model use the same pixel coordinates.
export const TERRAIN = {
  // x start, x end, surface y (from the bottom of the strip).
  0: { width: 680, height: 83, speed: 34, kind: 'dojo',
    surfaces: [[0,680,22]], obstacles: [[143,178,44,'dummy'],[483,514,34,'pad']] },
  1: { width: 600, height: 55, speed: 35, kind: 'street', surfaces: [[0,600,22]] },
  2: { width: 962, height: 132, bleed: 220, speed: 62, kind: 'roof',
    surfaces: [[0,274,63],[334,605,80],[660,962,63]],
    obstacles: [[83,105,22],[417,439,22],[743,765,22]] },
  3: { width: 420, height: 76, speed: 54, kind: 'lava', waterline: 29, wave: 5 },
  5: { width: 854, height: 90, speed: 34, kind: 'painted-train', surfaces: [[0,854,65]] },
  6: { width: 520, height: 88, speed: 63, kind: 'snow', waterline: 29, wave: 7 },
  7: { width: 770, height: 97, speed: 42, kind: 'desert',
    surfaces: [[0,770,33]], obstacles: [[145,184,47,'cactus'],[343,388,16,'rock'],[595,620,27,'cactus']] },
  8: { width: 744, height: 93, speed: 47, kind: 'forest',
    surfaces: [[0,744,37]], obstacles: [[127,190,21,'log'],[295,325,38,'tree'],[474,520,14,'rock'],[632,678,24,'bush']] },
  9: { width: 698, height: 102, speed: 45, kind: 'toys',
    surfaces: [[0,698,39]], obstacles: [[112,155,28,'block'],[292,337,34,'bear'],[466,500,29,'ball'],[586,633,23,'block']] },
  10: { width: 480, height: 77, speed: 42, kind: 'ocean', waterline: 30, wave: 8 },
  12: { width: 896, height: 167, speed: 54, kind: 'stairs',
    surfaces: [[0,140,46],[140,179,56],[179,218,66],[218,257,76],
      [257,296,86],[296,335,96],[335,487,106],[487,526,96],[526,565,86],
      [565,604,76],[604,643,66],[643,682,56],[682,896,46]] },
  13: { width: 630, height: 91, speed: 54, kind: 'belt',
    surfaces: [[0,630,43]], obstacles: [[103,151,25,'crate'],[263,298,35,'robot'],[447,495,36,'arm']] },
};

const waveHeight=(terrain,x)=>terrain.waterline+terrain.wave*Math.sin((((x%terrain.width)+terrain.width)%terrain.width)/terrain.width*4*Math.PI);

export function stageSurface(terrain,worldX){
  if(terrain.waterline!==undefined)return {height:waveHeight(terrain,worldX),airborne:false,lift:0};
  return sampleTerrain(terrain,worldX);
}

// The SVG stage rig uses its sole as the origin. The lower edge of the
// rotated silhouette stays on that plane throughout the fall.
export function groundedFall(box,angle,sole){
  const radians=angle*Math.PI/180;
  const cx=box.x+box.width/2,cy=box.y+box.height/2;
  const lower=cy+(Math.abs(Math.sin(radians))*box.width+Math.abs(Math.cos(radians))*box.height)/2;
  return `translate(0 ${sole-lower}) rotate(${angle} ${cx} ${cy})`;
}

export function sampleTerrain(terrain, worldX){
  const {width,surfaces,obstacles=[]}=terrain;
  if(!surfaces)return stageSurface(terrain,worldX);
  const x=((worldX%width)+width)%width;
  const index=surfaces.findIndex(([,end])=>x<end);
  const [start,end,height]=surfaces[index];
  const previous=surfaces[(index+surfaces.length-1)%surfaces.length];
  const next=surfaces[(index+1)%surfaces.length];
  const jump=(takeoff,landing,from,to)=>{
    const phase=(x-takeoff)/(landing-takeoff);
    return {height:from+(to-from)*phase,airborne:true,lift:Math.sin(Math.PI*phase)*35,drop:Math.sin(Math.PI*phase)*20};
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
function roof(start,end,y,index,depth){
  const width=end-start;
  return `<path d="M${start} ${y}h${width}V${depth}H${start}Z" fill="url(#masonry)"/>
  <path d="M${start} ${y}h${width}m-${width} 6h${width}" stroke="#ba9295" stroke-width="3"/>
  ${roomWindows(start,end,y+17)}${roomWindows(start,end,y+62)}${roomWindows(start,end,y+106)}${roomWindows(start,end,y+150)}${roomWindows(start,end,y+194)}
  <g transform="translate(${start+83} ${y})"><path d="M0-2v-20h22v20" fill="#593d48" stroke="#b5847d" stroke-width="2"/><path d="M-3-22h28v4H-3z" fill="#b5847d"/><path d="M4-12h15m-13-5h10" stroke="#8f5d63"/></g>
  <g transform="translate(${start+width-67} ${y})"><path d="M0 0v-32m-18 9h35m-14-7h18m-24 31 13-13" stroke="#7e7187" stroke-width="2"/>
    <path d="M-31 0v-12h26V0m-24-10h22m-22 4h22" fill="#4e4c61" stroke="#a08da5" stroke-width="2"/></g>
  ${index===1?`<path d="M${start+120} ${y-2}v-20h70v20m-68-14h68m-59-6v20m16-20v20m16-20v20m16-20v20" stroke="#9b849a" fill="none"/>`:''}`;
}
function stairway(surfaces,height){
  const stairs=surfaces.map(([start,end,floor])=>`L${start} ${height-floor}H${end}`).join('');
  const banister=surfaces.map(([start,end,floor])=>`L${start} ${height-floor-32}H${end}`).join('');
  return `<path d="M0 ${height} ${stairs}V${height}Z" fill="url(#stone)" stroke="#c1ac9d" stroke-width="2"/>
    <path d="M0 ${height-surfaces[0][2]-32}${banister}" fill="none" stroke="#9e7452" stroke-width="3"/>
    ${surfaces.map(([start,end,floor])=>`<path d="M${start+5} ${height-floor}v-32m${Math.min(22,end-start-12)} 32v-32M${start+6} ${height-floor+15}h${end-start-12}" stroke="#a18472" opacity=".77"/>`).join('')}`;
}

function obstacle(x,end,y,h,type){
  const w=end-x;
  const art={
    dummy:`<path d="M${w*.5} 0v-${h}m-${w*.5-4} 15h${w-8}m-${w-8} 9h${w-8}" stroke="#9d5c36" stroke-width="7" stroke-linecap="round"/><ellipse cx="${w*.5}" cy="-${h-5}" rx="8" ry="9" fill="#d6ab75"/><path d="M${w*.5-7} -${h-4}h14" stroke="#9c3c37" stroke-width="3"/>`,
    pad:`<path d="M${w*.5} 0v-${h}" stroke="#4e3230" stroke-width="7"/><rect x="3" y="-${h}" width="${w-6}" height="${h-5}" rx="8" fill="#a8453e" stroke="#da8768" stroke-width="2"/><path d="M6 -${h*.55}h${w-12}" stroke="#dca477" stroke-width="3"/>`,
    cactus:`<path d="M${w*.5} 0v-${h}m0 ${h*.62}H5v-${h*.33}m${w*.5-5} ${h*.14}H${w-5}v-${h*.32}" stroke="#63845a" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M${w*.5-1} -1v-${h-2}" stroke="#9ca363" opacity=".65"/>`,
    rock:`<path d="M0 0 7-${h*.65} ${w*.57}-${h} ${w-3}-${h*.6} ${w} 0Z" fill="#79737c" stroke="#a69a91"/><path d="M7-${h*.65} ${w*.57}-${h} ${w*.45}-5Z" fill="#9a8d84"/>`,
    tree:`<path d="M${w*.36} 0v-${h*.76}h${w*.24}V0m-${w*.12}-${h*.49} -${w*.27}-${h*.25}" stroke="#664c43" stroke-width="6" fill="none"/><path d="M0-${h*.68}q7-${h*.46} 15-${h*.22} 9-${h*.23} ${w-15} ${h*.2}l-4 8H4Z" fill="#5b8055"/>`,
    log:`<path d="M7 0Q0-4 1-${h*.7}l7-${h*.3}h${w-12}q8 2 4 ${h}Z" fill="#73523f" stroke="#93775c" stroke-width="2"/><path d="M9-${h*.65}h${w-13}m-${w-14} 6h${w-13}" stroke="#4d3b33" stroke-width="2"/><ellipse cx="6" cy="-${h*.45}" rx="5" ry="${h*.41}" fill="#b49468"/>`,
    bush:`<path d="M0 0q-2-9 8-11 0-10 10-8 9-11 18 2 10-1 ${w-36} 17Z" fill="#487558"/><path d="M${w*.35}-2 10-14m${w*.25} 12 9-16" stroke="#82a76b"/>`,
    block:`<path d="M0 0v-${h}h${w}V0Z" fill="#7c9fae" stroke="#f0d5a3" stroke-width="2"/><path d="M7-6v-${h-12}h${w-14}V-6Z" fill="none" stroke="#f4dfb6"/>`,
    bear:`<circle cx="10" cy="-${h-4}" r="6" fill="#9e684f"/><circle cx="${w-10}" cy="-${h-4}" r="6" fill="#9e684f"/><ellipse cx="${w*.5}" cy="-10" rx="15" ry="10" fill="#a87155"/><ellipse cx="${w*.5}" cy="-${h-10}" rx="13" ry="12" fill="#c08b62"/><ellipse cx="${w*.5}" cy="-${h-15}" rx="6" ry="4" fill="#f0be8c"/><path d="M16 -${h-8}h1m10 0h1" stroke="#362427" stroke-width="3" stroke-linecap="round"/><path d="m17-13 11-4v6l-11-4Z" fill="#b04257"/>`,
    ball:`<circle cx="${w*.5}" cy="-${h*.5}" r="${h*.49}" fill="#e0a05b" stroke="#a96860"/><path d="M${w*.5-h*.33}-${h*.86}q18 7 14 22" stroke="#a05268" stroke-width="6" fill="none"/><circle cx="${w*.43}" cy="-${h*.7}" r="3" fill="#ffe5ad"/>`,
    crate:`<path d="M0 0v-${h}h${w}V0Z" fill="#927449" stroke="#d1a36d" stroke-width="2"/><path d="M4-4 ${w-4}-${h-4}m0 ${h-8}L4-${h-4}" stroke="#cfad81" stroke-width="2"/>`,
    robot:`<path d="M5 0v-7h${w-10}v7M9-7v-15h${w-18}v15" fill="#778595" stroke="#aebaca"/><rect x="8" y="-${h}" width="${w-16}" height="14" rx="3" fill="#667e8c" stroke="#b1c1c7"/><path d="M13-${h-6}h10" stroke="#8affef" stroke-width="3"/><path d="M5-17H1m${w-3} 0h-5" stroke="#dcac61" stroke-width="4"/>`,
    arm:`<path d="M2 0v-7h${w-4}v7" fill="#465560" stroke="#829397"/><path d="m10-7 11-25 18 9-5 12" fill="none" stroke="#d7a84e" stroke-width="7"/><circle cx="21" cy="-32" r="5" fill="#47505a"/><path d="m32-12-4 3m7-2 2 5" stroke="#b8c4c9" stroke-width="3"/>`,
  }[type]||'';
  return `<g transform="translate(${x} ${y})">${art}</g>`;
}

function fluid(terrain){
  const {width,height,kind}=terrain;
  const colors={lava:['#ffdb81','#ff6e37','#9f3026','#4d212d'],ocean:['#d9ffff','#54d5cf','#1e809e','#235574'],snow:['#ffffff','#e2f2fd','#adcfe3','#739bae']}[kind];
  const points=Array.from({length:81},(_,i)=>{
    const x=width*i/80;
    return `${x} ${(height-waveHeight(terrain,x)).toFixed(2)}`;
  }).join(' ');
  const curls=Array.from({length:12},(_,i)=>{
    const x=12+i*(width-28)/12,y=height-waveHeight(terrain,x)+9+(i%3)*5;
    if(kind==='ocean')return `<path d="M${x} ${y}q10-7 18-3 4 0 1 3m-8 3q11-3 19 1" fill="none" stroke="${colors[i%2]}" stroke-width="${i%3===0?2:1}" opacity=".76"/>`;
    if(kind==='lava')return `<path d="M${x} ${y}q8-3 17-1l8-1-6 4q-12-1-19 2Z" fill="${colors[i%2]}" opacity=".48"/><circle cx="${x+9}" cy="${y+8}" r="${i%3+1}" fill="${colors[0]}" opacity=".73"/>`;
    return `<path d="M${x} ${y}q8-4 22-1m-16 3 2 1m11 0 6 1" fill="none" stroke="${colors[i%2]}" stroke-width="${i%3===0?2:1}" opacity=".84"/>`;
  }).join('');
  return `<defs><linearGradient id="fluid" x2="0" y2="1"><stop stop-color="${colors[1]}"/><stop offset=".54" stop-color="${colors[2]}"/><stop offset="1" stop-color="${colors[3]}"/></linearGradient></defs>
    <path d="M${points}V${height}H0Z" fill="url(#fluid)"/><polyline points="${points}" fill="none" stroke="${colors[0]}" stroke-width="3"/>${curls}`;
}

export function terrainImage(terrain){
  if(!terrain)return '';
  const {width,height,surfaces=[],kind,obstacles=[],bleed=0}=terrain;
  const depth=height+bleed;
  const y=height-(surfaces[0]?.[2]||0);
  const groundColors={forest:'#345043',toys:'#76524f',desert:'#93664b'};
  let details='';
  if(kind==='roof')details=surfaces.map(([start,end,floor],i)=>roof(start,end,height-floor,i,depth)).join('');
  else if(kind==='stairs')details=stairway(surfaces,height);
  else if(terrain.waterline!==undefined)details=fluid(terrain);
  else if(kind==='belt'){
    details=`<path d="M0 ${y}h${width}V${height}H0Z" fill="url(#steel)" stroke="#8a9499" stroke-width="3"/>
      ${Array.from({length:21},(_,i)=>`<circle cx="${15+i*30}" cy="${y+22}" r="9" fill="#40505e" stroke="#8f9e9e"/><path d="M${12+i*30} ${y+22}h6" stroke="#b5b6a5"/>`).join('')}`;
  }else if(groundColors[kind]){
    details=`<path d="M0 ${y}H${width}V${height}H0Z" fill="${groundColors[kind]}"/>
      <path d="M0 ${y+2}h${width}m-${width} 12h${width}" stroke="#e0b58d" stroke-opacity=".35" stroke-width="3" stroke-dasharray="23 8"/>`;
  }
  if(kind!=='roof')details+=obstacles.map(([x,end,h,type])=>obstacle(x,end,y,h,type)).join('');
  const defs=`<defs>
    <pattern id="masonry" width="26" height="12" patternUnits="userSpaceOnUse"><rect width="26" height="12" fill="#533e55"/><path d="M0 0h26m-13 0v6m-13 0h26m-20 0v6" stroke="#926b76" stroke-opacity=".38"/></pattern>
    <linearGradient id="steel" x2="0" y2="1"><stop stop-color="#40556d"/><stop offset="1" stop-color="#192636"/></linearGradient>
    <linearGradient id="stone" x2="0" y2="1"><stop stop-color="#645769"/><stop offset="1" stop-color="#322b43"/></linearGradient></defs>`;
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${depth}" viewBox="0 0 ${width} ${depth}">${defs}${details}</svg>`;
  return 'data:image/svg+xml,'+encodeURIComponent(svg);
}
