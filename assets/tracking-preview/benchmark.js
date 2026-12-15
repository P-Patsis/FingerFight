import {HandCam} from '../js/hands.js';
import {readRps} from '../js/lightning-round.js';

const $=id=>document.getElementById(id);
const camera=new HandCam($('video'),$('overlay'));
camera.basicPreview=true;
camera.setMatchPreview(true,true);
const configs=[];
for(const runtime of ['0.10.14','0.10.32']){
  for(const worker of [false,true]){
    for(const delegate of ['GPU','CPU']){
      for(const [hands,width] of [[2,0],[1,0],[2,320],[1,320],[1,256]]){
        configs.push({runtime,worker,delegate,hands,width});
      }
    }
  }
}
for(const [index,config] of configs.entries()){
  const choice=document.createElement('option');
  choice.value=String(index);
  choice.textContent=[config.runtime,config.worker?'Worker':'Main thread',config.delegate,
    config.hands+' hand'+(config.hands===1?'':'s'),config.width?config.width+' px inference width':'full camera input'].join(' · ');
  $('config').add(choice);
}

let samples=[],events=[],frameIntervals=[],epoch=0,busy=false,requested=false,lastRaf,readyAt,lastUI=0;
let labelSince=0,initMs=0,streamMs=0,previousFrame;
const runs=[];
const push=(buffer,value,limit=300)=>{if(buffer.length>=limit)buffer.shift();buffer.push(value);};
const percentiles=values=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  return {median:sorted[Math.floor((sorted.length-1)*.5)],p95:sorted[Math.floor((sorted.length-1)*.95)]};
};
const rate=(count,duration)=>duration>0?Math.round(count/duration*10000)/10:null;
function summary(){
  const first=samples[0],last=samples.at(-1);
  const elapsed=last?.selectedMono-first?.selectedMono;
  const scored=samples.filter(sample=>sample.expected);
  return {
    requested:configs[Number($('config').value)],actualDelegate:camera.delegate,
    execution:last?.execution??null,workerFallback:camera.workerFallback??null,
    modelReadyMs:initMs,streamReadyMs:streamMs,firstInferenceAfterRunMs:readyAt??null,
    cameraWidth:last?.videoWidth??null,cameraHeight:last?.videoHeight??null,
    cameraFps:Number.isFinite(first?.presentedFrames)&&Number.isFinite(last?.presentedFrames)
      ?rate(last.presentedFrames-first.presentedFrames,elapsed):null,
    processedFps:rate(samples.length-1,elapsed),
    inferenceMs:percentiles(samples.map(sample=>sample.inferenceMs)),
    bitmapMs:percentiles(samples.map(sample=>sample.bitmapMs)),
    workerRoundTripMs:percentiles(samples.map(sample=>sample.roundTripMs)),
    transferAndDispatchMs:percentiles(samples.map(sample=>sample.roundTripMs-sample.inferenceMs)),
    captureToCanvasMs:percentiles(samples.map(sample=>sample.observationAgeAtDrawMs)),
    selectedToResultMs:percentiles(samples.map(sample=>sample.inferenceEndMono-sample.selectedMono)),
    uiFrameIntervalMs:percentiles(frameIntervals),
    noHandFrames:samples.filter(frame=>!frame.has).length,
    handReacquisitions:samples.filter(frame=>frame.reacquired).length,
    scoredSamples:scored.length,correctSamples:scored.filter(frame=>frame.expected===frame.gesture).length,
    currentGesture:last?.gesture??null,pipelineEvents:events,resources:HandCam.resources()
  };
}
function paint(){
  $('report').textContent=JSON.stringify(summary(),null,2);
}
camera.onDiagnostic=detail=>push(events,detail,30);
camera.onFailure=reason=>{$('status').textContent='Tracking stopped: '+reason;paint();};
camera.onLost=()=>{$('status').textContent='Camera disconnected';stop();};
let runStarted;
camera.onFrame=sample=>{
  if(readyAt===undefined)readyAt=performance.now()-runStarted;
  const reading=readRps(sample,camera.video.videoWidth/camera.video.videoHeight||1);
  const expected=performance.now()-labelSince>400?$('reference').value:'';
  Object.assign(sample.pipeline,{gesture:reading.value??null,expected,has:sample.has,reacquired:sample.has&&previousFrame===false});
  previousFrame=sample.has;
};
camera.onTiming=entry=>push(samples,entry);
$('reference').onchange=()=>{labelSince=performance.now();};
let monitorId=0;
function monitor(stamp,id){
  if(!requested||document.hidden||id!==monitorId)return;
  if(lastRaf!==undefined)push(frameIntervals,stamp-lastRaf);
  lastRaf=stamp;
  if(stamp-lastUI>=850){lastUI=stamp;paint();}
  requestAnimationFrame(next=>monitor(next,id));
}
let currentConfig;
async function start(){
  if(busy||!requested)return;
  busy=true;
  $('config').disabled=true;
  const ticket=++epoch;
  const active=()=>requested&&ticket===epoch&&!document.hidden;
  if(samples.length)push(runs,{...summary(),requested:currentConfig},24);
  samples=[];events=[];frameIntervals=[];readyAt=undefined;lastRaf=undefined;previousFrame=undefined;
  try{
    camera.pause();camera.invalidateTracker();
    camera.workerFallback=null;camera.delegate=null;
    currentConfig=configs[Number($('config').value)];
    camera.trackerOptions=currentConfig;camera.preferredDelegate=currentConfig.delegate;
    $('status').textContent='Preparing camera and model…';
    const start=performance.now();
    const stream=camera.cameraOn?Promise.resolve(null):camera.startCamera();
    const [error]=await Promise.all([
      stream.then(error=>{streamMs=performance.now()-start;return error;}),
      camera.load().then(()=>{initMs=performance.now()-start;}),
    ]);
    if(!active())return;
    if(error)throw Error(error);
    camera.setMatchPreview(true,true);
    runStarted=performance.now();
    camera.run();
    $('status').textContent='Camera running. Select a reference pose for recognition checks.';
  }catch(error){
    if(active()){$('status').textContent=String(error);stop(false);}
  }finally{
    busy=false;$('camera').disabled=false;$('config').disabled=false;paint();
    if(!requested)camera.invalidateTracker();
  }
}
function stop(resetStatus=true){
  requested=false;epoch++;camera.release();
  if(!busy)camera.invalidateTracker();
  $('camera').textContent='Start camera';$('camera').disabled=busy;
  if(resetStatus)$('status').textContent='Camera off';
}
$('config').onchange=()=>{if(requested)void start();};
$('camera').onclick=()=>{
  if(requested){stop();return;}
  requested=true;$('camera').textContent='Stop camera';
  const id=++monitorId;
  void start();requestAnimationFrame(stamp=>monitor(stamp,id));
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
window.addEventListener('pagehide',()=>stop());
$('record').onclick=async()=>{
  const json=JSON.stringify({browser:navigator.userAgent,runs,current:summary(),timings:samples},null,2);
  try{await navigator.clipboard.writeText(json);$('record').textContent='Copied';}
  catch{$('copy').hidden=false;$('copy').value=json;$('copy').select();}
};
