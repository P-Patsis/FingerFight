import test from 'node:test';
import assert from 'node:assert/strict';
import {HandCam,cameraXFrame} from '../js/hands.js';
import {makeHand} from './helpers.js';
import {classify,countHand} from '../js/gestures.js';

test('CameraX hands use the existing observation path once per native frame and release the owner',async()=>{
  const saved={document:globalThis.document,Capacitor:globalThis.Capacitor};
  const classes={remove(){},toggle(){}};
  globalThis.document={documentElement:{classList:classes},hidden:false};
  let pending,stops=0;
  const plugin={
    async permission(){},async prepare(){},async clock(){return {nativeNow:performance.now()};},
    async start(config){assert.equal(config.width,640);assert.equal(config.delegate,'GPU');assert.equal(config.gameplay,true);assert.equal(config.preview,false);},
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
    return {sequence,width:640,height:480,rotation:0,captureMs:now-40,completedMs:now-2,sensorRealtime:true,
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
    assert.equal(camera.frameWidth,640);
    assert.equal(camera.frameHeight,480);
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

test('CameraX sensor landmarks map to upright live and frozen poses for every rotation and camera facing',()=>{
  const upright=makeHand({index:true,middle:true}).map(({x,y},i)=>({x:.12+x*.52,y:.18+y*.66,z:i*.0001}));
  for(const front of [false,true]){
    const classes={remove(){},toggle(){}};
    const cam=new HandCam({}, {classList:classes,getContext:()=>({})});
    cam.facing=front?'user':'environment';
    for(const angle of [0,90,180,270]){
      const swapped=angle===90||angle===270;
      const [width,height]=swapped?[640,480]:[480,640];
      const sensor=upright.map(({x,y,z})=>{
        const positions={0:[x,y],90:[y,1-x],180:[1-x,1-y],270:[1-y,x]};
        const [sx,sy]=positions[angle];
        return {x:sx,y:sy,z:z*480/width};
      });
      const {result,frameSize}=cameraXFrame({rotation:angle,width,height,result:{landmarks:[sensor]}});
      const [hand]=result.landmarks;
      assert.deepEqual(frameSize,{width:480,height:640});
      const ar=frameSize.width/frameSize.height;
      for(let i=0;i<hand.length;i++){
        for(const name of ['x','y','z'])assert.ok(Math.abs(hand[i][name]-upright[i][name])<1e-9);
      }
      assert.equal(classify(hand,ar),classify(upright,ar));
      assert.equal(countHand(hand,ar),countHand(upright,ar));
      const sample={has:true,count:countHand(hand,ar),gesture:classify(hand,ar),hands:[hand],aspect:ar};
      const reveal=cam.snap({mode:'puppet'},{sample});
      assert.deepEqual(reveal.lm[0],upright.map(({x,y})=>[
        Math.round((front?1-x:x)*1000),Math.round(y*1000),
      ]),`rotation ${angle}, front=${front}`);
    }
  }
});
