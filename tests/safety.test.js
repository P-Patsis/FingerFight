// Camera and network safety, in isolation: the camera is truly switched off after use, and strangers are reached
// only through the relay (so they never learn an IP address).
import test from 'node:test';
import assert from 'node:assert/strict';
import { HandCam } from '../js/hands.js';
import { Link, newPeer } from '../js/net.js';

function fakeCamera() {
  const tracks = [{ readyState: 'live', stop() { this.readyState = 'ended'; } }];
  const stream = { getTracks: () => tracks };
  Object.defineProperty(globalThis, 'navigator', { value: { mediaDevices: { getUserMedia: async () => stream } }, configurable: true });
  const video = { srcObject: null, classList: { toggle() {} }, play: async () => {}, pause() {}, videoWidth: 640, videoHeight: 480 };
  const canvas = { getContext: () => ({ clearRect() {} }), classList: { toggle() {} }, width: 0, height: 0 };
  return { tracks, cam: new HandCam(video, canvas), video };
}

test('the camera is off until a guess window opens and is really off (tracks stopped) after release()', async () => {
  const { tracks, cam, video } = fakeCamera();
  assert.equal(cam.cameraOn, false, 'not on before startCamera');
  assert.equal(await cam.startCamera(), null);
  assert.equal(cam.cameraOn, true);
  cam.samples = [{ has: true, count: 3, gesture: null, hands: [] }];
  cam.release();
  assert.equal(tracks[0].readyState, 'ended', 'the track is stopped, so the phone camera light goes out');
  assert.equal(cam.cameraOn, false);
  assert.equal(video.srcObject, null, 'the video element holds no stream');
  assert.deepEqual(cam.samples, [], 'old frames are forgotten');
});

test('stopCamera is safe to call when no camera was ever started', () => {
  const { cam } = fakeCamera();
  cam.stopCamera(); cam.release();
  assert.equal(cam.cameraOn, false);
});

test('relay-only connections for strangers; normal ones otherwise', () => {
  const seen = [];
  globalThis.Peer = function (...a) { seen.push(a); this.on=()=>{}; };
  newPeer('x', true); newPeer(null, true); newPeer('y', false);
  assert.equal(seen[0][1].config.iceTransportPolicy, 'relay');
  assert.equal(seen[1][0].config.iceTransportPolicy, 'relay');
  assert.equal(seen[2][1].config.iceTransportPolicy, undefined);
  const l = new Link({}, { relay: true });
  assert.equal(l.relay, true);
  assert.equal(new Link({}).relay, false);
});

test('unsolicited video and audio calls are rejected without answering',()=>{
  globalThis.Peer=class {
    on(event,handler){this[event]=handler;}
  };
  const peer=newPeer('local');
  for(const kind of ['video','audio']){
    let closed=false;
    peer.call({kind,close(){closed=true;},answer(){assert.fail('An unsolicited call was answered');}});
    assert.ok(closed,kind);
  }
});
test('the page ships a content-security policy with no plugins, no <base>, no form posts', async () => {
  const fs = await import('node:fs');
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /Content-Security-Policy[^>]*object-src 'none'[^>]*base-uri 'none'[^>]*form-action 'none'/);
  assert.match(html, /no-referrer/);
});

test('a camera that arrives AFTER release() is switched off again (permission prompt still open when the player left)', async () => {
  const tracks = [{ readyState: 'live', stop() { this.readyState = 'ended'; } }];
  let grant;
  const pending = new Promise(r => { grant = () => r({ getTracks: () => tracks, getVideoTracks: () => tracks }); });
  Object.defineProperty(globalThis, 'navigator', { value: { mediaDevices: { getUserMedia: () => pending } }, configurable: true });
  const video = { srcObject: null, classList: { toggle() {} }, play: async () => {}, pause() {}, videoWidth: 640, videoHeight: 480 };
  const cam = new HandCam(video, { getContext: () => ({ clearRect() {} }), classList: { toggle() {} }, width: 0, height: 0 });
  const started = cam.startCamera();
  cam.release();                                   // the player leaves while the camera is still starting
  grant();
  assert.equal(await started, 'cancelled');
  assert.equal(tracks[0].readyState, 'ended', 'the late stream was stopped, not left running');
  assert.equal(cam.cameraOn, false);
  assert.equal(video.srcObject, null);
});

test('if the camera ends by itself (permission revoked, unplugged) the game is told and nothing keeps running', async () => {
  const handlers = [];
  const tracks = [{ readyState: 'live', stop() { this.readyState = 'ended'; }, addEventListener: (e, h) => handlers.push([e, h]) }];
  const stream = { getTracks: () => tracks, getVideoTracks: () => tracks };
  Object.defineProperty(globalThis, 'navigator', { value: { mediaDevices: { getUserMedia: async () => stream } }, configurable: true });
  const video = { srcObject: null, classList: { toggle() {} }, play: async () => {}, pause() {}, videoWidth: 640, videoHeight: 480 };
  const cam = new HandCam(video, { getContext: () => ({ clearRect() {} }), classList: { toggle() {} }, width: 0, height: 0 });
  let lost = 0; cam.onLost = () => lost++;
  assert.equal(await cam.startCamera(), null);
  assert.ok(handlers.some(([e]) => e === 'ended'), 'listens for the track ending');
  tracks[0].readyState = 'ended';
  handlers.find(([e]) => e === 'ended')[1]();      // the OS ended the track
  assert.equal(lost, 1);
  assert.equal(cam.cameraOn, false);
  assert.equal(video.srcObject, null);
});

test('a stalled video clears the old pose, releases the stream and invalidates scheduled inference',async t=>{
  const {cam,video}=fakeCamera();
  const callbacks=[];
  t.mock.method(performance,'now',()=>clock);
  const previous=globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame=callback=>callbacks.push(callback);
  t.after(()=>{globalThis.requestAnimationFrame=previous;});
  let clock=10,inferences=0,clears=0;
  cam.ctx.clearRect=()=>{clears++;};
  cam.landmarker={detectForVideo(){inferences++;return {landmarks:[]};}};
  video.readyState=2;video.currentTime=1;
  await cam.startCamera();
  const failures=[],events=[];
  cam.onFailure=stage=>failures.push(stage);
  cam.onDiagnostic=event=>events.push(event);
  cam.run();cam.run();
  assert.equal(inferences,1);
  assert.equal(callbacks.length,1);
  clock+=2600;callbacks.shift()();
  assert.deepEqual(failures,['frame-stall']);
  assert.equal(cam.cameraOn,false);
  assert.equal(cam.running,false);
  assert.deepEqual(cam.samples,[]);
  assert.ok(clears>=2);
  assert.deepEqual(events.map(e=>e.stage),['first-frame','first-inference','frame-stall']);
});

test('a stopped camera cannot reopen in a delayed switch enumeration',async()=>{
  const {cam}=fakeCamera();
  await cam.startCamera();
  let finishEnumeration, attempts=0;
  navigator.mediaDevices.getUserMedia=async()=>{attempts++;throw Object.assign(Error(),{name:'NotFoundError'});};
  navigator.mediaDevices.enumerateDevices=()=>new Promise(resolve=>{finishEnumeration=resolve;});
  const switching=cam.flip();
  while(!finishEnumeration)await Promise.resolve();
  cam.release();
  finishEnumeration([{kind:'videoinput',deviceId:'alternate'}]);
  assert.equal(await switching,'cancelled');
  assert.equal(attempts,1);
  assert.equal(cam.cameraOn,false);
});

test('a GPU WASM abort falls back once and resumes frames without opening a new stream',async t=>{
  const {cam,video}=fakeCamera();
  const callbacks=[];
  const previous=globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame=callback=>callbacks.push(callback);
  t.after(()=>{globalThis.requestAnimationFrame=previous;cam.release();});
  t.mock.timers.enable({apis:['setTimeout']});
  let closed=0,created=0,frames=0;
  cam.delegate='GPU';
  cam.landmarker={detectForVideo(){throw Error('RuntimeError: Aborted()');},close(){closed++;}};
  cam.make=async delegate=>{
    assert.equal(delegate,'CPU');created++;
    return {detectForVideo:()=>({landmarks:[]})};
  };
  let diagnostic;
  cam.onDiagnostic=event=>{if(event.stage==='gpu-fallback')diagnostic=event;};
  cam.onFrame=()=>frames++;
  video.readyState=2;video.currentTime=1;
  await cam.startCamera();
  const stream=cam.stream;
  cam.run();
  await cam.pendingCpu;
  t.mock.timers.tick(250);
  video.currentTime=2;
  callbacks.shift()();
  assert.equal(closed,1);
  assert.equal(created,1);
  assert.equal(frames,1);
  assert.equal(cam.stream,stream);
  assert.equal(diagnostic.code,'wasm-abort');
  assert.equal(diagnostic.delegate,'GPU');
});

test('cold camera may wait for its first video frame without triggering the running stall watchdog',async t=>{
  const {cam,video}=fakeCamera();
  let clock=0;
  const callbacks=[];
  t.mock.method(performance,'now',()=>clock);
  const previous=globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame=callback=>callbacks.push(callback);
  t.after(()=>{globalThis.requestAnimationFrame=previous;cam.release();});
  cam.landmarker={detectForVideo:()=>({landmarks:[]})};
  cam.onFailure=stage=>assert.fail(stage);
  let frames=0;cam.onFrame=()=>frames++;
  for(let round=0;round<2;round++){
    await cam.startCamera();
    video.readyState=1;
    cam.run();
    clock+=3000;
    while(callbacks.length>1)callbacks.shift()();
    callbacks.shift()();
    assert.equal(cam.running,true);
    video.readyState=2;video.currentTime=round+1;
    clock+=500;callbacks.shift()();
    assert.equal(frames,round+1);
    cam.release();
  }
});
