const ID='rps-rock-stone-curse-v1', DURATION=3500;
const ns='http://www.w3.org/2000/svg', clamp=x=>Math.max(0,Math.min(1,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x)}, ramp=(t,a,b)=>smooth((t-a)/(b-a));
const el=(name,attrs={})=>{const n=document.createElementNS(ns,name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);return n};
function stoneCurse(stage,winner,loser,{reduced=false,cue=()=>{}}={}){
 const svg=loser.querySelector('svg'), rig=svg.querySelector('.stage-character'), saved=new Map(), remember=n=>{if(!saved.has(n))saved.set(n,n.getAttribute('style'));return n};
 const defs=el('defs'), filter=el('filter',{id:'stone-material',x:'-10%',y:'-10%',width:'120%',height:'120%','color-interpolation-filters':'sRGB'});
 filter.innerHTML='<feColorMatrix type="matrix" values=".19 .30 .11 0 .23 .19 .30 .11 0 .25 .19 .30 .11 0 .27 0 0 0 1 0"/><feTurbulence type="fractalNoise" baseFrequency=".65" numOctaves="2" seed="7" result="grain"/><feColorMatrix in="grain" type="saturate" values="0"/><feComposite in2="SourceAlpha" operator="in"/><feBlend in2="SourceGraphic" mode="multiply" result="unused"/>';
 // Use mineral luminance and clipped grain, retaining the original silhouette.
 filter.innerHTML='<feColorMatrix type="matrix" values=".22 .32 .12 0 .22 .22 .32 .12 0 .24 .22 .32 .12 0 .26 0 0 0 1 0" result="mineral"/><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="7" result="grain"/><feColorMatrix in="grain" type="matrix" values="0 0 0 0 .25 0 0 0 0 .27 0 0 0 0 .29 .15 .15 .15 0 0"/><feComposite in2="SourceAlpha" operator="in" result="texture"/><feBlend in="mineral" in2="texture" mode="multiply"/>';
 defs.append(filter);svg.prepend(defs);
 const shapes=[...rig.querySelectorAll('path,rect,circle,ellipse,polygon,line,polyline')].filter(n=>!n.closest('defs'));
 const material=shapes.map(n=>{const b=n.getBBox();let phase=n.closest('.head')?2.22:n.closest('.arm-l,.arm-r')?1.98:n.closest('.torso')?1.72:b.y+b.height/2>148?1.02:b.y+b.height/2>132?1.24:1.48;return {n:remember(n),phase,b}});
 const cracks=el('g',{'pointer-events':'none'});rig.append(cracks);const crackPaths=[];
 for(const selector of ['.leg-l','.leg-r','.torso','.arm-l','.arm-r','.head']){const g=rig.querySelector(selector);if(!g)continue;const b=g.getBBox(),p=el('path',{d:`M${b.x+b.width*.42} ${b.y+b.height*.25} l${b.width*.12} ${b.height*.13} l${-b.width*.15} ${b.height*.12} l${b.width*.18} ${b.height*.17} m${-b.width*.18} ${-b.height*.17} l${-b.width*.12} ${b.height*.09}`,fill:'none',stroke:'#343b42','stroke-width':'1.5','stroke-linecap':'round',opacity:0});g.append(p);crackPaths.push({p,phase:selector==='.head'?2.25:selector.includes('arm')?2:selector==='.torso'?1.8:1.35});}
 const canvas=document.createElement('canvas');canvas.className='stone-overlay';stage.append(canvas);const ctx=canvas.getContext('2d');
 const parts=Array.from({length:42},(_,i)=>({a:i*2.39996,v:35+(i*37%110),s:2+i%7,k:(i*19%100)/100}));
 let last=-1,done=false;const poses=(actor,selector,angle)=>{for(const n of actor.querySelectorAll(selector)){remember(n);n.style.transformBox='fill-box';n.style.transformOrigin='50% 8%';n.style.transform=`rotate(${angle}deg)`;}};
 function frame(ms){if(done)return;const t=ms/1000, cast=ramp(t,0,.5)*(1-ramp(t,.85,1.45)), struggle=ramp(t,.9,1.2)*(1-ramp(t,1.8,2.5)), hit=ramp(t,2.78,2.91)*(1-ramp(t,2.95,3.5));
 poses(winner,'.arm-r',-105*cast);poses(winner,'.arm-l',65*cast);poses(loser,'.arm-r',reduced?0:-35*struggle*(1+.2*Math.sin(t*22))-55*hit);poses(loser,'.arm-l',reduced?0:35*struggle+55*hit);remember(loser).style.transform=`translateY(${reduced?0:-18*hit}px) rotate(${reduced?0:8*hit}deg)`;
 for(const {n,phase} of material){n.style.filter=t>=phase&&t<2.83?'url(#stone-material)':'';}
 for(const {p,phase} of crackPaths)p.setAttribute('opacity',t<2.83?ramp(t,phase,phase+.22):0);
 const box=stage.getBoundingClientRect(),a=winner.getBoundingClientRect(),b=loser.getBoundingClientRect();canvas.width=box.width;canvas.height=box.height;const x=a.left+a.width/2-box.left,y=a.bottom-box.top-5,X=b.left+b.width/2-box.left,Y=b.bottom-box.top-5;
 const pulse=ramp(t,.6,1.12),px=x+(X-x)*pulse,py=y+(Y-y)*pulse;
 if(t>=.6&&t<1.3){ctx.strokeStyle='#e5bd75';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(px,py,18+20*pulse,7,0,0,Math.PI*2);ctx.stroke();ctx.strokeStyle='#493829';ctx.beginPath();ctx.moveTo(x,y);for(let i=1;i<=12;i++)ctx.lineTo(x+(px-x)*i/12,y+(py-y)*i/12+(i%2?5:-4));ctx.stroke();}
 for(const [i,p] of parts.entries()){if(reduced&&i>7)continue;let age,ox,oy;if(t<.6){age=t/.6;ox=x;oy=y-20;}else if(t<2.65){age=((t-.6)*1.7+p.k)%1;ox=t<1.12?px:X;oy=t<1.12?py:Y-(t-1.1)*b.height*.45;}else{age=(t-2.65)/.85;ox=X;oy=Y-b.height*(.2+p.k*.65);}if(age<0||age>1)continue;const spread=t>=2.65?p.v:28;const xx=ox+Math.cos(p.a)*spread*age,yy=oy+Math.sin(p.a)*spread*age-40*age+65*age*age;ctx.globalAlpha=Math.sin(Math.PI*age)*.9;ctx.fillStyle=['#a3a4a0','#696c70','#d5c5a7'][i%3];ctx.beginPath();ctx.moveTo(xx-p.s,yy);ctx.lineTo(xx,yy-p.s);ctx.lineTo(xx+p.s,yy+2);ctx.lineTo(xx,yy+p.s);ctx.fill();}ctx.globalAlpha=1;
 for(const [at,name] of [[0,'gather'],[600,'stomp'],[1120,'stone'],[2500,'crack'],[2830,'break']])if(last<at&&ms>=at)cue(name);last=ms;
 }
 function cleanup(){if(done)return;done=true;for(const [n,v] of saved)v===null?n.removeAttribute('style'):n.setAttribute('style',v);for(const {p} of crackPaths)p.remove();cracks.remove();defs.remove();canvas.remove();}
 return {frame,cleanup};
}


export {stoneCurse};
