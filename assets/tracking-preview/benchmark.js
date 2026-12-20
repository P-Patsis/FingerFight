import {API_URL,STAGING} from '../js/service-config.js';
import {LAB_SCHEMA,LAB_VERSION,labState,saveLab,uploadLab} from '../js/performance-report.js';
import {HandCam} from '../js/hands.js';
import {readRps} from '../js/lightning-round.js';

const $=id=>document.getElementById(id);
const camera=new HandCam($('video'),$('overlay'));
camera.basicPreview=true;
const poses=['rock','paper','scissors'];
const warmMs=1500,poseMs=3000,measureMs=poseMs*poses.length;
let session=null,busy=false;
let runs=[];
const percentiles=values=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  if(!sorted.length)return null;
  return {median:sorted[Math.floor((sorted.length-1)*.5)],p95:sorted[Math.floor((sorted.length-1)*.95)],p99:sorted[Math.floor((sorted.length-1)*.99)]};
};
const rate=(count,duration)=>duration>0?Math.round(count/duration*10000)/10:null;
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));

const configs=[
  ['B01',false,0,'GPU'],
  ['B04',true,320,'GPU'],
  ['B04',true,320,'CPU'],
  ['B05',true,256,'GPU'],
  ['B13',true,192,'GPU'],
  ['B03',true,0,'GPU'],
  ['B14',true,256,'GPU','lite'],
  ['B15',true,256,'CPU','lite'],
].map(([name,worker,width,delegate,model])=>({name,worker,hands:1,width,runtime:'0.10.14',delegate,model}));
function aggregate(run){
  const labelled=Object.values(run.agreement);
  const metrics={
    fps:run.processedFps,inferenceP50:run.inferenceMs?.median,inferenceP95:run.inferenceMs?.p95,
    inferenceP99:run.inferenceMs?.p99,bitmapP95:run.bitmapMs?.p95,transferP95:run.transferAndDispatchMs?.p95,
    ageP95:run.observationAgeAtCanvasMs?.p95,rafP50:run.uiFrameIntervalMs?.median,rafP95:run.uiFrameIntervalMs?.p95,
    rafP99:run.uiFrameIntervalMs?.p99,modelMs:run.modelReadyMs,firstInferenceMs:run.firstInferenceAfterModelMs,
    observations:run.frameCount,reacquisitions:run.handReacquisitions,
    labelled:labelled.reduce((n,p)=>n+p.total,0),rpsCorrect:labelled.reduce((n,p)=>n+p.correct,0),
    countCorrect:labelled.reduce((n,p)=>n+p.correctFingerCount,0),
  };
  const requested=run.requested.worker?'worker':'sync';
  const status=run.issue==='offline'?'unsupported':run.issue||!run.frameCount?'failed':
    run.workerFallback||run.execution!==requested||run.actualDelegate!==(run.requested.secondary&&run.requested.secondary!==run.requested.delegate?'CPU+GPU':run.requested.delegate)?'fallback':'ok';
  return {code:run.requested.name,requested,actual:run.execution,delegate:run.requested.delegate,
    actualDelegate:run.actualDelegate,status,metrics:Object.fromEntries(Object.entries(metrics).filter(([,v])=>Number.isFinite(v)&&v>=0))};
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
  camera.workerFallback=null;camera.workerDisabled=false;
  camera.delegate=null;
  camera.trackerOptions={...config,strictDelegate:true};
  camera.preferredDelegate=config.delegate;
  camera.onDiagnostic=event=>{if(events.length<40)events.push(event);};
  camera.onFailure=reason=>{issue=reason;};
  camera.onFrame=sample=>{
    if(!active())return;
    firstFrame??=performance.now();
    const reading=readRps(sample,camera.video.videoWidth/camera.video.videoHeight||1);
    const offset=sample.capturedMono-startMeasure;
    const expected=offset>=0&&offset<measureMs&&offset%poseMs>=650?poses[Math.floor(offset/poseMs)]:null;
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
      const pose=poses[Math.min(2,Math.floor(elapsed/poseMs))];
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

let state=labState();
const mobileGameplay=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const gameplayCases=[
  ['GAME-REF','&interpolate=1'],
  ...(mobileGameplay?[
    ['GAME-NOPUP','&isolate=puppet'],
    ['GAME-STATIC','&interpolate=1&isolate=sparring,scenery,titles'],
    ['GAME-30','&presentation=30&preview=320&edge=longest'],
    ['GAME-REPEAT','&interpolate=1'],
  ]:[
    ['GAME-256','&width=256'],
    ['GAME-192','&width=192'],
  ]),
];
if(globalThis.Capacitor?.isPluginAvailable?.('NativeTracking'))gameplayCases.push(
  ['GAME-NATIVE-GPU','&presentation=30&preview=320&native=GPU'],
  ['GAME-NATIVE-CPU','&presentation=30&preview=320&native=CPU'],
);
function launchGameplay(state){
  const next=gameplayCases.find(([code])=>!state.report.runs.some(run=>run.code===code));
  if(!next)return false;
  const [code,options]=next;
  state.gamePending=true;
  saveLab(state);
  $('status').textContent='Starting '+code+'. Keep using Rock, Paper and Scissors.';
  location.assign('../?dev=1&perf=1&lab=1&inference=accelerated&gameplay=1&case='+code+options);
  return true;
}

async function retryUpload(){
  if(!STAGING||!state.finished||!state.report?.runs.length)return;
  if(state.uploaded){$('status').textContent='Report uploaded · '+state.report.id;return;}
  if(!state.token)return;
  try{if(await uploadLab(API_URL,state)){
    state=labState();$('status').textContent='Report uploaded · '+state.report.id;
  }}catch(error){$('status').textContent=error.message;}
}
async function start(){
  if(busy||!STAGING)return;
  busy=true;
  const owner=session={};
  const token=$('grant').value.trim();
  if(token&&!/^[a-f0-9]{48}$/.test(token)){
    $('status').textContent='Enter the 48-character upload code or leave it blank for local storage.';
    busy=false;session=null;return;
  }
  const {commit,platform}=await fetch('./build.json').then(response=>response.json()).catch(()=>({commit:'0000000'}));
  if(session!==owner){busy=false;$('camera').disabled=false;return;}
  state={token:token||null,report:{schema:LAB_SCHEMA,id:crypto.randomUUID(),version:LAB_VERSION,source:commit,
    platform:platform==='android'?'android':'desktop',cameraMs:null,runs:[]}};
  runs=[];streamReadyMs=null;
  $('report').textContent='Preparing camera…';
  $('camera').textContent='Stop benchmark';
  try{
    state.focused=$('programme').value==='game';
    if(state.focused&&launchGameplay(state))return;
    saveLab(state);
    const started=performance.now();
    const error=await camera.startCamera();
    streamReadyMs=performance.now()-started;
    if(session!==owner)return;
    if(error)throw Error(error);
    state.report.cameraMs=streamReadyMs;
    const mobile=platform==='android'||/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
    const passes=mobile?[...configs,
      {name:'B07',worker:true,hands:1,width:320,runtime:'0.10.14',delegate:'GPU',secondary:'GPU'},
      {name:'B08',worker:true,hands:1,width:320,runtime:'0.10.14',delegate:'GPU',secondary:'CPU'},
    ]:configs;
    for(const config of passes){
      const report=config.model==='lite'&&!navigator.onLine
        ?{requested:config,actualDelegate:null,execution:null,issue:'offline',agreement:{},frameCount:0}
        :await measure(config,owner);
      if(session!==owner)break;
      if(report){runs.push(report);state.trackingDiagnostics=runs;state.report.runs.push(aggregate(report));saveLab(state);}
      $('report').textContent=JSON.stringify(state.report,null,2);
    }
    if(session===owner){
      state.gamePending=true;saveLab(state);
      $('status').textContent='Starting local match. Follow the in-game gesture prompts.';
      location.assign('../?dev=1&perf=1&lab=1&inference=accelerated&interpolate=1');
    }
  }catch(error){
    if(session===owner)$('status').textContent=String(error);
  }finally{
    stop();
    camera.invalidateTracker();
    busy=false;
    $('camera').disabled=false;
    if(!state.gamePending&&state.report.runs.length){state.finished=true;saveLab(state);void retryUpload();}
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
  const json=JSON.stringify({report:state.report??null,trackingDiagnostics:state.trackingDiagnostics??[]},null,2);
  try{await navigator.clipboard.writeText(json);$('record').textContent='Copied';}
  catch{$('copy').hidden=false;$('copy').value=json;$('copy').select();}
};

if(state.focused&&state.gamePending&&new URLSearchParams(location.search).has('resume')&&!launchGameplay(state)){
  state.gamePending=false;state.finished=true;saveLab(state);
}
if(state.report?.runs.length)$('report').textContent=JSON.stringify(state.report,null,2);
$('upload').onclick=()=>{
  const token=$('grant').value.trim();
  if(state.report?.runs.length&&!state.uploaded&&(/^[a-f0-9]{48}$/.test(token)||state.token)){
    if(token)state.token=token;state.finished=true;state.gamePending=false;saveLab(state);
  }
  void retryUpload();
};
window.addEventListener('online',()=>void retryUpload());
void retryUpload();
