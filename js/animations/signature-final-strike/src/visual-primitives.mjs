// Frame-driven illustration helpers; actual fighter geometry stays mounted.
export const TAU=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>(x=clamp(x),x*x*(3-2*x)),ramp=(t,a,b)=>smooth((t-a)/(b-a)),mix=(a,b,q)=>a+(b-a)*q;
const NS='http://www.w3.org/2000/svg';
export function el(tag,attrs={}){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n;}
export function createScene(stage,winner,loser,{reduced=false,seed=0}={}){
 const ws=winner.querySelector('svg'),ls=loser.querySelector('svg'),wr=ws.querySelector('.stage-character'),lr=ls.querySelector('.stage-character');
 const sr=stage.getBoundingClientRect(),pt=(n,x,y)=>{const p=new DOMPoint(x,y).matrixTransform(n.getScreenCTM());return {x:p.x-sr.left,y:p.y-sr.top};};
 const a=pt(ws,60,163),b=pt(ls,60,163),dir=Math.sign(b.x-a.x)||1,u=Math.abs(pt(ls,60,63).y-b.y)/100||1,dist=Math.abs(b.x-a.x)/u;
 const bounds=lr.getBBox(),top=(pt(ls,60,bounds.y).y-b.y)/u,half=Math.max(24,Math.abs(pt(ls,bounds.x+bounds.width,163).x-pt(ls,bounds.x,163).x)/u/2),h=-top;
 const rear=document.createElement('canvas'),front=document.createElement('canvas');for(const [n,z] of [[rear,1],[front,5]]){n.dataset.ffPolishLayer='';Object.assign(n.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:String(z),width:'100%',height:'100%'});stage.append(n);}
 const c=front.getContext('2d'),back=rear.getContext('2d'),saved=new Map();let cleaned=false;const temp=[];const remember=n=>{if(n&&!saved.has(n))saved.set(n,n.getAttribute('style'));return n;};[wr,lr,...wr.querySelectorAll('.arm-l,.arm-r,.leg-l,.leg-r'),...lr.querySelectorAll('.arm-l,.arm-r,.leg-l,.leg-r')].forEach(remember);
 function reset(){for(const [n,v] of saved)v===null?n.removeAttribute('style'):n.setAttribute('style',v);}
 function setup(){reset();for(const [cv,ctx] of [[rear,back],[front,c]]){const W=stage.clientWidth,H=stage.clientHeight,dpr=Math.min(2,window.devicePixelRatio||1);if(cv.width!==Math.round(W*dpr)||cv.height!==Math.round(H*dpr)){cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);}ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.translate(b.x,b.y);ctx.scale(u*dir,u);}}
 function rigPose(rig,dx=0,dy=0,rot=0,sx=1,sy=sx,alpha=1){const m=rig.ownerSVGElement.getScreenCTM(),mirror=Math.sign(m.a)||1,ratio=u/(Math.abs(m.d)||u);rig.style.transformBox='view-box';rig.style.transformOrigin='60px 163px';rig.style.transform=`translate(${dx*dir*mirror*ratio*(reduced?.25:1)}px,${dy*ratio*(reduced?.3:1)}px) rotate(${rot*dir*mirror*(reduced?.16:1)}deg) scale(${sx},${sy})`;rig.style.opacity=String(clamp(alpha));}
 function arm(rig,selector,angle){const n=rig.querySelector(selector);if(n){n.style.transformBox='fill-box';n.style.transformOrigin='50% 8%';n.style.transform=`rotate(${angle*(reduced?.35:1)}deg)`;}}
 function hand(rig,selector='.arm-r .fist'){const n=rig.querySelector(selector);if(!n)return [-dist,-h*.5];const bb=n.getBBox(),p=pt(n,bb.x+bb.width/2,bb.y+bb.height/2);return [(p.x-b.x)/(u*dir),(p.y-b.y)/u];}
 function cast(t){const q=ramp(t,0,.18)*(1-ramp(t,.45,.7));arm(wr,'.arm-r',-82*q);arm(wr,'.arm-l',45*q);}
 function poly(ctx,points,fill,stroke=null,lw=1.5){ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.lineWidth=lw;ctx.strokeStyle=stroke;ctx.stroke();}}
 function line(ctx,x,y,X,Y,color,lw=2){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.lineCap='round';ctx.lineWidth=lw;ctx.strokeStyle=color;ctx.stroke();}
 function ellipse(ctx,x,y,rx,ry,fill,stroke=null,lw=1.5){ctx.beginPath();ctx.ellipse(x,y,Math.max(.01,rx),Math.max(.01,ry),0,0,TAU);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}}
 function rounded(ctx,x,y,w,hh,r,fill,stroke=null,lw=1.5){ctx.beginPath();ctx.roundRect(x,y,Math.max(.01,w),Math.max(.01,hh),r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke();}}
 function glow(ctx,x,y,r,col,alpha=1){ctx.save();ctx.globalAlpha=alpha;const g=ctx.createRadialGradient(x,y,0,x,y,Math.max(.01,r));g.addColorStop(0,col);g.addColorStop(1,'#0000');ellipse(ctx,x,y,r,r,g);ctx.restore();}
 function shadow(x=0,w=half,a=.55){back.save();back.globalAlpha=a;const g=back.createRadialGradient(x,1,1,x,1,w*1.2);g.addColorStop(0,'#110d15');g.addColorStop(1,'#110d1500');back.scale(1,.25);ellipse(back,x,4,w*1.3,w*.55,g);back.restore();}
 function burst(x,y,age,colors,count=32,spread=110,shape='shard'){if(age<=0||age>=1)return;count=reduced?Math.min(8,count):count;for(let i=0;i<count;i++){const ang=i*2.39996+((seed>>>0)%101)*.01,speed=spread*(.25+(i*37%100)/100),X=x+Math.cos(ang)*speed*age,Y=y+Math.sin(ang)*speed*age-55*age+90*age*age; c.save();c.globalAlpha=(1-age)**.8;c.translate(X,Y);c.rotate(ang+age*4);const z=2+i%5;if(shape==='paper'){rounded(c,-z,-z*.55,2*z,z*1.1,1,colors[i%colors.length]);}else poly(c,[[-z,-z*.45],[z*.65,-z],[z,z*.6]],colors[i%colors.length]);c.restore();}}
 function ring(ctx,x,y,r,a,color='#fbe2a1',ratio=.2){if(a<=0||r<=0)return;ctx.save();ctx.globalAlpha=a;ellipse(ctx,x,y,r,r*ratio,null,color,2.4);ctx.restore();}
 function flash(x,y,t,r=70,col='#fff5cf'){if(t>0&&t<1)glow(c,x,y,r*(.5+t),col,(1-t)*.75);}
 function rock(ctx,x,y,r,angle=0,hot=false){ctx.save();ctx.translate(x,y);ctx.rotate(angle);const pts=Array.from({length:9},(_,i)=>{const a=i*TAU/9,rad=r*(.85+(i*17%9)/60);return [Math.cos(a)*rad,Math.sin(a)*rad];});const g=ctx.createLinearGradient(-r,-r,r,r);g.addColorStop(0,hot?'#d49b64':'#c5b8a6');g.addColorStop(.5,hot?'#8a4c36':'#84796d');g.addColorStop(1,hot?'#3e2530':'#453d41');poly(ctx,pts,g,'#3e3336',2);for(let i=0;i<pts.length;i++)poly(ctx,[[r*.12,-r*.18],pts[i],pts[(i+1)%pts.length]],['#fff1bb22','#482a253a','#100e1933'][i%3]);if(hot){line(ctx,-r*.58,-r*.25,-r*.16,-r*.02,'#ffb95a',2);line(ctx,-r*.16,-r*.02,r*.05,r*.52,'#f6813d',2);line(ctx,r*.16,-r*.42,r*.45,-r*.10,'#ffce71',1.4);}ctx.restore();}
 // Exact rendered fighter copies, in the same SVG coordinate system and mirror orientation.
 function copies(n,polygons=null){const defs=el('defs'),root=el('g',{'data-ff-polish-copies':''});ls.append(defs,root);temp.push(defs,root);const items=[];for(let i=0;i<n;i++){const g=el('g'),clone=lr.cloneNode(true);clone.removeAttribute('style');clone.removeAttribute('id');clone.querySelectorAll('[id]').forEach(x=>x.removeAttribute('id'));if(polygons){const id='ff-polish-clip-'+i+'-'+(seed>>>0);const clip=el('clipPath',{id,clipPathUnits:'userSpaceOnUse'});clip.append(el('polygon',{points:polygons[i]}));defs.append(clip);clone.setAttribute('clip-path',`url(#${id})`);}g.append(clone);g.setAttribute('opacity','0');root.append(g);items.push(g);}return items;}
 function copyPose(g,dx,dy,rot=0,scale=1,alpha=1){const mirror=Math.sign(ls.getScreenCTM().a)||1;g.setAttribute('transform',`translate(${dx*dir*mirror} ${dy}) translate(60 163) rotate(${rot*dir*mirror}) scale(${scale}) translate(-60 -163)`);g.setAttribute('opacity',String(clamp(alpha)));}
 function cleanup(){if(cleaned)return;cleaned=true;reset();rear.remove();front.remove();temp.forEach(n=>n.remove());}
 return {stage,ws,ls,wr,lr,c,back,dir,u,dist,h,half,top,bounds,setup,rigPose,arm,hand,cast,poly,line,ellipse,rounded,glow,shadow,burst,ring,flash,rock,copies,copyPose,cleanup,reduced,seed};
}




export {clamp,smooth,ramp,mix};
