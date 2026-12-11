import {createAnimation} from './revision4-visuals.mjs';
const NS='http://www.w3.org/2000/svg';
const el=(tag,attrs={})=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;};
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),ramp=(t,a,b)=>smooth((t-a)/(b-a)),mix=(a,b,q)=>a+(b-a)*q,TAU=Math.PI*2;
// Original V2 choreography, guitar, wig and effects. Only the inner hand's layer changes.
export function createRockStarV3(stage,winner,loser,entry,opts={}){
 const inner=createAnimation(stage,winner,loser,entry,opts),rig=winner.querySelector('.stage-character');
 const hand=rig.querySelector('.arm-r .fist');
 const layer=el('svg',{'data-ff-guitar-hand':'',width:'100%',height:'100%','aria-hidden':'true'});
 Object.assign(layer.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:'5',overflow:'visible'});
 const g=el('g');let art=null;if(hand){art=hand.cloneNode(true);art.removeAttribute('transform');art.removeAttribute('style');art.removeAttribute('id');art.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));g.append(art);}layer.append(g);stage.append(layer);
 function frame(ms){inner.frame(ms);const t=ms/1000,q=ramp(t,.35,.7)*(1-ramp(t,3.2,3.65));const m=hand?.getScreenCTM(),s=stage.getBoundingClientRect();layer.setAttribute('viewBox',`0 0 ${stage.clientWidth} ${stage.clientHeight}`);g.setAttribute('opacity',String(q));if(m)g.setAttribute('transform',`matrix(${m.a} ${m.b} ${m.c} ${m.d} ${m.e-s.left} ${m.f-s.top})`);}
 return {frame,cleanup(){layer.remove();inner.cleanup();}};
}
// Two opposed jaws, separate pivots, blade tips converge at the belt only on the snap.
// No overlapping X covering the head. Front and rear blades use separate layers.
export function createSnipTrapV3(stage,winner,loser,entry,{reduced=false}={}){
 const ws=winner.querySelector('svg'),ls=loser.querySelector('svg'),wr=ws.querySelector('.stage-character'),lr=ls.querySelector('.stage-character');
 const saved=[winner,loser,wr,lr,wr.querySelector('.arm-r')].filter(Boolean).map(n=>[n,n.getAttribute('style')]);
 const back=document.createElement('canvas'),front=document.createElement('canvas');back.className='ff-trap-rear';front.className='fx-layer';
 Object.assign(back.style,{position:'absolute',inset:0,pointerEvents:'none',zIndex:1});stage.append(back,front);
 const c=front.getContext('2d'),b=back.getContext('2d');const s=stage.getBoundingClientRect();
 const pt=(svg,x,y)=>{const p=new DOMPoint(x,y).matrixTransform(svg.getScreenCTM());return [p.x-s.left,p.y-s.top]};const A=pt(ws,60,163),B=pt(ls,60,163),u=Math.abs(pt(ls,60,63)[1]-B[1])/100||1,dir=Math.sign(B[0]-A[0]);
 const bounds=lr.getBBox(),body=lr.querySelector('.torso')?.getBBox()||bounds,center=pt(ls,body.x+body.width/2,body.y+body.height*.80),half=Math.max(32,Math.min(52,bounds.width*.43));
 let done=false;const R=x=>reduced?0:x;
 function setup(cv,ctx){const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);cv.style.width=w+'px';cv.style.height=h+'px';}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);ctx.translate(center[0],center[1]);ctx.scale(u,u);}
 function poly(ctx,p,fill,stroke,width=1.6){ctx.beginPath();p.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
 function line(ctx,x,y,X,Y,col,w=2){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.stroke();}
 function blade(ctx,x,y,side,angle,len,alpha){ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(side,1);ctx.rotate(angle*side);const f=len/69;ctx.scale(f,f);poly(ctx,[[-14,-5],[53,-6],[69,0],[51,7],[-14,6]],'#b8d2e2','#243746',2);poly(ctx,[[0,-5],[53,-6],[69,0],[0,0]],'#f8fdff');line(ctx,4,5,51,5,'#728996',1.3);poly(ctx,[[-25,-7],[-9,-7],[-9,7],[-25,7]],'#b43d53','#5e2334',2);ctx.beginPath();ctx.ellipse(-35,0,16,12,0,0,TAU);ctx.strokeStyle='#4b2637';ctx.lineWidth=10;ctx.stroke();ctx.strokeStyle='#e45c6d';ctx.lineWidth=6;ctx.stroke();ctx.restore();}
 function pivot(x,alpha){c.save();c.globalAlpha=alpha;c.beginPath();c.arc(x,0,5,0,TAU);c.fillStyle='#f3c66b';c.fill();c.strokeStyle='#3f4c56';c.lineWidth=2;c.stroke();c.restore();}
 function frame(ms){if(done)return;const t=ms/1000;setup(back,b);setup(front,c);const cast=ramp(t,.05,.55)*(1-ramp(t,.8,1.2)),arrive=ramp(t,.55,1.08),close=ramp(t,1.55,1.94),a=arrive*(1-ramp(t,1.96,2.13)),pop=Math.sin(Math.PI*clamp((t-1.92)/.38));const arm=wr.querySelector('.arm-r');if(arm){arm.style.transformBox='fill-box';arm.style.transformOrigin='50% 9%';arm.style.transform=`rotate(${R(-100*cast)}deg)`;}
 // Adapt the jaws to the real rig width; tip-to-tip gap stays positive until impact.
 const reach=half+28,dist=reach+mix(44,4,arrive)-4*close,open=mix(.93,.025,close);
 if(a>.001){for(const side of [1,-1]){const x=-side*dist;blade(b,x,0,side,-open,reach,a);blade(c,x,0,side,open,reach,a);pivot(x,a);}c.save();c.globalAlpha=a*.55;c.strokeStyle='#f8d375';c.lineWidth=2.4;c.beginPath();c.ellipse(0,(B[1]-center[1])/u,half+8,8,0,0,TAU);c.stroke();c.restore();}
 const daze=ramp(t,2.1,2.35)*(1-ramp(t,2.85,3.3));loser.style.transform=`translate(${R(dir*9*pop*u)}px,${R(-20*pop*u)}px) rotate(${R(dir*(14*pop+6*Math.sin(t*15)*daze))}deg)`;lr.style.opacity=String(1-.8*Math.sin(Math.PI*clamp((t-1.91)/.21)));
 const age=(t-1.94)/.85;if(age>0&&age<1){const n=reduced?10:85;for(let i=0;i<n;i++){const ang=i*2.399963,vel=130*(.25+(i*37%100)/100);c.save();c.globalAlpha=(1-age)*.95;c.translate(Math.cos(ang)*vel*age,Math.sin(ang)*vel*age-35*age+75*age*age);c.rotate(ang+age*7);c.fillStyle=['#fff4d4','#ef7e9f','#83d9e9','#f8ce5e'][i%4];c.fillRect(-3,-2,6+i%4,5);c.restore();}if(age<.27){c.save();c.globalAlpha=(1-age/.27)*.8;const g=c.createRadialGradient(0,0,0,0,0,46);g.addColorStop(0,'#fff9d6');g.addColorStop(1,'#fff9d600');c.fillStyle=g;c.fillRect(-46,-46,92,92);c.restore();}}
 }
 return {frame,cleanup(){if(done)return;done=true;back.remove();front.remove();for(const [n,v] of saved)v===null?n.removeAttribute('style'):n.setAttribute('style',v);}};
}
