import test from 'node:test';
import assert from 'node:assert/strict';
import { installBrowser, until as poll, peers, Conn, FakePeer } from './harness.js';
import { HandCam } from '../js/hands.js';
import { effectiveMax, effectiveMin, liveRoundSeconds, normalizeSettings } from '../js/logic.js';
import { synchronizedStart } from '../js/round-clock.js';

const browser=installBrowser('?'),$=id=>browser.byId.get(id);
const listeners=new Map();
document.addEventListener=(name,fn)=>listeners.set(name,[...listeners.get(name)||[],fn]);
const originalNow=Date.now;
const until=(condition,message)=>{
  const deadline=performance.now()+5000;
  return poll(()=>{
    if(condition())return true;
    if(performance.now()>deadline)throw Error(message);
    return false;
  },message);
};
let clock=1_000_000,camera,opens=0,modelReady;
Date.now=()=>clock;
HandCam.prototype.load=async function(){camera=this;await modelReady;};
HandCam.prototype.startCamera=async function(){
  opens++;
  Object.assign(this.video,{readyState:2,videoWidth:640,videoHeight:480});
  const track={readyState:'live',stop(){this.readyState='ended';}};
  this.stream={getTracks:()=>[track]};
  return null;
};
HandCam.prototype.run=function(){this.running=true;};
await import('../js/main.js');

const phase=()=>$('mid').dataset.phase;
function advance(ms=0, hidden=false){
  clock+=ms;
  document.hidden=hidden;
  for(const fn of listeners.get('visibilitychange')||[])fn();
}
const frame=(has=false,count=0,proof={})=>{
  const sample={has,count,gesture:null,hands:[],previewRendered:true,inferenceEndedMono:performance.now(),streamGeneration:camera.gen,...(!has&&phase()==='intro'?{capturedMono:performance.now()}:{}),...proof};
  camera.samples=[sample];
  camera.onFrame(sample);
};

test.after(()=>{Date.now=originalNow;});

test('default live pacing respects the range floor and leaves explicitly set timers fixed',()=>{
  const settings=normalizeSettings({quickRounds:true,adaptiveTimer:true});
  assert.deepEqual([1,2,3,4,5,6,7,8].map(n=>effectiveMax(settings,n)),[5,5,4,4,3,3,2,2]);
  assert.deepEqual([1,2,3,4,5,6,7,20].map(n=>liveRoundSeconds(settings,n)),[6,5,5,4,4,3,3,3]);
  assert.equal(effectiveMin(settings,7),1);
  assert.equal(effectiveMax({...settings,maxFingers:8},3),7);
  assert.equal(effectiveMax({...settings,shrink:false},7),5);
  assert.equal(liveRoundSeconds({...settings,adaptiveTimer:false,seconds:9},7),9);
  assert.equal(liveRoundSeconds({seconds:5},1),5);
});

test('one host schedule maps to both clocks and rejects excessive network latency',()=>{
  const plan=synchronizedStart(5000,2050,3450,6500,6800);
  assert.deepEqual(plan,{start:7700,guestStart:4700});
  assert.equal(synchronizedStart(5000,2050,3450,11000),null);
});

test('the first displayed inference gates six usable seconds and the next round reuses the stream',async()=>{
  let finishModel;
  modelReady=new Promise(resolve=>{finishModel=resolve;});
  const lobby=$('computerBtn').onclick();
  await until(()=>opens===1&&camera,'permission probe runs while model is loading');
  assert.equal($('game').hidden,true);
  await until(()=>!camera.cameraOn,'permission probe releases its stream while the model loads');
  finishModel();
  await lobby;
  await until(()=>!$('startBtn').disabled&&camera,'practice lobby');
  await $('startBtn').onclick();
  advance(300);
  await until(()=>camera.running,'cold camera running');
  assert.equal(phase(),'intro');
  assert.equal($('camBox').classList.contains('camera-starting'),true);
  frame(false,0,{inferenceEndedMono:undefined});
  frame(false,0,{streamGeneration:-1});
  frame(false,0,{capturedMono:performance.now()-3000});
  camera.video.videoWidth=0;frame();camera.video.videoWidth=640;
  advance(4700);
  assert.equal(phase(),'intro','stream playback alone cannot start the round');
  advance(0,true);
  assert.equal(phase(),'paused');
  advance(45000,true);
  assert.deepEqual(browser.visible(),['game']);
  advance(0,false);
  await until(()=>camera.running,'camera restarted after minimizing during preparation');
  frame(false,0,{previewRendered:false});
  await until(()=>phase()==='tracking','first inference enables gameplay even if the overlay skipped drawing');
  assert.equal($('timerNum').textContent,'6');
  assert.equal($('camBox').classList.contains('camera-starting'),false);
  const originalSnap=camera.snap;
  const photo='data:image/jpeg;base64,/9j/fixture';
  camera.snap=(style,options)=>({...originalSnap.call(camera,style,options),photo});
  frame(true,9);
  frame(false);
  camera.snap=originalSnap;
  assert.equal($('liveCount').textContent,'Show your hand');
  assert.equal($('liveCountLabel').textContent,'Selected: 5');
  let flipped=false;
  camera.flip=async()=>{flipped=true;return null;};
  await $('flipBtn').onclick();
  assert.equal(flipped,true);
  assert.equal(phase(),'tracking');
  assert.equal($('timerNum').textContent,'6','flipping does not reset the timer');
  const warmOpens=opens;
  advance(5999);
  assert.equal(phase(),'tracking');
  assert.equal($('timerNum').textContent,'1');
  advance(1);
  advance(75);
  assert.equal(phase(),'result');
  assert.equal(camera.cameraOn,true,'the camera stays warm after the lock');
  assert.equal($('bottomContent').querySelector('.round-picture')?.children.find(node=>node.tagName==='IMG')?.src,photo,'CPU reveal uses the accepted frame photo');
  advance(2500);
  await until(()=>phase()==='intro'&&camera.running,'second camera is processing');
  assert.equal(opens,warmOpens,'round two reuses the already open camera');
  frame(false);
  advance(1151);
  await until(()=>phase()==='tracking','round two visible');
  assert.equal($('timerNum').textContent,'5');
  advance(2000);
  assert.equal($('timerNum').textContent,'3');
  advance(0,true);
  assert.equal(camera.cameraOn,false,'backgrounding releases the stream');
  assert.equal(phase(),'paused');
  advance(45000,true);
  assert.equal(phase(),'paused','time in the background does not expire practice');
  advance(0,false);
  await until(()=>camera.running,'camera reopened');
  assert.equal(phase(),'intro');
  frame(false);
  await until(()=>phase()==='tracking','practice round restored');
  assert.equal($('timerNum').textContent,'3','same time remains after returning');
  assert.equal($('liveCount').textContent,'Show your hand');
  frame(true,2);
  frame(false);
  assert.equal($('liveCount').textContent,'Show your hand');
  assert.equal($('liveCountLabel').textContent,'Selected: 2');
  frame(true,0);
  frame(false);
  assert.equal($('liveCount').textContent,'Show your hand');
  assert.equal($('liveCountLabel').textContent,'Selected: 0');
  assert.equal($('handWarning').hidden,true);
  advance(3000);
  advance(75);
  assert.equal(phase(),'result');
  $('leaveBtn').onclick();
  assert.deepEqual(browser.visible(),['menu']);
});

test('a live host waits for remote readiness and acknowledgement before running the shared clock',async()=>{
  await $('createBtn').onclick();
  const peer=peers.find(p=>p.id?.startsWith('ffight-p-'));
  const guest=new Conn();
  peer.emit('connection',guest);
  guest.emit('open');
  guest.emit('data',{t:'hello',v:2,kind:'private',cameraClock:1,name:'Guest'});
  $('acceptBtn').onclick();
  guest.emit('data',{t:'ready',ready:true});
  await $('startBtn').onclick();
  advance(300);
  await until(()=>camera.running,'local camera active');
  const startOfRound=guest.sent.find(m=>m.t==='round');
  assert.ok(startOfRound?.ticket);
  frame(false);
  await until(()=>$('cameraPrepLine').textContent.includes('both cameras'),'local frame committed');
  advance(1600);
  assert.equal(guest.sent.some(m=>m.t==='camera-start'),false);
  assert.equal(phase(),'intro');
  const offset=7000;
  guest.emit('data',{t:'camera-ready',n:1,ticket:startOfRound.ticket,received:startOfRound.sent+50+offset,ready:clock-50+offset});
  await until(()=>guest.sent.some(m=>m.t==='camera-start'),'peer clock scheduled');
  const plan=guest.sent.find(m=>m.t==='camera-start');
  assert.ok(plan);
  assert.equal(phase(),'intro','the countdown is hidden while armed');
  advance(Math.floor((plan.start-offset-clock)/3)+2);
  assert.deepEqual(guest.sent.filter(m=>m.t==='camera-start'),[plan,plan],'a missing acknowledgement retries the same start');
  guest.emit('data',{t:'camera-armed',n:1,ticket:startOfRound.ticket});
  advance(plan.start-offset-clock-1);
  assert.equal(phase(),'intro');
  advance(1);
  assert.equal(phase(),'tracking');
  assert.equal($('timerNum').textContent,'6');
  $('leaveBtn').onclick();
  assert.equal(camera.cameraOn,false);
});

test('missing usable video times out and releases the camera without scoring',async()=>{
  await $('computerBtn').onclick();
  await until(()=>!$('startBtn').disabled&&camera,'practice lobby ready');
  await $('startBtn').onclick();
  advance(300);
  await until(()=>camera.running,'stream started');
  assert.equal(phase(),'intro');
  advance(15000);
  assert.deepEqual(browser.visible(),['game']);
  assert.match($('cameraPrepLine').textContent,/readiness timed out/);
  assert.equal(camera.cameraOn,false);
  assert.equal($('cameraRetry').hidden,false);
  $('cameraRetry').onclick();
  await until(()=>camera.running,'retry starts a new camera attempt');
  assert.equal($('roundLabel').textContent,'ROUND 1');
  frame();
  await until(()=>phase()==='tracking','a usable preview allows the retried round');
  assert.equal($('timerNum').textContent,'6');
  $('leaveBtn').onclick();
});

test('a live guest acknowledges only a ready camera and starts on the host deadline',async()=>{
  let connection;
  const host=new FakePeer('ffight-p-ABCDEFGHJKLMNPQR');
  const settings=normalizeSettings({quickRounds:true,adaptiveTimer:true,seconds:5});
  host.on('connection',conn=>{
    connection=conn;
    conn.on('data',m=>{
      if(m.t==='hello')conn.send({t:'welcome',v:2,kind:'private',cameraClock:1,name:'Host',ready:true,settings});
    });
  });
  $('codeInput').value='ABCD-EFGH-JKLM-NPQR';
  await $('joinBtn').onclick();
  await until(()=>connection&&$('nameHost').textContent==='Host','guest joined');
  await $('startBtn').onclick();
  connection.send({t:'start',settings});
  await until(()=>browser.visible()[0]==='game','guest match started');
  const ticket='host-round';
  connection.send({t:'round',n:1,sent:clock-50,ticket});
  await until(()=>phase()==='intro'&&camera.running,'guest camera is initialising');
  connection.send({t:'camera-start',n:1,ticket,start:clock+500});
  await new Promise(resolve=>setTimeout(resolve,30));
  advance(50);
  assert.equal(connection.received.some(m=>m.t==='camera-armed'),false);
  assert.match($('roleLabel').children[0].textContent,/GUESS TO HIT/);
  frame(false);
  await until(()=>connection.received.some(m=>m.t==='camera-ready'),'guest announced readiness');
  const start=clock+700;
  connection.send({t:'camera-start',n:1,ticket,start});
  await until(()=>connection.received.some(m=>m.t==='camera-armed'),'guest acknowledged the deadline');
  connection.send({t:'camera-start',n:1,ticket,start});
  await until(()=>connection.received.filter(m=>m.t==='camera-armed').length===2,'guest acknowledges the retry');
  advance(699);
  assert.equal(phase(),'intro');
  advance(1);
  assert.equal(phase(),'tracking');
  assert.equal($('timerNum').textContent,'6');
  $('leaveBtn').onclick();
  host.destroy();
});

test('a scissors lock survives image capture crossing the acquisition deadline', async()=>{
  const {makeHand}=await import('./helpers.js');
  const {Computer}=await import('../js/computer.js');
  const choose=Computer.prototype.lightning;
  Computer.prototype.lightning=()=> 'paper';
  await $('computerBtn').onclick();
  $('shrinkBtn').onclick();
  await $('startBtn').onclick();
  try{
    advance(300);
    for(let n=1;n<=2;n++){
      await until(()=>camera?.running,'normal camera');
      frame(false);
      advance(n===1?1860:1160);
      await until(()=>phase()==='tracking','normal round ready');
      advance(n===1?6001:5001);
      advance(75);
      assert.equal(phase(),'result');
      advance(2300);
    }
    assert.equal($('roundLabel').textContent,'LIGHTNING ROUND');
    await until(()=>camera?.running,'lightning camera');
    frame(false);
    advance(2010);
    await until(()=>phase()==='tracking','lightning tracking');
    const openBefore=opens;
    advance(9340);
    const snap=camera.snap;
    camera.snap=()=>{throw Error('synthetic image capture failure');};
    try{
      const scissors=makeHand({index:true,middle:true});
      camera.onFrame({has:true,hands:[makeHand({})]});
      assert.equal($('liveCount').textContent,'ROCK');
      // At a low frame rate the first valid change arrives well inside the final second.
      advance(30);
      camera.onFrame({has:true,hands:[scissors]});
      assert.equal($('liveCount').textContent,'SCISSORS');
      assert.equal($('liveReadout').dataset.state,'found');
      assert.equal($('bottomContent').dataset.frameState,'detected');
      assert.equal(camera.cameraOn,true,'camera stays active while the window is actionable');
      camera.onFrame({has:false,hands:[],capturedAt:Date.now()});
      assert.equal($('liveCount').textContent,'Show your hand');
      assert.equal($('liveCountLabel').textContent,'Selected: SCISSORS');
      const lastEligible=Date.now()+18;
      advance(25);
      camera.onFrame({has:true,hands:[scissors],capturedAt:lastEligible});
      assert.equal($('liveCount').textContent,'SCISSORS','a pre-deadline sample can be processed during settling');
      camera.onFrame({has:true,hands:[makeHand({})],capturedAt:Date.now()});
      assert.equal($('liveCount').textContent,'SCISSORS','an after-deadline observation cannot replace the accepted display');
      advance(75);
      assert.equal(phase(),'result');
      assert.equal($('roleLabel').children[0].textContent,'SCISSORS');
      advance(3500);
      assert.equal($('roundLabel').textContent,'ROUND 3');
      assert.equal(opens,openBefore,'the stream is reused after Lightning');
    }finally{camera.snap=snap;}
  }finally{
    Computer.prototype.lightning=choose;
    $('leaveBtn').onclick();
  }
});
