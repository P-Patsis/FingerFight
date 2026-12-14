// Finger Fight ambient paired sparring. Review-only; no game state access.
const C=x=>Math.max(0,Math.min(1,x)), S=x=>(x=C(x),x*x*(3-2*x)), R=(t,a,b)=>S((t-a)/(b-a));
const pulse=(t,a,b,c)=>R(t,a,b)*(1-R(t,b,c));
const mix=(a,b,p)=>a+(b-a)*p;
// Each beat: time of contact (ms), attack, defence, initiating side (0 or 1).
// All exchanges return to the same guarded stance. No ambient damage or knockouts.
const ambientDefinitions=[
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
const ambientCatalogue=Object.freeze(ambientDefinitions.map(([key,name,category,duration,beats])=>({id:'ambient-'+key,name,category:'Ambient',duration,beats})));
const definitions=[["a01","Power Cross","Successful Attacks",780,[[340,"cross","hit",0]]],["a02","Double Trouble","Successful Attacks",1100,[[320,"jab","hit",0],[650,"cross","hit",0]]],["a03","Uppercut","Successful Attacks",900,[[360,"upper","hit",0]]],["a04","Body Blow","Successful Attacks",780,[[340,"body","hit",0]]],["a05","Hook Combo","Successful Attacks",1130,[[350,"hook","hit",0],[710,"hook","hit",0]]],["a06","Front Kick","Successful Attacks",900,[[390,"front","hit",0]]],["a07","Roundhouse Kick","Successful Attacks",1050,[[480,"round","hit",0]]],["a08","Low Sweep","Successful Attacks",1120,[[410,"sweep","hit",0]]],["a09","Flying Kick","Successful Attacks",1220,[[510,"jumpKick","hit",0]]],["a10","Superman Punch","Successful Attacks",1100,[[440,"jumpPunch","hit",0]]],["a11","Tornado Kick","Successful Attacks",1230,[[520,"spin","hit",0]]],["a12","Martial Arts Combo","Successful Attacks",1590,[[280,"jab","hit",0],[580,"cross","hit",0],[890,"low","hit",0],[1210,"round","hit",0]]],["d01","Cross Guard","Defensive Exchanges",850,[[390,"cross","highGuard",0]]],["d02","Parry","Defensive Exchanges",780,[[340,"jab","parry",0]]],["d03","Duck & Miss","Defensive Exchanges",880,[[390,"hook","duck",0]]],["d04","Matrix Dodge","Defensive Exchanges",940,[[440,"cross","leanBack",0]]],["d05","Kick Catch","Defensive Exchanges",1100,[[470,"front","catch",0]]],["d06","Leg Check","Defensive Exchanges",900,[[400,"low","check",0]]],["d07","Sweep Escape","Defensive Exchanges",980,[[430,"sweep","hop",0]]],["d08","Perfect Defence","Defensive Exchanges",1460,[[320,"jab","parry",0],[660,"cross","duck",0],[1000,"front","bodyGuard",0]]]];
const catalogue=Object.freeze(definitions.map(([key,name,category,duration,beats])=>Object.freeze({id:'guess-'+key+'-v1',name,category,duration,beats,version:'1.0',status:'Pending'})));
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
 const initial=first?(['cross','upper','round','side','spin'].includes(first[1])?1:0):base;
 return family+'-'+((previous+initial+variant)%2?'l':'r');
}
function shuffleBag(seed=1){let state=seed>>>0,bag=[],last=null,round=0;const visits=new Map(),firstRoles=new Map();const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);const firstSide=random()<.5;return ()=>{if(!bag.length){bag=catalogue.slice();for(let i=bag.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[bag[i],bag[j]]=[bag[j],bag[i]];}if(bag[bag.length-1]===last)[bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]];}last=bag.pop();const count=visits.get(last.id)||0;if(!firstRoles.has(last.id))firstRoles.set(last.id,!!(Number(firstSide)^(round%2)));const reverse=!!(Number(firstRoles.get(last.id))^(count%2));const variant=Math.floor(count/2)%2;visits.set(last.id,count+1);round++;return {entry:last,reverse,variant};};}
const attacks={spin:['leg-r',-134,-9,-17],jab:['arm-r',-105,0,-4],cross:['arm-r',-115,0,-12],hook:['arm-r',-139,0,-15],body:['arm-r',-83,4,6],upper:['arm-r',-154,-7,-11],front:['leg-r',-88,-2,-9],round:['leg-r',-134,-11,-17],low:['leg-r',-48,0,8],side:['leg-r',-83,-4,-15],sweep:['leg-r',-53,6,15],jumpPunch:['arm-r',-108,-25,-9],jumpKick:['leg-r',-112,-31,-14],feint:['arm-r',-145,0,-4]};
const guards={parry:[-106,-139,0,0,-3,0],highGuard:[-146,-164,0,0,-5,0],bodyGuard:[-68,-99,0,0,2,0],duck:[-132,-150,10,-10,13,17],leanBack:[-145,-157,0,0,-17,0],check:[-133,-155,-55,0,-4,-8],stepBack:[-137,-151,4,-10,-6,0],hop:[-141,-158,-25,22,-5,-24],hit:[-52,22,10,-10,16,-4]};
const NS='http://www.w3.org/2000/svg';
function createSparring(stage,left,right,{reduced=false,onCue=()=>{},hitHeads=[]}={}){
 const added=[], reordered=[];const saved=new Map(); const save=n=>{if(n&&!saved.has(n))saved.set(n,[n.getAttribute('transform'),n.getAttribute('style')]);};
 const box=stage.getBoundingClientRect();
 const pt=(node,x,y)=>{const p=new DOMPoint(x,y).matrixTransform(node.getScreenCTM());const live=stage.getBoundingClientRect();return {x:p.x-live.left,y:p.y-live.top};};
 const make=(actor,sign,hitHead)=>{const svg=actor.querySelector('svg'),rig=svg?.querySelector('.stage-character');if(!rig)throw Error('Real fighter SVG rig required');const limbs={};for(const key of ['arm-r','arm-l','leg-r','leg-l']){const n=rig.querySelector('.'+key);if(n){save(n);limbs[key]=n;}}save(rig);const elbows={},armArt={};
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
   added.push([n,Array.from(n.childNodes)]);n.replaceChildren(outline,tube,upper,cuff,grip);
   elbows[key]=grip;armArt[key]={outline,tube,upper,cuff,grip,short:upperColor!==lowerColor};
 }
 const head=rig.querySelector('.head');let face=null;if(head&&hitHead){const normal=el('g'),sad=el('g');const original=Array.from(head.childNodes);added.push([head,original]);normal.append(...original);sad.append(...Array.from(hitHead.childNodes).map(n=>n.cloneNode(true)));sad.style.display='none';head.append(normal,sad);face={normal,sad};}if(head){const parent=head.parentNode;reordered.push([parent,Array.from(parent.childNodes)]);for(const key of ['arm-l','arm-r'])if(limbs[key]?.parentNode===parent)parent.append(limbs[key]);}const legParent=limbs['leg-l']?.parentNode||limbs['leg-r']?.parentNode;const legOrder=legParent?Array.from(legParent.childNodes):null;if(legParent)reordered.push([legParent,legOrder]);const base=pt(svg,60,Number(svg.dataset.sole)||163),scale=Math.abs(pt(svg,60,63).y-base.y)/100;return {actor,svg,rig,limbs,elbows,armArt,sign,base,scale,legParent,legOrder,frontLeg:null,face};};
 const actors=[make(left,1,hitHeads[0]),make(right,-1,hitHeads[1])],center=(actors[0].base.x+actors[1].base.x)/2,unit=Math.min(...actors.map(a=>a.scale)),gap=Math.min(Math.abs(actors[1].base.x-actors[0].base.x)/unit,146);
 const shadow=document.createElement('canvas'),fx=document.createElement('canvas');for(const [cv,z] of [[shadow,1],[fx,4]]){cv.dataset.sparLayer='';Object.assign(cv.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:z});stage.append(cv);}
 const oldClass=[left.className,right.className];left.classList.add('spar-shadowless');right.classList.add('spar-shadowless');let done=false,last=-1,lastId='',lastReverse=false,debug=null;
 const ctxFor=cv=>{const d=Math.min(2,devicePixelRatio||1),w=Math.round(stage.clientWidth*d),h=Math.round(stage.clientHeight*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,stage.clientWidth,stage.clientHeight);return c;};
 const pivot={'arm-r':[90,66],'arm-l':[30,66],'leg-r':[72.5,107],'leg-l':[47.5,107]};
 const tip={'arm-r':[98.5,110],'arm-l':[21.5,110],'leg-r':[72.5,154],'leg-l':[47.5,154]};
 function part(a,k,angle,bend=0,shift=0){
   const n=a.limbs[k];if(!n)return;
   const art=a.armArt[k];
   if(!art){const [x,y]=pivot[k];n.setAttribute('transform',`translate(${k.startsWith('leg')?shift:0} 0) rotate(${angle} ${x} ${y})`);return;}
   const far=k==='arm-l',rad=Math.PI/180;bend=Math.max(-155,Math.min(155,bend));
   // Anatomical shoulder is inside the torso. A rear-arm strike rolls the shoulder
   // across the chest, never translates a detached limb outside the silhouette.
   const S={x:far?35+Math.max(0,Math.min(24,shift*.60)):85,y:65};
   const E={x:S.x-24*Math.sin(angle*rad),y:S.y+24*Math.cos(angle*rad)};
   const F={x:E.x-26*Math.sin((angle+bend)*rad),y:E.y+26*Math.cos((angle+bend)*rad)};
   const W={x:E.x+(F.x-E.x)*.82,y:E.y+(F.y-E.y)*.82};
   const C={x:E.x+(F.x-E.x)*.67,y:E.y+(F.y-E.y)*.67};
   n.removeAttribute('transform');
   // One unbroken round-joined sleeve from shoulder to wrist, not two clipped copies.
   const d=`M${S.x} ${S.y}L${E.x} ${E.y}L${W.x} ${W.y}`;
   art.outline.setAttribute('d',d);art.tube.setAttribute('d',d);
   art.upper.setAttribute('d',art.short?`M${S.x} ${S.y}L${S.x+(E.x-S.x)*.65} ${S.y+(E.y-S.y)*.65}`:'');
   const vx=(F.x-E.x)/26,vy=(F.y-E.y)/26;
   art.cuff.setAttribute('d',`M${C.x-vy*8} ${C.y+vx*8}L${C.x+vy*8} ${C.y-vx*8}`);
   art.grip.setAttribute('transform',`translate(${F.x} ${F.y}) rotate(${angle+bend}) translate(${-tip[k][0]} -110)`);
   n.dataset.shoulder=`${S.x},${S.y}`;n.dataset.elbow=`${E.x},${E.y}`;n.dataset.fist=`${F.x},${F.y}`;
 }
 function root(a,x,y,lean=0,sy=1,sx=1){const dx=(x-a.base.x)*a.sign/a.scale,dy=y/a.scale;a.rig.setAttribute('transform',`translate(${dx} ${dy}) translate(60 163) rotate(${lean}) scale(${sx} ${sy}) translate(-60 -163)`);}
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
 function pose(a,p,x){const rear=a.limbs['arm-r'],near=a.limbs['arm-l'],torso=a.rig.querySelector('.torso'),head=a.rig.querySelector('.head');if(rear&&near&&torso&&head){const parent=torso.parentNode;parent.insertBefore(rear,torso);parent.insertBefore(near,head);if(p.frontArm==='arm-r')parent.insertBefore(rear,head);}const legKey=p.frontLeg||null;if(a.frontLeg!==legKey){if(a.legParent&&a.legOrder)a.legParent.replaceChildren(...a.legOrder);const frontLeg=legKey&&a.limbs[legKey];if(frontLeg)frontLeg.parentNode.append(frontLeg);a.frontLeg=legKey;}root(a,x,p.y*unit,p.lean,p.sy,p.sx??1);part(a,'arm-r',p.ar,p.er,p.dr);part(a,'arm-l',p.al,p.el,p.dl);part(a,'leg-r',p.lr,0,p.frontLeg==='leg-r'?(p.legShift||0):0);part(a,'leg-l',p.ll,0,p.frontLeg==='leg-l'?(p.legShift||0):0);}
 function ground(a,lift=0,fallen=false){
   const feet=['leg-r','leg-l'].map(k=>a.limbs[k]?.getBoundingClientRect().bottom).filter(Number.isFinite);
   const bottom=fallen?a.rig.getBoundingClientRect().bottom:(feet.length?Math.max(...feet):a.rig.getBoundingClientRect().bottom);
   const floor=new DOMPoint(60,Number(a.svg.dataset.sole)||163).matrixTransform(a.svg.getScreenCTM()).y;
   const correction=floor-lift-bottom;
   const tr=a.rig.getAttribute('transform');
   a.rig.setAttribute('transform',`translate(0 ${correction/a.scale}) ${tr}`);
 }
 function ambientFrame(entry,ms,reverse=false,{scoring=false,limbMode='mixed',variant=0,stance='karate'}={}){
  if(done)return;for(const a of actors){a.actor.style.zIndex='2';if(a.face){a.face.normal.style.display='';a.face.sad.style.display='none';}}const t=ms/1000,sd=ctxFor(shadow),c=ctxFor(fx);const p=[idle(t,0,stance),idle(t+.52,1,stance)],xs=[center-gap*unit/2,center+gap*unit/2];
  const end=entry.duration;const phase=2*Math.PI*ms/end;const env=Math.sin(Math.PI*ms/end)**2;const lead=reverse?-1:1;const room=Math.max(0,Math.min(center-gap*unit/2,stage.clientWidth-center-gap*unit/2)/unit-48);const travel=Math.min(35,room);const drift=lead*travel*Math.sin(phase)*env;const close=14*env;for(let i=0;i<2;i++){const sign=actors[i].sign;const stride=Math.sin(phase*2+(i?Math.PI:0))*env;p[i]=idle(0,i,stance);xs[i]+=(drift+sign*close)*unit;p[i].y=-1.4-3*Math.abs(stride);p[i].ar+=3*stride;p[i].al-=3*stride;p[i].er+=4*stride;p[i].el-=4*stride;p[i].lr-=17*stride;p[i].ll-=17*stride;p[i].lean+=6*stride;}
  if(reduced){for(let i=0;i<2;i++){xs[i]=center+(i?1:-1)*gap*unit/2;p[i]=idle(0,i,stance);pose(actors[i],p[i],xs[i]);ground(actors[i]);}}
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
   pose(B,p[j],xs[j]);pose(A,p[i],xs[i]);
   // Measure actual limbs after their transforms; move attacker into reach smoothly.
   const limb=A.limbs[k];if(limb){const P=pt(A.elbows[k]||limb,...tip[k]);let T;
    if(def==='parry'||def==='highGuard'||def==='bodyGuard'){const bk=far?'arm-l':'arm-r',f=B.limbs[bk];T=f?pt(B.elbows[bk]||f,...tip[bk]):pt(B.rig,60,79);}
    else if(def==='check'){const lk=far?'leg-l':'leg-r';T=B.limbs[lk]?pt(B.limbs[lk],pivot[lk][0],139):pt(B.rig,60,128);}
    else if(def==='hop')T=pt(B.rig,60,158);
    else T=pt(B.rig,60,move==='low'||move==='sweep'?141:move==='body'||move==='front'||move==='side'?87:41);
    const safeGap=def==='duck'||def==='hop'||def==='leanBack'||def==='stepBack'||move==='feint'?24:15;
    const dx=(T.x-P.x)-A.sign*safeGap*unit;
    // Do not drive the attacker through the defender to compensate for short limbs.
    const minGap=['duck','hop','leanBack','stepBack'].includes(def)?100:86;const maxTravel=Math.max(0,Math.abs(xs[j]-xs[i])-minGap*unit);
    xs[i]+=A.sign*Math.min(maxTravel,Math.max(0,dx*A.sign))*q;
    pose(A,p[i],xs[i]);
    const F=pt(A.elbows[k]||limb,...tip[k]);
    // Tiny contact indicator for guard contact only; real hits use a different payoff.
    const contact=pulse(ms,at-12,at+17,at+95);
    if(contact>0&&Math.hypot(T.x-F.x,T.y-F.y)<38*unit&&(scoring||['parry','highGuard','bodyGuard','check'].includes(def))){c.save();c.globalAlpha=contact*(scoring?.95:.45);c.strokeStyle=scoring?'#ffe08a':'#d8f4ff';c.lineWidth=scoring?2.7:1.4;const r=(scoring?15:7)*unit;for(let n=0;n<5;n++){const ang=n*Math.PI*2/5;c.beginPath();c.moveTo(F.x+Math.cos(ang)*r*.35,F.y+Math.sin(ang)*r*.35);c.lineTo(F.x+Math.cos(ang)*r,F.y+Math.sin(ang)*r);c.stroke();}c.restore();}
   }
  } else {for(let i=0;i<2;i++)pose(actors[i],p[i],xs[i]);}
  // Resolve ground contact on every frame, including takeoff and landing.
  for(let i=0;i<2;i++){
    const a=actors[i];let lift=0;
    if(active){const q=pulse(ms,active.at-active.wind,active.at,active.at+active.after);
      if(i===active.i&&active.move.startsWith('jump'))lift=(active.move==='jumpKick'?31:25)*unit*q;
      if(i!==active.i&&active.def==='hop')lift=24*unit*pulse(ms,active.at-125,active.at+25,active.at+active.after);
    }
    ground(a,lift);
  }
  // Static floor projection follows horizontal foot placement, never fighter rotation/jump.
  for(let i=0;i<2;i++){const a=actors[i];sd.save();sd.globalAlpha=.45;sd.filter='blur(4px)';sd.fillStyle='#000';sd.beginPath();sd.ellipse(xs[i],a.base.y+3,32*unit,4.4*unit,0,0,Math.PI*2);sd.fill();sd.restore();}
  if(lastId!==entry.id||lastReverse!==reverse||ms<last){last=-1;lastId=entry.id;lastReverse=reverse;}
  for(const [at,move,def] of entry.beats){if(last<at-65&&ms>=at-65)onCue('whoosh');if(last<at&&ms>=at){if(scoring)onCue('hit');else if(['parry','highGuard','bodyGuard','check'].includes(def)&&move!=='feint')onCue('guard');}}last=ms;
 }
 function frame(entry,ms,reverse=false,{scoring=false,limbMode='mixed',variant=0,stance='karate'}={}){
  if(done)return;if(entry.category==='Ambient')return ambientFrame(entry,ms,reverse,{scoring:false,limbMode,variant,stance});
  const sd=ctxFor(shadow),c=ctxFor(fx),end=entry.duration,i=reverse?1:0,j=1-i,A=actors[i],B=actors[j];
  const p=actors.map((_,n)=>idle(0,n,stance)),xs=[center-gap*unit/2,center+gap*unit/2],lifts=[0,0];
  const hit=entry.category==='Successful Attacks';
  const row=entry.beats;let bi=0;
  for(let n=0;n<row.length-1;n++)if(ms>=(row[n][0]+row[n+1][0])/2)bi=n+1;
  const [at,move,def]=row[bi], prev=bi? (row[bi-1][0]+at)/2:0, next=bi<row.length-1?(at+row[bi+1][0])/2:end;
  const k=limbFor(entry,bi,limbMode,variant),arm=k.startsWith('arm'),far=k.endsWith('-l'),key=({'arm-r':'ar','arm-l':'al','leg-r':'lr','leg-l':'ll'})[k],ek=far?'el':'er',shift=far?'dl':'dr';
  // The hit is held for a few frames. Approach and release have separate curves.
  const wind=Math.min(170,(at-prev)*.72), hold=hit?Math.min(48,(next-at)*.22):22;
  const q=R(ms,Math.max(prev,at-wind),at)*(1-R(ms,at+hold,next));
  const prep=pulse(ms,prev,Math.max(prev+1,at-wind),at),react=R(ms,at-15,at+75)*(1-R(ms,Math.max(at+80,next-95),next));
  const block=R(ms,Math.max(prev,at-125),at-15)*(1-R(ms,at+hold,next));
  const easeOut=R(ms,at,at+90)*(1-R(ms,at+100,next));
  const travel=R(ms,0,Math.max(80,row[0][0]-90))*(1-R(ms,row.at(-1)[0]+hold,end));
  const isJump=move==='jumpPunch'||move==='jumpKick'||move==='spin'||move==='round', isHigh=move==='round'||move==='spin';
  const isLow=move==='low'||move==='sweep';
  const isDodge=['duck','leanBack','hop','stepBack'].includes(def);
  // Small advancing stance shared across a combo, not a return to the far edge after each punch.
  xs[i]+=A.sign*unit*(18*travel-7*prep);xs[j]-=B.sign*unit*(hit?Math.min(16,bi*5)*travel:0);
  p[i].lean+= (arm?5:-8)*q; p[i].lr-=12*q;p[i].ll+=9*q;
  // Telegraph distinct strikes before their contact phase.
  if(arm){const windup=move==='upper'?32:move==='hook'?44:move==='body'?22:18;p[i][key]+=(far?-windup:windup)*prep;p[i][ek]+= (far?-35:35)*prep;p[i].lean+=(move==='upper'?12:move==='hook'?-12:move==='body'?15:-7)*prep;p[i].sy=1-(move==='upper'?.12:move==='body'?.07:.025)*prep;}else{p[i][key]-=(move==='sweep'?16:34)*prep;p[i].frontLeg=prep>.05?k:null;p[i].lean+=8*prep;}
  if(isJump)lifts[i]=(move==='jumpKick'?34:move==='spin'?38:move==='round'?19:28)*unit*q;
  if(move==='spin'){p[i].lean+=12*prep-8*q;const spin=R(ms,prev,at-75);const cos=Math.cos(spin*Math.PI*2);p[i].sx=(cos<0?-1:1)*Math.max(.22,Math.abs(cos));}
  if(hit){
    const power=arm?11:19;
    xs[j]-=B.sign*unit*power*easeOut;
    p[j].lean+=(-12-(move==='sweep'?35:0))*react;
    p[j].ar=mix(p[j].ar,32,react);p[j].al=mix(p[j].al,-25,react);
    p[j].er=mix(p[j].er,18,react);p[j].el=mix(p[j].el,-20,react);
    p[j].lr+=12*react;p[j].ll-=16*react;
    if(move==='body'||move==='front'){p[j].lean+=27*react;p[j].sy=1-.10*react;}
    if(move==='upper')lifts[j]=22*unit*easeOut;
    if(move==='sweep'){p[j].lean=-79*react;p[j].lr=-22*react;p[j].ll=24*react;p[j].fallen=react>.55;}
  }else if(def==='duck'){p[j].sy=1-.32*block;p[j].lean+=18*block;}
  else if(def==='leanBack'){p[j].lean-=32*block;xs[j]-=B.sign*12*unit*block;}
  else if(def==='hop'){lifts[j]=34*unit*block;p[j].lr-=22*block;p[j].ll+=22*block;}
  else if(def==='stepBack'){xs[j]-=B.sign*24*unit*block;}
  const guardArm=far?'arm-l':'arm-r',gkey=far?'al':'ar',geb=far?'el':'er';
  if(!hit&&['parry','highGuard','bodyGuard','catch'].includes(def)){
    p[j].frontArm=guardArm;
    const ga=def==='bodyGuard'||def==='catch'?-55:-108,gb=def==='parry'?-40:-55;
    p[j][gkey]=mix(p[j][gkey],ga-gb,block);p[j][geb]=mix(p[j][geb],gb,block);if(far)p[j].dl=25*block;
    if(def==='catch'||def==='highGuard'){const g2=far?'ar':'al',e2=far?'er':'el';p[j][g2]=mix(p[j][g2],-32,block);p[j][e2]=mix(p[j][e2],-65,block);}
  }
  if(!hit&&def==='check'){p[j].frontLeg=far?'leg-l':'leg-r';p[j][far?'ll':'lr']=mix(p[j][far?'ll':'lr'],-69,block);}
  if(reduced){for(let n=0;n<2;n++){p[n]=idle(0,n,stance);xs[n]=center+(n?1:-1)*gap*unit/2;lifts[n]=0;}}
  const drawActor=n=>{
    const actor=actors[n];
    pose(actor,p[n],xs[n]);
    if(entry.id==='guess-a08-v1'&&n===j&&box.width<500){
      const bounds=actor.rig.getBoundingClientRect();
      const correction=Math.max(0,box.left+2-bounds.left)-Math.max(0,bounds.right-box.right+2);
      if(correction)pose(actor,p[n],xs[n]+correction);
    }
    ground(actor,lifts[n],p[n].fallen);
  };
  for(let n=0;n<2;n++)if(actors[n].face){const sad=hit&&n===j&&react>.16&&!reduced;actors[n].face.normal.style.display=sad?'none':'';actors[n].face.sad.style.display=sad?'':'none';}
  drawActor(j);drawActor(i);
  const limb=A.limbs[k],partGroup=limb?.parentNode;
  const pointF=(actor,limbKey)=>{const n=actor.limbs[limbKey];return n?pt(actor.elbows[limbKey]||n,...tip[limbKey]):null;};
  const surface=(actor,selector,frac=.5)=>{const b=(actor.rig.querySelector(selector)||actor.rig).getBoundingClientRect(),r=stage.getBoundingClientRect();return {x:(actor.sign<0?b.left+b.width*.12:b.right-b.width*.12)-r.left,y:b.top+b.height*frac-r.top};};
  let T=surface(B,(arm&&move!=='body'||isHigh)?'.head':isLow?'.leg-r':'.torso',isLow?(move==='sweep'?.43:.35):isHigh?.88:arm&&move!=='body'?(move==='upper'?.93:move==='hook'?.59:.65):.50);
  if(!hit&&['parry','highGuard','bodyGuard','catch'].includes(def))T=pointF(B,guardArm)||T;
  if(!hit&&def==='check')T=pointF(B,far?'leg-l':'leg-r')||T;
  // Dodge strikes pass through the space the defender has vacated, never track the dodge.
  if(isDodge){const base=B.base; T={x:xs[j]-A.sign*unit*15,y:base.y-unit*(def==='hop'?18:118)};if(def==='stepBack')T.x-=A.sign*18*unit;}
  let F=limb?pointF(A,k):null;
  if(!reduced&&limb&&q>.001&&partGroup){
    if(arm){
      const art=A.armArt[k]; if(art){
        const rad=Math.PI/180;const shiftValue=far?36:0;
        const sh={x:far?35+Math.min(24,shiftValue*.6):85,y:65};
        const M=partGroup.getScreenCTM(),r=stage.getBoundingClientRect();
        const local=new DOMPoint(T.x+r.left,T.y+r.top).matrixTransform(M.inverse());
        const bend=move==='hook'?-42:move==='upper'?-40:move==='body'?-19:-8;
        const length=Math.sqrt(24*24+26*26+2*24*26*Math.cos(bend*rad));
        const dy=Math.max(-length*.97,Math.min(length*.97,local.y-sh.y));
        const direction=-Math.atan2(Math.sqrt(Math.max(0,length*length-dy*dy)),dy)/rad;
        const correction=Math.atan2(26*Math.sin(bend*rad),24+26*Math.cos(bend*rad))/rad;
        p[i][key]=mix(p[i][key]+(far?18:10)*prep,direction-correction,q);p[i][ek]=mix(p[i][ek],bend,q);p[i][shift]=shiftValue*q;p[i].frontArm=k;
      }
    }else{
      const M=partGroup.getScreenCTM(),r=stage.getBoundingClientRect(),local=new DOMPoint(T.x+r.left,T.y+r.top).matrixTransform(M.inverse());
      const length=tip[k][1]-pivot[k][1],dy=Math.max(-length*.96,Math.min(length*.95,local.y-pivot[k][1]));
      const angle=-Math.acos(dy/length)*180/Math.PI;
      p[i][key]=mix(p[i][key],angle,q);p[i].frontLeg=k;p[i].legShift=far?(isHigh?21:17)*q:0;
      p[i][far?'lr':'ll']+=8*q;
    }
    drawActor(i);F=pointF(A,k);
    if(!arm&&q>.72){for(let n=0;n<2;n++){const ang=p[i][key]*Math.PI/180,dy=(F.y-T.y)/A.scale;const slope=Math.max(12,Math.abs(47*Math.sin(ang)));p[i][key]=Math.max(-163,Math.min(-22,p[i][key]-dy/slope*180/Math.PI*.75*q));drawActor(i);F=pointF(A,k);}}
    // Place the striking surface at the real contact boundary. Never drag a detached limb.
    const forwardError=(T.x-F.x)*A.sign;
    const desired=hit?3:7;const dx=(forwardError-desired*unit)*q;
    const remaining=Math.abs(xs[j]-xs[i])-(arm?(move==='hook'?56:65):isHigh?51:61)*unit;
    xs[i]+=A.sign*Math.max(-25*unit,Math.min(Math.max(0,remaining),dx));
    drawActor(i);F=pointF(A,k);
  }
  // The attacker is foregrounded during active strikes; both shadows stay on the floor.
  A.actor.style.zIndex=q>.05?'3':'2';B.actor.style.zIndex='2';
  for(let n=0;n<2;n++){sd.save();sd.globalAlpha=.36;sd.filter='blur(4px)';sd.fillStyle='#000';sd.beginPath();sd.ellipse(xs[n],actors[n].base.y+3,31*unit,4.4*unit,0,0,Math.PI*2);sd.fill();sd.restore();}
  // Compact directionally aligned impact bursts, not full-screen fireworks.
  const age=ms-at,fxAlpha=1-C(age/180),impact=age>=0&&age<180;
  if(!reduced&&F&&q>.3&&ms<at&&ms>at-90){c.save();c.globalAlpha=.42*q;c.strokeStyle=hit?'#fff0b0':'#c6e8ff';c.lineCap='round';c.lineWidth=arm?2:3;for(let z=0;z<3;z++){c.beginPath();c.moveTo(F.x-A.sign*(15+z*7)*unit,F.y+(z-1)*7*unit);c.lineTo(F.x-A.sign*(4+z*4)*unit,F.y+(z-1)*7*unit);c.stroke();}c.restore();}
  if(impact&&!isDodge){const x=age<hold&&F?(T.x+F.x)/2:T.x,y=age<hold&&F?(T.y+F.y)/2:T.y;const color=hit?'#ffc447':'#8cdbff',r=(hit?(arm?14:20):12)*unit*(.7+age/180*.8);
    c.save();c.globalAlpha=fxAlpha;c.translate(x,y);c.fillStyle=color;c.strokeStyle=hit?'#fff5dc':'#f1fcff';c.lineWidth=1.5; c.beginPath();for(let z=0;z<16;z++){const angle=z*Math.PI/8,rr=r*(z%2?.38:1);const xx=Math.cos(angle)*rr,yy=Math.sin(angle)*rr;z?c.lineTo(xx,yy):c.moveTo(xx,yy);}c.closePath();c.fill();c.stroke();c.beginPath();c.arc(0,0,r*.34,0,Math.PI*2);c.fillStyle='#fff8de';c.fill();
    for(let z=0;z<6;z++){const angle=(z-2.5)*.43,dist=r*(1+age/160);c.strokeStyle=color;c.beginPath();c.moveTo(A.sign*Math.cos(angle)*dist,Math.sin(angle)*dist);c.lineTo(A.sign*Math.cos(angle)*(dist+8*unit),Math.sin(angle)*(dist+8*unit));c.stroke();}c.restore();
  }
  if(impact&&isDodge&&!reduced){c.save();c.globalAlpha=.65*fxAlpha;c.fillStyle='#d6edff';c.font=`bold ${Math.max(10,11*unit)}px system-ui`;c.textAlign='center';c.fillText('MISS',T.x,T.y-20*unit);c.restore();}
  if(lastId!==entry.id||lastReverse!==reverse||ms<last){last=-1;lastId=entry.id;lastReverse=reverse;}
  for(const [at,m,d] of row){if(last<at-70&&ms>=at-70)onCue(m.startsWith('jump')?'jump':'whoosh');if(last<at&&ms>=at)onCue(hit?(m==='sweep'?'sweep':m==='upper'?'heavy':attacks[m][0].startsWith('leg')?'kick':'hit'):['duck','leanBack','hop','stepBack'].includes(d)?'miss':'guard');}last=ms;
  // Diagnostic coordinates are used by review tests, never by scoring.
  debug={id:entry.id,ms,contactAt:at,limb:k,hit,point:F,target:T,unit,positions:xs.slice(),lifts:lifts.slice()};
 }
 function cleanup(){if(done)return;done=true;for(const [n,[tr,st]] of saved){tr===null?n.removeAttribute('transform'):n.setAttribute('transform',tr);st===null?n.removeAttribute('style'):n.setAttribute('style',st);}for(const [n,children] of added)n.replaceChildren(...children);for(const [n,children] of reordered)n.replaceChildren(...children);shadow.remove();fx.remove();[left,right].forEach((a,i)=>{a.className=oldClass[i];a.style.removeProperty('z-index');});}
 return {frame,cleanup,actors,get debug(){return debug}};
}


export { catalogue, ambientCatalogue, createSparring, limbFor, shuffleBag };
