import {catalogue, createSparring, shuffleBag} from './animations/paired/sparring-v9.mjs';
import {catalogue as fingerGuessCatalogue, createSparring as createFingerGuessRig} from './animations/paired/finger-guess-combat.mjs';
export {fingerGuessCatalogue};

export const sparringCatalogue=catalogue;
export const sparringStances=['boxing','karate','muaythai','taekwondo','kickboxing','kungfu'];

// The review renderers write SVG attributes, temporary geometry and painter
// order. Record the original nodes before any renderer can take ownership.
export function mountPairedRig(stage,left,right,renderer,options){
  const actors=[left,right];
  if(!actors.every(actor=>actor.querySelector('.stage-character')?.getScreenCTM()))
    throw new Error('Paired combat requires mounted fighter SVGs');
  const nodes=actors.flatMap(actor=>[actor,...actor.querySelectorAll('svg, svg *')]);
  const originals=nodes.map(node=>({
    node,attributes:['transform','style','data-shoulder','data-elbow','data-fist'].map(name=>[name,node.getAttribute(name)]),
    children:[...node.childNodes],
  }));
  const actorClasses=actors.map(actor=>actor.className);
  const stageChildren=new Set(stage.childNodes);
  const previous=stage.dataset.approvedAnimation;
  let rig,ended=false;
  function cancel(){
    if(ended)return;
    ended=true;
    try{rig?.cleanup();}
    finally{
      for(const {node,attributes,children} of originals){
        for(const [name,value] of attributes){
          if(value===null)node.removeAttribute(name);else node.setAttribute(name,value);
        }
        if(children.some((child,i)=>node.childNodes[i]!==child)||children.length!==node.childNodes.length)
          node.replaceChildren(...children);
      }
      actors.forEach((actor,i)=>{actor.className=actorClasses[i];});
      for(const child of [...stage.children]){
        if(!stageChildren.has(child)&&child.hasAttribute('data-spar-layer'))child.remove();
      }
      if(previous===undefined)delete stage.dataset.approvedAnimation;
      else stage.dataset.approvedAnimation=previous;
    }
  }
  stage.dataset.approvedAnimation='paired-combat';
  try{rig=renderer(stage,left,right,options);}
  catch(error){cancel();throw error;}
  return {frame:(...args)=>{if(!ended)rig.frame(...args);},cancel,refreshAudio(){}};
}

export function createSparringSequence(seed){
  const draw=shuffleBag(seed);
  const stance=sparringStances[seed%sparringStances.length];
  let offset=0,clip=draw();
  return elapsed=>{
    while(elapsed>=offset+clip.entry.duration){
      offset+=clip.entry.duration;
      clip=draw();
    }
    return {...clip,stance,elapsed:Math.max(0,elapsed-offset)};
  };
}

// Only presentation reads this budget. It never changes a capture or deadline.
export function createSparringBudget(){
  let frameMs=16.7,paintMs=0,pressure=0;
  return {
    interval(sampleMs,inferenceMs){
      if(sampleMs>0)frameMs+=.15*(Math.min(sampleMs,150)-frameMs);
      const load=Math.max(frameMs,(inferenceMs||0)+paintMs);
      pressure+=.09*(load-pressure);
      if(pressure>52)return Infinity;
      if(pressure>35)return 83;
      if(pressure>23)return 49;
      return 15;
    },
    paint(ms){paintMs+=.2*(ms-paintMs);},
  };
}

export function mountSparring(stage,left,right,options){
  return mountPairedRig(stage,left,right,createSparring,options);
}

const guessPools = {
  correct: fingerGuessCatalogue.filter(entry=>entry.category==='Successful Attacks'),
  miss: fingerGuessCatalogue.filter(entry=>entry.category==='Defensive Exchanges'),
};

export function selectFingerGuessAnimation(reason,seed,priorScores){
  const pool=guessPools[reason];
  if(!pool?.length)return null;
  // Replay the pool draws from confirmed scores, so reconnects do not need
  // a presentation checkpoint or a new gameplay message.
  const prior=priorScores.filter(pair=>pair&&Number.isInteger(pair[0])&&Number.isInteger(pair[1])&&
    ((pair[0]===pair[1])===(reason==='correct'))).length;
  let bag=[],previous,state=seed>>>0;
  const random=()=>{
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  };
  for(let draw=0;draw<=prior;draw++){
    if(!bag.length){
      bag=[...pool];
      for(let i=bag.length-1;i>0;i--){
        const j=Math.floor(random()*(i+1));
        [bag[i],bag[j]]=[bag[j],bag[i]];
      }
      if(bag[0]===previous)[bag[0],bag[1]]=[bag[1],bag[0]];
    }
    previous=bag.shift();
  }
  return previous;
}

export function mountFingerGuess(stage,left,right,options){
  return mountPairedRig(stage,left,right,createFingerGuessRig,options);
}
