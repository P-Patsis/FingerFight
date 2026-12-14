import {buildSound} from './sound.mjs';
// Create within the existing game's audio module, not a second AudioContext.
// voice adapter must own its voice request, including async decode cancellation.
export function createAnnouncementAudio({getContext,getEffectsBus,canPlayEffects=()=>true,voice=null,gain=.68}={}){
 let source=null,level=null,cache=new Map(),cachedContext=null;
 function stop(){if(source){const s=source;source=null;try{s.stop()}catch{}s.disconnect();}if(level){level.disconnect();level=null;}voice?.stop?.();}
 function start(cue){stop();const ctx=getContext?.(),bus=getEffectsBus?.();
  if(ctx&&bus&&ctx.state==='running'&&canPlayEffects()&&cue.offsetMs<720){
   if(cachedContext!==ctx){cache.clear();cachedContext=ctx;}
   const key=cue.style+'/'+cue.tone;let b=cache.get(key);if(!b){if(cache.size>=12)cache.delete(cache.keys().next().value);b=buildSound(ctx,cue.tone,cue.style);cache.set(key,b);}
   const s=ctx.createBufferSource(),g=ctx.createGain();source=s;level=g;s.buffer=b;s.playbackRate.value=cue.speed;g.gain.value=gain;s.connect(g);g.connect(bus);s.onended=()=>{if(source===s){source=null;level=null;}s.disconnect();g.disconnect();};s.start(0,cue.offsetMs/1000);
  }
  if(cue.voice&&cue.voiceCall)voice?.start?.(cue);
 }
 return {start,stop,dispose(){stop();cache.clear();cachedContext=null;}};
}
