import {createScene,TAU,clamp,ramp,mix} from './visual-primitives.mjs';
// The original 0.2.78 moves retain their names, identity and original match-duration budgets.
export function createSignatureVisual(stage,winner,loser,entry,opts={}){
 const s=createScene(stage,winner,loser,opts),{c,back,h,half,dist,wr,lr,bounds,reduced,poly,line,ellipse,rounded,glow,ring,rock,burst,flash,shadow,rigPose,arm,hand,cast}=s;
 const k=entry.kind;let sections=null;
 if(k==='phantom'){
  const x0=bounds.x-45,x1=bounds.x+bounds.width+45,y0=bounds.y-45,y1=bounds.y+bounds.height+45,mid=bounds.y+bounds.height*.52;
  sections=s.copies(2,[`${x0},${y0} ${x1},${y0} ${x1},${mid-25} ${x0},${mid+25}`,`${x0},${mid+25} ${x1},${mid-25} ${x1},${y1} ${x0},${y1}`]);
 }
 function cloth(ctx,x,y,w,hh,angle=0,alpha=1){ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.rotate(angle);const g=ctx.createLinearGradient(0,-hh/2,0,hh/2);g.addColorStop(0,'#f9edcc');g.addColorStop(.43,'#e9d7b0');g.addColorStop(.85,'#c0a578');g.addColorStop(1,'#816849');rounded(ctx,-w/2,-hh/2,w,hh,3,g,'#92774f',1);line(ctx,-w*.42,-hh*.24,w*.42,-hh*.24,'#fff9df',.8);for(let j=0;j<4;j++)line(ctx,-w*.38+j*w*.24,hh*.23,-w*.35+j*w*.24,hh*.30,'#ae926b',.7);ctx.restore();}
 function mummy(t){cast(t);const start=ramp(t,.04,.23),wrap=ramp(t,.16,.68),spin=ramp(t,.64,.82),un=ramp(t,.82,.98);const wob=(1-un)*Math.sin(spin*TAU*2),w=half+5;
  rigPose(lr,0,-4*spin,8*wob,1-.07*wrap,1+.025*wrap);const [hx,hy]=hand(wr);
  if(t<.29){const p=ramp(t,.09,.28);c.save();c.globalAlpha=start*(1-ramp(t,.24,.29));c.strokeStyle='#f7e2b1';c.lineWidth=7;c.beginPath();c.moveTo(hx,hy);c.bezierCurveTo(hx+dist*.3,hy-28,-w-35,-25,-w,-9);c.stroke();c.restore();}
  const n=15;for(let i=0;i<n;i++){const a=.16+i*.032,p=ramp(t,a,a+.095),off=ramp(t,.82+i*.004,.94+i*.003);if(!p||off>=1)continue;const y=-8-i*(h-13)/(n-1);if(i===12)continue;const ww=w*(i<4?.63:i>10?.86:1);const rot=(i%2?-.09:.09)+wob*.12;const phase=p*TAU;const leadX=Math.cos(phase)*ww;const dy=Math.sin(phase)*5;cloth(back,0,y,ww*2,12,rot,p*(1-off));cloth(c,(-1+p)*ww+off*65,y-off*55,Math.max(1,ww*2*p),12,rot+off*1.8,p*(1-off));if(p<.99){const x0=leadX;cloth(c,x0,y+dy,28,9,Math.sin(phase)*.8,p*(1-off));}}
  // A gap between the upper cloth bands leaves the original face visible.
  if(t>.81)burst(0,-h*.6,(t-.81)/.19,['#f5e6c3','#cbb28b','#fff7df'],34,85,'paper');
 }
 function meteor(t){cast(t);const gather=ramp(t,0,.28),drop=ramp(t,.25,.59),hit=.59,age=(t-hit)/.41,impact=ramp(t,.58,.66)*(1-ramp(t,.83,.99)),radius=mix(19,half+10,gather);const yy=mix(-h-110,-h-radius,drop)+ramp(t,.59,.67)*h*.66,xx=mix(-dist*.16,0,drop);
  if(t<.32){const [x,y]=hand(wr);for(let i=0;i<7;i++){const angle=i*TAU/7+t*13,rad=12+gather*13;rock(c,x+Math.cos(angle)*rad,y+Math.sin(angle)*rad-18*gather,3+i%3,angle,true);}}
  if(t>.20&&t<.73){const alpha=ramp(t,.20,.30)*(1-ramp(t,.67,.73));shadow(0,half+radius*.35,.5*drop);c.save();c.globalAlpha=alpha;for(let j=0;j<5;j++){const len=44+j*15,grad=c.createLinearGradient(xx,yy,xx-15,yy-len);grad.addColorStop(0,j%2?'#ffac39':'#ff6e35');grad.addColorStop(1,'#ff8b3400');poly(c,[[xx-radius*.8+j*radius*.31,yy],[xx-20+j*6,yy-len],[xx+radius*.65-j*radius*.22,yy-9]],grad);}glow(c,xx,yy,radius*1.7,'#ff9f40',.52);rock(c,xx,yy,radius,t*1.4,true);c.restore();}
  if(t>=hit){const squash=ramp(t,.59,.67)*(1-ramp(t,.83,.995));rigPose(lr,0,0,0,1+.38*squash,1-.66*squash);const q=clamp(age);ring(c,0,1,10+q*105,(1-q)*.9,'#ffd47b');for(let i=0;i<6;i++){const ang=i*TAU/6;line(c,0,0,Math.cos(ang)*(half+30)*ramp(t,.59,.73),Math.sin(ang)*9,'#3e2527',2);}burst(0,-radius*.5,age,['#f6bb68','#956447','#d1a181','#46323b'],46,120);flash(0,-radius*.6,age*3,85,'#ffdda3');}
 }
 function sword(x,y,angle,alpha=1){c.save();c.globalAlpha=alpha;c.translate(x,y);c.rotate(angle);const g=c.createLinearGradient(0,-7,0,7);g.addColorStop(0,'#effdff');g.addColorStop(.45,'#c9dce5');g.addColorStop(.51,'#738da6');g.addColorStop(1,'#effdff');c.beginPath();c.moveTo(7,-4);c.quadraticCurveTo(48,-5,94,-17);c.lineTo(84,-5);c.quadraticCurveTo(43,7,7,6);c.closePath();c.fillStyle=g;c.fill();c.strokeStyle='#344351';c.lineWidth=1.5;c.stroke();line(c,12,2,84,-8,'#fff',1);rounded(c,-20,-4,28,8,3,'#34263c','#c4a36a',1.5);for(let i=0;i<4;i++)poly(c,[[-17+i*5,0],[-14+i*5,-3],[-11+i*5,0],[-14+i*5,3]],'#e5c16e');ellipse(c,7,0,3,10,'#a97c3a','#ffe2a0');c.restore();}
 function phantom(t){
  // Iaijutsu: blink-fast draw/slash, immediate sheath, delayed reveal, slow separation.
  const draw=ramp(t,.012,.030),dash=ramp(t,.030,.050),returnSheath=ramp(t,.050,.12);
  const slashFlash=ramp(t,.030,.040)*(1-ramp(t,.055,.075));
  const lineReveal=ramp(t,.62,.68),apart=ramp(t,.68,.94),fade=ramp(t,.93,.995);
  const advance=Math.max(0,dist-half-62)*dash*(1-returnSheath);
  rigPose(wr,advance,-3*Math.sin(dash*Math.PI),-5*Math.sin(dash*Math.PI),1,1);
  arm(wr,'.arm-r',mix(-8,-112,draw)*(1-returnSheath));
  arm(wr,'.arm-l',mix(4,24,draw)*(1-returnSheath));
  const [x,y]=hand(wr);
  if(t<.34){
    const sheath=returnSheath;
    sword(x,y,mix(-1.12,.10,draw)*(1-sheath),Math.max(draw*.25,1-returnSheath));
    // Scabbard is drawn at the winner's waist and stays attached to the rig.
    c.save();c.globalAlpha=.9;c.translate(-dist+8, -h*.43);c.rotate(-.08);
    rounded(c,-17,-3,49,7,3,'#30283b','#d5b56e',1.5);line(c,-10,0,26,0,'#f2d88d',1);c.restore();
  }
  // A near-instant white blade flash and a single razor-thin trail.
  if(slashFlash>0){
    c.save();c.globalAlpha=slashFlash;
    const g=c.createLinearGradient(-half-25,-h*.18,half+45,-h*.82);
    g.addColorStop(0,'#c9f7ff00');g.addColorStop(.42,'#e9ffff');g.addColorStop(.58,'#fff');g.addColorStop(1,'#d8c6ff00');
    c.beginPath();c.moveTo(-half-35,-h*.17);c.lineTo(half+48,-h*.82);c.lineTo(half+35,-h*.79);c.lineTo(-half-28,-h*.20);c.closePath();c.fillStyle=g;c.fill();
    c.restore();
  }
  // The opponent remains untouched and upright through the deliberate pause.
  if(t>=.60&&t<.999){
    lr.style.opacity='0';
    const gap=apart*88;
    s.copyPose(sections[0],-gap*.55,-gap*.20,-3.5*apart,1,1-fade);
    s.copyPose(sections[1],gap*.55,gap*.20,3.5*apart,1,1-fade);
    if(t>.60&&t<.95){c.save();c.globalAlpha=lineReveal*(1-fade*.35);c.strokeStyle='#f1ffff';c.lineWidth=2.8;c.shadowColor='#d9f8ff';c.shadowBlur=10;c.beginPath();c.moveTo(-half-8,-h*.23);c.lineTo(half+9,-h*.76);c.stroke();c.restore();}
  } else {
    lr.style.opacity='1';
    sections.forEach(g=>g.setAttribute('opacity','0'));
  }
  if(t>.68&&t<.995){burst(0,-h*.52,(t-.68)/.30,['#d6f6ff','#9bc8ef','#fff4c8'],10,24);}
 }

 return {frame(ms){s.setup();const t=clamp(ms/entry.duration);if(k==='mummy')mummy(t);else if(k==='meteor')meteor(t);else phantom(t);},cleanup:s.cleanup};
}
