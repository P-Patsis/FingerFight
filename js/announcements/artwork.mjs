import {glyphSets} from "./glyphs.mjs";
import {styles,palette} from "./registry.mjs";
const NS='http://www.w3.org/2000/svg';const svg=(tag,attrs)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs||{}))n.setAttribute(k,v);return n};
function textLines(d){if(d.lines)return d.lines;if(d.text.length<=15)return [d.text];const w=d.text.split(' ');let best=[d.text];let cost=999;for(let i=1;i<w.length;i++){const a=w.slice(0,i).join(' '),b=w.slice(i).join(' '),c=Math.max(a.length,b.length)+Math.abs(a.length-b.length)*.2;if(c<cost){cost=c;best=[a,b]}}return best;}
function pathLine(parent,text,set,cx,baseline,cap,maxWidth,id){const {glyphs,cap:fc}=glyphSets[set];let adv=0;const track=fc*.045;const g=svg('g',{id});for(const c of text){const glyph=glyphs[c]||glyphs[' '];if(glyph[0])g.append(svg('path',{d:glyph[0],transform:`translate(${adv} 0)`}));adv+=glyph[1]+track;}adv-=track;const sx=Math.min(cap/fc,maxWidth/adv),sy=cap/fc;g.setAttribute('transform',`translate(${cx-adv*sx/2} ${baseline}) scale(${sx} ${-sy})`);parent.append(g);return g;}
function vectorRoot(){return svg('svg',{viewBox:'0 0 900 420','aria-hidden':'true',preserveAspectRatio:'xMidYMid meet'});}
function path(parent,d,fill,stroke='none',sw=0){parent.append(svg('path',{d,fill,stroke,'stroke-width':sw,'stroke-linejoin':'round','stroke-linecap':'round'}));}
function rect(parent,x,y,w,h,fill){parent.append(svg('rect',{x,y,width:w,height:h,fill}));}
function ell(parent,cx,cy,rx,ry,fill,stroke='none',sw=0){parent.append(svg('ellipse',{cx,cy,rx,ry,fill,stroke,'stroke-width':sw}));}
let uid=0;const grad=(id,stops,x2='0%',y2='100%')=>`<linearGradient id="${id}" x1="0%" y1="0%" x2="${x2}" y2="${y2}">${stops.map(([o,c])=>`<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
export function artwork(d,f){const num=++uid,k='ff'+num,cols=palette[d.tone], [hi,mid,low]=cols;const wrap=document.createElement('div');wrap.className='cardfx'+((['hit','blocked','draw'].includes(d.id)||['Finger Guess attacks','Defensive moves','Signature attacks'].includes(d.group))?' compact':'');wrap.setAttribute('aria-label',d.text);const back=vectorRoot(),front=vectorRoot(),spark=vectorRoot(),pulse=vectorRoot(),arc=vectorRoot();pulse.dataset.fx='pulse';spark.dataset.fx='spark';arc.dataset.fx='arc';front.dataset.fx="text";back.dataset.fx="back";wrap.append(back,pulse,spark,arc,front);const lines=[];const theme=styles[f].id;
const bgdef=svg('defs');bgdef.innerHTML=`<radialGradient id="${k}rad"><stop stop-color="${mid}" stop-opacity=".44"/><stop offset=".65" stop-color="${low}" stop-opacity=".21"/><stop offset="1" stop-color="${low}" stop-opacity="0"/></radialGradient>${grad(k+'bar',[[0,'#0a101b'],[.48,'#263344'],[1,'#0a101b']],'100%','0%')}`;back.append(bgdef);ell(back,450,210,440,180,`url(#${k}rad)`);
const pdefs=svg('defs');pdefs.innerHTML=`<radialGradient id="${k}pulse"><stop stop-color="${hi}" stop-opacity=".75"/><stop offset=".42" stop-color="${mid}" stop-opacity=".28"/><stop offset="1" stop-color="${low}" stop-opacity="0"/></radialGradient>`;pulse.append(pdefs);const arcDefs=svg('defs');arcDefs.innerHTML=`${grad(k+'bolt',[[0,'#ffffff'],[.4,hi],[1,mid]])}${grad(k+'arc2',[[0,'#ffffff'],[.55,mid],[1,low]],'0%','100%')}`;arc.append(arcDefs);
// Open impact compositions: no opaque plaque behind lettering.
const major=['fight','ko','final','light','win','lose'].includes(d.tone), round=d.tone==='round';
const rays=major?18:10;
for(let i=0;i<rays;i++){const angle=(i/rays)*Math.PI*2+.13, x=Math.cos(angle),y=Math.sin(angle),r=major?1:.85;const px=450+x*420*r,py=210+y*195*r;const ix=450+x*235,iy=210+y*94;path(back,`M${px} ${py} L${ix} ${iy} L${px-y*9} ${py+x*9}Z`,i%3===0?hi:mid);}
// animated pulse layer: shock rings, energy bands and travelling glows.
for(let i=0;i<3;i++){ell(pulse,450,210,220+i*74,70+i*28,'none',i===1?mid:hi,6-i);}
for(let i=0;i<3;i++){ell(pulse,450,210,96+i*52,42+i*18,`url(#${k}pulse)`);}
// Each wave has its own phase and shape, with fixed endpoints and bounded displacement.
for(let i=0;i<4;i++){const y=90+i*78;
 const wave=v=>{const w=Math.sin(v+i*1.7),z=Math.cos(v+i*.9);return `M-40 ${y+14} C 110 ${y-10+18*w}, 220 ${y+28-23*z}, 348 ${y+8+12*w} S 610 ${y-5-20*w}, 940 ${y+12}`;};
 const el=svg('path',{d:wave(0),fill:'none',stroke:i%2?hi:mid,'stroke-width':6-i,'stroke-linecap':'round','data-fx-line':'wave'});pulse.append(el);lines.push({el,shape:wave,phase:i*1.37,morph:i%2===0});
}
if(f===0){
 for(let i=0;i<5;i++){let y=145+i*32;path(back,`M15 ${y+35} L${270+i*17} ${y} L${180+i*18} ${y+19}Z`,i%2?mid:hi);path(back,`M885 ${420-y-35} L${630-i*17} ${420-y} L${720-i*18} ${420-y-19}Z`,i%2?mid:hi);}
 ell(spark,450,210,385,151,'none',hi,4);ell(spark,450,210,410,170,'none',mid,2);
 for(let i=0;i<4;i++){path(arc,`M${60+i*72} ${345-i*22} L${230+i*66} ${214-i*12} L${165+i*64} ${314-i*6} Z`,i%2?hi:mid);}
}else if(f===1){
 // Eight individual bolts replace the rigid upper/lower and side zigzags.
 ell(spark,450,210,380,155,'none',hi,5);ell(spark,450,210,420,185,'none',mid,2);
 const anchors=[[22,96,250,128],[28,300,244,248],[878,98,650,138],[872,300,656,252],[145,35,240,133],[755,35,660,133],[145,385,240,286],[755,385,660,286]];
 for(let i=0;i<anchors.length;i++){
  const [x,y,ex,ey]=anchors[i],dx=ex-x,dy=ey-y,len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len;
  const bolt=v=>{let out=`M${x} ${y}`;for(let j=1;j<7;j++){const t=j/7,offset=(j%2?1:-1)*(12+8*Math.sin(v+i*1.4+j*.85));out+=` L${(x+dx*t+nx*offset).toFixed(2)} ${(y+dy*t+ny*offset).toFixed(2)}`;}return out+` L${ex} ${ey}`;};
  const el=svg('path',{d:bolt(0),fill:'none',stroke:`url(#${k}${i%2?'arc2':'bolt'})`,'stroke-width':i<4?6:4,'stroke-linecap':'round','stroke-linejoin':'round','data-fx-line':'bolt'});arc.append(el);lines.push({el,shape:bolt,phase:i*1.81,morph:i%2===0});
 }
}else{
 for(let i=0;i<7;i++){let y=80+i*43;path(back,`M0 ${y+75} L${300+i*18} ${y-45} L${160+i*14} ${y+36}Z`,i%3?mid:hi);path(back,`M900 ${345-y} L${600-i*18} ${465-y} L${740-i*14} ${384-y}Z`,i%3?mid:hi);}
 path(spark,'M15 330 L840 65 885 75 45 350Z',hi);path(spark,'M90 350 L875 100 810 140 120 365Z',mid);
 for(let i=0;i<5;i++){path(arc,`M${40+i*34} ${300-i*24} L${180+i*96} ${120+i*6} L${210+i*96} ${136+i*6} L${72+i*34} ${320-i*24} Z`,i%2?hi:mid);}
}
if(major){for(let i=0;i<12;i++){let ang=i*2.399, x=450+Math.cos(ang)*(310+i%3*38),y=210+Math.sin(ang)*(120+i%3*20);path(spark,`M${x} ${y-9}l4 7 10 2-10 3-4 8-3-8-10-3 10-2Z`,i%2?hi:mid);}}
for(let i=0;i<10;i++){const ang=i*Math.PI/5+.18,inner=250+(i%2)*18,outer=335+(i%3)*24,x1=450+Math.cos(ang)*inner,y1=210+Math.sin(ang)*inner,x2=450+Math.cos(ang)*outer,y2=210+Math.sin(ang)*outer;path(arc,`M${x1} ${y1} L${x2} ${y2}`,'none',i%2?hi:mid,4+(i%3));}
if(['rock','paper','scissors','shoot'].includes(d.id)){
 const emblem=svg('g',{transform:'translate(450 71) scale(.74)'});back.append(emblem);ell(emblem,0,0,50,42,'#101722',mid,4);
 const marks={rock:'M-24 22 L-31 -3 Q-32 -12 -24 -16 L-22 -24 Q-15 -32 -8 -24 Q0 -33 8 -24 Q18 -30 24 -19 L29 -3 Q32 9 24 22 L12 31 L-13 31Z',paper:'M-14 31 L-33 7 Q-38 -2 -31 -6 Q-25 -9 -18 0 L-16 -28 Q-14 -36 -7 -30 L-3 -10 L0 -34 Q2 -40 8 -34 L11 -11 L16 -28 Q22 -33 25 -27 L23 -8 L29 -17 Q36 -20 36 -10 L32 11 Q28 23 16 31Z',scissors:'M-18 30 L-28 10 Q-32 0 -24 -4 L-18 -6 L-22 -29 Q-21 -37 -14 -34 L0 -9 L15 -35 Q22 -40 26 -33 L20 -3 Q34 4 27 17 L15 31Z',shoot:'M0 -32 L8 -10 32 -16 18 3 36 18 11 17 0 34 -9 14 -35 20 -19 0 -31 -16 -8 -10Z'};path(emblem,marks[d.id],hi,'#151a23',3);if(d.id==='rock')path(emblem,'M-17 -10l3 13 M-4 -13l3 14 M9 -12l3 14 M-18 8l24 -2','none',low,2.5);if(d.id==='paper')path(emblem,'M-11 4l15 -6 13 8 M-6 11l13 -3','none',low,2.5);if(d.id==='scissors')path(emblem,'M-19 6l22 -3 8 9 M-12 15l12 -2','none',low,2.5);
}
const df=svg('defs');const lns=textLines(d),isRound=/^round\d+$/.test(d.id),long=lns.length>1;
let face=f===0?[[0,'#fffef4'],[.22,hi],[.46,'#fffcf4'],[.49,mid],[.72,mid],[1,low]]:f===1?[[0,'#ffffff'],[.36,hi],[.52,'#ffffff'],[.54,mid],[1,mid]]:[[0,'#fffef4'],[.55,'#fffef4'],[1,hi]];
df.innerHTML=grad(k+'face',face);front.append(df);const textdefs=svg('g');textdefs.setAttribute('aria-hidden','true');df.append(textdefs);
const cap=long?113: d.text.length<=6?205: d.text.length<=10?170:130;
for(let i=0;i<lns.length;i++){const roundCap=isRound?(i===0?82:176):cap;const baseline=isRound?(i===0?130:342):long?171+i*151:210+cap/2;pathLine(textdefs,lns[i],f,450,baseline,roundCap, f===2?775:760,k+'line'+i);}
const use=(id,fill,stroke,sw,dx,dy)=>{const u=svg('use',{href:'#'+id,fill,stroke,'stroke-width':sw,'stroke-linejoin':'round','paint-order':'stroke fill',transform:`translate(${dx} ${dy})`});return u};
for(let i=0;i<lns.length;i++){const id=k+'line'+i;const c=isRound?(i===0?82:176):cap;const width=Math.min(c/glyphSets[f].cap,760/(lns[i].length*glyphSets[f].cap*.72));const sw=1/Math.max(.03,width);const layers= f===0?[[ '#11151b','#10131a',12,4,13],[low,'#16171b',10,5,15],[mid,'#1b2028',4,0,4],[`url(#${k}face)`,'#161a22',3.5,0,0]]:f===1?[[ '#102348','#070b17',11,0,9],[low,mid,6,0,4],[`url(#${k}face)`,'#101928',3,0,0]]:[['#07080b','#07080b',14,7,10],[mid,'#090a0d',10,6,10],[`url(#${k}face)`,'#11141a',3.5,0,0]];const row=svg("g",{"data-text-row":i});for(const [fill,stroke,n,x,y] of layers)row.append(use(id,fill,stroke,n*sw,x,y));front.append(row);}
if(['win','final','ko','fight','light'].includes(d.tone)){for(let i=0;i<6;i++){const x=i<3?82+i*45:818-(i-3)*45,y=i%2?280:140;path(spark,`M${x} ${y-8}l3 6 8 2-8 2-3 6-2-6-8-2 8-2Z`,i%2?mid:hi);}}
return {wrap,back,front,spark,pulse,arc,lines};}
const E='cubic-bezier(.16,.78,.22,1)', OUT='cubic-bezier(.55,.06,.85,.36)';
export function keys(f,layer,a,h,o,reduced,d){const total=a+h+o,p=a/total,q=(a+h)/total;const hold={transform:'translate(0,0) scale(1)',opacity:1};const k=(transform,opacity,offset,easing='linear')=>({transform,opacity,offset,easing});if(reduced)return [k(hold.transform,0,0),k(hold.transform,1,p),k(hold.transform,1,q),k(hold.transform,0,1)];
const tone=d.tone, major=['fight','ko','final','light','win','lose'].includes(tone), round=tone==='round';
if(layer===2)return [k('scale(.3)',0,0),k('scale(.75)',0,p*.22),k('scale(.95)',.95,p*.48),k('scale(1.12)',1,p*.66),k('scale(1.03)',.9,p*.82),k('scale(.98)',.9,p),k('scale(1.02)',.95,p+(q-p)*.12),k('scale(.99)',.9,p+(q-p)*.26),k('scale(1.01)',.95,p+(q-p)*.42),k('scale(1)',.9,q),k('scale(1.32)',0,1)];
if(layer===0)return [k(f===2?'translateX(-42%) skewX(-20deg)':'scale(.25)',0,0,E),k('scale(1.10)',1,p*.55,E),k('scale(1)',.76,p),k('translate(0,0) scale(1.02)',.62,p+(q-p)*.5),k('scale(1.04)',.52,q,OUT),k(f===2?'translateX(45%) skewX(-20deg)':'scale(1.35,.15)',0,1)];
if(layer===3)return [k('scale(.35)',0,0),k('scale(.55)',0,p*.16),k('scale(.88)',.7,p*.35),k('scale(1.02)',.95,p*.54),k('scale(1.08)',.78,p*.7),k('scale(1)',.68,p),k('scale(1.06)',.84,p+(q-p)*.18),k('scale(.98)',.6,p+(q-p)*.34),k('scale(1.03)',.8,p+(q-p)*.52),k('scale(1.16)',0,q+(1-q)*.12),k('scale(1.22)',0,1)];
if(layer===4)return [k(f===1?'translateX(-26%) scale(.7)':'translateX(-18%) scale(.82)',0,0,E),k(f===1?'translateX(5%) scale(1.03)':'translateX(0%) scale(1)',.95,p*.45,E),k('translateX(0%) scale(1)',.78,p),k('translateX(1.5%) scale(1.01)',.92,p+(q-p)*.1),k('translateX(-1%) scale(.99)',.74,p+(q-p)*.22),k('translateX(1%) scale(1.01)',.9,p+(q-p)*.34),k('translateX(-.5%) scale(1)',.72,p+(q-p)*.48),k('translateX(0%) scale(1)',.85,q),k(f===1?'translateX(28%) scale(1.12)':'translateX(20%) scale(1.1)',0,1,OUT)];
let start=round?'translateY(-48%) scale(.7)':tone==='win'?'translateY(38%) scale(.65)':tone==='lose'?'translateY(-35%) rotate(-9deg)':f===0?'scale(2.1)':f===1?'translateX(-65%) scale(.7)':'translate(65%,-25%) skewX(-24deg)';
let exit=tone==='ko'?'scale(1.65) rotate(-7deg)':f===0?'scale(1.4,.12)':f===1?'translateX(75%) scale(.8)':'translate(-65%,25%) skewX(-20deg)';
return [k(start,0,0,E),k('scale(1.15) rotate(-2deg)',1,p*.46,E),k('translate(1.4%,-1.1%) scale(.97) rotate(1deg)',1,p*.62),k('translate(-.9%,.7%) scale(1.03) rotate(-.6deg)',1,p*.76),k('translate(.6%,-.4%) scale(.995) rotate(.35deg)',1,p*.88),k(hold.transform,1,p),k('translate(1.15%,-.3%) scale(1.01)',1,p+(q-p)*.10),k('translate(-1.25%,.5%) scale(.99)',1,p+(q-p)*.22),k('translate(.9%,-.35%) scale(1.012)',1,p+(q-p)*.34),k('translate(-.55%,.2%) scale(.998)',1,p+(q-p)*.46),k('translate(.25%,-.15%) scale(1.005)',1,p+(q-p)*.60),k(hold.transform,1,q,OUT),k(exit,0,1)];}
export function lineKeys(line,a,h,o){
 const total=a+h+o,p=a/total,q=(a+h)/total,steps=Math.max(5,Math.min(14,Math.ceil(h/105)));
 const hasMorph=line.morph&&typeof CSS!=="undefined"&&CSS.supports("d",'path("M0 0 L1 1")');
 const out=[];const frame=(offset,v,opacity)=>{const x={offset,opacity,transform:`translate(${(Math.sin(v)*3).toFixed(2)}px,${(Math.cos(v*1.32)*3).toFixed(2)}px) rotate(${(Math.sin(v*.8)*1.6).toFixed(2)}deg)`,easing:'linear'};if(hasMorph)x.d=`path("${line.shape(v)}")`;return x;};
 out.push(frame(0,line.phase,.25),frame(p*.65,line.phase+1,.88));
 for(let j=0;j<=steps;j++){const v=line.phase+j*1.9;out.push(frame(p+(q-p)*j/steps,v,.68+.24*Math.sin(v*.83)));}
 out.push(frame(1,line.phase+(steps+1)*1.9,.1));return out;
}
