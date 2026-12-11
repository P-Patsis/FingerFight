import {createRockStarV3,createSnipTrapV3} from './revision7-visuals.mjs';
import {CATALOGUE} from './catalogue.mjs';
import {stoneCurse} from './stone-v1.mjs';
import {createAnimation} from './revision4-visuals.mjs';
import {createRevisedAnimation} from './revision5-visuals.mjs';
import {audioCuesFor} from './audio-cues.mjs';
import {createPlayback} from './playback.mjs';
export const REGISTRY=Object.freeze(Object.fromEntries(CATALOGUE.map(data=>{
 const audioCues=Object.freeze(audioCuesFor(data).map(Object.freeze));const entry={...data,gesture:data.category.toLowerCase(),audioCues,requiredAssets:{renderer:'Finger Fight fighterSVG (0.2.78)',css:['.fx-layer','.stone-overlay'],audio:[...new Set(audioCues.map(c=>'assets/sfx/'+c.name+'.ogg'))]},reducedMotion:'Fewer particles, reduced fighter displacement/rotation; key visual transformations retained.',
  start({stage,winner,loser,reduced=false,seed=0,moodHead=null,audio=null,manual=false,initialSpeed=1,onFrame,onComplete,clock,request,cancelRequest}){
   if(!stage?.append||!winner?.querySelector('.stage-character')||!loser?.querySelector('.stage-character'))throw new Error('Mounted stage and both fighter SVG rigs required');
   if(data.kind==='clumsy'&&!moodHead)throw new Error('Clumsy Snip requires existing fighter renderer defeat mood head markup');
   audio?.prepare?.(audioCues,data.duration,seed);const snapshots=[stage,...[winner,loser].flatMap(a=>[a,...a.querySelectorAll('*')])].map(n=>[n,n.getAttribute('style')]);const opts={reduced,seed,moodHead,cue:()=>{}};const inner=data.revision7&&data.kind==='rockstar'?createRockStarV3(stage,winner,loser,data,opts):data.revision7&&data.kind==='trap'?createSnipTrapV3(stage,winner,loser,data,opts):data.kind==='stone-v1'?stoneCurse(stage,winner,loser,opts):data.revision3?createRevisedAnimation(stage,winner,loser,data,opts):createAnimation(stage,winner,loser,data,opts);
   const visual={frame:ms=>inner.frame(ms),cleanup(){try{inner.cleanup();}finally{for(const [n,style] of snapshots){if(style===null){n.removeAttribute('style');}else n.setAttribute('style',style);}}}};return createPlayback({visual,entry,audio,seed,manual,initialSpeed,onFrame,onComplete,clock,request,cancelRequest});
  }};return [entry.id,Object.freeze(entry)];
})));
export function getAnimation(id){return REGISTRY[id]||null;}
export function startAnimation(id,context){const animation=getAnimation(id);if(!animation)throw new Error('Unknown animation '+id);return animation.start(context);}
