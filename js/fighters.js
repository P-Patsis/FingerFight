// Fighter artwork and animation joints share the same SVG coordinate system.
export const BACKGROUNDS = ['Dojo', 'Neon Street', 'Rooftop Sunset', 'Volcano Arena', 'Space Station'];
export const GESTURE_NAMES = {middle:'MIDDLE FINGER',sideways:'SIDEWAYS BIRD'};

export const FIGHTER_PARTS = {
  skin:'Skin tone · head, hands and feet', headMaterial:'Head material', hat:'Headgear',
  eyes:'Eyes', glassesColor:'Glasses colour', graphicColor:'Shirt logo colour', leftSock:'Left sock colour', rightSock:'Right sock colour', mouthColor:'Mouth colour',propColor:'Prop colour',mobilityColor:'Mobility colour', top:'Outfit top', bottom:'Outfit bottom', shoes:'Shoes', trim:'Outfit trim',
};
export const FIGHTER_SHAPES = {circle:'Circle',square:'Square',triangle:'Triangle',hexagon:'Hexagon',oval:'Oval',diamond:'Diamond'};
export const FIGHTER_HEAD_SIZES = {min:75,max:125,default:100};
export const FIGHTER_BODY_SIZES = {min:75,max:120,default:100};

const faceEyes=c=>`<g class="stock-eyes"><path d="M43 36l11 3m12 0 11-3" stroke="#182235" stroke-width="3" stroke-linecap="round"/>
 <circle cx="49" cy="43" r="3" fill="${c.eyes}"/><circle cx="71" cy="43" r="3" fill="${c.eyes}"/></g>`;
const face=c=>faceEyes(c)+'<path class="stock-mouth" d="M53 50q7 5 14 0" fill="none" stroke="#5b232d" stroke-width="2.5" stroke-linecap="round"/>';
const headband=c=>`<g class="stock-hat"><rect x="35" y="24" width="50" height="7" rx="3" fill="${c.hat}"/><path d="M82 26l22-7-5 9 8 5-24-2Z" fill="${c.hat}"/></g>`;
const eyeTiles=c=>`<g class="stock-eyes"><rect x="45" y="34" width="30" height="11" rx="4" fill="#111827"/><path d="M49 39h7m8 0h7" stroke="${c.eyes}" stroke-width="4" stroke-linecap="round"/></g>`;

const HEADS = {
  runner:{label:'Long-haired code runner',draw:c=>`
    <path d="M36 46q-5-17 0-29Q44 4 60 5q16-1 24 12 5 15 0 31l-6-4 3-17-13-7-8-7-8 7-13 7 2 17Z" fill="#231e28"/>
    <path d="M45 46q4 9 15 12 12-3 15-12l-6 1-3 6H54l-3-6Z" fill="#33232b"/>
    ${faceEyes(c)}<path class="stock-mouth" d="M55 50h10" stroke="#ba6859" stroke-width="2" stroke-linecap="round"/>`},
  alien:{label:'Nebula alien',material:'#8edaa5',eyes:'#283b56',draw:c=>`
    <path d="M48 21q-7-5-4-13m28 13q7-5 4-13" stroke="${c.hat}" stroke-width="2.5" fill="none"/>
    <circle cx="44" cy="8" r="3" fill="${c.hat}"/><circle cx="76" cy="8" r="3" fill="${c.hat}"/>
    <g class="stock-eyes" fill="${c.eyes}"><ellipse cx="49" cy="36" rx="6" ry="9" transform="rotate(-24 49 36)"/><ellipse cx="71" cy="36" rx="6" ry="9" transform="rotate(24 71 36)"/></g>
    <path class="stock-mouth" d="M55 50q5 4 10 0" stroke="#3c725c" stroke-width="2" fill="none"/>`},
  monster:{label:'Patchwork monster',material:'#9bb775',eyes:'#3e3042',draw:c=>`
    <path d="M40 21l8-9 6 4 8-7 6 7 8-3 5 10Z" fill="${c.hat}"/>
    <path d="M44 25l10 5m-7-8-3 7m8-5-3 7" stroke="#675567" stroke-width="2"/>
    ${faceEyes(c)}<path class="stock-mouth" d="M49 50q12 9 22 0m-17 1-1 5m7-4v6m7-8 1 5" stroke="#5d474b" stroke-width="2" fill="none"/>`},
  octopus:{label:'Octopus',material:'#e290aa',eyes:'#45304f',draw:c=>`
    <path d="M40 44q-6 16 2 16 5 0 6-6-1 11 5 11 5 0 7-10 2 10 7 10 6 0 5-11 1 6 6 6 8 0 2-16" fill="${c.headMaterial}" stroke="#772f58" stroke-width="2"/>
    <g class="stock-eyes">${expressiveEyes(c,'happy',49,39)}</g><path class="stock-mouth" d="M56 47q4 5 8 0" stroke="#81385c" stroke-width="2" fill="none"/>`},

  phantom:{label:'Phantom',material:'#c4e1ee',eyes:'#465781',draw:c=>`<g class="stock-eyes">${expressiveEyes(c,'sleepy',48,36)}</g><path class="stock-mouth" d="M54 46q6 6 12 0" stroke="#788cab" fill="none" stroke-width="2"/>`},
  jack:{label:'Jack-o’-lantern',material:'#ef893e',hat:'#7da758',draw:c=>`<path d="M59 13l3-10" stroke="${c.hat}" stroke-width="5"/><path d="M47 23q-9 11-5 22m31-22q9 11 5 22" stroke="#ac5438" stroke-width="2" fill="none"/><path class="stock-eyes" d="M45 39l7-11 5 11m6 0 5-11 7 11" fill="${c.eyes}"/><path class="stock-mouth" d="M48 44l9 4 3-3 3 3 9-4-6 10H54Z" fill="#522d38"/>`},

  human:{label:'Classic fighter',draw:face},
  robot:{label:'Robot',material:'#879eb0',hat:'#dcaa59',eyes:'#6dfef1',draw:c=>`
    <path d="M60 12V5m0 0 8-3" stroke="${c.hat}" stroke-width="3" stroke-linecap="round"/><circle cx="69" cy="3" r="3" fill="${c.eyes}"/>
    <path d="M47 25h26m-26 0-4 4m30-4 4 4" fill="none" stroke="${c.hat}" stroke-width="3"/>
    ${eyeTiles(c)}<path class="stock-mouth" d="M53 49h14m-12 0v3m5-3v3m5-3v3" stroke="#334155" stroke-width="2"/>`},
  duck:{label:'Duck hood',material:'#f5cf55',hat:'#f58d3d',draw:c=>`
    <path d="M54 22q-6-11 2-12l4 9 6-12q5 3 0 13" fill="${c.hat}"/>
    <g class="stock-eyes"><circle cx="51" cy="37" r="3" fill="${c.eyes}"/><circle cx="69" cy="37" r="3" fill="${c.eyes}"/></g>
    <path class="stock-mouth" d="M45 45q15-9 30 0-3 10-15 10-12 0-15-10" fill="${c.hat}" stroke="#0004" stroke-width="1.5"/>
    <path class="stock-mouth" d="M48 47h24" stroke="#0004" stroke-width="1.5"/>`},
  frog:{label:'Marsh frog',material:'#7db878',hat:'#b5e66c',draw:c=>`
    <circle cx="45" cy="26" r="8" fill="${c.hat}"/><circle cx="75" cy="26" r="8" fill="${c.hat}"/>
    <g class="stock-eyes"><circle cx="45" cy="26" r="3" fill="${c.eyes}"/><circle cx="75" cy="26" r="3" fill="${c.eyes}"/></g>
    <path class="stock-mouth" d="M45 42q15 16 30 0" fill="none" stroke="#214e33" stroke-width="3" stroke-linecap="round"/>
    <path d="M47 37h3m20 0h3" stroke="#214e33" stroke-width="2"/>`},
  dragon:{label:'Ember dragon',material:'#ba5645',hat:'#f2bc68',eyes:'#ffe18a',draw:c=>`
    <path d="M43 30q-11-7-6-19l12 10m28 9q11-7 6-19L71 21" fill="${c.hat}"/>
    <path d="M50 31l5-4 5 4 5-4 5 4m-18 19q8 8 16 0" fill="none" stroke="#552424" stroke-width="2.5"/>
    <path class="stock-eyes" d="M45 36l12 3-4 6-7-3m29-6-12 3 4 6 7-3" fill="${c.eyes}"/>
    <path class="stock-mouth" d="M49 49l3 7 3-6m10 0 3 6 3-7" fill="#fff0cb"/>`},
  skull:{label:'Bone mask',material:'#e4dac0',hat:'#b49474',draw:c=>`
    <path d="M55 19l5 5-1 5m14-11-5 6" fill="none" stroke="${c.hat}" stroke-width="2"/>
    <g class="stock-eyes"><ellipse cx="50" cy="37" rx="6" ry="5" fill="${c.eyes}"/><ellipse cx="70" cy="37" rx="6" ry="5" fill="${c.eyes}"/></g>
    <path d="M60 40l-4 7h8Z" fill="${c.eyes}"/><path class="stock-mouth" d="M51 52h18m-14-3v6m5-6v6m5-6v6" stroke="#715f50" stroke-width="2"/>`},
  visor:{label:'Night visor',material:'#46536b',hat:'#40b2a8',eyes:'#a4ffe0',draw:c=>`
    <path d="M46 24l8-6h12l8 6" stroke="${c.hat}" stroke-width="3" fill="none"/>
    ${eyeTiles(c)}<path class="stock-mouth" d="M51 49h18l-4 5H55Z" fill="${c.hat}"/>`},
};

const HELMETS={
  legion:c=>`<path d="M45 25V17l7-5h16l7 5v8H45Z" fill="${c.trim}" stroke="#4d2a25" stroke-width="2"/>
   <path d="M57 13V7q10-6 18 0l-4 5-8-2v3Z" fill="${c.hat}"/>
   <path d="M44 24h32v7H44Z" fill="${c.trim}" stroke="#4d2a25" stroke-width="2"/>
   <path d="M45 29v12l6 7v-17m24-2v12l-6 7v-17" fill="${c.trim}"/>`,
  spartan:c=>`<path d="M43 27q0-16 17-16t17 16v5H43Z" fill="${c.trim}" stroke="#4e3a2a" stroke-width="2"/>
   <path d="M51 15l-3-8q16-8 28 3l-8 4q-8-5-17 1Z" fill="${c.hat}"/>
   <path d="M45 30v13l6 7V33m24-3v13l-6 7V33M57 31h6l-1 15h-4Z" fill="${c.trim}"/>`,
};

const roman=c=>`<path d="M34 75h52v21H34Z" fill="${c.trim}" stroke="#0005" stroke-width="2"/>
 <path d="M35 79h50m-50 6h50m-50 6h50" stroke="#0006" stroke-width="2"/>
 <path d="M38 102h44l-5 19h-8l-2-11-3 11h-8l-3-11-2 11h-8Z" fill="${c.trim}"/>`;
const greek=c=>`<path d="M35 62q7 1 13-5l7 18 23-12 6 9-7 36 7 22q-24 8-49 0l7-24Z" fill="${c.top}" stroke="#a69783" stroke-width="1.5"/>
 <path d="M43 66q13 22 34 36m-30-26q7 18 8 28m5-26 8 21m-19 14-4 14m14-16-1 18m10-19 5 17" fill="none" stroke="#aa9b865e" stroke-width="2" stroke-linecap="round"/>
 <path d="M40 111q20 5 40-2M37 129q23 7 45-1" fill="none" stroke="${c.trim}" stroke-width="2.5"/>
 <circle cx="45" cy="64" r="4.5" fill="${c.trim}" stroke="#79572f" stroke-width="1.5"/>`;
const suit=c=>`<path d="M44 60l16 29 16-29-16 5Z" fill="${c.trim}"/>
 <path d="M58 68l2-3 3 3-1 5 3 13-5 5-5-5 3-13Z" fill="${c.hat}"/>
 <path d="M36 92h15m18 0h15" stroke="#0007" stroke-width="3"/>`;
const mech=c=>`<path d="M43 66h34l8 13-7 14H42l-7-14Z" fill="${c.trim}" stroke="#0008" stroke-width="2"/>
 <circle cx="60" cy="79" r="8" fill="#172236"/><circle class="fighter-robot-core" cx="60" cy="79" r="4" fill="${c.eyes}"/>
 <path d="M40 100h9m5 0h12m5 0h9" stroke="${c.trim}" stroke-width="3"/>`;
const duckSuit=c=>`<ellipse cx="60" cy="87" rx="19" ry="17" fill="${c.trim}"/>
 <path d="M47 81q13 13 26 0m-20 10q7 6 14 0" fill="none" stroke="#e4a64c" stroke-width="2"/>`;
const boxer=c=>`<path d="M36 98h48v13H36Z" fill="${c.trim}"/><path d="M56 100h8v8h-8Z" fill="#fff8df"/>
 <path d="M40 65q20 10 40 0" fill="none" stroke="${c.trim}" stroke-width="3"/>`;
const ninja=c=>`<path d="M37 66l43 40m3-40-43 40" stroke="${c.trim}" stroke-width="7"/>
 <path d="M32 102h56" stroke="#211c2e" stroke-width="7"/>`;
const space=c=>`<path d="M38 70h44v20H38Z" fill="${c.trim}" stroke="#1d2b44" stroke-width="2"/>
 <circle cx="45" cy="80" r="3" fill="#f87570"/><circle cx="55" cy="80" r="3" fill="#9cfaff"/>
 <path d="M64 77h12m-12 6h12" stroke="#354f63" stroke-width="2"/>`;
const gi=c=>`<path d="M46 58l14 27 14-27q-14 7-28 0Z" fill="${c.trim}"/>
 <path d="M33 100h54v8H33Z" fill="#1e2330"/><path d="M58 104l-8 13m10-13 7 11" stroke="#1e2330" stroke-width="4"/>`;

const HOLIDAY_OUTFITS={
  santa:{label:'Santa suit',top:'#d62939',bottom:'#9f1d2e',trim:'#fff2db',shoes:'#211b28',draw:c=>`
    <path d="M57 58h6v53h-6ZM33 102h54l3 8H30Z" fill="${c.trim}"/>
    <path d="M33 90h54v9H33Z" fill="#3b232c"/><rect x="54" y="89" width="12" height="11" rx="2" fill="none" stroke="#e5ad51" stroke-width="3"/>`},
  pumpkin:{label:'Pumpkin suit',top:'#df642a',bottom:'#75417b',trim:'#f4ad45',draw:c=>`
    <path d="M35 76q6-16 25-16t25 16v19q-4 17-25 17T35 95Z" fill="${c.top}" stroke="${c.trim}" stroke-width="3"/>
    <path d="M48 80l6-8 6 8m2 0 6-8 6 8M46 88l8 4 6-2 7 3 8-5-6 13H53Z" fill="#372139"/>`},
  vampire:{label:'Vampire cape',top:'#302547',bottom:'#24203a',trim:'#b53056',shoes:'#191826',draw:c=>`
    <path d="M31 56l29 12 29-12-7 29-10 9H48l-10-9Z" fill="${c.trim}"/>
    <path d="M50 68h20l-10 24Z" fill="#f4ccd0"/><path d="M52 73l8 4 8-4v8l-8-4-8 4Z" fill="#2c1728"/>`},
  ghost:{label:'Haunted sheet',top:'#c2deeb',bottom:'#526c91',trim:'#eeffff',effect:'ghost',draw:c=>`
    <path class="fighter-ghost-fringe" d="M33 62Q61 51 87 62L94 112l-11-4-9 10-11-8-12 8-10-10-15 5Z" fill="${c.top}" stroke="${c.trim}" stroke-width="2"/>
    <path d="M38 83l-3 20m10-14-2 17m40-31 4 28" stroke="#879eb966" stroke-width="2" fill="none"/>
    <circle class="fighter-ghost-wisp" cx="83" cy="101" r="4" fill="${c.trim}"/>`},
  elemental:{label:'Elemental armour',top:'#273f66',bottom:'#322d54',trim:'#5be7dc',effect:'elemental',draw:c=>`
    <path d="M60 61l23 19-10 25H47L37 80Z" fill="${c.top}" stroke="${c.trim}" stroke-width="2"/>
    <path class="fighter-elemental-core" d="M60 70l13 15-13 14-13-14Z" fill="${c.trim}"/>
    <path d="M59 74l-5 13h6l-2 8 9-13h-6l3-8Z" fill="#fff9db"/>
    <path class="fighter-elemental-core" d="M30 73l-4-10 8 3m53 5 6-9 1 12" stroke="${c.trim}" stroke-width="3"/>`},
  pride:{label:'Pride parade',top:'#282139',bottom:'#3a2956',trim:'#f6edf4',draw:c=>`
    <path d="M34 66Q59 56 86 66l-3 8Q60 64 37 74Z" fill="#ee5773"/>
    <path d="M37 74Q60 64 83 74l-2 7Q60 71 39 81Z" fill="#f69d53"/>
    <path d="M39 81Q60 71 81 81l-2 7Q60 78 41 88Z" fill="#ffe06d"/>
    <path d="M41 88Q60 78 79 88l-2 7Q60 85 43 95Z" fill="#6bcf94"/>
    <path d="M43 95Q60 85 77 95l-2 7Q60 92 45 102Z" fill="#6eacfa"/>
    <path d="M45 102Q60 92 75 102l-2 5Q60 99 47 107Z" fill="#bf86fa"/>
    <path d="M60 66q-7-8-11 0-2 6 11 13 13-7 11-13-4-8-11 0" fill="${c.trim}"/>`},
  princess:{label:'Princess gown',top:'#e679b1',bottom:'#7a4297',trim:'#ffd98c',shoes:'#734a82',draw:c=>`
    <path d="M34 65l11-4 15 17 15-17 11 4-11 25 17 24 7 17H21l7-17 17-24Z" fill="${c.top}" stroke="${c.trim}" stroke-width="2"/>
    <path d="M45 94l-9 29m17-28-5 33m19-33 5 33m3-34 9 29" stroke="${c.trim}" stroke-width="2"/>
    <path d="M45 88h30v8H45Z" fill="${c.trim}"/><circle cx="60" cy="88" r="5" fill="#a93c86"/>`},
  hotdog:{label:'Hot dog costume',top:'#b64135',bottom:'#a95643',trim:'#ffd35a',shoes:'#6d3e3b',draw:c=>`
    <rect x="24" y="58" width="72" height="65" rx="29" fill="#e5a363" stroke="#93513a" stroke-width="3"/>
    <rect x="38" y="56" width="44" height="69" rx="21" fill="${c.top}"/>
    <path d="M51 65q25 5 6 14t4 13-4 15 6 11" fill="none" stroke="${c.trim}" stroke-width="5" stroke-linecap="round"/>`},
  summer:{label:'Beach day',top:'#379d9d',bottom:'#f18372',trim:'#ffe38d',sandals:true,shoes:'#293e58',draw:c=>`
    <path d="M45 58l15 18 15-18M36 96q12-6 24 0t24 0" fill="none" stroke="${c.trim}" stroke-width="4"/>
    <path d="M50 87h20m-10-8v16m-6-14 12 12m0-12-12 12" stroke="${c.trim}" stroke-width="3" stroke-linecap="round"/>`},
  odd:{label:'Odd outfit',top:'#8f68ce',bottom:'#518487',trim:'#dfed8a',draw:c=>`
    <path d="M34 65h26v21H34Zm26 21h26v21H60Z" fill="${c.trim}"/>
    <path d="M67 74h13m-6-6v12M41 95l12 9m0-9-12 9" stroke="#391e60" stroke-width="3" stroke-linecap="round"/>`},
  tee:{label:'Graphic tee',top:'#4a76b5',bottom:'#31384f',trim:'#d0e4f5',draw:c=>`
    <path d="M47 58q13 15 26 0" fill="none" stroke="${c.trim}" stroke-width="4"/>`},
};
const HATS={
  auto:{label:'Style default',draw:()=>''},
  none:{label:'No hat',draw:()=>''},
  santa:{label:'Santa hat',color:'#e7374f',draw:c=>`<path d="M37 22Q38 5 58 5q24 0 31 13L74 12l1 11Z" fill="${c.hat}"/><path d="M37 22h41" stroke="#fff3e0" stroke-width="8" stroke-linecap="round"/><circle cx="89" cy="20" r="5" fill="#fff3e0"/>`},
  pumpkin:{label:'Pumpkin hat',color:'#f48339',draw:c=>`<ellipse cx="60" cy="15" rx="22" ry="10" fill="${c.hat}"/><path d="M51 7q-7 8 0 16m18-16q7 8 0 16M60 7l4-7" stroke="#624337" stroke-width="2.5" fill="none"/>`},
  sun:{label:'Sun hat',color:'#d89d59',draw:c=>`<path d="M44 22l5-14h22l5 14" fill="${c.hat}"/><ellipse cx="60" cy="22" rx="30" ry="6" fill="${c.hat}"/><path d="M47 17h26" stroke="#3c575b" stroke-width="3"/>`},
  flower:{label:'Flower crown',color:'#f58fb6',draw:c=>`<path d="M36 24q24-15 48 0" fill="none" stroke="#5eb482" stroke-width="5"/><path d="M45 17h.1M55 13h.1M65 13h.1M75 17h.1" stroke="${c.hat}" stroke-width="8" stroke-linecap="round"/><path d="M45 17h.1M55 13h.1M65 13h.1M75 17h.1" stroke="#ffdf8b" stroke-width="2.5" stroke-linecap="round"/>`},
  crown:{label:'Crown',color:'#f8cd59',draw:c=>`<path d="M43 24l-3-16 12 8 8-12 8 12 12-8-3 16Z" fill="${c.hat}" stroke="#8d5d29" stroke-width="2"/><path d="M60 13l4 5-4 5-4-5Z" fill="#eb5f98"/>`},
  witch:{label:'Witch hat',color:'#704a9e',draw:c=>`<path d="M43 20L59 2l17 17 18 5-5 5H31l-5-5Z" fill="${c.hat}" stroke="#201834" stroke-width="2"/><path d="M46 20h27" stroke="#ffe27b" stroke-width="3"/>`},
  party:{label:'Party cone',color:'#51c9cc',draw:c=>`<path d="M47 24L64 3l13 21Z" fill="${c.hat}" stroke="#223746" stroke-width="2"/><path d="M56 15l13 5m-6-11 7 3" stroke="#ffe18e" stroke-width="3"/><circle cx="64" cy="3" r="3" fill="#f597bd"/>`},
  tricorn:{label:'Tricorn',color:'#313048',draw:c=>`<path d="M36 28l7-12 10 4 7-10 7 10 10-4 7 12Z" fill="${c.hat}" stroke="#e3b678" stroke-width="2"/><circle cx="60" cy="22" r="3" fill="#e3b678"/>`},
  hood:{label:'Ranger hood',color:'#537350',draw:c=>`<path d="M36 39Q32 20 60 4q28 16 24 35l-6-9-18-13-18 13Z" fill="${c.hat}" stroke="#253e37" stroke-width="2"/>`},
  helm:{label:'Knight helmet',color:'#93aeb9',draw:c=>`<path d="M38 39V28q2-19 22-19t22 19v11l-6-10H44Z" fill="${c.hat}" stroke="#34445b" stroke-width="2"/><path d="M58 14h4v14h-4Z" fill="#d2dce2"/>`},
  antenna:{label:'Alien antennae',color:'#98eaa8',draw:c=>`<path d="M48 26q-7-8-6-16m30 16q7-8 6-16" fill="none" stroke="${c.hat}" stroke-width="4"/><circle cx="42" cy="9" r="4" fill="${c.hat}"/><circle cx="78" cy="9" r="4" fill="${c.hat}"/>`},
  mushroom:{label:'Mushroom cap',color:'#df6067',draw:c=>`<path d="M32 26q8-22 28-22t28 22Z" fill="${c.hat}" stroke="#703a55" stroke-width="2"/><path d="M47 16h.1m13-5h.1m13 7h.1" stroke="#fff1d8" stroke-width="7" stroke-linecap="round"/>`},
  beanie:{label:'Pom-pom beanie',color:'#63aed1',draw:c=>`<path d="M38 26q0-17 22-17t22 17Z" fill="${c.hat}"/><path d="M37 26h46" stroke="#e8f5ee" stroke-width="4"/><circle cx="60" cy="7" r="5" fill="${c.hat}"/>`},
  chef:{label:'Chef hat',color:'#f4e9d3',draw:c=>`<path d="M43 26v-9q-6-5 0-9 4-4 9-1 4-8 11-3 5-2 8 4 12-2 9 9l-3 3v6Z" fill="${c.hat}" stroke="#7a6773" stroke-width="2"/>`},
  horns:{label:'Horned circlet',color:'#e3b678',draw:c=>`<path d="M38 26q-8-8-6-21l14 15h28L88 5q2 13-6 21Z" fill="${c.hat}" stroke="#73476a" stroke-width="2"/>`},
};
const GLASSES={
  none:{label:'No glasses',draw:()=>''},
  sun:{label:'Sunglasses',draw:c=>`<path d="M39 35h42m-23 3h4" stroke="${c.glassesColor}" stroke-width="4"/><rect x="42" y="35" width="16" height="11" rx="3" fill="${c.glassesColor}"/><rect x="62" y="35" width="16" height="11" rx="3" fill="${c.glassesColor}"/><path d="M45 39l8-2m12 2 8-2" stroke="#fff8" stroke-width="2"/>`},
  heart:{label:'Heart shades',draw:c=>`<path d="M43 37q2-8 8 0 6-8 8 0-1 6-8 12-7-6-8-12m16 0q2-8 8 0 6-8 8 0-1 6-8 12-7-6-8-12" fill="${c.glassesColor}"/>`},
  round:{label:'Round frames',draw:c=>`<path d="M56 39q4-3 8 0" fill="none" stroke="${c.glassesColor}" stroke-width="2"/><circle cx="49" cy="39" r="7" fill="none" stroke="${c.glassesColor}" stroke-width="2"/><circle cx="71" cy="39" r="7" fill="none" stroke="${c.glassesColor}" stroke-width="2"/>`},
};
const GRAPHICS={
  none:{label:'Plain',draw:()=>''},
  duck:{label:'Quack Attack',draw:c=>`<path d="M53 82Q50 72 60 72q10 0 7 10 9-1 5 6-13 7-25-2Z" fill="${c.graphicColor}"/><circle cx="63" cy="77" r="1.5" fill="#242033"/><path d="M65 80h8l-4 4Z" fill="#ed893f"/>`},
  pizza:{label:'Slice Slice Baby',draw:c=>`<path d="M50 74q10-7 20 0l-10 17Z" fill="${c.graphicColor}"/><path d="M50 74q10-7 20 0" stroke="#ca764a" stroke-width="3"/><path d="M56 76h.1m7 2h.1m-3 5h.1" stroke="#de565e" stroke-width="3" stroke-linecap="round"/>`},
  fingers:{label:'Talk to the Hand',draw:c=>`<path d="M51 81v-5m5 5V70m5 11V68m5 13V71m5 12v-7M51 83l7 5h9l4-5" fill="none" stroke="${c.graphicColor}" stroke-width="3" stroke-linecap="round"/>`},
  alien:{label:'Low Earth Orbit',draw:c=>`<path d="M50 77q0-8 10-8t10 8q0 5-10 13-10-8-10-13Z" fill="${c.graphicColor}"/><path d="M54 76l4 3m8-3-4 3" stroke="#28223c" stroke-width="3" stroke-linecap="round"/>`},
};
const SOCKS={none:'No socks',odd:'Odd socks',rainbow:'Rainbow socks',stripe:'Striped socks'};
const EYES={auto:'Style default',happy:'Happy',sad:'Sad',angry:'Angry',anime:'Anime',sleepy:'Sleepy',stars:'Starry'};

function expressiveEyes(c,style,x=49,y=43){
  const eye=(center,flip)=>`<g transform="translate(${center} ${y}) scale(${flip} 1)" fill="${c.eyes}" stroke="${c.eyes}" stroke-width="2" stroke-linecap="round">${{
    happy:'<path d="M-4 1q4-7 8 0" fill="none"/>',
    sad:'<path d="M-5-4l7-2" fill="none"/><circle r="2.5" cy="2" stroke="none"/>',
    angry:'<path d="M-5-5l9 4" fill="none"/><path d="M-4 0h8l-2 4h-4Z" stroke="none"/>',
    anime:'<ellipse rx="5" ry="6" fill="#fff1eb" stroke="none"/><ellipse rx="3.5" ry="5" stroke="none"/><circle cx="-1" cy="-2" r="1.5" fill="white" stroke="none"/>',
    sleepy:'<path d="M-5 1q5 4 10 0" fill="none"/>',
    stars:'<path d="M0-6l2 4 4 2-4 2-2 4-2-4-4-2 4-2Z" stroke="none"/>',
  }[style]||'<circle r="3" stroke="none"/>'}</g>`;
  return eye(x,1)+eye(120-x,-1);
}

const TOP_ITEMS={
  auto:{label:'Outfit top'},
  tee:{label:'Crew-neck tee',sleeve:'short',draw:c=>`<path d="M47 58q13 14 26 0" fill="none" stroke="${c.trim}" stroke-width="4"/><path d="M35 98h50" stroke="#0004" stroke-width="2"/>`},
  tank:{label:'Tank top',sleeve:'none',draw:c=>`<path d="M38 57h10q1 19 12 19t12-19h10L89 112H31Z" fill="${c.top}" stroke="${c.trim}" stroke-width="2"/>`},
  sweater:{label:'Fair-isle sweater',sleeve:'long',draw:c=>`<path d="M34 72h52m-53 17h54m-55 16h56" stroke="${c.trim}" stroke-width="3"/><path d="m38 78 6 5 6-5 5 5 5-5 5 5 5-5 6 5 6-5" fill="none" stroke="${c.trim}" stroke-width="3"/>`},
  hoodie:{label:'Hoodie',sleeve:'long',draw:c=>`<path d="M45 58q15-9 30 0L60 77Z" fill="${c.trim}"/><path d="M54 64v17m12-17v11" stroke="#172142" stroke-width="2"/><path d="M47 91h26l6 12H41Z" fill="${c.trim}" opacity=".65"/>`},
  biker:{label:'Biker vest',sleeve:'none',draw:c=>`<path d="M41 59l19 29 20-29M60 86v25m-20-18h15m10 0h15" stroke="${c.trim}" stroke-width="3" fill="none"/><path d="M41 67l6 6-6 6-6-6Z" fill="${c.trim}"/>`},
  sailor:{label:'Sailor stripes',sleeve:'short',draw:c=>`<path d="M35 76h50m-52 11h54m-55 11h56" stroke="${c.trim}" stroke-width="4"/><path d="M44 59l16 18 16-18-16 5Z" fill="${c.trim}"/>`},
  jacket:{label:'Flight jacket',sleeve:'long',draw:c=>`<path d="M60 59v54m-22-5h44" stroke="${c.trim}" stroke-width="3"/><path d="M39 80h15v12H39Zm27 0h15v12H66Z" fill="none" stroke="${c.trim}" stroke-width="2"/><circle cx="74" cy="66" r="4" fill="${c.trim}"/>`},
};
const BOTTOM_ITEMS={
  auto:{label:'Outfit bottoms'}, jeans:{label:'Jeans',style:'seam'}, shorts:{label:'Sport shorts',height:31,style:'stripe'},
  cargo:{label:'Cargo trousers',style:'pocket'}, pleated:{label:'Pleated skirt',height:26,style:'skirt'},
  leggings:{label:'Racing leggings',style:'stripe'}, ripped:{label:'Ripped jeans',style:'ripped'},
};
const SHOE_ITEMS={
  auto:{label:'Outfit shoes'}, barefoot:{label:'Bare feet',style:'bare'}, sneakers:{label:'Sneakers',style:'sneaker'},
  boots:{label:'Boots',style:'boot'}, sandals:{label:'Sandals',style:'sandal'}, slippers:{label:'Slippers',style:'slipper'},
  skates:{label:'Roller skates',style:'skate'},
};
const MOUTHS={auto:'Style default',smile:'Smile',grin:'Toothy grin',frown:'Frown',surprised:'Surprised',fangs:'Vampire fangs',blep:'Tongue out',zip:'Zip mouth'};
const MOUTH_ART={
  smile:'<path d="M52 49q8 10 16 0" fill="none"/>',
  grin:'<path d="M51 49h18q-9 13-18 0Z" fill="#fff1df"/><path d="M57 50v4m6-4v4" stroke-width="1"/>',
  frown:'<path d="M53 55q7-8 14 0" fill="none"/>',
  surprised:'<ellipse cx="60" cy="52" rx="4" ry="5"/>',
  fangs:'<path d="M52 48h16v6H52Z"/><path d="m53 49 4 7 2-7m2 0 2 7 4-7" fill="#fff5e5" stroke="none"/>',
  blep:'<path d="M53 48q7 5 14 0" fill="none"/><path d="M57 51h7v4q-4 6-7 0Z" fill="#ff7c99"/>',
  zip:'<path d="M51 51h18m-15-3v6m4-6v6m4-6v6m4-6v6" fill="none"/>',
};

const ADVENTURE_OUTFITS={
  superhero:{label:'City superhero',top:'#4969bf',bottom:'#262959',trim:'#ffd477',shoes:'#bc4560',effect:'stars',draw:c=>`
    <path d="M47 66h26l6 9-19 20-19-20Z" fill="${c.trim}" stroke="#472b58" stroke-width="2"/>
    <path d="M61 69l-8 11h7l-2 9 9-13h-7Z" fill="#c44165"/><path d="M36 104h48" stroke="${c.trim}" stroke-width="5"/>`},
  monster:{label:'Patchwork monster',top:'#6f885b',bottom:'#51426d',trim:'#dcaf75',effect:'smoke',draw:c=>`
    <path d="M36 64l27 5-6 22-22-4Z" fill="${c.trim}"/><path d="M63 92l19-6 5 19-21 5Z" fill="#b57384"/>
    <path d="M41 70v5m6-5v7m6-6v7m16 17 4 5m1-7 4 6m0-8 4 6" stroke="#6e4254" stroke-width="2"/>`},
  alien:{label:'Nebula visitor',top:'#498786',bottom:'#385376',trim:'#bbf090',shoes:'#354563',effect:'space',draw:c=>`
    <path d="M39 69l21-8 21 8-7 26H46Z" fill="${c.trim}"/>
    <circle cx="60" cy="78" r="8" fill="#526a7f"/><path d="M47 105h26" stroke="${c.trim}" stroke-width="4"/>`},
  octopus:{label:'Deep sea octopus',top:'#9f5a91',bottom:'#663d76',trim:'#f6b5ca',shoes:'#613e70',effect:'pond',draw:c=>`
    <path d="M33 73q26-12 54 0L82 111q-9 13-15 1-8 13-14 0-7 13-16 0Z" fill="${c.top}" stroke="${c.trim}" stroke-width="2"/>
    <path d="M44 94h.1m9 4h.1m13 0h.1m9-4h.1" stroke="${c.trim}" stroke-width="5" stroke-linecap="round"/>`},

  spartan:{label:'Spartan armour',top:'#9e372f',bottom:'#5e343c',trim:'#dbaf5d',shoes:'#734638',sandals:true,effect:'dust',draw:c=>`
    <path d="M33 62l27 7 27-7-8 35H41Z" fill="${c.trim}" stroke="#73442f" stroke-width="2"/>
    <path d="M44 73q16 11 32 0m-31 8q15 10 30 0m-26 8q11 7 22 0" stroke="#8b5633" fill="none" stroke-width="2"/>
    <path d="M39 95h42l6 18H33Z" fill="${c.top}"/><path d="M47 98v14m9-13v14m8-14v14m9-15v14" stroke="${c.trim}" stroke-width="2"/>`},
  pirate:{label:'Privateer coat',top:'#82394d',bottom:'#352c44',trim:'#eab96d',effect:'treasure',draw:c=>`
    <path d="M40 58l20 28 20-28-20 6Z" fill="#f4e1ce"/>
    <path d="M35 97h50v9H35Z" fill="${c.trim}"/><path d="M42 68l12 20m24-20-12 20m-20 17-6 14m34-14 6 14" stroke="${c.trim}" stroke-width="3"/>
    <circle cx="60" cy="101" r="4" fill="#502b39"/>`},
  ranger:{label:'Forest ranger',top:'#435b42',bottom:'#544334',trim:'#a7be60',effect:'leaves',draw:c=>`
    <path d="M39 57l21 12 21-12-6 20-15 7-15-7Z" fill="${c.trim}"/>
    <path d="M38 69l46 35" stroke="#603f34" stroke-width="7"/><path d="M56 84l8 2-4 7Z" fill="${c.trim}"/>
    <path d="M35 105h50" stroke="#223d33" stroke-width="5"/>`},
  wizard:{label:'Moon mage',top:'#474487',bottom:'#393065',trim:'#f2cb73',effect:'magic',draw:c=>`
    <path d="M32 68l28 18 28-18L96 119H24Z" fill="${c.top}" stroke="${c.trim}" stroke-width="2"/>
    <path d="M62 76a10 10 0 1 0 8 15 10 10 0 0 1-8-15" fill="${c.trim}"/>
    <path d="M43 98h.1m35-1h.1m-24 12h.1m14-2h.1" stroke="${c.trim}" stroke-width="4" stroke-linecap="round"/>`},
  cyber:{label:'Neon street racer',top:'#2f305f',bottom:'#273153',trim:'#ef6edf',effect:'code',draw:c=>`
    <path d="M42 60l18 25 18-25" stroke="${c.trim}" stroke-width="4" fill="none"/>
    <path d="M35 81l16 10-8 18m42-28-16 10 8 18" stroke="${c.trim}" stroke-width="3" fill="none"/>
    <path d="M54 87h12l-6 9Z" fill="#85ffe7"/>`},
  knight:{label:'Castle knight',top:'#62798a',bottom:'#424e6a',trim:'#b9d5dd',effect:'forge',draw:c=>`
    <path d="M43 62h34v25l-17 21-17-21Z" fill="${c.trim}" stroke="#354054" stroke-width="2"/>
    <path d="M60 68v27m-10-18h20" stroke="${c.top}" stroke-width="4"/><path d="M34 99h10m32 0h10" stroke="${c.trim}" stroke-width="4"/>`},
  captain:{label:'Comet captain',top:'#294f89',bottom:'#323054',trim:'#f6c563',effect:'space',draw:c=>`
    <path d="M39 60h42l-8 28-13 14-13-14Z" fill="${c.trim}"/><path d="M46 64h28l-7 23h-14Z" fill="${c.top}"/>
    <path d="M60 66l2 5 5 1-4 3 1 6-4-3-4 3 1-6-4-3 5-1Z" fill="${c.trim}"/>`},
  cloud:{label:'Cloud pyjamas',top:'#87a4ce',bottom:'#5c78a6',trim:'#ffedf5',effect:'clouds',draw:c=>`
    <path d="M45 86q-3-7 6-8 2-9 11-6 8-3 11 5 10-1 8 9Z" fill="${c.trim}"/>
    <path d="M37 103h.1m15-5h.1m18 7h.1m12-9h.1" stroke="${c.trim}" stroke-width="5" stroke-linecap="round"/>`},
  mushroom:{label:'Mushroom forager',top:'#bd5668',bottom:'#614866',trim:'#fff0d6',effect:'leaves',draw:c=>`
    <path d="M42 82q18-23 36 0Z" fill="${c.trim}"/><path d="M56 82h8v17h-8Z" fill="${c.trim}"/>
    <path d="M55 76h.1m11 1h.1" stroke="${c.top}" stroke-width="4" stroke-linecap="round"/>`},
};
const MOBILITY={
  standard:'Standard legs',peg:'Wooden peg leg',pegs:'Two wooden peg legs',chair:'Wheelchair',crutches:'Forearm crutches',
};
const PROPS={
  none:{label:'No prop',draw:()=>''},
  basketball:{label:'Basketball',color:'#ec883c',draw:c=>`<circle cx="102" cy="131" r="13" fill="${c.propColor}" stroke="#4c2938" stroke-width="2"/><path d="M89 131h26m-13-13v26m-9-22q11 9 0 18m18-18q-11 9 0 18" stroke="#4c2938" stroke-width="1.3" fill="none"/>`},
  board:{label:'Skateboard',color:'#ec6a9b',draw:c=>`<g transform="rotate(-9 60 160)"><path d="M19 154q8 7 16 7h50q11 0 17-7" fill="none" stroke="${c.propColor}" stroke-width="5" stroke-linecap="round"/><circle cx="36" cy="166" r="3" fill="#99f2d9"/><circle cx="84" cy="166" r="3" fill="#99f2d9"/></g>`},
  gifts:{label:'Gift stack',color:'#ed5f72',draw:c=>`<rect x="83" y="130" width="28" height="30" rx="3" fill="${c.propColor}" stroke="#442c42" stroke-width="2"/><path d="M97 130v30m-14-17h28" stroke="#ffe49b" stroke-width="3"/><path d="M97 130q-13-1-11-7 5-6 11 7m0 0q13-1 11-7-5-6-11 7" fill="none" stroke="#ffe49b" stroke-width="2"/>`},
  cape:{label:'Hero cape',color:'#d83c62',back:true,draw:c=>`<path d="M37 60q23-8 46 0l15 82q-22-5-38 8-19-12-38-8Z" fill="${c.propColor}" stroke="#521d45" stroke-width="2"/><path d="M42 68l-11 64m47-64 11 64" stroke="#fff2" stroke-width="3"/>`},
  shield:{label:'Spartan shield',color:'#d2a358',draw:c=>`<circle cx="19" cy="117" r="20" fill="${c.propColor}" stroke="#6d452f" stroke-width="3"/><circle cx="19" cy="117" r="15" fill="none" stroke="#ffedab" stroke-width="1.5"/><path d="M10 126l9-20 9 20m-15-6h12" fill="none" stroke="#783639" stroke-width="3"/>`},
  guitar:{label:'Electric guitar',color:'#c67bda',draw:c=>`<g transform="rotate(29 97 117)"><rect x="94" y="82" width="6" height="42" rx="2" fill="#deb184"/><path d="M91 119q-7-5-9 5-5 11 6 17 15 4 23-8 5-11-4-12l-9 4Z" fill="${c.propColor}" stroke="#503251" stroke-width="2"/><path d="M96 86v47m3-43v43" stroke="#ffeacb" stroke-width="1"/></g>`},
  balloon:{label:'Balloon',color:'#f37f92',draw:c=>`<path d="M104 103q-11-9-3-22 7-10 2-15" stroke="#e6e1ef" stroke-width="1.6" fill="none"/><ellipse cx="103" cy="51" rx="11" ry="15" fill="${c.propColor}"/><path d="M97 46q-2 4 0 8" fill="none" stroke="#fff8" stroke-width="2"/>`},
  rocket:{label:'Toy rocket',color:'#8dccf5',draw:c=>`<g transform="rotate(16 101 115)">
    <path d="M92 116l-7 14v8l10-7m13-15 8 14v8l-11-7" fill="#ee6d7c" stroke="#303d72" stroke-width="2"/>
    <path class="fighter-rocket-flame" d="M95 132q-4 9 6 19 10-11 5-19Z" fill="#ff8753"/>
    <path d="M101 83q11 13 11 32l-3 18H93l-3-18q0-19 11-32Z" fill="${c.propColor}" stroke="#303d72" stroke-width="2"/>
    <circle cx="101" cy="108" r="5" fill="#31495f" stroke="#d6f7ff" stroke-width="2"/>
  </g>`},
  lantern:{label:'Lantern',color:'#ffe282',draw:c=>`<path d="M96 121v-4q0-8 7-8t7 8v4m-14 20h14" fill="none" stroke="#653d52" stroke-width="2"/><rect x="94" y="120" width="18" height="20" rx="4" fill="${c.propColor}" stroke="#653d52" stroke-width="2"/><path d="M100 123v14m6-14v14" stroke="#fff1c7" stroke-width="2"/>`},
  satchel:{label:'Explorer satchel',color:'#b07852',draw:c=>`<path d="M37 62l48 45" stroke="#7b543d" stroke-width="4"/><rect x="75" y="100" width="24" height="20" rx="4" fill="${c.propColor}" stroke="#472f3a" stroke-width="2"/><path d="M78 106h18m-9 1v5" stroke="#e8c286" stroke-width="2"/>`},
  float:{label:'Duck float',color:'#f1c35d',draw:c=>`<path d="M30 114q-3-9 6-11h47l7-7q-7-11 2-16 11-3 12 7l9 3-9 5v10q9 11-5 17H38q-8-4-8-8Z" fill="${c.propColor}" stroke="#a66c42" stroke-width="2"/><circle cx="99" cy="85" r="2" fill="#482a3d"/>`},
  pom:{label:'Pom-poms',color:'#ed8bb6',draw:c=>`<path d="M10 123l-6-10 6-1-3-8 8 4 0-10 6 5 6-7 1 9 9-1-4 8 8 4-7 4 3 7-10-3-4 8-6-7-5 5Z" fill="${c.propColor}"/><path d="M92 123l-6-10 6-1-3-8 8 4 0-10 6 5 6-7 1 9 9-1-4 8 8 4-7 4 3 7-10-3-4 8-6-7-5 5Z" fill="${c.propColor}"/>`},
};

const EFFECTS={
  classic:'dust',karate:'dust',legion:'forge',hoplite:'leaves',mech:'electric',digital:'code',duck:'pond',
  boxer:'stars',ninja:'smoke',astronaut:'space',santa:'snow',pumpkin:'embers',vampire:'bats',ghost:'mist',
  elemental:'electric',pride:'confetti',princess:'stars',hotdog:'steam',summer:'surf',odd:'confetti',tee:'stars',
};
const EFFECT_COLOURS={
  snow:'#e9faff',space:'#bcc7ff',magic:'#f4b9ff',electric:'#79ffe7',forge:'#ffac69',
  embers:'#ff905d',bats:'#c2a3ff',treasure:'#ffd277',stars:'#ffe1a0',leaves:'#a9e391',
};
const SPARK='<path d="M0-5 1.3-1.3 5 0 1.3 1.3 0 5-1.3 1.3-5 0-1.3-1.3Z" fill="currentColor"/>';
const PARTICLES={
  snow:'<path d="M-3 0h6m-4.5-2.6 3 5.2m0-5.2-3 5.2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>',
  forge:'<path d="M-2 4l4-8M1 5l2-3" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>',
  embers:'<path d="M-2 2q-1-2 2-6 3 2 2 5-1 3-4 1Z" fill="currentColor"/>',
  bats:'<path d="M-7 1q4-5 7-1 3-4 7 1-4-1-7 4-3-5-7-4Z" fill="currentColor"/>',
  leaves:'<path d="M-3 4Q-5-2 4-5Q5 2-3 4Z" fill="currentColor"/><path d="M-3 4 2-2" stroke="#31543c"/>',
  treasure:'<ellipse rx="3" ry="4" fill="currentColor" stroke="#8c551d"/><path d="M0-2v4" stroke="#8c551d"/>',
  electric:'<path d="M1-6-3 0h4L-1 6 5-1H1Z" fill="currentColor"/>',
};
const EFFECT_SCENES={
  dust:'<g class="fighter-scene-sweep" fill="none" stroke="#e8ceb1" stroke-linecap="round"><path d="M13 153q17-7 30-3m35 1q19-7 28 2" opacity=".75"/><path d="M6 160h27m62 0h17" opacity=".45"/></g>',
  pond:'<g class="fighter-scene-ripple" fill="none" stroke="#85deea"><ellipse cx="60" cy="160" rx="41" ry="8"/><ellipse cx="60" cy="160" rx="31" ry="5" opacity=".45"/></g><path class="fighter-scene-dab" d="M14 142q-8-7 1-9 3 5 1 9m91-1q6-7-1-10-3 5-1 10" fill="#a5fcff"/>',
  surf:'<g class="fighter-scene-wave" fill="none" stroke="#73e6e0" stroke-width="2.6" stroke-linecap="round"><path d="M4 155q14-7 26 0t25 0t25 0t25 0t25 0"/><path d="M-5 162q16-7 30 0t30 0t30 0t30 0" opacity=".5"/></g><path class="fighter-scene-sun" d="M19 37v-5m-9 9-4-3m21 2 4-4m-21 12H5m24 0h6" stroke="#ffdb7c" stroke-width="2" stroke-linecap="round"/><path d="M10 54a9 9 0 0 1 18 0Z" fill="#ffdb7c"/>',
  mist:'<g class="fighter-scene-fog" fill="none" stroke="#c6efff" stroke-linecap="round"><path d="M6 131q20-20 48-1t61-9" opacity=".55" stroke-width="4"/><path d="M3 148q29-18 54-4t62-8" opacity=".45" stroke-width="3"/></g>',
  smoke:'<g class="fighter-scene-fog" fill="none" stroke="#8b83bb" stroke-linecap="round"><path d="M3 149q20-20 48-3t64-12" opacity=".55" stroke-width="6"/><path d="M7 157q29-15 50-4t59-6" opacity=".45" stroke-width="4"/></g>',
  steam:'<g fill="none" stroke="#fff5dc" stroke-width="2.4" stroke-linecap="round"><path class="fighter-scene-steam" d="M17 101q-9-9 0-18t0-18"/><path class="fighter-scene-steam" style="--delay:-.8s" d="M104 106q8-9 0-18t0-16"/></g>',
  clouds:'<g class="fighter-scene-fog" fill="#b8cbed" opacity=".62"><path d="M4 111q-1-6 7-7 2-11 13-6 9-2 11 6 8 1 8 7Z"/><path d="M84 127q0-6 7-8 2-10 12-5 8-2 11 4 7 1 7 9Z"/></g>',
  confetti:'<g fill="none" stroke-width="2.2" stroke-linecap="round"><path class="fighter-scene-ribbon" stroke="#ff86bc" d="M10 90q-11 9 4 16t0 17"/><path class="fighter-scene-ribbon" stroke="#ffd277" style="--delay:-1s" d="M105 74q16 7 0 18t2 17"/><path class="fighter-scene-ribbon" stroke="#81f9d1" style="--delay:-1.6s" d="M112 113q14 7 0 15t1 15"/></g>',
  electric:'<g class="fighter-scene-arc" fill="none" stroke="#79ffe7" stroke-width="1.5" stroke-linejoin="round"><path d="m27 68-12 7 8 9-13 12m83-19 14 4-7 9 14 6"/></g>',
  forge:'<path class="fighter-scene-arc" d="M10 161q14-7 30-3m41-1q20-3 30 4" fill="none" stroke="#ffb375" stroke-width="1.5"/>',
  space:'<ellipse class="fighter-scene-orbit" cx="60" cy="111" rx="55" ry="21" transform="rotate(-24 60 111)" fill="none" stroke="#89aaff" stroke-dasharray="26 7 3 13" opacity=".55"/>',
};
const EFFECT_SCENE_ONLY=new Set(['dust','pond','surf','mist','smoke','steam','clouds','confetti']);

function outfitEffect(effect){
  if(effect==='code'){
    const lines=['1010','01101','1001','11010','001','10110'];
    return `<g class="fighter-ambient fighter-code" font-size="9" font-family="monospace" fill="#73ef8d">${lines.map((text,i)=>
      `<text x="${5+i*20}" y="${26+i%3*16}" style="--delay:${-i*.53}s">${[...text].map((digit,row)=>`<tspan x="${5+i*20}" dy="${row?11:0}">${digit}</tspan>`).join('')}</text>`).join('')}</g>`;
  }
  const scene=EFFECT_SCENES[effect]||'';
  const kind=PARTICLES[effect]||SPARK;
  const color=EFFECT_COLOURS[effect]||EFFECT_COLOURS.stars;
  const count=EFFECT_SCENE_ONLY.has(effect)?0:effect==='snow'?9:5;
  return `<g class="fighter-ambient fighter-ambient-${effect}" color="${color}">${scene}${Array.from({length:count},(_,i)=>{
    const x=i%2?89+i*2:9+i*3;
    const y=effect==='forge'||effect==='embers'?94+i*13:20+i*15;
    return `<g transform="translate(${x} ${y})"><g class="fighter-particle" style="--delay:${(-i*.37).toFixed(2)}s">${kind}</g></g>`;
  }).join('')}</g>`;
}

const OUTFITS = {
  ...HOLIDAY_OUTFITS,...ADVENTURE_OUTFITS,
  classic:{label:'Classic gi',draw:gi},
  karate:{label:'White karate gi',top:'#f3ebda',bottom:'#d9d9da',trim:'#fff5e1',draw:gi},
  legion:{label:'Roman legionary',top:'#8d302d',bottom:'#743c33',trim:'#d5a356',shoes:'#6b4634',draw:roman,sandals:true},
  hoplite:{label:'White Greek robe',top:'#f3ecdb',bottom:'#dfd5c1',trim:'#d3ab65',shoes:'#754b38',draw:greek,sandals:true},
  mech:{label:'Industrial mech',top:'#596c84',bottom:'#414e62',trim:'#a3b6c8',shoes:'#283749',draw:mech,effect:'robot'},
  digital:{label:'Matrix code runner',top:'#29323d',bottom:'#202934',trim:'#4d8a72',shoes:'#191d28',draw:suit},
  duck:{label:'Duck costume',top:'#e9ae38',bottom:'#d5a231',trim:'#fff1b1',shoes:'#e5843c',draw:duckSuit},
  boxer:{label:'Prizefighter',top:'#a33d5b',bottom:'#2c3c8e',trim:'#ead4a7',shoes:'#e6d7cf',draw:boxer},
  ninja:{label:'Shadow ninja',top:'#42365b',bottom:'#302644',trim:'#ac778d',shoes:'#1d1a35',draw:ninja},
  astronaut:{label:'Orbital suit',top:'#d3d8e5',bottom:'#8897b6',trim:'#a6d8e9',shoes:'#344965',draw:space},
};

const labels=catalog=>Object.fromEntries(Object.entries(catalog).map(([id,value])=>[id,value.label]));
export const FIGHTER_CHOICES={
 headStyle:labels(HEADS),outfit:labels(OUTFITS),hatStyle:labels(HATS),glasses:labels(GLASSES),
 expression:EYES,graphic:labels(GRAPHICS),socks:SOCKS,shape:FIGHTER_SHAPES,
 mouth:MOUTHS,mobility:MOBILITY,prop:labels(PROPS),topStyle:labels(TOP_ITEMS),bottomStyle:labels(BOTTOM_ITEMS),shoeStyle:labels(SHOE_ITEMS),
};
export const FIGHTER_PRESETS = {
  'dojo-red':{label:'Red dojo',palette:'host'},
  'dojo-blue':{label:'Blue dojo',palette:'guest'},
  'white-gi':{label:'Karate',outfit:'karate'},
  'rome':{label:'Roman',outfit:'legion',shape:'hexagon',hat:'#df8067'},
  'athens':{label:'Ancient Greek',outfit:'hoplite',shape:'oval',hatStyle:'none'},
  'mech':{label:'Robot',headStyle:'robot',outfit:'mech',shape:'square'},
  'duck':{label:'Duck',headStyle:'duck',outfit:'duck',shape:'circle'},
  'frog':{label:'Frog',headStyle:'frog',outfit:'ninja',shape:'oval'},
  'dragon':{label:'Dragon',headStyle:'dragon',outfit:'legion',shape:'hexagon'},
  'digital':{label:'Matrix code runner',headStyle:'runner',outfit:'digital',glasses:'sun',shape:'oval'},
  'space':{label:'Orbital pilot',headStyle:'visor',outfit:'astronaut',shape:'circle'},
  'bone':{label:'Bone ninja',headStyle:'skull',outfit:'ninja',shape:'diamond'},
  'box':{label:'Prizefighter',outfit:'boxer',shape:'oval'},
  santa:{label:'Christmas Santa',outfit:'santa',hatStyle:'santa',expression:'happy',prop:'gifts'},
  pumpkin:{label:'Halloween Pumpkin',headStyle:'jack',outfit:'pumpkin',hatStyle:'pumpkin'},
  witch:{label:'Halloween Witch',outfit:'vampire',hatStyle:'witch',expression:'angry'},
  ghost:{label:'Haunted Ghost',headStyle:'phantom',outfit:'ghost',shape:'oval'},
  elemental:{label:'Elemental',headStyle:'visor',outfit:'elemental',shape:'hexagon'},
  odd:{label:'Odd Socks',outfit:'odd',socks:'odd',hatStyle:'party',glasses:'round'},
  pride:{label:'Pride Parade',outfit:'pride',socks:'rainbow',glasses:'heart',glassesColor:'#ea79b1',expression:'happy'},
  princess:{label:'Princess',outfit:'princess',hatStyle:'crown',expression:'anime'},
  hotdog:{label:'Hot Dog',outfit:'hotdog',expression:'happy'},
  summer:{label:'Summer',outfit:'summer',hatStyle:'sun',glasses:'sun'},
  flower:{label:'Flower Crown',outfit:'summer',hatStyle:'flower',expression:'stars'},
  tee:{label:'Quack T-shirt',outfit:'tee',graphic:'duck',socks:'stripe'},
  spartan:{label:'Spartan',outfit:'spartan',shape:'hexagon',hat:'#b53243',prop:'shield'},
  superhero:{label:'City superhero',outfit:'superhero',prop:'cape',expression:'angry'},
  monster:{label:'Patchwork monster',outfit:'monster',headStyle:'monster',shape:'square'},
  alien:{label:'Nebula alien',outfit:'alien',headStyle:'alien',shape:'oval',prop:'rocket'},
  octopus:{label:'Deep sea octopus',outfit:'octopus',headStyle:'octopus',shape:'circle'},
  skater:{label:'Skate park',outfit:'summer',topStyle:'hoodie',bottomStyle:'cargo',shoeStyle:'sneakers',prop:'board'},
  wheelchair:{label:'Court player',outfit:'boxer',topStyle:'tank',mobility:'chair',prop:'basketball'},

  pirate:{label:'Privateer',outfit:'pirate',hatStyle:'tricorn',mouth:'grin',mobility:'peg'},
  ranger:{label:'Forest ranger',outfit:'ranger',hatStyle:'hood'},
  mage:{label:'Moon mage',outfit:'wizard',hatStyle:'witch',expression:'stars'},
  racer:{label:'Neon racer',outfit:'cyber',headStyle:'visor',glasses:'sun',glassesColor:'#d250ad'},
  knight:{label:'Castle knight',outfit:'knight',hatStyle:'helm'},
  captain:{label:'Comet captain',outfit:'captain',hatStyle:'antenna',mouth:'surprised'},
  cloud:{label:'Cloud pyjamas',outfit:'cloud',expression:'sleepy',shoeStyle:'slippers'},
  mushroom:{label:'Mushroom forager',outfit:'mushroom',hatStyle:'mushroom',mouth:'blep'},


};

export function cleanFighterLook(value) {
  const look={};
  if(value?.palette==='host'||value?.palette==='guest')look.palette=value.palette;
  for(const [key,catalog] of Object.entries(FIGHTER_CHOICES)){
    const id=value?.[key];
    if(typeof id==='string'&&Object.hasOwn(catalog,id))look[key]=id;
  }
  if(Number.isInteger(value?.headSize)&&value.headSize>=FIGHTER_HEAD_SIZES.min&&value.headSize<=FIGHTER_HEAD_SIZES.max)look.headSize=value.headSize;
  if(Number.isInteger(value?.bodySize)&&value.bodySize>=FIGHTER_BODY_SIZES.min&&value.bodySize<=FIGHTER_BODY_SIZES.max)look.bodySize=value.bodySize;
  for(const part of [...Object.keys(FIGHTER_PARTS),'head','body']){
    const color=value?.[part];
    if(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color))look[part]=color;
  }
  return look;
}
export function fighterColors(side,value) {
  const look=cleanFighterLook(value);
  const blue=(look.palette||side)==='guest';
  const baseSkin=blue?'#d9a066':'#f1c27d',gi=blue?'#2563eb':'#dc2626';
  const outfit=OUTFITS[look.outfit||'classic'],head=HEADS[look.headStyle||'human'];
  const skin=look.skin||baseSkin;
  return {
    skin,head:look.skin||look.head||baseSkin,body:look.skin||look.body||baseSkin,
    headMaterial:look.headMaterial||head.material||skin,hat:look.hat||HATS[look.hatStyle]?.color||head.hat||(blue?'#f472b6':'#facc15'),
    eyes:look.eyes||head.eyes||'#111827',top:look.top||outfit.top||gi,bottom:look.bottom||outfit.bottom||gi,
    glassesColor:look.glassesColor||'#272030',graphicColor:look.graphicColor||'#ffe393',
    propColor:look.propColor||PROPS[look.prop||'none'].color||'#ef9e71',mobilityColor:look.mobilityColor||'#7896b0',
    mouthColor:look.mouthColor||'#602037',leftSock:look.leftSock||'#ed83aa',rightSock:look.rightSock||'#71c8b0',
    shoes:look.shoes||outfit.shoes||'#111827',trim:look.trim||outfit.trim||(blue?'#93c5fd':'#fca5a5'),
  };
}
const SHAPES = {
  circle:'<circle cx="60" cy="33" r="25"/>',
  square:'<rect x="34" y="8" width="52" height="50" rx="8"/>',
  triangle:'<path d="M60 4 89 56H31Z" stroke-linejoin="round"/>',
  hexagon:'<path d="M46 9h28l15 24-15 24H46L31 33Z" stroke-linejoin="round"/>',
  oval:'<ellipse cx="60" cy="33" rx="28" ry="23"/>',
  diamond:'<path d="M60 5 90 34 60 62 30 34Z" stroke-linejoin="round"/>',
};

// The seat is inside each silhouette. Width is the measured head span at that height.
const CROWN_SEATS={
  circle:{y:25,width:47},square:{y:23,width:52},triangle:{y:29,width:28},
  hexagon:{y:23,width:46},oval:{y:26,width:53},diamond:{y:27,width:46},
};
const HAT_BRIMS={
  santa:[22,43],pumpkin:[20,40],sun:[22,48],flower:[24,48],crown:[24,37],
  witch:[24,52],party:[24,31],tricorn:[28,48],hood:[29,45],helm:[29,44],
  antenna:[26,39],mushroom:[26,52],beanie:[26,44],chef:[26,34],horns:[26,44],
  band:[27,50],helmet:[25,43],
};
function fittedHat(art,shape,kind){
  const seat=CROWN_SEATS[shape], [baseY,baseWidth]=HAT_BRIMS[kind];
  const wrap=['helmet','hood','helm','band'].includes(kind);
  const width=wrap&&shape==='triangle'?42:seat.width;
  const scale=Math.min(1.4,Math.max(.62,width/baseWidth));
  return `<g class="fighter-fitted-hat" transform="translate(60 ${seat.y}) scale(${scale.toFixed(3)} 1) translate(-60 -${baseY})">${art}</g>`;
}

const COVERING_HATS=new Set(['santa','sun','crown','witch','party','hood','helm','mushroom','beanie','chef']);
function headOutline(shape,hat,helmet){
  if(!helmet&&!COVERING_HATS.has(hat))return SHAPES[shape];
  // The tips of pointed heads tuck under a covering brim.
  const y=CROWN_SEATS[shape].y-2;
  if(shape==='triangle'){
    const half=29*(y-4)/52;
    return `<path d="M${60-half} ${y}H${60+half}L89 56H31Z" stroke-linejoin="round"/>`;
  }
  if(shape==='diamond'){
    const half=30*(y-5)/29;
    return `<path d="M${60-half} ${y}H${60+half}L90 34 60 62 30 34Z" stroke-linejoin="round"/>`;
  }
  return SHAPES[shape];
}

const PROP_FRAMES={
  basketball:'85 114 34 34',board:'12 140 96 35',gifts:'77 115 40 50',cape:'17 51 86 105',
  shield:'-5 93 48 48',guitar:'68 75 52 74',balloon:'85 31 37 77',rocket:'77 72 48 88',
  lantern:'89 105 30 43',satchel:'32 55 72 69',float:'24 70 94 58',pom:'0 92 120 49',
};
function helmetCover(hat,style,outfit){
  return hat==='helm'||hat==='auto'&&style==='human'&&!!HELMETS[outfit];
}

export function fighterSVG(side,value,{effects=true,part=null}={}) {
  const look=cleanFighterLook(value),c=fighterColors(side,look);
  const style=look.headStyle||'human',head=HEADS[style],outfitId=look.outfit||'classic',outfit=OUTFITS[outfitId];
  const hat=look.hatStyle||'auto',expression=look.expression||'auto',mouth=look.mouth||'auto',shape=look.shape||'circle';
  const top=TOP_ITEMS[look.topStyle||'auto'],bottom=BOTTOM_ITEMS[look.bottomStyle||'auto'];
  const mobility=look.mobility||'standard',propId=look.prop||'none',prop=PROPS[propId];
  const propArt=propId==='none'?'':`<g class="fighter-prop fighter-prop-${propId}">${prop.draw(c)}</g>`;
  const seated=mobility==='chair',coveredEyes=!!helmetCover(hat,style,outfitId);
  const bodyScale=(look.bodySize||100)/100;
  const shoe=SHOE_ITEMS[look.shoeStyle||'auto'].style||(outfit.sandals?'sandal':'boot');
  const effect=EFFECTS[outfitId]||outfit.effect||'stars';
  const helmet=style==='human'&&hat==='auto'?HELMETS[outfitId]:null;
  const hatArt=helmet?fittedHat(helmet(c),shape,'helmet'):
    hat==='auto'&&style==='human'?fittedHat(headband(c),shape,'band'):
    hat!=='auto'&&hat!=='none'?fittedHat(HATS[hat].draw(c),shape,hat):'';
  const headClass=[hat!=='auto'?'fighter-custom-hat':'',expression!=='auto'||coveredEyes?'fighter-custom-eyes':'',mouth!=='auto'?'fighter-custom-mouth':''].join(' ');
  const socks=look.socks||'none';
  const sock=(x,name)=>{
    if(socks==='none')return '';
    const color=name==='leg-l'||socks==='stripe'?c.leftSock:c.rightSock;
    const stripe=socks==='rainbow'?['#f56b74','#ffd66c','#75d69d','#83a9ff']:['#fff8','#fff8'];
    return `<rect x="${x}" y="137" width="19" height="15" rx="4" fill="${color}"/>${stripe.map((fill,i)=>`<path d="M${x+1} ${140+i*3}h17" stroke="${fill}" stroke-width="2"/>`).join('')}`;
  };
  const scale=(look.headSize||FIGHTER_HEAD_SIZES.default)/100;
  const skin=style==='human'||style==='runner'?c.head:c.headMaterial;
  const shoeArt=x=>{
    const begin=x-3;
    if(shoe==='bare')return `<path d="M${x+1} 156v3m5-3v3m5-3v3" stroke="#0004" stroke-linecap="round"/>`;
    if(shoe==='sandal')return `<path d="M${begin} 156h24m-20-7h15" stroke="${c.shoes}" stroke-width="5" stroke-linecap="round"/>`;
    const y=shoe==='boot'?149:153;
    const detail=shoe==='skate'?'<circle cx="5" cy="14" r="2" fill="#78d8d2"/><circle cx="19" cy="14" r="2" fill="#78d8d2"/>':
      shoe==='slipper'?'<path d="M6 6h.1m6 0h.1m6 0h.1" stroke="#fff9" stroke-width="3" stroke-linecap="round"/>':
      '<path d="M5 6h14" stroke="#fff5" stroke-width="2" stroke-linecap="round"/>';
    return `<g transform="translate(${begin} ${y})"><rect width="24" height="${shoe==='boot'?14:10}" rx="5" fill="${c.shoes}"/>${detail}</g>`;
  };
  const pants=x=>{
    const detail={
      seam:`M${x+3} 113v31`,stripe:`M${x+14} 110v${(bottom.height||50)-8}`,
      pocket:`M${x+3} 123h12v10H${x+3}Z`,ripped:`M${x+3} 128l12-3m-12 9 12-3`,
    }[bottom.style]||`M${x+4} 121v20m7-16v14`;
    return `<rect x="${x}" y="104" width="19" height="${bottom.height||50}" rx="8" fill="${c.bottom}" stroke="#0004"/>
      <path d="${detail}" stroke="#fff4" stroke-width="2" fill="none" stroke-linecap="round"/>`;
  };
  const foot=(x,y,height)=>`<rect x="${x-3}" y="${y}" width="24" height="${height}" rx="6" fill="${c.skin}"/>`;
  const peg=`<path d="M40 132l15 1-6 27H43Z" fill="#9b592f" stroke="#4c333b" stroke-width="2"/>
    <path d="M41 137h13m-9 4 2 13" stroke="#eeab67" stroke-width="2"/><path d="M42 159h8v4h-8Z" fill="${c.mobilityColor}"/>`;
  const pegLeg=`<path d="M38 106h19l-1 27H39Z" fill="${c.bottom}" stroke="#23334c"/>${peg}`;
  const rightPeg=`<g transform="translate(120 0) scale(-1 1)">${pegLeg}</g>`;
  const chair=`<g class="fighter-wheelchair" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="31" cy="136" r="24" fill="#2c3956" stroke="#9bb2c6" stroke-width="3"/>
    <circle cx="31" cy="136" r="18" fill="none" stroke="${c.mobilityColor}" stroke-width="2"/>
    <path d="M31 118v36m-16-27 32 18m-32 0 32-18" stroke="#829bb6" stroke-width="1.3"/>
    <path d="M35 105v22h46l12 27h12m-62-26 23 19 23 3" fill="none" stroke="${c.mobilityColor}" stroke-width="5"/>
    <circle cx="100" cy="157" r="7" fill="#253047" stroke="#9bb2c6" stroke-width="2"/>
    <path d="M31 103h13v8H32Z" fill="#4e5973"/>
  </g>`;
  const crutches=`<g class="fighter-crutches" fill="none" stroke-linecap="round">
    <path d="M13 95l-5 65m99-65 5 65M14 103h15m77 0H91" stroke="${c.mobilityColor}" stroke-width="4"/>
    <path d="M8 160v3m104-3v3" stroke="#242c44" stroke-width="5"/>
    <path d="M9 91h9m84 0h9" stroke="#c8d8df" stroke-width="5"/>
  </g>`;
  const leg=(x,name)=>`<g class="${name}">
    ${bottom.height?`<rect x="${x+3}" y="125" width="13" height="28" rx="5" fill="${c.skin}"/>`:''}
    ${pants(x)}${sock(x,name)}${socks==='none'?foot(x,147,15):foot(x,152,10)}${shoeArt(x)}
  </g>`;
  const sleeve=x=>`<rect x="${x-8.5}" y="61" width="17" height="43" rx="8" fill="${top.sleeve==='short'||top.sleeve==='none'?c.body:c.top}" stroke="#0004"/>
    ${top.sleeve==='short'?`<rect x="${x-8.5}" y="61" width="17" height="19" rx="6" fill="${c.top}"/>`:''}
    <rect x="${x-8.5}" y="95" width="17" height="7" rx="2" fill="${c.trim}"/>`;
  const arm=(x,name)=>`<g class="${name}">${sleeve(x)}
    <g class="fist"><circle cx="${x}" cy="110" r="12" fill="${c.body}" stroke="#0005"/>
    <path d="M${x-5} 105v4m5-6v4m5-3v4" stroke="#0004" stroke-width="1.5" stroke-linecap="round"/></g>
  </g>`;
  const torso=`<path d="M34 58Q60 48 86 58L92 112Q60 122 28 112Z" fill="${c.top}" stroke="#0006" stroke-width="2"/>
    <path d="M35 71l-2 22m52-22 2 22" fill="none" stroke="#fff2" stroke-width="2"/>
    ${(top.draw||outfit.draw)(c)}`;
  const skirtArt='<path d="M34 100h52l8 29H26Z" fill="'+c.bottom+'" stroke="'+c.trim+'" stroke-width="2"/><path d="M43 104l-4 21m17-21-2 21m10-21 2 21m11-21 4 21" stroke="#fff4" stroke-width="2"/>';
  const outline=(currentHat,currentHelmet)=>`<g fill="${skin}" stroke="#271b34" stroke-width="2">${headOutline(shape,currentHat,currentHelmet)}</g>`;
  const eyesArt=type=>expressiveEyes(c,type,style==='frog'?45:49,style==='frog'?26:style==='duck'?37:42);
  const mouthArt=type=>`<g fill="${c.mouthColor}" stroke="${c.mouthColor}" stroke-width="2" stroke-linecap="round">${MOUTH_ART[type]}</g>`;
  const glassesArt=GLASSES[look.glasses||'none'].draw(c);
  const logoArt=GRAPHICS[look.graphic||'none'].draw(c);
  if(part){
    const blank=['0 0 48 48','<path d="M17 24h14" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>'];
    let item;
    switch(part){
      case 'headStyle':item=['22 -3 76 70',outline('none',false)+head.draw(c)];break;
      case 'expression':item=['38 18 44 33',eyesArt(expression)];break;
      case 'mouth':item=['45 43 30 20',mouthArt(mouth==='auto'?'smile':mouth)];break;
      case 'hatStyle':item=hatArt?['16 -15 90 66',hatArt]:blank;break;
      case 'glasses':item=glassesArt?['31 23 58 33',glassesArt]:blank;break;
      case 'graphic':item=logoArt?['42 63 36 34',logoArt]:blank;break;
      case 'mobility':item=mobility==='chair'?['4 96 110 74',chair]:
        mobility==='crutches'?['2 83 116 86',crutches]:
        mobility==='pegs'?['33 105 54 64',pegLeg+rightPeg]:
        mobility==='peg'?['33 120 28 49',peg]:['22 98 76 63',pants(38)+pants(63)];break;
      case 'prop':item=propId==='none'?blank:[PROP_FRAMES[propId],prop.draw(c)];break;
      case 'skin':item=['0 0 48 48',`<circle cx="24" cy="24" r="16" fill="${c.skin}" stroke="#fff8" stroke-width="2"/>`];break;
      case 'topStyle':{
        const arms=top.sleeve==='none'?'':top.sleeve==='short'?
          `<path d="M13 62h17v18H13Zm77 0h17v18H90Z" fill="${c.top}" stroke="#0004"/>`:sleeve(21.5)+sleeve(98.5);
        item=['10 48 100 87',arms+torso];break;
      }
      case 'bottomStyle':item=['22 98 76 63',bottom.style==='skirt'?skirtArt:pants(38)+pants(63)];break;
      case 'shoeStyle':{
        const pair=shoe==='bare'||shoe==='sandal'?foot(38,147,15)+foot(63,147,15):'';
        item=['26 140 65 33',pair+shoeArt(38)+shoeArt(63)];break;
      }
      case 'socks':item=socks==='none'?blank:['32 132 58 25',sock(38,'leg-l')+sock(63,'leg-r')];break;
      default:break;
    }
    if(item)return `<svg class="fsvg fighter-part-thumb" viewBox="${item[0]}" aria-hidden="true">${item[1]}</svg>`;
  }
  return `<svg class="fsvg${outfit.effect?' fighter-effect-'+outfit.effect:''}" viewBox="-16 -48 152 220" aria-hidden="true">
    ${effects?`<svg x="0" y="-10" width="120" height="182" viewBox="0 -10 120 182" overflow="hidden">${outfitEffect(effect)}</svg>`:''}
    <ellipse class="shadow" cx="60" cy="168" rx="36" ry="5" fill="#0007"/>
    <g class="body"><g class="fighter-body-size" transform="translate(60 161) scale(${bodyScale}) translate(-60 -161)">
      ${prop.back?propArt:''}
      ${seated?chair:''}
      ${seated?`<path d="M45 120h32l13 8 7 13-7 5-15-12H48Z" fill="${c.bottom}" stroke="#23334c" stroke-width="2"/><path d="M88 141l15 6v7H88Z" fill="${c.shoes}"/>`:
        (mobility==='peg'||mobility==='pegs'?pegLeg:leg(38,'leg-l'))+
        (mobility==='pegs'?rightPeg:leg(63,'leg-r'))}
      <g transform="${seated?'translate(-4 13)':'translate(0 0)'}">
      <g class="torso">${torso}${logoArt}</g>
      ${bottom.style==='skirt'&&!seated?skirtArt:''}
      ${arm(21.5,'arm-l')}${arm(98.5,'arm-r')}
      <g class="head"><g transform="translate(60 36) scale(${scale}) translate(-60 -36)">
        ${outline(hat,helmet)}
        <g class="${headClass}">${head.draw(c)}
          ${hatArt}
          ${expression!=='auto'||coveredEyes?eyesArt(expression):''}
          ${mouth!=='auto'?mouthArt(mouth):''}
          ${glassesArt}
        </g>
      </g></g></g>
      ${mobility==='crutches'?crutches:''}
      ${!prop.back?propArt:''}
    </g></g>
  </svg>`;
}

/** The scenery for one of the five backgrounds. Extra shapes that CSS can't draw easily. */
export function backgroundHTML(index) {
  switch (index) {
    case 0: return `<div class="bg-layer dojo-wall"></div><div class="bg-layer dojo-banner">格闘</div><div class="bg-layer dojo-floor"></div>
      <div class="lantern l1"></div><div class="lantern l2"></div>`;
    case 1: return `<div class="bg-layer city-far"></div><div class="bg-layer city-near"></div>
      <div class="neon n1">FIGHT</div><div class="neon n2">拳</div><div class="bg-layer street"></div>`;
    case 2: return `<div class="bg-layer sun"></div><div class="bg-layer skyline"></div><div class="bg-layer tower"></div><div class="bg-layer roof"></div>`;
    case 3: return `<div class="volcanic-plume"></div><div class="bg-layer volcano"></div><div class="volcanic-flow"></div><div class="bg-layer lava"></div>
      ${Array.from({ length: 12 }, (_, i) => `<i class="ember" style="--i:${i}"></i>`).join('')}`;
    default: return `<div class="bg-layer stars"></div><div class="bg-layer planet"></div><div class="bg-layer grid-floor"></div>
      <div class="bg-layer window-frame"></div>`;
  }
}
