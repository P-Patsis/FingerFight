import test from 'node:test';
import assert from 'node:assert/strict';
import {HandCam} from '../js/hands.js';
import {makeHand} from './helpers.js';

test('CameraX hands use the existing observation path once per native frame and release the owner',async()=>{
  const saved={document:globalThis.document,Capacitor:globalThis.Capacitor};
  const classes={remove(){},toggle(){}};
  globalThis.document={documentElement:{classList:classes},hidden:false};
  let pending,stops=0;
  const plugin={
    async permission(){},async prepare(){},async clock(){return {nativeNow:performance.now()};},
    async start(config){assert.equal(config.width,640);assert.equal(config.delegate,'GPU');assert.equal(config.gameplay,true);},
    async sampling({active}){if(!active&&pending){pending(undefined);pending=undefined;}},
    async viewport(){return {visible:false};},
    async stop(){stops++;},
    next(){assert.equal(pending,undefined);return new Promise(resolve=>{pending=packet=>{pending=undefined;resolve(packet);};});},
  };
  globalThis.Capacitor={Plugins:{CameraXTracking:plugin}};
  const camera=new HandCam({classList:classes,pause(){},videoWidth:0,videoHeight:0,readyState:0},
    {classList:classes,getContext:()=>({clearRect(){}})});
  const frames=[];
  const packet=(sequence,landmarks)=>{
    const now=performance.now();
    return {sequence,width:640,height:480,rotation:90,captureMs:now-40,completedMs:now-2,sensorRealtime:true,
      inferenceMs:35,result:{landmarks}};
  };
  try{
    camera.configureCameraX('GPU');
    camera.inferenceOnly=true;
    camera.onFrame=s=>frames.push(s);
    assert.equal(await camera.startCamera({playback:false}),null);
    assert.equal(camera.cameraOn,false);
    await camera.load();
    assert.equal(await camera.startCamera(),null);
    camera.run();
    await Promise.resolve();
    pending(packet(1,[makeHand({index:true,middle:true})]));
    await Promise.resolve();
    assert.equal(frames.length,1);
    assert.equal(frames[0].count,2);
    assert.equal(camera.frameWidth,480);
    assert.equal(camera.frameHeight,640);
    pending(packet(1,[]));
    await Promise.resolve();
    assert.equal(frames.length,1);
    pending(packet(2,[]));
    await Promise.resolve();
    assert.equal(frames.length,2);
    assert.equal(frames[1].has,false);
  }finally{
    await camera.dispose();
    await Promise.resolve();
    Object.assign(globalThis,saved);
  }
  assert.equal(camera.cameraOn,false);
  assert.equal(stops,1);
});
