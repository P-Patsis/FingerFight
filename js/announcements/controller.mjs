import {map,seqs,styles,duration,voiceFor} from './registry.mjs';
import {artwork,keys,lineKeys} from './artwork.mjs';
// Host owns rules, camera, timing, audio mixer and network. One controller per match overlay.
export function createAnnouncements(layer,{audio=null,onError=()=>{}}={}){
 if(!layer?.classList)throw new TypeError('Dedicated overlay element required');
 layer.classList.add('ff089-layer');let active=null,disposed=false;
 const artworks=new Map();
 function stopAudio(){try{audio?.stop?.()}catch(e){onError(e)}}
 function settle(state,status){if(active!==state)return;active=null;stopAudio();for(const a of state.anims)a.cancel();state.art.wrap.remove();state.resolve({status,id:state.d.id});}
 function cancel(){if(active)settle(active,'cancelled');}
 function resolveCall(id,options){
  if(disposed)throw Error('Controller disposed');
  const base=map[id];if(!base)throw RangeError('Unknown announcement: '+id);
  const d=options.label||options.silent?{...base,text:options.label??base.text,lines:options.lines??base.lines,voice:options.silent?null:base.voice}:base;
  const f=typeof options.style==='number'?options.style:styles.findIndex(x=>x.id===(options.style??'steel'));
  if(!styles[f])throw RangeError('Unknown style');
  return {d,f};
 }
 function preparedArt(d,f){
  const key=f+':'+d.id+':'+d.text;
  let art=artworks.get(key);
  if(!art){
   art=artwork(d,f);
   if(artworks.size>=8)artworks.delete(artworks.keys().next().value);
   artworks.set(key,art);
  }
  return art;
 }
 function prepare(id,options={}){
  const {d,f}=resolveCall(id,options);
  preparedArt(d,f);
 }
 function start(id,options={}){
  const {d,f}=resolveCall(id,options);
  const voice=voiceFor(d,options.voiceStyle||'off');
  const timing=options.durations??duration(d,voice?.duration||0);
  if(!Array.isArray(timing)||timing.length!==3||timing.some(x=>!Number.isFinite(x)||x<=0))throw RangeError('Expected positive entrance, hold, exit milliseconds');
  const speed=options.speed??1;if(!Number.isFinite(speed)||speed<=0)throw RangeError('Invalid speed');
  const [a,h,o]=timing,total=a+h+o;
  cancel();
  const art=preparedArt(d,f);
  const anims=[];layer.append(art.wrap);
  try{
   const reduced=!!options.reducedMotion;const make=(el,k)=>{const n=el.animate(k,{duration:total,fill:'both'});anims.push(n);n.pause();n.currentTime=0;n.playbackRate=speed;};
   [art.back,art.front,art.spark,art.pulse,art.arc].forEach((el,i)=>make(el,keys(f,i,a,h,o,reduced,d)));
   if(!reduced&&options.effectQuality!=='low')for(const line of art.lines){line.el.style.transformBox='fill-box';line.el.style.transformOrigin='center';make(line.el,lineKeys(line,a,h,o));}
  }catch(e){for(const n of anims)n.cancel();art.wrap.remove();throw e;}
  let resolve;const finished=new Promise(r=>{resolve=r});const state={d,f,voice,total,art,anims,resolve,speed,playing:false};active=state;
  const current=()=>Number(anims[0].currentTime||0);
  function startAudio(){try{audio?.start?.({id:d.id,tone:d.tone,style:f,voiceCall:d.voice,voice,offsetMs:current(),speed:state.speed,totalMs:total});}catch(e){onError(e)}}
  function resume(){if(active!==state||state.playing)return;if(current()>=total){settle(state,'completed');return;}state.playing=true;for(const n of anims)n.play();startAudio();}
  function pause(){if(active!==state||!state.playing)return;state.playing=false;for(const n of anims)n.pause();stopAudio();}
  function seek(ms){if(active!==state)return;if(!Number.isFinite(ms))throw RangeError('Invalid seek');const t=Math.max(0,Math.min(total,ms));for(const n of anims)n.currentTime=t;stopAudio();if(t===total&&state.playing){settle(state,'completed');return;}if(state.playing)startAudio();}
  function setSpeed(v){if(!Number.isFinite(v)||v<=0)throw RangeError('Invalid speed');if(active!==state)return;state.speed=v;for(const n of anims)n.updatePlaybackRate(v);if(state.playing){stopAudio();startAudio();}}
  // The animation completion promise is the only clock. No RAF/polling/timers.
  anims[0].finished.then(()=>{if(active===state&&state.playing)settle(state,'completed');},()=>{});
  if(options.autoplay!==false)resume();
  return {id,total,finished,pause,resume,seek,setSpeed,cancel:()=>settle(state,'cancelled'),get time(){return current();},get animationCount(){return anims.length;}};
 }
 return {start,prepare,cancel,dispose(){cancel();artworks.clear();disposed=true;layer.classList.remove('ff089-layer');},get activeId(){return active?.d.id??null;}};
}
export {seqs};
