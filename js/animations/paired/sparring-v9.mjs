// Fidelity export from the owner-approved Sparring V9 review build.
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
function createSparring(stage,left,right,{reduced=false,onCue=()=>{}}={}){
 const added=[], reordered=[];const saved=new Map(); const save=n=>{if(n&&!saved.has(n))saved.set(n,[n.getAttribute('transform'),n.getAttribute('style')]);};
 const box=stage.getBoundingClientRect();
 const pt=(node,x,y)=>{const p=new DOMPoint(x,y).matrixTransform(node.getScreenCTM());const live=stage.getBoundingClientRect();return {x:p.x-live.left,y:p.y-live.top};};
 const make=(actor,sign)=>{const svg=actor.querySelector('svg'),rig=svg?.querySelector('.stage-character');if(!rig)throw Error('Real fighter SVG rig required');const limbs={};for(const key of ['arm-r','arm-l','leg-r','leg-l']){const n=rig.querySelector('.'+key);if(n){save(n);limbs[key]=n;}}save(rig);const elbows={},armArt={};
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
 const head=rig.querySelector('.head');if(head){const parent=head.parentNode;reordered.push([parent,Array.from(parent.childNodes)]);for(const key of ['arm-l','arm-r'])if(limbs[key]?.parentNode===parent)parent.append(limbs[key]);}const legParent=limbs['leg-l']?.parentNode||limbs['leg-r']?.parentNode;const legOrder=legParent?Array.from(legParent.childNodes):null;if(legParent)reordered.push([legParent,legOrder]);const base=pt(svg,60,Number(svg.dataset.sole)||163),scale=Math.abs(pt(svg,60,63).y-base.y)/100;return {actor,svg,rig,limbs,elbows,armArt,sign,base,scale,legParent,legOrder,frontLeg:null};};
 const actors=[make(left,1),make(right,-1)],center=(actors[0].base.x+actors[1].base.x)/2,unit=Math.min(...actors.map(a=>a.scale)),gap=Math.min(Math.abs(actors[1].base.x-actors[0].base.x)/unit,146);
 const shadow=document.createElement('canvas'),fx=document.createElement('canvas');for(const [cv,z] of [[shadow,1],[fx,4]]){cv.dataset.sparLayer='';Object.assign(cv.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:z});stage.append(cv);}
 const oldClass=[left.className,right.className];left.classList.add('spar-shadowless');right.classList.add('spar-shadowless');let done=false,last=-1,lastId='',lastReverse=false;
 const ctxFor=cv=>{const d=Math.min(2,devicePixelRatio||1),w=Math.round(stage.clientWidth*d),h=Math.round(stage.clientHeight*d);if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;}const c=cv.getContext('2d');c.setTransform(d,0,0,d,0,0);c.clearRect(0,0,stage.clientWidth,stage.clientHeight);return c;};
 const pivot={'arm-r':[90,66],'arm-l':[30,66],'leg-r':[72.5,107],'leg-l':[47.5,107]};
 const tip={'arm-r':[98.5,110],'arm-l':[21.5,110],'leg-r':[72.5,154],'leg-l':[47.5,154]};
 function part(a,k,angle,bend=0,shift=0){
   const n=a.limbs[k];if(!n)return;
   const art=a.armArt[k];
   if(!art){const [x,y]=pivot[k];n.setAttribute('transform',`rotate(${angle} ${x} ${y})`);return;}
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
 function root(a,x,y,lean=0,sy=1){const dx=(x-a.base.x)*a.sign/a.scale,dy=y/a.scale;a.rig.setAttribute('transform',`translate(${dx} ${dy}) translate(60 163) rotate(${lean}) scale(1 ${sy}) translate(-60 -163)`);}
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
 function pose(a,p,x){const rear=a.limbs['arm-r'],near=a.limbs['arm-l'],torso=a.rig.querySelector('.torso'),head=a.rig.querySelector('.head');if(rear&&near&&torso&&head){const parent=torso.parentNode;parent.insertBefore(rear,torso);parent.insertBefore(near,head);if(p.frontArm==='arm-r')parent.insertBefore(rear,head);}const legKey=p.frontLeg||null;if(a.frontLeg!==legKey){if(a.legParent&&a.legOrder)a.legParent.replaceChildren(...a.legOrder);const frontLeg=legKey&&a.limbs[legKey];if(frontLeg)frontLeg.parentNode.append(frontLeg);a.frontLeg=legKey;}root(a,x,p.y*unit,p.lean,p.sy);part(a,'arm-r',p.ar,p.er,p.dr);part(a,'arm-l',p.al,p.el,p.dl);part(a,'leg-r',p.lr);part(a,'leg-l',p.ll);}
 function ground(a,lift=0){
   const feet=['leg-r','leg-l'].map(k=>a.limbs[k]?.getBoundingClientRect().bottom).filter(Number.isFinite);
   const bottom=(feet.length?Math.max(...feet):a.rig.getBoundingClientRect().bottom);
   const floor=new DOMPoint(60,Number(a.svg.dataset.sole)||163).matrixTransform(a.svg.getScreenCTM()).y;
   const correction=floor-lift-bottom;
   const tr=a.rig.getAttribute('transform');
   a.rig.setAttribute('transform',`translate(0 ${correction/a.scale}) ${tr}`);
 }
 function frame(entry,ms,reverse=false,{scoring=false,limbMode='mixed',variant=0,stance='karate'}={}){
  if(done)return;const t=ms/1000,sd=ctxFor(shadow),c=ctxFor(fx);const p=[idle(t,0,stance),idle(t+.52,1,stance)],xs=[center-gap*unit/2,center+gap*unit/2];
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
 function cleanup(){if(done)return;done=true;for(const [n,[tr,st]] of saved){tr===null?n.removeAttribute('transform'):n.setAttribute('transform',tr);st===null?n.removeAttribute('style'):n.setAttribute('style',st);}for(const [n,children] of added)n.replaceChildren(...children);for(const [n,children] of reordered)n.replaceChildren(...children);shadow.remove();fx.remove();[left,right].forEach((a,i)=>a.className=oldClass[i]);}
 return {frame,cleanup,actors};
}

export { catalogue, createSparring, limbFor, shuffleBag };
