import {SAMPLE_RATE} from './audio-generators.mjs';
// Optional game-only OGG loader. The standalone never calls it. Asset resolver must
// return a packaged same-origin URL; never a remote URL. Preload before entering a round.
export async function preloadOggBank(ctx,names,{resolveLocal,fetchLocal=fetch}={}){
 if(typeof resolveLocal!=='function')throw new Error('Provide the existing game local asset resolver');
 const bank=new Map();for(const name of new Set(names)){
  if(!/^[A-Za-z0-9]+$/.test(name))throw new Error('Invalid cue name');const url=resolveLocal('assets/sfx/'+name+'.ogg');
  const parsed=new URL(url,location.href);if(parsed.origin!==location.origin||!['http:','https:','file:','capacitor:','ionic:'].includes(parsed.protocol))throw new Error('Non-local audio URL rejected');
  const response=await fetchLocal(parsed.href);if(!response.ok)throw new Error('Unable to decode '+name);const decoded=await ctx.decodeAudioData(await response.arrayBuffer()),raw=decoded.getChannelData(0),out=new Float32Array(Math.round(raw.length*SAMPLE_RATE/decoded.sampleRate));
  for(let i=0;i<out.length;i++){const j=i*decoded.sampleRate/SAMPLE_RATE,k=Math.floor(j);out[i]=(raw[Math.min(k,raw.length-1)]||0)*(1-(j-k))+(raw[Math.min(k+1,raw.length-1)]||0)*(j-k);}bank.set(name,out);
 }return bank;
}
