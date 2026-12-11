// A single logical clock owns visual frames and the cue schedule. All scheduled sources
// are cancelled/rebuilt on pause, speed change and seek. Completion is idempotent.
export function createPlayback({visual,entry,audio=null,seed=0,initialSpeed=1,manual=false,onFrame=()=>{},onComplete=()=>{},clock=()=>performance.now(),request=cb=>requestAnimationFrame(cb),cancelRequest=id=>cancelAnimationFrame(id)}){
 let elapsed=0,anchor=0,startOffset=0,raf=null,state='paused',speed=initialSpeed,resolve;const completion=new Promise(r=>resolve=r);let ended=false;
 const render=ms=>{elapsed=Math.max(0,Math.min(entry.duration,ms));visual.frame(elapsed);onFrame(elapsed,entry.duration);};
 const position=()=>state==='playing'?Math.min(entry.duration,startOffset+Math.max(0,clock()-anchor)*speed):elapsed;
 function halt(){if(raf!==null){cancelRequest(raf);raf=null;}audio?.stop();}
 function finish(status){if(ended)return;ended=true;halt();state=status;try{visual.cleanup();}finally{const result={status,id:entry.id,elapsed};resolve(result);onComplete(result);}}
 function tick(){if(state!=='playing'||ended)return;const ms=position();render(ms);if(ms>=entry.duration){finish('completed');return;}raf=request(tick);}
 function resume(){if(ended||state==='playing')return;state='playing';startOffset=elapsed;audio?.schedule(entry.audioCues,entry.duration,elapsed,speed,seed);anchor=clock();raf=request(tick);}
 function pause(){if(ended||state!=='playing')return;render(position());halt();state='paused';}
 function setSpeed(v){if(!Number.isFinite(v)||v<.25||v>3)throw new Error('Invalid speed');const playing=state==='playing';if(playing)pause();speed=v;if(playing)resume();}
 function seek(ms){if(ended)return;pause();render(ms);}
 function refreshAudio(){if(!ended&&state==='playing'){const now=position();audio?.schedule(entry.audioCues,entry.duration,now,speed,seed);}else audio?.stop();}
 const api={pause,resume,seek,setSpeed,refreshAudio,cancel:()=>finish('cancelled'),completion,get state(){return state;},get elapsed(){return position();},get speed(){return speed;}};
 try{render(0);if(!manual)resume();}catch(e){finish('cancelled');throw e;}return api;
}
