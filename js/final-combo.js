import {RPS} from './lightning-round.js';
export const COMBO_MS=6000;
export const FINISH_MS=3450;
export const FINISHERS=Object.freeze(['Pancake','Rocket Launch','Deep Freeze','Tornado','Bubble Trouble','Giant Hammer','Alien Abduction','Gift Wrapped','Black Hole','Mini-Me Explosion']);

const COUNTS=[1,2,3,4,5];
const targetsFor=mode=>mode==='rps'?RPS:COUNTS;

export function comboSequence(random=Math.random,mode='finger'){
  const values=[];
  for(let i=0;i<3;i++){
    const candidates=targetsFor(mode).filter(value=>value!==values.at(-1));
    values.push(candidates[Math.floor(random()*candidates.length)]);
  }
  return values;
}

export function validCombo(values,mode='finger'){
  return Array.isArray(values)&&values.length===3&&values.every((value,i)=>targetsFor(mode).includes(value)&&value!==values[i-1]);
}

export function comboObservationReason(state,value,at){
  if(!Number.isFinite(at))return 'invalid-timestamp';
  if(at<state.start)return 'preparation';
  if(at>=state.end)return 'deadline';
  if(at<state.nextAt)return 'transition';
  if(at<=(state.frameAt??-Infinity))return 'duplicate-frame';
  if(state.step>=3)return 'complete';
  if(value==null)return 'unclassified';
  if(value!==state.values[state.step])return 'wrong-target';
  if(at-(state.frameAt??-Infinity)>180)return 'new-hold-after-gap';
  return 'holding';
}

export function comboStep(state,count,at){
  if(!Number.isFinite(at)||at<state.start||at>=state.end||at<=state.last||state.step>=3||count!==state.values[state.step])return state;
  return {...state,step:state.step+1,last:at};
}

export function stableComboFrame(state,count,at){
  const reason=comboObservationReason(state,count,at);
  if(!['unclassified','wrong-target','new-hold-after-gap','holding'].includes(reason))return state;
  const correct=count===state.values[state.step];
  const since=correct&&at-(state.frameAt??-Infinity)<=180?state.heldAt??at:correct?at:null;
  const next={...state,frameAt:at,heldAt:since};
  if(since===null||at-since<250)return next;
  return {...comboStep(next,count,at),heldAt:null,nextAt:at+150};
}

export function chooseFinisher(previous,random=Math.random){
  const choices=FINISHERS.filter(move=>move!==previous);
  return choices[Math.floor(random()*choices.length)];
}

const pose=(transform,opacity=1)=>({transform,opacity});
const rise=[pose('translateY(0)'),{...pose('translateY(-12px)'),offset:.24},{...pose('translateY(-160vh)',0),offset:.82},pose('translateY(-160vh)',0)];
const squash=[pose('scale(1)'),{...pose('scale(1)'),offset:.46},{...pose('scale(1.22,.29)'),offset:.58},pose('scale(1.22,.29)')];
const acts={
  'Mummy Wrap':{prop:'wrap',frames:[pose('scale(1)'),pose('scale(.82,1.08)'),pose('rotate(720deg) scale(.72,1.08)'),pose('scale(1)')],tone:580},
  'Meteor Crush':{prop:'meteor',frames:squash,tone:66},
  'Phantom Slice':{prop:'slash',frames:[pose('none'),{...pose('none'),offset:.40},{...pose('none',0),offset:.41},{...pose('none',0),offset:.82},{...pose('none'),offset:.83},pose('none')],tone:980},
  Pancake:{prop:'press',frames:squash,tone:99},
  'Rocket Launch':{prop:'rocket',frames:rise,tone:320},
  'Deep Freeze':{prop:'ice',frames:[pose('none'),pose('scale(.98)'),pose('translateX(7px)'),pose('none')],tone:890},
  Tornado:{prop:'wind',frames:[pose('none'),pose('rotate(360deg) translateY(-20px)'),pose('rotate(900deg) translateY(-55px)'),pose('translate(120vw,-100vh)',0)],tone:380},
  'Bubble Trouble':{prop:'bubble',frames:[pose('none'),pose('translateY(-55px)'),pose('translateY(-110px) scale(.8)'),{...pose('translateY(0) scale(1.15,.8)'),offset:.86},pose('none')],tone:710},
  'Giant Hammer':{prop:'hammer',frames:[pose('none'),pose('none'),pose('skew(-22deg) translateX(30px) scaleY(.55)'),pose('translateX(30px) scaleY(.38)')],tone:130},
  'Alien Abduction':{prop:'ufo',frames:rise,tone:510},
  'Gift Wrapped':{prop:'gift',frames:[pose('none'),pose('scale(.78,.8)'),pose('scale(.55,.38)'),pose('none')],tone:650},
  'Black Hole':{prop:'portal',frames:[pose('none'),pose('rotate(-90deg) scale(.8)'),pose('rotate(-330deg) scale(.06)',0),pose('scale(0)',0)],tone:82},
  'Mini-Me Explosion':{prop:'copies',frames:[pose('none'),pose('scale(.8)'),pose('scale(.8)',0),pose('none')],tone:760},
};

// The real rig remains mounted. Only the temporary layer and its Web Animations
// are owned here, so cleanup cannot leak transforms into the results rig.
export function animateFinisher(stage,rig,move,{duration=FINISH_MS,reduced=false,attacker=null,impact=()=>{},complete=()=>{}}={}){
  const act=acts[move];
  if(!act||!stage?.append||!rig?.getBoundingClientRect)return ()=>{};
  const rect=rig.getBoundingClientRect(), arena=stage.getBoundingClientRect();
  if(!rect.width||!rect.height)return ()=>{};
  const layer=document.createElement('div');
  layer.className='finisher-layer';layer.dataset.prop=act.prop;
  Object.assign(layer.style,{left:rect.left-arena.left+'px',top:rect.top-arena.top+'px',width:rect.width+'px',height:rect.height+'px'});
  if(reduced)layer.classList.add('finisher-reduced');
  const animations=[];
  const animate=(node,frames,options)=>{const animation=node.animate?.(frames,options);if(animation)animations.push(animation);};
  const piece=(className)=>{const node=document.createElement('i');node.className=className;layer.append(node);return node;};
  stage.append(layer);
  const times=[];
  const owner=rig.style;
  const priorVisibility=owner.visibility;
  if(attacker&&!reduced&&['wrap','meteor'].includes(act.prop)){
    for(const arm of attacker.querySelectorAll('.arm-l,.arm-r'))animate(arm,[
      {transform:'rotate(0deg)'},{transform:'rotate(-58deg)',offset:.18},
      {transform:'rotate(-40deg)',offset:.37},{transform:'rotate(20deg)',offset:.53},{transform:'rotate(0deg)'}
    ],{duration,easing:'ease-in-out',composite:'accumulate'});
    if(act.prop==='meteor'){
      const source=attacker.getBoundingClientRect();
      for(let i=0;i<4;i++){
        const pebble=piece('meteor-pebble');
        Object.assign(pebble.style,{left:source.left-rect.left+source.width*(.25+i*.16)+'px',top:source.top-rect.top+source.height*.5+'px'});
        animate(pebble,[pose('translateY(10px)',0),pose('translateY(-35px)'),pose('translateY(-55px)',0)],{duration:900,delay:i*55});
      }
    }
  }
  if(!reduced){
    if(act.prop!=='slash')animate(rig,act.frames,{duration,easing:'ease-in-out',composite:'accumulate'});
    if(act.prop==='wrap')for(let i=0;i<14;i++){
      const band=piece('mummy-band');band.style.setProperty('--band',i);
      band.style.bottom=(4+i*6.45)+'%';
      band.style.animationDelay=(.28+i*.087)+'s';
    }
    if(act.prop==='slash'||act.prop==='copies'){
      const sections=[];
      const copies=act.prop==='slash'?2:6;
      for(let i=0;i<copies;i++){
        const node=piece('finisher-copy');
        node.innerHTML=rig.innerHTML;
        for(const item of node.querySelectorAll?.('[id]')||[])item.removeAttribute('id');
        if(act.prop==='slash'){
          node.hidden=true;sections.push(node);
          const source=rig.querySelector('.fsvg'),copy=node.querySelector('.fsvg');
          if(source&&copy)copy.style.transform=getComputedStyle(source).transform;
          node.style.clipPath=i?'polygon(0 58%,100% 40%,100% 100%,0 100%)':'polygon(0 0,100% 0,100% 40%,0 58%)';
          const apart=pose('translate('+((i?1:-1)*24)+'px,'+((i?1:-1)*13)+'px)',1);
          animate(node,[pose('none',1),{...apart,offset:.24},{...apart,offset:.79},pose('none',1)],
            {delay:duration*.41,duration:duration*.42});
        }else animate(node,[pose('scale(.36)'),pose('translate('+((i-2.5)*34)+'px,'+(-30-i%3*29)+'px) scale(.3)',0)],{delay:duration*.36,duration:duration*.52});
      }
      if(sections.length){
        times.push(setTimeout(()=>{owner.visibility='hidden';sections.forEach(node=>{node.hidden=false;});},duration*.41));
        times.push(setTimeout(()=>{sections.forEach(node=>{node.hidden=true;});owner.visibility=priorVisibility;},duration*.83));
      }
    }
  }
  for(let i=0;i<(reduced?1:8);i++){
    const particle=piece('finisher-particle');
    particle.style.setProperty('--i',i);
  }
  piece('finisher-prop');
  const hits=act.prop==='wrap'?[.13,.29,.48,.69,.81]:act.prop==='meteor'?[.10,.40,.54]:act.prop==='slash'?[.31,.71]:[.57];
  times.push(...hits.map((fraction,i)=>setTimeout(()=>impact(act.tone,i===hits.length-1),Math.round(duration*fraction))));
  const cleanup=()=>{owner.visibility=priorVisibility;times.forEach(clearTimeout);animations.forEach(animation=>animation.cancel());layer.remove();};
  times.push(setTimeout(()=>{cleanup();complete();},duration));
  return cleanup;
}
