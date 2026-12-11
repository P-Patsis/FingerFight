import {renderCue,SAMPLE_RATE} from './audio-generators.mjs';
// Aggregate peak and average level are evaluated with the exact source samples.
// A single constant gain is shared across the individual scheduled cues: no pre-mixed recording.
export function measureTimeline(cues,duration,seed=0,render=renderCue){const count=Math.ceil(duration*SAMPLE_RATE/1000),mix=new Float32Array(count);for(const cue of cues){const samples=render(cue.name,seed,SAMPLE_RATE),start=Math.round(cue.at*SAMPLE_RATE/1000),len=Math.min(samples.length,Math.round(cue.duration*SAMPLE_RATE/1000),count-start);for(let i=0;i<len;i++){const tail=Math.min(1,(len-1-i)/(SAMPLE_RATE*.008));mix[start+i]+=samples[i]*cue.gain*tail;}}let peak=0,sum=0;for(const x of mix){peak=Math.max(peak,Math.abs(x));sum+=x*x;}const rms=Math.sqrt(sum/Math.max(1,count));const gain=Math.min(1.35,.67/Math.max(.0001,peak),.105/Math.max(.0001,rms));return {peak,rms,gain,outputPeak:peak*gain,outputRms:rms*gain,mix};}
export function createCuePlayer({getContext,getDestination,isEnabled=()=>true,onSchedule=()=>{},onStop=()=>{},sampleBank=null}){
 const active=new Set(),cache=new Map(),normalisation=new Map();let generation=0;
 function samples(name,seed){const key=name+':'+seed;if(!cache.has(key)){if(cache.size>120)cache.clear();cache.set(key,(seed===0&&sampleBank?.get(name))||renderCue(name,seed));}return cache.get(key);}
 function prepare(cues,duration,seed=0){const key=JSON.stringify([cues,duration,seed]);if(!normalisation.has(key)){if(normalisation.size>40)normalisation.clear();normalisation.set(key,measureTimeline(cues,duration,seed,(name,s)=>samples(name,s)).gain);}return normalisation.get(key);}
 function stop(){generation++;for(const s of active){try{s.stop();}catch{}try{s.disconnect();}catch{}}active.clear();onStop();}
 function schedule(cues,duration,offsetMs,speed=1,seed=0){stop();const ctx=getContext(),destination=getDestination();if(!ctx||!destination||!isEnabled()||offsetMs>=duration)return 0;const mixGain=prepare(cues,duration,seed),anchor=ctx.currentTime,token=generation;
  for(const cue of cues){const finish=cue.at+cue.duration;if(finish<=offsetMs)continue;const data=samples(cue.name,seed),buffer=ctx.createBuffer(1,data.length,SAMPLE_RATE);buffer.getChannelData(0).set(data);const s=ctx.createBufferSource(),g=ctx.createGain();s.buffer=buffer;s.playbackRate.value=speed;const skip=Math.max(0,offsetMs-cue.at),when=anchor+Math.max(0,cue.at-offsetMs)/1000/speed,remaining=(cue.duration-skip)/1000,wall=remaining/speed;
   const volume=cue.gain*mixGain;g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(volume,when+Math.min(.004,wall*.25));g.gain.setValueAtTime(volume,Math.max(when+Math.min(.004,wall*.25),when+wall-.008));g.gain.linearRampToValueAtTime(0,when+wall);
   s.connect(g).connect(destination);s.onended=()=>{active.delete(s);try{s.disconnect();g.disconnect()}catch{}};active.add(s);s.start(when,skip/1000,remaining);onSchedule({token,name:cue.name,when,skipMs:skip,speed,at:cue.at});}
  return active.size;
 }
 return {prepare,schedule,stop,get activeCount(){return active.size;}};
}
