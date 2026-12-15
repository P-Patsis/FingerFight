import {HandCam} from '../js/hands.js';
import {readRps} from '../js/lightning-round.js';

const $=id=>document.getElementById(id);
const camera=new HandCam($('video'),$('overlay'));
camera.basicPreview=true;
const poses=['rock','paper','scissors'];
const warmMs=2000,measureMs=15000;
let session=null,busy=false;
let runs=[];
const percentiles=values=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  return {median:sorted[Math.floor((sorted.length-1)*.5)],p95:sorted[Math.floor((sorted.length-1)*.95)]};
};
const rate=(count,duration)=>duration>0?Math.round(count/duration*10000)/10:null;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

function presets(delegate,newWidth){
  return [
    ['A · Current baseline',false,2,0,'0.10.14'],
    ['B · Worker baseline',true,2,0,'0.10.14'],
    ['C · One hand',true,1,0,'0.10.14'],
    ['D · One hand, 320 px',true,1,320,'0.10.14'],
    ['E · One hand, 256 px',true,1,256,'0.10.14'],
    ['F · Newer runtime',true,1,newWidth,'0.10.32'],
  ].map(([name,worker,hands,width,runtime])=>({name,worker,hands,width,runtime,delegate}));
}

function summarize(config,samples,intervals,events,ready,initMs,issue){
  const first=samples[0],last=samples.at(-1),elapsed=last?.selectedMono-first?.selectedMono;
  const agreement=Object.fromEntries(poses.map(pose=>{
    const scored=samples.filter(frame=>frame.expected===pose);
    const count={rock:0,paper:5,scissors:2}[pose];
    return [pose,{correct:scored.filter(frame=>frame.gesture===pose).length,
      correctFingerCount:scored.filter(frame=>frame.count===count).length,total:scored.length}];
  }));
  return {
    requested:config,actualDelegate:last?.delegate??camera.delegate,execution:last?.execution??null,
    workerFallback:camera.workerFallback??null,issue,modelReadyMs:initMs,firstInferenceAfterModelMs:ready,
    executionModes:[...new Set(samples.map(frame=>frame.execution))],
    actualDelegates:[...new Set(samples.map(frame=>frame.delegate))],
    frameCount:samples.length,measurementSpanMs:Number.isFinite(elapsed)?elapsed:null,
    cameraWidth:last?.videoWidth??null,cameraHeight:last?.videoHeight??null,
    cameraFps:Number.isFinite(first?.presentedFrames)&&Number.isFinite(last?.presentedFrames)
      ?rate(last.presentedFrames-first.presentedFrames,elapsed):null,
    processedFps:rate(samples.length-1,elapsed),
    inferenceMs:percentiles(samples.map(frame=>frame.inferenceMs)),
    bitmapMs:percentiles(samples.map(frame=>frame.bitmapMs)),
    transferAndDispatchMs:percentiles(samples.map(frame=>frame.roundTripMs-frame.inferenceMs)),
    resizeMs:percentiles(samples.map(frame=>frame.resizeMs)),
    observationAgeAtCanvasMs:percentiles(samples.map(frame=>frame.observationAgeAtDrawMs)),
    selectedToRecognitionMs:percentiles(samples.map(frame=>frame.deliveryCompleteMono-frame.selectedMono)),
    selectedToCanvasMs:percentiles(samples.map(frame=>frame.canvasSubmittedMono==null?null:frame.canvasSubmittedMono-frame.selectedMono)),
    uiFrameIntervalMs:percentiles(intervals),agreement,
    handReacquisitions:samples.filter(frame=>frame.reacquired).length,
    fallbackEvents:events.filter(event=>event.stage.includes('fallback')),pipelineEvents:events,
  };
}

let streamReadyMs;
async function measure(config,owner){
  const samples=[],intervals=[],events=[];
  let firstFrame,startMeasure,lastRaf,priorHand,issue,initMs,modelReady,raf;
  const active=()=>session===owner&&!document.hidden;
  $('status').textContent=config.name+' · Loading model';
  camera.pause();
  camera.invalidateTracker();
  camera.workerFallback=null;
  camera.delegate=null;
  camera.trackerOptions=config;
  camera.preferredDelegate=config.delegate;
  camera.onDiagnostic=event=>{if(events.length<40)events.push(event);};
  camera.onFailure=reason=>{issue=reason;};
  camera.onFrame=sample=>{
    if(!active())return;
    firstFrame??=performance.now();
    const reading=readRps(sample,camera.video.videoWidth/camera.video.videoHeight||1);
    const offset=sample.capturedMono-startMeasure;
    const expected=offset>=0&&offset<measureMs&&offset%5000>=800?poses[Math.floor(offset/5000)]:null;
    Object.assign(sample.pipeline,{expected,gesture:reading.value??null,count:sample.has?sample.count:null,reacquired:sample.has&&priorHand===false});
    priorHand=sample.has;
  };
  camera.onTiming=entry=>{
    if(active()&&entry.selectedMono>=startMeasure&&entry.selectedMono<startMeasure+measureMs&&samples.length<1200)samples.push(entry);
  };
  try{
    const started=performance.now();
    await camera.load();
    modelReady=performance.now();
    initMs=modelReady-started;
    if(!active())return;
    camera.setMatchPreview(true,true);
    camera.run();
    $('status').textContent=config.name+' · Hold Rock for warm-up';
    while(active()&&!issue&&firstFrame===undefined&&performance.now()-modelReady<8000)await wait(50);
    if(!active())return;
    if(firstFrame===undefined)throw Error(issue??'No inference during warm-up');
    await wait(warmMs);
    if(!active())return;
    if(issue)throw Error(issue);
    startMeasure=performance.now();
    const tick=stamp=>{
      if(!active()||stamp>=startMeasure+measureMs)return;
      if(lastRaf!==undefined&&intervals.length<2400)intervals.push(stamp-lastRaf);
      lastRaf=stamp;
      raf=requestAnimationFrame(tick);
    };
    raf=requestAnimationFrame(tick);
    while(active()&&!issue&&performance.now()-startMeasure<measureMs){
      const elapsed=performance.now()-startMeasure;
      const pose=poses[Math.min(2,Math.floor(elapsed/5000))];
      const prompt=config.name+' · Hold '+pose.toUpperCase()+' · '+Math.max(1,Math.ceil((measureMs-elapsed)/1000))+' s left';
      if($('status').textContent!==prompt)$('status').textContent=prompt;
      await wait(120);
    }
  }catch(error){
    issue=error.message??String(error);
  }finally{
    if(raf!==undefined)cancelAnimationFrame(raf);
    camera.pause();
  }
  if(active())return summarize(config,samples,intervals,events,
    firstFrame===undefined?null:firstFrame-modelReady,initMs??null,issue??null);
}

async function start(){
  if(busy)return;
  busy=true;
  const owner=session={};
  const configs=presets($('delegate').value,Number($('new-width').value));
  runs=[];streamReadyMs=null;
  $('report').textContent='Preparing camera…';
  $('camera').textContent='Stop benchmark';
  $('delegate').disabled=$('new-width').disabled=true;
  try{
    const started=performance.now();
    const error=await camera.startCamera();
    streamReadyMs=performance.now()-started;
    if(session!==owner)return;
    if(error)throw Error(error);
    for(const config of configs){
      const report=await measure(config,owner);
      if(session!==owner)break;
      if(report)runs.push(report);
      $('report').textContent=JSON.stringify({streamReadyMs,runs},null,2);
    }
    if(session===owner)$('status').textContent='Benchmark complete. Copy the report.';
  }catch(error){
    if(session===owner)$('status').textContent=String(error);
  }finally{
    stop();
    camera.invalidateTracker();
    busy=false;
    $('camera').disabled=false;
    $('delegate').disabled=$('new-width').disabled=false;
  }
}

function stop(){
  session=null;
  camera.release();
  $('camera').textContent='Start guided benchmark';
  $('camera').disabled=busy;
}
camera.onLost=()=>{$('status').textContent='Camera disconnected. Completed passes are available to copy.';stop();};
$('camera').onclick=()=>{
  if(session){$('status').textContent='Stopped. Completed passes are available to copy.';stop();}
  else void start();
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&session){
  $('status').textContent='Stopped when the tab became hidden.';stop();
}});
window.addEventListener('pagehide',()=>{if(session)stop();});
$('record').onclick=async()=>{
  const json=JSON.stringify({browser:navigator.userAgent,version:'0.3.02',streamReadyMs,runs},null,2);
  try{await navigator.clipboard.writeText(json);$('record').textContent='Copied';}
  catch{$('copy').hidden=false;$('copy').value=json;$('copy').select();}
};
