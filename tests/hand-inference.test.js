import test from 'node:test';
import assert from 'node:assert/strict';
import {HandInference,inferenceWorkerCount} from '../js/hand-inference.js';

test('worker client keeps one frame in flight and closes a bitmap from a cancelled session',async()=>{
 const previous=globalThis.createImageBitmap;
 let resolveBitmap,copies=0,closed=0,terminated=0;
 globalThis.createImageBitmap=()=>{copies++;return new Promise(resolve=>{resolveBitmap=resolve;});};
 const worker={terminate(){terminated++;},postMessage(){assert.fail('closed worker must not receive a frame');}};
 const client=new HandInference(worker);
 try{
   const pending=client.detect({},1);
   assert.equal(await client.detect({},2),null);
   assert.equal(copies,1);
   client.close();
   resolveBitmap({close(){closed++;}});
   assert.equal(await pending,null);
   assert.equal(closed,1);
   assert.equal(terminated,1);
   assert.equal(inferenceWorkerCount(),0);
 }finally{client.close();globalThis.createImageBitmap=previous;}
});

test('worker client transfers ownership and ignores unrelated replies', async()=>{
 const previous=globalThis.createImageBitmap;
 const frame={close(){assert.fail('should be disposed in the worker');}};
 globalThis.createImageBitmap=async()=>frame;
 const worker={terminate(){},postMessage(message,transfer){
   assert.equal(transfer[0],frame);
   this.onmessage({data:{id:message.id+1,error:'unrelated'}});
   this.onmessage({data:{id:message.id,result:{landmarks:[]},inferenceMs:10}});
 }};
 const client=new HandInference(worker);
 try{assert.equal((await client.detect({},123)).inferenceMs,10);}
 finally{client.close();globalThis.createImageBitmap=previous;}
});

test('worker inference errors retain operation, delegate and timing',async()=>{
 const worker={terminate(){},postMessage({id}){
   this.onmessage({data:{id,error:'RuntimeError',message:'GL context lost',operation:'detect',delegate:'GPU',elapsedMs:22}});
 }};
 const client=new HandInference(worker);
 try{
   await assert.rejects(client.load({}),error=>
     error.name==='RuntimeError'&&error.message==='GL context lost'&&error.operation==='detect'&&
     error.delegate==='GPU'&&error.elapsedMs===22);
 }finally{client.close();}
});

test('long-edge mode bounds portrait frames without altering the legacy width profile', async()=>{
 const original=globalThis.createImageBitmap;
 const sizes=[];
 globalThis.createImageBitmap=async(_video,options)=>{sizes.push(options);return {close(){}};};
 const worker={terminate(){},postMessage({id}){this.onmessage({data:{id,result:{landmarks:[]}}});}};
 const client=new HandInference(worker);
 const video={videoWidth:360,videoHeight:480};
 try{
   await client.detect(video,1,320);
   await client.detect(video,2,320,undefined,true);
   assert.deepEqual(sizes.map(({resizeWidth,resizeHeight})=>[resizeWidth,resizeHeight]),[[320,427],[240,320]]);
 }finally{client.close();globalThis.createImageBitmap=original;}
});
