import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser} from './harness.js';
import {makeHand,ALL} from './helpers.js';
import {HandCam} from '../js/hands.js';
import {drawPlan} from '../js/puppet.js';
test('concurrent camera preparation and try-on load only one tracking model',async()=>{
 const b=installBrowser('?'),video=b.byId.get('video'),canvas=b.byId.get('overlayCanvas');let imports=0,models=0;
 const model={detectForVideo:()=>({landmarks:[]})};
 const cam=new HandCam(video,canvas,{loadVision:async()=>{imports++;await new Promise(r=>setTimeout(r,5));return{FilesetResolver:{forVisionTasks:async()=>({})},HandLandmarker:{createFromOptions:async()=>{models++;return model;}}};}});
 await Promise.all([cam.load(),cam.load(),cam.load()]);await cam.load();assert.equal(imports,1);assert.equal(models,1);assert.equal(cam.landmarker,model);
});
test('stale tracking callbacks cannot restart after try-on is released and match camera restarts',()=>{
 const b=installBrowser('?'),video=b.byId.get('video'),canvas=b.byId.get('overlayCanvas'),frames=[];const raf=globalThis.requestAnimationFrame;
 globalThis.requestAnimationFrame=fn=>{frames.push(fn);return frames.length;};Object.assign(video,{readyState:4,videoWidth:640,videoHeight:480,currentTime:0});
 const cam=new HandCam(video,canvas);let detects=0;cam.landmarker={detectForVideo:()=>{detects++;return{landmarks:[makeHand(ALL)]};}};
 try{cam.run();assert.equal(detects,1);const old=frames.shift();cam.release();video.currentTime=1;cam.run();assert.equal(detects,2);const current=frames.shift();video.currentTime=2;old();assert.equal(detects,2);assert.equal(frames.length,0,'old loop schedules nothing');current();assert.equal(detects,3);assert.equal(cam.snap({mode:'puppet',skin:'cartoon',stack:[]}).count,5);}
 finally{cam.release();globalThis.requestAnimationFrame=raf;}
});
test('a failed puppet path restores its canvas before fallback/next rendering',()=>{
 const path=globalThis.Path2D;globalThis.Path2D=class{constructor(){throw new Error('lost drawing context');}};let depth=0;
 const ctx={save(){depth++;},restore(){depth--;},setTransform(){}};
 try{assert.throws(()=>drawPlan(ctx,[{m:[1,0,0,1,0,0],shapes:[{d:'M0 0',opacity:1}]}]),/lost drawing context/);assert.equal(depth,0);}finally{globalThis.Path2D=path;}
});

test('a late video playback failure cannot stop a newer camera session', async () => {
 const b=installBrowser('?'),video=b.byId.get('video'),canvas=b.byId.get('overlayCanvas');
 let rejectPlayback,signalPlaybackStarted,playCalls=0,stopped=0;
 const playbackStarted=new Promise(resolve=>{signalPlaybackStarted=resolve;});
 video.play=()=>{
  if(++playCalls!==1)return Promise.resolve();
  signalPlaybackStarted();
  return new Promise((resolve,reject)=>{rejectPlayback=reject;});
 };
 const track=()=>({readyState:'live',stop(){this.readyState='ended';stopped++;}});
 const oldTrack=track(),newTrack=track();
 const streams=[{getTracks:()=>[oldTrack]},{getTracks:()=>[newTrack]}];
 navigator.mediaDevices={getUserMedia:async()=>streams.shift()};
 const camera=new HandCam(video,canvas);
 try {
  const first=camera.startCamera();
  await playbackStarted;
  camera.release();
  assert.equal(await camera.startCamera(),null);
  rejectPlayback(new Error('Old playback was interrupted'));
  assert.equal(await first,'cancelled');
  assert.equal(camera.cameraOn,true);
  assert.equal(newTrack.readyState,'live');
  assert.equal(stopped,1);
 } finally {camera.release();}
});

test('checking camera permission in the lobby does not wait for hidden video playback',async()=>{
 const b=installBrowser('?'),video=b.byId.get('video'),canvas=b.byId.get('overlayCanvas');
 let stopped=false;
 video.play=()=>{throw new Error('Hidden video cannot play');};
 navigator.mediaDevices={getUserMedia:async()=>({getTracks:()=>[{stop(){stopped=true;}}]})};
 const camera=new HandCam(video,canvas);
 assert.equal(await camera.startCamera({playback:false}),null);
 camera.stopCamera();
 assert.equal(stopped,true);
});

test('video callbacks skip obsolete frames, ignore duplicates and cancel on pause',()=>{
 const browser=installBrowser('?');
 const video=browser.byId.get('video'),canvas=browser.byId.get('overlayCanvas');
 const callbacks=new Map();
 let nextId=0, detects=0;
 video.requestVideoFrameCallback=fn=>{callbacks.set(++nextId,fn);return nextId;};
 video.cancelVideoFrameCallback=id=>callbacks.delete(id);
 Object.assign(video,{readyState:4,videoWidth:640,videoHeight:480,currentTime:0});
 const camera=new HandCam(video,canvas),trace=[];
 camera.landmarker={detectForVideo:()=>{detects++;return {landmarks:[]};}};
 camera.onTiming=sample=>trace.push(sample);
 const emit=(mediaTime,presentedFrames)=>{
   assert.equal(callbacks.size,1);
   video.currentTime=mediaTime;
   const callback=callbacks.values().next().value;
   callback(performance.now(),{mediaTime,presentedFrames,captureTime:performance.now()-40});
   return callback;
 };
 try{
   camera.run();
   assert.equal(detects,0,'waits for video rather than running on an unchanged display frame');
   emit(1,1);emit(1,1);
   const stale=emit(1.1,4);
   assert.equal(detects,2);
   assert.equal(trace.at(-1).skippedVideoFrames,2);
   assert.ok(trace.at(-1).observationAgeAtDrawMs>=40);
   camera.pause();
   assert.equal(callbacks.size,0);
   stale(performance.now(),{mediaTime:2,presentedFrames:5});
   assert.equal(detects,2);
   assert.equal(HandCam.resources().inferenceLoops,0);
 }finally{camera.release();}
});

test('worker results keep selection time and discard stale camera and round callbacks',async()=>{
 const browser=installBrowser('?');
 const video=browser.byId.get('video'),canvas=browser.byId.get('overlayCanvas');
 let frameCallback,resolveFrame,requests=0,deliveries=0,ticket='round-1';
 video.requestVideoFrameCallback=callback=>{frameCallback=callback;return 1;};
 video.cancelVideoFrameCallback=()=>{};
 Object.assign(video,{readyState:4,videoWidth:640,videoHeight:480,currentTime:0});
 const camera=new HandCam(video,canvas);
 camera.observationScope=()=>ticket;
 camera.inference={busy:false,detect(){
   requests++;this.busy=true;
   return new Promise(resolve=>{resolveFrame=()=>{
     this.busy=false;resolve({result:{landmarks:[makeHand(ALL)]},inferenceMs:100});
   };});
 }};
 camera.onFrame=sample=>{
   deliveries++;
   assert.equal(sample.asynchronous,true);
   assert.ok(sample.inferenceEndedMono>=sample.capturedMono);
   assert.equal(sample.puppetPaintMs,undefined,'input precedes puppet rendering');
   assert.equal(sample.count,5);
 };
 const emit=mediaTime=>frameCallback(performance.now(),{mediaTime});
 try{
   camera.run();emit(1);emit(2);
   assert.equal(requests,1,'busy frames are skipped before transfer');
   resolveFrame();await Promise.resolve();
   assert.equal(deliveries,1);
   emit(3);
   ticket='round-2';
   resolveFrame();await Promise.resolve();
   assert.equal(deliveries,1,'result from an obsolete round ticket is dropped');
   emit(4);camera.pause();camera.run();
   resolveFrame();await Promise.resolve();
   assert.equal(deliveries,1);
 }finally{camera.release();}
});
