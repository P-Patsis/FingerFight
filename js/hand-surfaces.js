// Side-specific vector textures in palm coordinates. Each material uses its
// own accent colour and a pattern that fits the existing skin's silhouette.
const patterns={
 soft:['M25 58 Q47 61 62 52 M34 77 Q51 71 71 74','M29 65 Q50 48 72 65 M36 82 Q50 74 64 82'],
 plated:['M26 54 H70 M32 75 H66 M47 54 V75','M30 54 H68 L74 69 L61 85 H40 L29 69 Z M41 63 H63 V75 H41 Z'],
 scales:['M26 60 Q35 78 44 60 Q53 78 62 60 Q68 74 74 64 M35 77 Q44 91 53 77 Q62 91 69 78','M30 56 Q40 68 50 56 Q60 68 70 56 M35 73 Q45 85 55 73 Q65 85 72 73'],
 pads:['M26 65 Q26 53 40 57 Q48 51 59 58 Q71 54 74 67 Q72 83 52 87 Q33 85 26 65 Z','M29 56 L40 65 M36 51 L48 62 M58 62 L69 53 M63 70 L75 64'],
 facets:['M26 59 L49 80 L72 60 M49 80 L59 88','M28 62 L48 48 L73 61 L60 82 L38 84 Z M48 48 L49 70 L60 82 M28 62 L49 70 L73 61'],
 waves:['M27 60 Q49 75 73 61 M32 75 Q53 90 68 74','M27 67 Q43 48 58 62 Q67 71 73 59 M35 82 Q51 63 68 78'],
 sketch:['M26 58 Q45 59 65 53 M29 63 L38 65 M39 79 L68 73','M27 61 L39 53 M31 70 L50 52 M40 77 L65 55 M52 82 L70 65'],
};
const material={
 cartoon:['soft','#9a492f'],robot:['plated','#334155'],neon:['plated','#b9fffa'],
 paw:['pads','#ffe0e8'],dragon:['scales','#f9d98a'],gauntlet:['plated','#ffe7ba'],
 goldhand:['facets','#fff5bd'],lowpoly:['facets','#e0f2fe'],frog:['pads','#d9ff8f'],
 duck:['waves','#ffed99'],toybrick:['plated','#fff2be'],mechanical:['plated','#cbd5e1'],
 cyberpunk:['plated','#f4c3ff'],flaming:['waves','#fff7bf'],floppy:['soft','#e9d5ff'],
 gridmesh:['facets','#bafff4'],painting:['waves','#fff6e5'],bone:['sketch','#957563'],
 burnbone:['sketch','#ff944f'],sand:['facets','#fff4d2'],eyes:['soft','#c4b5fd'],
 inksketch:['sketch','#0f172a'],hook:['plated','#fcd9a5'],comic:['sketch','#fce788'],
 elemental:['waves','#fef3c7'],chameleon:['scales','#dcfce7'],ghost:['waves','#dbeafe'],
};
const cache=new Map();
export function palmTexture(id,back){
 if(typeof back!=='boolean')return null;
 const key=id+':'+back;
 if(cache.has(key))return cache.get(key);
 const [pattern,color]=Object.hasOwn(material,id)?material[id]:material.cartoon;
 const shape={d:patterns[pattern][Number(back)],fill:'none',stroke:color,strokeWidth:back?2.2:2.5,opacity:.57};
 cache.set(key,shape);
 return shape;
}
