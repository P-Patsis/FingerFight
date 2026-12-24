import {sampleAcquisition,sampleCameraX} from './acquisition.js';
import {bindReportExport} from './report-export.js';
import {runIsolation} from './isolation.js';
import {sfx} from '../js/audio.js';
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

function aggregate(run){
  const labelled=Object.values(run.agreement);
  const metrics={
    fps:run.processedFps,inferenceP50:run.inferenceMs?.median,inferenceP95:run.inferenceMs?.p95,
    inferenceP99:run.inferenceMs?.p99,bitmapP95:run.bitmapMs?.p95,
    [run.requested.native?'bridgeRoundTripP95':'workerRoundTripP95']:run.backendRoundTripMs?.p95,
    workerResidualP95:run.requested.native?undefined:run.workerRoundTripResidualMs?.p95,
    ageP95:run.observationAgeAtCanvasMs?.p95,rafP50:run.uiFrameIntervalMs?.median,rafP95:run.uiFrameIntervalMs?.p95,
    rafP99:run.uiFrameIntervalMs?.p99,modelMs:run.modelReadyMs,firstInferenceMs:run.firstInferenceAfterModelMs,
    observations:run.frameCount,reacquisitions:run.handReacquisitions,
    labelled:labelled.reduce((n,p)=>n+p.total,0),rpsCorrect:labelled.reduce((n,p)=>n+p.correct,0),
    countCorrect:labelled.reduce((n,p)=>n+p.correctFingerCount,0),
  };
  const requested=run.requested.native?'native':run.requested.worker?'worker':'sync';
  const status=run.issue==='offline'?'unsupported':run.issue||!run.frameCount||run.requested.native&&!run.landmarkObservations?'failed':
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
      correctFingerCount:scored.filter(frame=>frame.count===count).length,
      thumbExtended:scored.filter(frame=>frame.thumbExtended===true).length,
      countHistogram:Object.fromEntries(Array.from({length:6},(_,n)=>[n,scored.filter(frame=>frame.count===n).length])),
      total:scored.length}];
  }));
  return {
    requested:config,actualDelegate:last?.delegate??camera.delegate,execution:last?.execution??null,
    workerFallback:camera.workerFallback??null,issue,modelReadyMs:initMs,firstInferenceAfterModelMs:ready,
    executionModes:[...new Set(samples.map(frame=>frame.execution))],
    actualDelegates:[...new Set(samples.map(frame=>frame.delegate))],
    frameCount:samples.length,landmarkObservations:samples.filter(frame=>frame.hasLandmarks).length,measurementSpanMs:Number.isFinite(elapsed)?elapsed:null,
    cameraWidth:last?.videoWidth??null,cameraHeight:last?.videoHeight??null,
    cameraFps:Number.isFinite(first?.presentedFrames)&&Number.isFinite(last?.presentedFrames)
      ?rate(last.presentedFrames-first.presentedFrames,elapsed):null,
    processedFps:rate(samples.length-1,elapsed),
    inferenceMs:percentiles(samples.map(frame=>frame.inferenceMs)),
    bitmapMs:percentiles(samples.map(frame=>frame.bitmapMs)),
    nativeDecodeMs:percentiles(samples.map(frame=>frame.decodeMs)),
    backendRoundTripMs:percentiles(samples.map(frame=>frame.roundTripMs)),
    workerRoundTripResidualMs:percentiles(samples.map(frame=>frame.roundTripMs-frame.inferenceMs)),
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
  camera.inferenceOnly=true;
  camera.canvas.hidden=true;
  camera.onDiagnostic=event=>{if(events.length<40)events.push(event);};
  camera.onFailure=reason=>{issue=reason;};
  camera.onFrame=sample=>{
    if(!active())return;
    firstFrame??=performance.now();
    const reading=readRps(sample,camera.video.videoWidth/camera.video.videoHeight||1);
    const offset=sample.capturedMono-startMeasure;
    const expected=offset>=0&&offset<measureMs&&offset%poseMs>=650?poses[Math.floor(offset/poseMs)]:null;
    Object.assign(sample.pipeline,{expected,hasLandmarks:!!sample.has,thumbExtended:reading.fingers?.thumb??null,gesture:reading.value??null,count:sample.has?sample.count:null,reacquired:sample.has&&priorHand===false});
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
    camera.inferenceOnly=false;
    camera.canvas.hidden=false;
  }
  if(active())return summarize(config,samples,intervals,events,
    firstFrame===undefined?null:firstFrame-modelReady,initMs??null,issue??null);
}

let state=labState();
const refreshExports=bindReportExport(()=>{
  const saved=labState();
  return saved.report ? saved : state;
});
const mobileGameplay=/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const gameplayCases=mobileGameplay?[['GAME-REF','']]:[
  ['GAME-REF',''],['GAME-256','&width=256'],['GAME-192','&width=192'],['GAME-ORIGINAL','&inference=original'],
];
function launchGameplay(state){
  const cases=state.recovery?[['GAME-RECOVERY','&recovery=1&width=256&edge=longest&presentation=30']]:gameplayCases;
  const next=cases.find(([code])=>!state.report.runs.some(run=>run.code===code));
  if(!next)return false;
  const [code,options]=next;
  state.gamePending=true;
  saveLab(state);
  $('status').textContent='Starting '+code+'. Keep using Rock, Paper and Scissors.';
  location.assign('../?dev=1&perf=1&lab=1&gameplay=1&case='+code+(options.includes('inference=')?options:'&inference=accelerated'+options));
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
  const unlock=sfx.unlock(true);
  const token=$('grant').value.trim();
  if(token&&!/^[a-f0-9]{48}$/.test(token)){
    $('status').textContent='Enter the 48-character upload code or leave it blank for local storage.';
    busy=false;session=null;return;
  }
  const provenance=await fetch('./build.json').then(response=>response.json()).catch(()=>null);
  if(provenance?.version!==LAB_VERSION||!provenance?.assetRevision){
    $('status').textContent='Versioned build metadata is unavailable. Reload the Performance Lab.';
    session=null;busy=false;return;
  }
  const {commit,platform,variant,assetRevision}=provenance;
  if(session!==owner){busy=false;$('camera').disabled=false;return;}
  state={token:token||null,report:{schema:LAB_SCHEMA,id:crypto.randomUUID(),version:LAB_VERSION,source:commit,
    platform:platform==='android'?'android':'desktop',variant,assetRevision,cameraMs:null,runs:[]}};
  if(provenance.cameraX)state.cameraXBuild=true;
  runs=[];streamReadyMs=null;
  $('report').textContent='Preparing camera…';
  $('camera').textContent='Stop benchmark';
  document.body.classList.add('lab-running');
  try{
    state.focused=true;
    state.recovery=$('programme').value==='recovery';
    const active=()=>session===owner&&!document.hidden;
    if(state.recovery){
      state.acquisition=[];
      const save=()=>{saveLab(state);refreshExports();};
      $('status').textContent='Camera acquisition only. Hold your hand in good light.';
      const cameraError=await camera.startCamera();
      if(cameraError){state.acquisition.push({issue:cameraError});save();}
      else {
        for(const mode of ['video','raf']){
          if(!active())break;
          state.acquisition.push(await sampleAcquisition(camera.video,mode,active));
          save();
        }
        if(variant==='android-native'){
          if(!globalThis.Capacitor?.Plugins?.NativeTracking)state.nativeFailure='NativeTracking not registered';
          else for(const delegate of ['GPU','CPU']){
            if(!active())break;
            const report=await measure({name:'GAME-NATIVE-'+delegate,native:true,worker:true,width:320,delegate},owner);
            if(report){runs.push(report);state.trackingDiagnostics=runs;state.report.runs.push(aggregate(report));save();}
          }
        }
      }
      camera.release();
      camera.invalidateTracker();
      const direct=globalThis.Capacitor?.Plugins?.CameraXTracking;
      if(state.cameraXBuild&&!direct)state.cameraX=[{issue:'CameraXTracking not registered'}];
      if(direct&&active()){
        state.cameraX=[];
        for(const delegate of ['off','GPU','CPU']){
          if(!active())break;
          $('status').textContent='CameraX '+delegate+' · show one hand';
          state.cameraX.push(await sampleCameraX(direct,delegate,active));save();
        }
        if(direct.discardModel)await direct.discardModel().catch(()=>{});
      }
    }
    if($('programme').value==='controlled'){
      state.isolation=await runIsolation({camera,status:$('status'),active,unlock,
        environment:{provenance,dpr:window.devicePixelRatio,viewport:[innerWidth,innerHeight],
          reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches},
        update:partial=>{state.isolation=partial;saveLab(state);refreshExports();},
      });
      state.report.cameraMs=state.isolation.cameraAndModelMs??null;
      for(const stage of state.isolation.stages.filter(item=>item.kind==='measure')){
        const metrics={fps:stage.fps,observations:stage.observations,durationMs:stage.durationMs,busyFrames:stage.busy,
          inferenceP50:stage.timing.inferenceMs.p50,inferenceP95:stage.timing.inferenceMs.p95,
          inferenceP99:stage.timing.inferenceMs.p99,rafP95:stage.timing.rafMs.p95,
          selectionAgeP95:stage.timing.selectedToConsumeMs.p95,labelled:stage.labelled,rpsCorrect:stage.agreement};
        state.report.runs.push({code:'ISO-'+stage.code,requested:'worker',actual:'worker',delegate:'GPU',
          actualDelegate:state.isolation.actualDelegate??null,status:stage.observations?'ok':'failed',
          metrics:Object.fromEntries(Object.entries(metrics).filter(([,value])=>Number.isFinite(value)))});
      }
      saveLab(state);
      if(active()&&variant==='android-native'){
        const nativePlugin=globalThis.Capacitor?.Plugins?.NativeTracking;
        if(!nativePlugin)state.nativeFailure='Capacitor NativeTracking was not registered';
        else{
          const cameraError=await camera.startCamera();
          if(cameraError)state.nativeFailure=cameraError;
          else for(const config of [
            {name:'B04',worker:true,width:320,delegate:'GPU'},
            {name:'GAME-NATIVE-GPU',native:true,worker:true,width:320,delegate:'GPU'},
            {name:'GAME-NATIVE-CPU',native:true,worker:true,width:320,delegate:'CPU'},
          ]){
            if(!active())break;
            const report=await measure(config,owner);
            if(report){runs.push(report);state.trackingDiagnostics=runs;state.report.runs.push(aggregate(report));saveLab(state);refreshExports();}
          }
        }
      }
    }
    if(active())launchGameplay(state);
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
  document.body.classList.remove('lab-running');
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
if(state.focused&&state.gamePending&&new URLSearchParams(location.search).has('resume')&&!launchGameplay(state)){
  state.gamePending=false;state.finished=true;saveLab(state);
}
if(state.report?.runs.length||state.isolation?.stages?.length){
  $('report').textContent=JSON.stringify(state.report??state.isolation,null,2);
  $('status').textContent='Saved report ready to export.';
}
$('upload').onclick=()=>{
  const token=$('grant').value.trim();
  if(state.report?.runs.length&&!state.uploaded&&(/^[a-f0-9]{48}$/.test(token)||state.token)){
    if(token)state.token=token;state.finished=true;state.gamePending=false;saveLab(state);
  }
  void retryUpload();
};
window.addEventListener('online',()=>void retryUpload());
void retryUpload();
