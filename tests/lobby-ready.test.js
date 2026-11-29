import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser,peers,Conn,until} from './harness.js';

test('Ready waits for camera preparation, retries failure, and works before an opponent joins',async()=>{
 const browser=installBrowser(''),$=id=>browser.byId.get(id);
 const {HandCam}=await import('../js/hands.js');
 let letCameraFinish;
 const firstCamera=new Promise(resolve=>{letCameraFinish=resolve;});
 const oldLoad=HandCam.prototype.load,oldStart=HandCam.prototype.startCamera;
 let attempts=0;
 HandCam.prototype.load=async()=>{};
 HandCam.prototype.startCamera=async()=>++attempts===1?firstCamera:null;
 try{
  await import('../js/main.js');
  $('nameInput').value='Host';
  await $('createBtn').onclick();
  assert.equal($('startBtn').disabled,false);
  const ready=$('startBtn').onclick();
  assert.equal($('startBtn').textContent,'Setting up…');
  letCameraFinish('Camera permission denied.');
  await ready;
  assert.equal($('camStatus').textContent,'Camera permission denied.');
  assert.equal($('startBtn').textContent,'Retry camera');
  assert.equal($('startBtn').disabled,false);
  await $('startBtn').onclick();
  assert.equal($('startBtn').textContent,'Cancel ready');
  const connection=new Conn(),host=peers.find(peer=>peer.id?.startsWith('ffight-p-'));
  host.emit('connection',connection);connection.emit('open');
  connection.emit('data',{t:'hello',v:2,kind:'private',name:'Guest'});
  $('acceptBtn').onclick();
  await until(()=>connection.sent.some(msg=>msg.t==='welcome'),'guest accepted');
  assert.equal(connection.sent.find(msg=>msg.t==='welcome').ready,true);
  assert.deepEqual(browser.visible(),['lobby']);
  assert.ok(!connection.sent.some(msg=>msg.t==='start'),'the second player must also press Ready');
 }finally{
  HandCam.prototype.load=oldLoad;HandCam.prototype.startCamera=oldStart;
  $('leaveBtn').onclick?.();
 }
});
