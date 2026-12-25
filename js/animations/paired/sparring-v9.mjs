// Owner-approved Sparring V9 choreography with a layout-free frame renderer.
// Finger Fight ambient paired sparring. Review-only; no game state access.
const C=x=>Math.max(0,Math.min(1,x)), S=x=>(x=C(x),x*x*(3-2*x)), R=(t,a,b)=>S((t-a)/(b-a));
const pulse=(t,a,b,c)=>R(t,a,b)*(1-R(t,b,c));
const mix=(a,b,p)=>a+(b-a)*p;
// Each beat: time of contact (ms), attack, defence, initiating side (0 or 1).
// All exchanges return to the same guarded stance. No ambient damage or knockouts.
const definitions=[
 ['jab-parry','Jab & parry','Hands',1300,[[490,'jab','parry',0]]],
 ['cross-high-guard','Cross & high guard','Hands',1370,[[540,'cross','highGuard',0]]],
 ['hook-duck','Hook & duck','Hands',1420,[[560,'hook','duck',0]]],
 ['body-block','Body punch & elbow block','Hands',1370,[[530,'body','bodyGuard',0]]],
 ['uppercut-slip','Uppercut & backward slip','Hands',1450,[[570,'upper','leanBack',0]]],
 ['double-jab','Double jab & double parry','Hands',1700,[[470,'jab','parry',0],[920,'jab','highGuard',0]]],
 ['jab-cross','Jab–cross & alternating guard','Hands',1730,[[460,'jab','parry',0],[960,'cross','highGuard',0]]],
 ['counter-cross','Jab, parry & counter-cross','Counters',1800,[[470,'jab','parry',0],[1050,'cross','leanBack',1]]],
 ['front-kick','Front kick & forearm block','Kicks',1450,[[570,'front','bodyGuard',0]]],
 ['roundhouse','Roundhouse & high block','Kicks',1550,[[630,'round','highGuard',0]]],
 ['low-kick','Low kick & leg check','Kicks',1420,[[550,'low','check',0]]],
 ['side-kick','Side kick & step back','Kicks',1480,[[580,'side','stepBack',0]]],
 ['sweep-hop','Sweep & hop over','Kicks',1500,[[600,'sweep','hop',0]]],
 ['kick-counter','Kick, block & counter jab','Counters',1890,[[530,'front','bodyGuard',0],[1150,'jab','parry',1]]],
 ['jump-punch','Jump punch & slip','Airborne',1530,[[620,'jumpPunch','leanBack',0]]],
 ['jump-kick','Jump kick & raised guard','Airborne',1590,[[650,'jumpKick','highGuard',0]]],
 ['hop-counter','Low sweep, hop & return kick','Counters',2080,[[570,'sweep','hop',0],[1290,'front','bodyGuard',1]]],
 ['feint','High feint & low block','Counters',1770,[[440,'feint','highGuard',0],[1030,'body','bodyGuard',0]]],
 ['triple','Jab, body punch & kick','Counters',2220,[[440,'jab','parry',0],[950,'body','bodyGuard',0],[1520,'front','stepBack',0]]],
 ['mutual','Alternating three-strike spar','Counters',2370,[[470,'cross','highGuard',0],[1060,'round','duck',1],[1690,'jab','parry',0]]],
 ['four-limb-flow','Four-limb flow · jab, cross, front, round','Counters',2840,[[450,'jab','parry',0],[970,'cross','highGuard',0],[1510,'front','bodyGuard',0],[2110,'round','highGuard',0]]],
 ['switch-kick','Switch kick & return punch','Kicks',2360,[[500,'low','check',0],[1080,'front','bodyGuard',0],[1680,'cross','parry',1]]]
];
const catalogue=Object.freeze(definitions.map(([key,name,category,duration,beats])=>Object.freeze({id:'spar-'+key+'-v4',name,category,duration,beats,version:'4.0',status:'Pending'})));
const scoringDemo={id:'spar-demo-confirmed-hit',name:'Confirmed hit (review simulation)',duration:730,beats:[[245,'cross','hit',0]]};
// Two independent dimensions: initiating fighter and attacking limb. Stable seeded rotation.
function limbFor(entry,index,mode='mixed',variant=0){
 const [at,move,def,side]=entry.beats[index];
 const family=attacks[move][0].split('-')[0];
 if(mode==='near'||mode==='far')return family+'-'+(mode==='near'?'r':'l');
 const previous=entry.beats.slice(0,index).filter(b=>b[3]===side&&attacks[b[1]][0].startsWith(family)).length;
 const base=(move==='cross'||move==='upper'||move==='round'||move==='side')?1:0;
 // Alternate within each attack family, rather than only alternating the first two beats.
 const first=entry.beats.slice(0,index+1).find(b=>b[3]===side&&attacks[b[1]][0].startsWith(family));
 const initial=first?(['cross','upper','round','side'].includes(first[1])?1:0):base;
 return family+'-'+((previous+initial+variant)%2?'l':'r');
}
function shuffleBag(seed=1){let state=seed>>>0,bag=[],last=null,round=0;const visits=new Map(),firstRoles=new Map();const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);const firstSide=random()<.5;return ()=>{if(!bag.length){bag=catalogue.slice();for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag[bag.length-1]===last)[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]];}last=bag.pop();const count=visits.get(last.id)||0;if(!firstRoles.has(last.id))firstRoles.set(last.id,!!(Number(firstSide)^(round%2)));const reverse=!!(Number(firstRoles.get(last.id))^(count%2));const variant=Math.floor(count/2)%2;visits.set(last.id,count+1);round++;return {entry:last,reverse,variant};};}
const attacks={jab:['arm-r',-105,0,-4],cross:['arm-r',-115,0,-12],hook:['arm-r',-139,0,-15],body:['arm-r',-83,4,6],upper:['arm-r',-154,-7,-11],front:['leg-r',-88,-2,-9],round:['leg-r',-134,-11,-17],low:['leg-r',-48,0,8],side:['leg-r',-83,-4,-15],sweep:['leg-r',-53,6,15],jumpPunch:['arm-r',-108,-25,-9],jumpKick:['leg-r',-112,-31,-14],feint:['arm-r',-145,0,-4]};
const guards={parry:[-106,-139,0,0,-3,0],highGuard:[-146,-164,0,0,-5,0],bodyGuard:[-68,-99,0,0,2,0],duck:[-132,-150,10,-10,13,17],leanBack:[-145,-157,0,0,-17,0],check:[-133,-155,-55,0,-4,-8],stepBack:[-137,-151,4,-10,-6,0],hop:[-141,-158,-25,22,-5,-24],hit:[-52,22,10,-10,16,-4]};
const NS='http://www.w3.org/2000/svg';
// Rigid artwork is shared by exchanges; keep the animated sleeve joins vector.
const rigidSprites=new Map();
function sparringSprite(art,namespace){
 const markup=art.innerHTML;
 if(!markup||/url\(|href=|class=|<use\b/i.test(markup))return null;
 if(rigidSprites.has(markup))return rigidSprites.get(markup);
 const bounds=art.getBBox(),x=bounds.x-3,y=bounds.y-3,w=bounds.width+6,h=bounds.height+6;
 if(!(w>6&&h>6&&w<180&&h<180))return null;
 const svg=`<svg xmlns="${namespace}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${markup}</svg>`;
 const bitmap=new Image();
 const pending=(async()=>{
   bitmap.src='data:image/svg+xml,'+encodeURIComponent(svg);
   await bitmap.decode();
   const canvas=document.createElement('canvas');
   canvas.width=Math.ceil(w*2);canvas.height=Math.ceil(h*2);
   canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
   return {href:canvas.toDataURL(),x,y,w,h};
 })().catch(()=>null);
 if(rigidSprites.size>=32)rigidSprites.delete(rigidSprites.keys().next().value);
 rigidSprites.set(markup,pending);
 return pending;
}

function createSparring(stage,left,right,{reduced=false,onCue=()=>{},raster=false}={}){
 const added=[], reordered=[];const saved=new Map(); const save=n=>{if(n&&!saved.has(n))saved.set(n,[n.getAttribute('transform'),n.getAttribute('style')]);};
 const box=stage.getBoundingClientRect(),width=stage.clientWidth,height=stage.clientHeight;
 const rectPoints=({x,y,width:w,height:h})=>[[x,y],[x+w,y],[x,y+h],[x+w,y+h]];
 const transform=(m,x,y)=>({x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f});
 const rad=Math.PI/180;
 const rotatePoint=(x,y,angle,cx,cy)=>{
   const sin=Math.sin(angle*rad),cos=Math.cos(angle*rad);
   return {x:cx+(x-cx)*cos-(y-cy)*sin,y:cy+(x-cx)*sin+(y-cy)*cos};
 };
 const attrs=new WeakMap();
 function write(node,name,value){
   let prior=attrs.get(node);
   if(!prior){prior={};attrs.set(node,prior);}
   if(prior[name]===value)return;
   prior[name]=value;
   node.setAttribute(name,value);
 }
 const make=(actor,sign)=>{const svg=actor.querySelector('svg'),rig=svg?.querySelector('.stage-character');if(!rig)throw Error('Real fighter SVG rig required');const limbs={};for(const key of ['arm-r','arm-l','leg-r','leg-l']){const n=rig.querySelector('.'+key);if(n){save(n);limbs[key]=n;}}save(rig);const armArt={};
 const el=(name,attrs={})=>{const n=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
 for(const key of ['arm-r','arm-l']){
   const n=limbs[key];if(!n)continue;
   const original=n.cloneNode(true),fist=original.querySelector('.fist');if(!fist)continue;
   const sleeve=original.querySelector('rect'),rects=[...original.querySelectorAll(':scope > rect')],shoulder=original.querySelector(':scope > circle');
   const upperColor=rects.length===3?rects[1].getAttribute('fill'):(sleeve?.getAttribute('fill')||shoulder?.getAttribute('fill')||'#888');
   const lowerColor=sleeve?.getAttribute('fill')||upperColor,trim=rects.at(-1)?.getAttribute('fill')||upperColor;
   const outline=el('path',{fill:'none',stroke:'#0004','stroke-width':18.5,'stroke-linejoin':'round','stroke-linecap':'round'});
   const tube=el('path',{fill:'none',stroke:lowerColor,'stroke-width':17,'stroke-linejoin':'round','stroke-linecap':'round'});
   const upper=el('path',{fill:'none',stroke:upperColor,'stroke-width':17,'stroke-linecap':'round'});
   const cuff=el('path',{fill:'none',stroke:trim,'stroke-width':7,'stroke-linecap':'butt'});
   const grip=el('g');grip.append(fist.cloneNode(true));
   added.push([n,Array.from(n.childNodes)]);n.replaceChildren(outline,tube,upper,cuff,grip);n.removeAttribute('transform');
   armArt[key]={outline,tube,upper,cuff,grip,short:upperColor!==lowerColor};
 }
 if(raster&&typeof Image==='function'){
   // Replacing children leaves the original movable groups and their pivots intact.
   for(const art of [...Object.values(armArt).map(a=>a.grip.firstElementChild),limbs['leg-l'],limbs['leg-r']]){
     if(!art)continue;
     const pending=sparringSprite(art,NS);
     if(!pending)continue;
     void pending.then(sprite=>{
       if(!sprite||done||!art.isConnected)return;
       added.push([art,Array.from(art.childNodes)]);
       art.replaceChildren(el('image',{href:sprite.href,x:sprite.x,y:sprite.y,width:sprite.w,height:sprite.h}));
     });
   }
 }
 const head=rig.querySelector('.head'),torso=rig.querySelector('.torso'),parent=torso?.parentNode;
 if(parent&&head){reordered.push([parent,Array.from(parent.childNodes)]);}
 const legParent=limbs['leg-l']?.parentNode||limbs['leg-r']?.parentNode;
 const legOrder=legParent?Array.from(legParent.childNodes):null;
 if(legParent&&legParent!==parent)reordered.push([legParent,legOrder]);
 const svgMatrix=svg.getScreenCTM(),rigMatrix=rig.getScreenCTM(),inverse=rigMatrix.inverse();
 const rawBase=transform(svgMatrix,60,Number(svg.dataset.sole)||163);
 const base={x:rawBase.x-box.left,y:rawBase.y-box.top},scale=Math.abs(transform(svgMatrix,60,63).y-rawBase.y)/100;
 const branch={},bounds={};
 for(const [key,node] of Object.entries(limbs)){
   branch[key]=inverse.multiply(node.parentNode.getScreenCTM());
   if(key.startsWith('leg')){
     const local=node.getScreenCTM().inverse();
     bounds[key]=Array.from(node.querySelectorAll('path,rect,circle,ellipse,line,polygon,polyline')).flatMap(part=>{
       const matrix=local.multiply(part.getScreenCTM());
       return rectPoints(part.getBBox()).map(([x,y])=>{
         const point=transform(matrix,x,y);
         return [point.x,point.y];
       });
     });
     if(!bounds[key].length)bounds[key]=rectPoints(node.getBBox());
   }
 }
 return {actor,svg,rig,limbs,armArt,sign,base,scale,parent,torso,head,legParent,legOrder,
   frontArm:undefined,frontLeg:null,rigMatrix,branch,bounds,bodyBounds:Object.keys(bounds).length?null:rectPoints(rig.getBBox())};
 };

 const actors=[make(left,1),make(right,-1)],center=(actors[0].base.x+actors[1].base.x)/2,unit=Math.min(...actors.map(a=>a.scale)),gap=Math.min(Math.abs(actors[1].base.x-actors[0].base.x)/unit,146);
 const shadow=document.createElement('canvas'),fx=document.createElement('canvas');for(const [cv,z] of [[shadow,1],[fx,4]]){cv.dataset.sparLayer='';Object.assign(cv.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:z});stage.append(cv);}
 const oldClass=[left.className,right.className];left.classList.add('spar-shadowless');right.classList.add('spar-shadowless');let done=false,last=-1,lastId='',lastReverse=false;
 const pixelRatio=Math.min(raster?1:2,globalThis.devicePixelRatio||1);
 function initCanvas(canvas){
   canvas.width=Math.round(width*pixelRatio);canvas.height=Math.round(height*pixelRatio);
   const ctx=canvas.getContext('2d');ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);return ctx;
 }
 const sd=initCanvas(shadow),c=initCanvas(fx);
 const shadowStamp=document.createElement('canvas');
 shadowStamp.width=128;shadowStamp.height=40;
 const shade=shadowStamp.getContext('2d');
 shade.globalAlpha=.45;shade.filter='blur(4px)';shade.beginPath();shade.ellipse(64,20,32*unit,4.4*unit,0,0,Math.PI*2);shade.fill();
 let effectsDrawn=false;
 const pivot={'arm-r':[90,66],'arm-l':[30,66],'leg-r':[72.5,107],'leg-l':[47.5,107]};
 const tip={'arm-r':[98.5,110],'arm-l':[21.5,110],'leg-r':[72.5,154],'leg-l':[47.5,154]};
 function part(a,k,angle,bend=0,shift=0){
   const n=a.limbs[k];if(!n)return;
   const art=a.armArt[k];
   if(!art){const [x,y]=pivot[k];write(n,'transform',`rotate(${angle} ${x} ${y})`);return;}
   const far=k==='arm-l';bend=Math.max(-155,Math.min(155,bend));
   // Anatomical shoulder is inside the torso. A rear-arm strike rolls the shoulder
   // across the chest, never translates a detached limb outside the silhouette.
   const S={x:far?35+Math.max(0,Math.min(24,shift*.60)):85,y:65};
   const E={x:S.x-24*Math.sin(angle*rad),y:S.y+24*Math.cos(angle*rad)};
   const F={x:E.x-26*Math.sin((angle+bend)*rad),y:E.y+26*Math.cos((angle+bend)*rad)};
   const W={x:E.x+(F.x-E.x)*.82,y:E.y+(F.y-E.y)*.82};
   const C={x:E.x+(F.x-E.x)*.67,y:E.y+(F.y-E.y)*.67};
   // One unbroken round-joined sleeve from shoulder to wrist, not two clipped copies.
   const d=`M${S.x} ${S.y}L${E.x} ${E.y}L${W.x} ${W.y}`;
   write(art.outline,'d',d);write(art.tube,'d',d);
   write(art.upper,'d',art.short?`M${S.x} ${S.y}L${S.x+(E.x-S.x)*.65} ${S.y+(E.y-S.y)*.65}`:'');
   const vx=(F.x-E.x)/26,vy=(F.y-E.y)/26;
   write(art.cuff,'d',`M${C.x-vy*8} ${C.y+vx*8}L${C.x+vy*8} ${C.y-vx*8}`);
   write(art.grip,'transform',`translate(${F.x} ${F.y}) rotate(${angle+bend}) translate(${-tip[k][0]} -110)`);
   write(n,'data-shoulder',`${S.x},${S.y}`);write(n,'data-elbow',`${E.x},${E.y}`);write(n,'data-fist',`${F.x},${F.y}`);
 }
 // Hand-authored joint poses in fighter-local coordinates. The forward-facing
 // edge is +x; mirrored actor CSS reverses this for the other fighter.
 // Values are elbow and wrist directions, not disconnected hand offsets.
 const STANCES=Object.freeze({
   boxing:{rear:[-16,-143],near:[30,-151],legs:[-10,12],lean:3},
   karate:{rear:[-22,-110],near:[32,-62],legs:[-14,15],lean:0},
   muaythai:{rear:[-28,-156],near:[43,-143],legs:[-7,8],lean:0},
   taekwondo:{rear:[-15,-70],near:[35,-26],legs:[-18,18],lean:-4},
   kickboxing:{rear:[-18,-128],near:[28,-118],legs:[-11,13],lean:2},
   kungfu:{rear:[-12,-90],near:[-20,-110],legs:[-16,16],lean:1}
 });
 function idle(t,side=0,style='karate'){
   const s=STANCES[style]||STANCES.karate;
   return {ar:s.rear[0],al:s.near[0],er:s.rear[1]-s.rear[0],el:s.near[1]-s.near[0],dr:0,dl:0,lr:s.legs[0],ll:s.legs[1],y:0,lean:s.lean,sy:1};
 }
 function armTip(p,key){
   const far=key==='arm-l',angle=far?p.al:p.ar;
   const bend=Math.max(-155,Math.min(155,far?p.el:p.er));
   return {
     x:(far?35+Math.max(0,Math.min(24,p.dl*.60)):85)-24*Math.sin(angle*rad)-26*Math.sin((angle+bend)*rad),
     y:65+24*Math.cos(angle*rad)+26*Math.cos((angle+bend)*rad),
   };
 }
 function project(a,p,anchor,x,y,key=null){
   if(key&&a.branch[key]){
     const local=key.startsWith('leg')?rotatePoint(x,y,key==='leg-r'?p.lr:p.ll,...pivot[key]):
       a.armArt[key]?armTip(p,key):rotatePoint(x,y,key==='arm-r'?p.ar:p.al,...pivot[key]);
     ({x,y}=transform(a.branch[key],local.x,local.y));
   }
   ({x,y}=rotatePoint(x,163+(y-163)*p.sy,p.lean,60,163));
   const point=transform(a.rigMatrix,x+(anchor-a.base.x)*a.sign/a.scale,y+p.y*unit/a.scale);
   point.x-=box.left;point.y-=box.top;
   return point;
 }
 function pose(a,p,x,lift){
   const rear=a.limbs['arm-r'],near=a.limbs['arm-l'];
   const frontArm=p.frontArm||null;
   if(rear&&near&&a.parent&&a.head&&a.frontArm!==frontArm){
     a.parent.insertBefore(rear,frontArm==='arm-r'?a.head:a.torso);
     a.parent.insertBefore(near,a.head);
     if(frontArm==='arm-r')a.parent.insertBefore(rear,a.head);
     a.frontArm=frontArm;
   }
   const legKey=p.frontLeg||null;
   if(a.frontLeg!==legKey){
     if(a.legParent&&a.legOrder){
       for(const child of a.legOrder)a.legParent.append(child);
       const frontLeg=a.limbs[legKey];if(frontLeg)a.legParent.append(frontLeg);
     }
     a.frontLeg=legKey;
   }
   let bottom=-Infinity;
   if(a.bodyBounds){
     for(const [px,py] of a.bodyBounds)bottom=Math.max(bottom,project(a,p,x,px,py).y);
   }else{
     for(const [key,points] of Object.entries(a.bounds)){
       const offset=project(a,p,x,0,0,key).y;
       const u=project(a,p,x,1,0,key).y-offset,v=project(a,p,x,0,1,key).y-offset;
       for(const [px,py] of points)bottom=Math.max(bottom,offset+u*px+v*py);
     }
   }
   const dx=(x-a.base.x)*a.sign/a.scale,dy=(p.y*unit+a.base.y-lift-bottom)/a.scale;
   write(a.rig,'transform',`translate(${dx} ${dy}) translate(60 163) rotate(${p.lean}) scale(1 ${p.sy}) translate(-60 -163)`);
   part(a,'arm-r',p.ar,p.er,p.dr);part(a,'arm-l',p.al,p.el,p.dl);part(a,'leg-r',p.lr);part(a,'leg-l',p.ll);
 }
 function frame(entry,ms,reverse=false,{scoring=false,limbMode='mixed',variant=0,stance='karate',previousStance=null}={}){
  if(done)return;sd.clearRect(0,0,width,height);if(effectsDrawn){c.clearRect(0,0,width,height);effectsDrawn=false;}
  const p=[idle(0,0,stance),idle(0,1,stance)];
  if(previousStance&&ms<180&&!reduced){
    const prior=idle(0,0,previousStance),weight=S(ms/180);
    for(const pose of p)for(const key of ['ar','al','er','el','lr','ll','lean'])pose[key]=mix(prior[key],pose[key],weight);
  }
  const xs=[center-gap*unit/2,center+gap*unit/2];
  const end=entry.duration;const phase=2*Math.PI*ms/end;const env=Math.sin(Math.PI*ms/end)**2;const lead=reverse?-1:1;const room=Math.max(0,Math.min(center-gap*unit/2,width-center-gap*unit/2)/unit-48);const travel=Math.min(35,room);const drift=lead*travel*Math.sin(phase)*env;const close=14*env;for(let i=0;i<2;i++){const sign=actors[i].sign;const stride=Math.sin(phase*2+(i?Math.PI:0))*env;xs[i]+=(drift+sign*close)*unit;p[i].y=-1.4-3*Math.abs(stride);p[i].ar+=3*stride;p[i].al-=3*stride;p[i].er+=4*stride;p[i].el-=4*stride;p[i].lr-=17*stride;p[i].ll-=17*stride;p[i].lean+=6*stride;}
  if(reduced){for(let i=0;i<2;i++){xs[i]=center+(i?1:-1)*gap*unit/2;p[i]=idle(0,i,stance);}}
  let active=null;for(const [index,beat] of (reduced?[]:entry.beats).entries()){const [at,move,def,side]=beat,wind=move.startsWith('jump')?320:210,after=scoring?390:230;if(ms>=at-wind&&ms<=at+after){active={at,move,def,i:reverse?1-side:side,wind,after,k:limbFor(entry,index,scoring?'near':limbMode,variant)};break;}}
  if(active){const {at,move,def,i,wind,after,k}=active,j=1-i,A=actors[i],B=actors[j],a=attacks[move],g=guards[def];const q=pulse(ms,at-wind,at,at+after),prep=pulse(ms,at-wind,at-wind*.52,at),react=pulse(ms,at-125,at+25,at+after),key=({'arm-r':'ar','arm-l':'al','leg-r':'lr','leg-l':'ll'})[k];
   const far=k.endsWith('-l'), arm=k.startsWith('arm'), elbow=far?'el':'er',shift=far?'dl':'dr';
   // The inactive hand stays in a looser martial-arts guard instead of covering the whole face.
   if(arm){
     p[i].frontArm=q>.12?k:null;
     const bend=move==='hook'?-55:move==='upper'?-40:move==='feint'?-75:-8;
     p[i][key]=mix(p[i][key],a[1]-bend,q);p[i][elbow]=mix(p[i][elbow],bend,q);
     p[i][key]+= (far?14:12)*prep;p[i][elbow]-=(far?12:8)*prep;
     // Shoulder roll towards the centre of the torso on rear-arm attacks. Not a whole-body mirror.
     if(far)p[i][shift]=40*q;
   }else{p[i][key]=mix(p[i][key],a[1],q);p[i].frontLeg=k;}
   p[i].lean=mix(p[i].lean,a[3],q);p[i].y+=a[2]*q;p[i].sy=1-.035*prep;
   if(move==='cross')p[i].lean=-12*q;
   if(move==='jumpKick'){p[i][key]=mix(p[i][key],a[1],q);const support=far?'lr':'ll';p[i][support]=mix(p[i][support],26,q);}
   if(move==='jumpPunch'){p[i].lr=mix(p[i].lr,far?26:-24,q);p[i].ll=mix(p[i].ll,far?-24:26,q);}
   // The defender's non-blocking hand remains in guard, too.
   const blockFar=far,blockKey=blockFar?'al':'ar',blockElbow=blockFar?'el':'er';
   if(['parry','highGuard','bodyGuard'].includes(def)){
     p[j].frontArm=react>.12?(blockFar?'arm-l':'arm-r'):null;const guardBend=def==='parry'?-65:def==='bodyGuard'?-92:-112;
     p[j][blockKey]=mix(p[j][blockKey],g[0]-guardBend,react);p[j][blockElbow]=mix(p[j][blockElbow],guardBend,react);
     if(blockFar)p[j].dl=36*react;
   }
   p[j].lr=mix(p[j].lr,def==='check'&&far?g[3]:g[2],react);p[j].ll=mix(p[j].ll,def==='check'&&far?g[2]:g[3],react);p[j].lean=mix(p[j].lean,g[4],react);p[j].y+=g[5]*react;
   if(def==='duck'){p[j].sy=1-.27*react;p[j].y+=3*react;xs[j]-=B.sign*8*unit*react;}if(def==='stepBack'||def==='leanBack')xs[j]-=B.sign*17*unit*react;if(def==='hit')xs[j]-=B.sign*42*unit*R(ms,at,at+130)*(1-R(ms,at+150,at+after));
   xs[i]+=A.sign*unit*(18*q-9*prep);xs[j]-=B.sign*unit*13*react;if(arm){p[i].lr+=(far?12:-17)*q;p[i].ll+=(far?-17:12)*q;}else{p[i][far?'lr':'ll']+=12*q;}p[j].lr-=8*react;p[j].ll+=8*react;
   // Solve contact from the cached SVG hierarchy before committing any DOM writes.
   const limb=A.limbs[k];if(limb){const P=project(A,p[i],xs[i],...tip[k],k);let T;
    if(def==='parry'||def==='highGuard'||def==='bodyGuard'){const bk=far?'arm-l':'arm-r',f=B.limbs[bk];T=f?project(B,p[j],xs[j],...tip[bk],bk):project(B,p[j],xs[j],60,79);}
    else if(def==='check'){const lk=far?'leg-l':'leg-r';T=B.limbs[lk]?project(B,p[j],xs[j],pivot[lk][0],139,lk):project(B,p[j],xs[j],60,128);}
    else if(def==='hop')T=project(B,p[j],xs[j],60,158);
    else T=project(B,p[j],xs[j],60,move==='low'||move==='sweep'?141:move==='body'||move==='front'||move==='side'?87:41);
    const safeGap=def==='duck'||def==='hop'||def==='leanBack'||def==='stepBack'||move==='feint'?24:15;
    const dx=(T.x-P.x)-A.sign*safeGap*unit;
    // Do not drive the attacker through the defender to compensate for short limbs.
    const minGap=['duck','hop','leanBack','stepBack'].includes(def)?100:86;const maxTravel=Math.max(0,Math.abs(xs[j]-xs[i])-minGap*unit);
    xs[i]+=A.sign*Math.min(maxTravel,Math.max(0,dx*A.sign))*q;
    const F=project(A,p[i],xs[i],...tip[k],k);
    // Tiny contact indicator for guard contact only; real hits use a different payoff.
    const contact=pulse(ms,at-12,at+17,at+95);
    if(contact>0&&Math.hypot(T.x-F.x,T.y-F.y)<38*unit&&(scoring||['parry','highGuard','bodyGuard','check'].includes(def))){effectsDrawn=true;c.save();c.globalAlpha=contact*(scoring?.95:.45);c.strokeStyle=scoring?'#ffe08a':'#d8f4ff';c.lineWidth=scoring?2.7:1.4;const r=(scoring?15:7)*unit;for(let n=0;n<5;n++){const ang=n*Math.PI*2/5;c.beginPath();c.moveTo(F.x+Math.cos(ang)*r*.35,F.y+Math.sin(ang)*r*.35);c.lineTo(F.x+Math.cos(ang)*r,F.y+Math.sin(ang)*r);c.stroke();}c.restore();}
   }
  }
  // Resolve ground contact on every frame, including takeoff and landing.
  for(let i=0;i<2;i++){
    const a=actors[i];let lift=0;
    if(active){const q=pulse(ms,active.at-active.wind,active.at,active.at+active.after);
      if(i===active.i&&active.move.startsWith('jump'))lift=(active.move==='jumpKick'?31:25)*unit*q;
      if(i!==active.i&&active.def==='hop')lift=24*unit*pulse(ms,active.at-125,active.at+25,active.at+active.after);
    }
    pose(a,p[i],xs[i],lift);
  }
  for(let i=0;i<2;i++)sd.drawImage(shadowStamp,xs[i]-64,actors[i].base.y+3-20);
  if(lastId!==entry.id||lastReverse!==reverse||ms<last){last=-1;lastId=entry.id;lastReverse=reverse;}
  for(const [at,move,def] of entry.beats){if(last<at-65&&ms>=at-65)onCue('whoosh');if(last<at&&ms>=at){if(scoring)onCue('hit');else if(['parry','highGuard','bodyGuard','check'].includes(def)&&move!=='feint')onCue('guard');}}last=ms;
 }
 function cleanup(){if(done)return;done=true;for(const [n,[tr,st]] of saved){tr===null?n.removeAttribute('transform'):n.setAttribute('transform',tr);st===null?n.removeAttribute('style'):n.setAttribute('style',st);}for(const [n,children] of added)n.replaceChildren(...children);for(const [n,children] of reordered)n.replaceChildren(...children);shadow.remove();fx.remove();[left,right].forEach((a,i)=>a.className=oldClass[i]);}
 return {frame,cleanup,actors};
}

export { catalogue, createSparring, limbFor, shuffleBag };
