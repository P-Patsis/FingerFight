import { CloakRenderer, CLOAK_SKINS } from './cloak.js';
import { ComicMotion } from './handfx.js';
import { PaintingFist } from './generated.js';
// Camera + hand tracking, and a camera-free simulator with the same interface (?sim=1) for testing.
// The MediaPipe runtime and hand model are loaded from the CDN, as in the original fingers app (about 17 MB, once).
import { countHands, classifyHands, fingerStates, fingerDebug, TUNING } from './gestures.js';
import { statesFromCount, annotate, FINGERS, TIP_ID, drawBones } from './avatars.js';
import { viewOf } from './logic.js';
import { CHAIN, drawPuppet, handBack, drawPuppetHand } from './puppet.js';
import { nailNormals,renderLandmarks,smoothRenderHand } from './hand-pose.js';
import { HandDynamics } from './dynamics.js';
import { skinIdOf } from './skins.js';
import { resolveLoadout, stackToWire, genWire, gen, rerollPainting } from './cosmetics.js';
import { cleanColor, cleanSkelStyle } from './layers.js';
import { ParticleSystem } from './particles.js';
import { HandInference,NativeHandInference,StaggeredHandInference,inferenceWorkerCount } from './hand-inference.js';

const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const CONN = [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]];
const SAMPLES = 40;         // frames kept for the snap (TUNING.frames of them vote)
const PHOTO_WIDTH = 240;
const MAX_BAD_FRAMES = 5;    // consecutive failing frames before the tracking loop gives up and says so

function imagePoints(hand,w,h,mirror=false){
  return hand.map(p=>({x:(mirror?1-p.x:p.x)*w,y:p.y*h,
    ...(Number.isFinite(p.z)?{z:p.z*w}:{})}));
}

// MediaPipe projects normalized landmarks back into the unrotated input image.
export function cameraXFrame({rotation,width,height,result}){
  const quarterTurn=rotation===90||rotation===270;
  const frameSize={width:quarterTurn?height:width,height:quarterTurn?width:height};
  if(!rotation)return {frameSize,result};
  const rotate=(p,normalized)=>{
    const origin=normalized?1:0,{x,y,z}=p;
    const [displayX,displayY]=rotation===90?[origin-y,x]:rotation===180?[origin-x,origin-y]:[y,origin-x];
    return {...p,x:displayX,y:displayY,...(normalized&&Number.isFinite(z)?{z:z*width/frameSize.width}:{})};
  };
  return {frameSize,result:{...result,
    landmarks:result.landmarks?.map(hand=>hand.map(p=>rotate(p,true))),
    worldLandmarks:result.worldLandmarks?.map(hand=>hand.map(p=>rotate(p,false))),
  }};
}

async function calibrateNativeClock(plugin){
  let best;
  for(let i=0;i<5;i++){
    const before=performance.now();
    const {nativeNow}=await plugin.clock();
    const after=performance.now(),rtt=after-before;
    if(Number.isFinite(nativeNow)&&(!best||rtt<best.rtt))
      best={offset:(before+after)/2-nativeNow,rtt};
  }
  if(!best)throw Error('CameraX clock calibration failed');
  return best;
}

/** Most common value; ties go to the most recent. */
function mode_(values) {
  const n = new Map();
  let best = null, bestN = 0;
  for (const v of values) {
    const c = (n.get(v) || 0) + 1;
    n.set(v, c);
    if (c >= bestN) { best = v; bestN = c; }
  }
  return { value: best, n: bestN };
}

function drawSkeleton(ctx, hands, w, h, lineWidth, color = '#22d3ee', skelStyle = 'classic') {
  for (const lm of hands) drawBones(ctx, lm.map(p => ({ x: p.x * w, y: p.y * h })), color, lineWidth, skelStyle);
}

export function displayedBackingScale(width,height,box,dpr=1){
  const ceiling=Math.min(1,320/Math.max(width,height));
  if(!box?.width||!box.height)return ceiling;
  return Math.min(ceiling,Math.min(box.width/width,box.height/height)*Math.min(dpr,1.5));
}

let closingNativeCamera=null;
function retireNative(task){
  const pending=Promise.resolve(closingNativeCamera).then(task);
  closingNativeCamera=pending;
  void pending.finally(()=>{if(closingNativeCamera===pending)closingNativeCamera=null;});
}
const cameraStreams=new Set(),cameraTrackers=new Set(),cameraLoops=new Set();

export class HandCam {
  static resources(){
    return {streams:cameraStreams.size,trackers:cameraTrackers.size,inferenceLoops:cameraLoops.size,
      canvasLoops:0,workers:inferenceWorkerCount()};
  }
  constructor(video, canvas, {loadVision=()=>import(MP+'/vision_bundle.mjs')}={}) {
    this.loadVision=loadVision;
    this.video = video; this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.facing = 'user';
    this.overlay = { puppet: false, skin: 'cartoon', rec: resolveLoadout('cartoon', []) };   // what is drawn over the live camera picture: the skeleton, or the puppet in this skin (+ cosmetics)
    this.hd = [];                                        // live per-hand state: steady side, finger stretch, floppy-finger physics, idle animation clock (js/dynamics.js)
    this.cloak = new CloakRenderer();
    this.comic = new ComicMotion();
    this.particles = new ParticleSystem();               // item effects; driven by the tracking loop below, no timers of their own
    this.lastPts = null; this.lastDraw = 0; this.paintFist = new PaintingFist(); this.lastPaint = 0;
    this.deviceId = null; this.exact = false; this.flipping = false;
    this.landmarker = null; this.stream = null;
    this.samples = []; this.running = false; this.lastTime = -1;
    this.onFrame = null;
    this.onError = null;       // called (once per distinct message) if the tracking loop throws: the failure must be visible, not a silent freeze
    this.onLost = null;        // called if the camera stops by itself (permission revoked, another app took it, unplugged)
    this.releaseId=0;
    this.gen = 0;              // bumped by every start/stop, so a camera that arrives after it was cancelled is switched off again
    this.debug = false;        // when true, every sample also carries the raw numbers behind the decision
    this.fps = 0; this.frameTimes = [];
    this.timing = { detect: 0, draw: 0 };   // milliseconds per frame (smoothed): where the frame time goes, shown in the debug panel
    this.delegate = null; this.make = null; this.backoffMs = 250;
    this.onDiagnostic=null; this.onFailure=null;
  }

  configureCameraX(delegate,width=640){
    if((this.cameraXMode??null)===delegate)return;
    const previous=this.cameraX;
    this.release();
    if(previous&&!delegate&&previous.discardModel)
      retireNative(()=>previous.discardModel().catch(error=>this.diagnose('camerax-dispose',error)));
    this.invalidateTracker();
    this.cameraXMode=delegate;
    this.cameraXWidth=width;
    this.cameraX=delegate?globalThis.Capacitor?.Plugins?.CameraXTracking:null;
  }

  get frameWidth(){return this.cameraX?this.nativeSize?.width??0:this.video.videoWidth;}
  get frameHeight(){return this.cameraX?this.nativeSize?.height??0:this.video.videoHeight;}
  get aspect(){return this.frameWidth/this.frameHeight||1;}
  get frameReady(){return this.frameWidth>0&&this.frameHeight>0&&(this.cameraX||this.video.readyState>=2);}

  async #startCameraX(playback){
    const ticket=++this.gen, plugin=this.cameraX;
    if(closingNativeCamera)await closingNativeCamera;
    if(ticket!==this.gen)return 'cancelled';
    const start=performance.now();
    try{
      await plugin.permission();
      if(ticket!==this.gen)return 'cancelled';
      this.diagnose('camerax-permission',null,performance.now()-start);
      if(!playback)return null;
      const clock=await calibrateNativeClock(plugin);
      this.nativeClockOffset=clock.offset;
      this.nativeClockRtt=clock.rtt;
      this.nativeObsolete=0;
      if(ticket!==this.gen)return 'cancelled';
      this.nativeOpening=true;
      await plugin.start({delegate:this.cameraXMode,width:this.cameraXWidth,front:this.facing==='user',gameplay:true,
        preview:!!this.nativePhotoMode&&!this.hideLocalVideo});
      if(ticket!==this.gen)return 'cancelled';
      this.nativeOpening=false;
      this.nativeRunning=true;
      this.nativeSequence=0;this.nativeSize=null;
      this.canvas.classList.toggle('mirror',this.facing==='user');
      cameraStreams.add(this);
      this.diagnose('acquire',null,performance.now()-start);
      return null;
    }catch(error){
      if(ticket!==this.gen)return 'cancelled';
      this.diagnose('camerax-open',error,performance.now()-start);
      if(error?.code!=='CAMERA_PERMISSION')this.cameraXRecovery=true;
      this.stopCamera();
      return this.cameraXRecovery?'CameraX unavailable. Retry to use WebView recovery.':error?.message||'Camera permission denied.';
    }
  }

  #clearNativePreview(){
    this.nativeViewportObserver?.disconnect();
    this.nativeViewportObserver=null;
    if(this.nativeViewportUpdate){
      globalThis.removeEventListener?.('scroll',this.nativeViewportUpdate,true);
      globalThis.removeEventListener?.('resize',this.nativeViewportUpdate);
      this.nativeViewportUpdate=null;
    }
    this.nativePreviewHost?.classList.remove('camerax-visible');
    this.nativePreviewHost=null;
    document.documentElement.classList.remove('camerax-preview');
    if(this.cameraX)void this.cameraX.viewport({visible:false}).catch(()=>{});
  }

  #showNativePreview(){
    this.#clearNativePreview();
    if(!this.cameraX||this.hideLocalVideo||!this.nativePhotoMode)return;
    const host=this.canvas.parentElement;
    if(!host)return;
    this.nativePreviewHost=host;
    let last='';
    const update=()=>{
      const generation=this.gen;
      const rect=host.getBoundingClientRect();
      const v=globalThis.visualViewport;
      const x=rect.left-(v?.offsetLeft??0),y=rect.top-(v?.offsetTop??0);
      const viewportWidth=v?.width??innerWidth;
      const visible=this.running&&this.cameraOn&&!document.hidden&&rect.width>0&&rect.height>0;
      const key=[x,y,rect.width,rect.height,viewportWidth,visible].map(Number).join(',');
      if(key===last)return;
      last=key;
      void this.cameraX.viewport({x,y,width:rect.width,height:rect.height,viewportWidth,visible}).then(result=>{
        if(!this.running||generation!==this.gen||this.nativeViewportUpdate!==update||last!==key)return;
        host.classList.toggle('camerax-visible',!!result.visible);
        const root=document.documentElement;
        root.classList.toggle('camerax-preview',!!result.visible);
        const dialog=host.closest('dialog');
        if(dialog){
          const box=dialog.getBoundingClientRect(),left=rect.left-box.left,right=rect.right-box.left;
          const top=rect.top-box.top+dialog.scrollTop,bottom=rect.bottom-box.top+dialog.scrollTop;
          dialog.style.setProperty('--camerax-dialog-cutout',`polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${left}px ${top}px,${right}px ${top}px,${right}px ${bottom}px,${left}px ${bottom}px,${left}px ${top}px)`);
        }
        root.style.setProperty('--camerax-cutout',`polygon(evenodd,0 0,100% 0,100% 100%,0 100%,0 0,${rect.left}px ${rect.top}px,${rect.right}px ${rect.top}px,${rect.right}px ${rect.bottom}px,${rect.left}px ${rect.bottom}px,${rect.left}px ${rect.top}px)`);
      }).catch(error=>this.diagnose('camerax-preview',error));
    };
    this.nativeViewportUpdate=update;
    if(typeof ResizeObserver==='function'){
      this.nativeViewportObserver=new ResizeObserver(update);
      this.nativeViewportObserver.observe(host);
    }
    globalThis.addEventListener('scroll',update,true);
    globalThis.addEventListener('resize',update);
    requestAnimationFrame(()=>{if(this.nativeViewportUpdate===update)update();});
  }

  async captureNativePhoto(sample){
    if(!this.cameraX||!this.nativePreviewHost?.classList.contains('camerax-visible')||
      !sample?.has||performance.now()-sample.capturedMono>200)return null;
    const {jpeg}=await this.cameraX.snapshot();
    if(!jpeg)return null;
    const image=new Image();
    image.src='data:image/jpeg;base64,'+jpeg;
    await image.decode();
    const canvas=document.createElement('canvas'),width=image.naturalWidth,height=image.naturalHeight;
    const aspect=this.aspect;
    const sw=Math.min(width,height*aspect),sh=Math.min(height,width/aspect);
    canvas.width=Math.max(1,Math.round(sw));canvas.height=Math.max(1,Math.round(sh));
    const ctx=canvas.getContext('2d');
    if(this.facing==='user'){ctx.translate(canvas.width,0);ctx.scale(-1,1);}
    ctx.drawImage(image,(width-sw)/2,(height-sh)/2,sw,sh,0,0,canvas.width,canvas.height);
    return canvas;
  }

  async load() {
    if(this.cameraX&&this.nativePrepared)return;
    if(this.pendingCpu)await this.pendingCpu;
    if(this.landmarker||this.inference&&!this.inference.closed&&!this.loading)return;
    if(!this.loading)this.loading=this.#load().finally(()=>{this.loading=null;});
    return this.loading;
  }
  async #load() {
    const started=performance.now();
    if(this.cameraX){
      try{
        await this.cameraX.prepare({delegate:this.cameraXMode});
        this.nativePrepared=true;this.delegate=this.cameraXMode;
        cameraTrackers.add(this);
        this.diagnose('tracker-ready',null,performance.now()-started);
      }catch(error){this.cameraXRecovery=true;this.diagnose('camerax-model',error,performance.now()-started);throw error;}
      return;
    }
    const base=this.trackerOptions?.runtime==='0.10.32'
      ? 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.32' : MP;
    const model=MODEL;
    const hands=1;
    const delegate=this.preferredDelegate??'GPU';
    if(this.trackerOptions?.worker){
      try{
        if(!this.trackerOptions.native&&(typeof globalThis.createImageBitmap!=='function'||typeof globalThis.OffscreenCanvas!=='function'))
          throw Error('Transferable bitmaps or OffscreenCanvas unavailable');
        this.inference=this.trackerOptions.native?new NativeHandInference():this.trackerOptions.secondary?new StaggeredHandInference(this.trackerOptions.secondary):new HandInference();
        this.inference.profile=!!this.onAcquisition;
        const ready=await this.inference.load({module:base+'/vision_bundle.mjs',wasm:base+'/wasm',model,hands,delegate,
          backend:this.trackerOptions.model,warmup:this.trackerOptions.warmup});
        this.delegate=ready.delegate;
        if(Number.isFinite(ready.warmupMs))this.diagnose('worker-warmup',null,ready.warmupMs);
        cameraTrackers.add(this);
        this.diagnose('tracker-ready',null,performance.now()-started);
        return;
      }catch(error){
        this.inference?.close();this.inference=null;
        this.workerFallback=error?.message??'Worker initialization failed';
        this.diagnose('worker-fallback',error,performance.now()-started);
        throw error;
      }
    }
    const mod=base===MP?await this.loadVision():await import(base+'/vision_bundle.mjs');
    const fileset = await mod.FilesetResolver.forVisionTasks(base + '/wasm');
    const resolved=performance.now();
    this.diagnose('vision-loaded',null,resolved-started);
    const make = delegate => mod.HandLandmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: model, delegate }, runningMode: 'VIDEO', numHands: hands });
    if(this.preferredDelegate!=='CPU'){
      try { this.landmarker = await make('GPU'); this.delegate = 'GPU'; }
      catch(error){
        this.diagnose('gpu-fallback',error);
        if(this.trackerOptions?.strictDelegate)throw error;
      }
    }
    if(!this.landmarker){this.landmarker=await make('CPU');this.delegate='CPU';}
    cameraTrackers.add(this);
    this.make = make;
    this.diagnose('tracker-ready',null,performance.now()-resolved);
  }

  /** Some desktop GPUs create the GPU delegate fine and then fail on the first frame: switch to the CPU delegate once. */
  async #fallbackToCpu() {
    if (this.delegate !== 'GPU' || !this.make) return false;
    this.invalidateTracker();
    this.delegate = 'CPU';
    this.landmarker = await this.make('CPU');
    cameraTrackers.add(this);
    return true;
  }

  invalidateTracker() {
    this.nativePrepared=false;
    try { this.landmarker?.close?.(); } catch { /* A broken WASM runtime may also fail on close. */ }
    this.landmarker=null;
    this.inference?.close();this.inference=null;
    cameraTrackers.delete(this);
  }

  diagnose(stage,error,elapsedMs=0) {
    const code=String(error?.message||'').includes('Aborted')?'wasm-abort':
      ['NotAllowedError','NotReadableError','NotFoundError','AbortError'].includes(error?.name)?error.name:
      error?'other':'none';
    this.onDiagnostic?.({stage,code,delegate:error?.delegate||this.delegate||'none',elapsedMs,
      ...(error?{operation:error.operation??error.code??stage,exception:error.name??'Error',message:String(error.message??error).slice(0,300)}:{}),
      width:this.frameWidth||0,height:this.frameHeight||0,readyState:this.frameReady?2:this.video.readyState||0});
  }

  /** @returns {Promise<string|null>} an error message, or null when the camera is running */
  async startCamera({playback=true}={}) {
    this.stopCamera();
    if(this.cameraX)return this.#startCameraX(playback);
    const gen = ++this.gen;
    if(closingNativeCamera)await closingNativeCamera;
    if(gen!==this.gen)return 'cancelled';
    if (!navigator.mediaDevices?.getUserMedia) return 'The camera needs a secure page (https, or localhost).';
    let stream;
    const requested=performance.now();
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { ...this.#videoConstraint(), width: { ideal: 480 }, height: { ideal: 360 }, frameRate: { ideal: 30 } }, audio: false });   // the model looks at a 256 px picture anyway: a smaller frame is cheaper to copy and draw
    } catch (e) {
      if(gen!==this.gen)return 'cancelled';
      this.diagnose('acquire',e,performance.now()-requested);
      return e.name === 'NotAllowedError' || e.name === 'SecurityError'
        ? 'Camera permission denied. Allow camera access for Finger Fight in your settings, then try again.'
        : 'Could not open the camera. Check that it is available and try again.';
    }
    if (gen !== this.gen) {                    // released (or restarted) while the permission prompt / camera start was pending
      try { stream.getTracks().forEach(t => t.stop()); } catch { /* ignore */ }
      return 'cancelled';
    }
    this.stream = stream;
    cameraStreams.add(this);
    this.diagnose('acquire',null,performance.now()-requested);
    if(!playback)return null;
    for (const t of stream.getVideoTracks?.() || stream.getTracks()) {
      t.addEventListener?.('ended', () => { if (this.stream === stream) { this.diagnose('track-ended'); this.stopCamera(); this.pause(); this.onLost?.(); } });
    }
    const playing=performance.now();
    this.video.srcObject = this.stream;
    try { await this.video.play(); } catch (e) {
      if (gen !== this.gen) return 'cancelled';
      this.diagnose('playback',e);this.stopCamera();
      return 'The camera opened but video playback failed. Try again.';
    }
    if (gen !== this.gen) return 'cancelled';
    this.diagnose('playback',null,performance.now()-playing);
    const real = stream.getVideoTracks?.()[0]?.getSettings?.().facingMode;     // what the browser really gave us
    if (real === 'user' || real === 'environment') this.facing = real;
    const mirror = this.facing === 'user';
    this.video.classList.toggle('mirror', mirror);
    this.canvas.classList.toggle('mirror', mirror);
    return null;
  }

  #videoConstraint() { return this.deviceId ? { deviceId: { exact: this.deviceId } } : { facingMode: this.exact ? { exact: this.facing } : { ideal: this.facing } }; }

  /**
   * Switches between the front and back camera while the camera is on. Tries the other facingMode (exact), then any
   * other camera by id; if neither works the previous camera is restored. The hand tracking keeps running: only the
   * video's stream changes (the analysis loop reads the same <video>).
   * @returns {Promise<string|null>} an error message to show, or null on success
   */
  async flip() {
    if(this.cameraX){
      this.facing=this.facing==='user'?'environment':'user';
      return this.startCamera();
    }
    if (this.flipping) return null;
    if (!this.stream) return 'The camera is off.';
    this.flipping = true;
    const releaseId=this.releaseId;
    const before = { facing: this.facing, deviceId: this.deviceId };
    const curId = this.stream.getVideoTracks?.()[0]?.getSettings?.().deviceId;
    const want = this.facing === 'user' ? 'environment' : 'user';
    this.cloak.clear(); // a different camera must never reuse the previous scene's background
    try {
      this.deviceId = null; this.facing = want;
      let err=await this.#tryFacing();
      if(this.releaseId!==releaseId)return 'cancelled';
      if (err && err !== 'cancelled' && navigator.mediaDevices.enumerateDevices) {   // the browser ignored facingMode: pick another camera by id
        const enumeration=this.gen;
        const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && d.deviceId && d.deviceId !== curId);
        if(this.gen!==enumeration)return 'cancelled';
        if (cams.length) { this.deviceId = cams[0].deviceId; this.facing = want; err = await this.startCamera(); }
      }
      if (err && err !== 'cancelled') {                                       // nothing worked: go back to the camera that was working
        this.facing = before.facing; this.deviceId = before.deviceId;
        await this.startCamera();
        return /permission/i.test(err) ? err : 'No other camera could be opened (this phone may have only one).';
      }
      return err;
    } finally { this.flipping = false; }
  }

  async #tryFacing() {
    this.exact = true;                       // exact, so a browser that cannot do it fails instead of reusing the same camera
    try { return await this.startCamera(); } finally { this.exact = false; }
  }

  run({startupMs=8000}={}) {
    if (this.running || !this.landmarker&&!this.inference&&!this.nativePrepared) return;
    this.running = true;
    cameraLoops.add(this);
    const runId=this.runId=(this.runId||0)+1;
    this.lastTime=-1;
    this.samples = [];
    let lastFrame=performance.now(),lastInference=lastFrame;
    let lastDelivered=-Infinity,activeHand,pendingHand;
    let receivedFrame=false, inferred=false,streamGeneration=this.gen,lastPresentedFrames,lastDecodedFrame;
    const v=this.video;
    const videoCallbacks=!this.cameraX&&!this.useAnimationFrame&&typeof v.requestVideoFrameCallback==='function'&&typeof v.cancelVideoFrameCallback==='function';
    const step = (callbackMono,metadata,packet) => {
      if(streamGeneration!==this.gen){
        streamGeneration=this.gen;
        this.lastTime=-1;
        lastPresentedFrames=lastDecodedFrame=undefined;activeHand=pendingHand=null;
      }
      const nativeFrame=packet?cameraXFrame(packet):null;
      if(nativeFrame)this.nativeSize=nativeFrame.frameSize;
      if(this.cameraX&&!packet)return false;
      const mediaTime=packet?.sequence??metadata?.mediaTime??v.currentTime;
      if(this.frameCounterDedup){
        const quality=v.getVideoPlaybackQuality?.();
        const decoded=quality?.totalVideoFrames>0?quality.totalVideoFrames-quality.droppedVideoFrames:null;
        if(decoded!==null&&!metadata&&decoded===lastDecodedFrame)return false;
        if(decoded!==null)lastDecodedFrame=decoded;
      }
      if (this.frameReady && mediaTime !== this.lastTime) {
        this.lastTime = mediaTime;
        lastFrame=performance.now();
        if(!receivedFrame)this.diagnose('first-frame',null,lastFrame-lastInference);
        receivedFrame=true;
        const busy=!!this.inference?.busy;
        this.onAcquisition?.({busy,mediaTime,presentedFrames:metadata?.presentedFrames});
        if(busy)return false;
        const capturedMono=packet?Math.min(callbackMono,packet.captureMs+this.nativeClockOffset):performance.now();
        const capturedAt=packet?Date.now()-(performance.now()-capturedMono):Date.now();
        const t0 = performance.now();
        const trace=this.onTiming?{
          scheduler:packet?'camerax':metadata?'video':videoCallbacks?'watchdog':'raf',delegate:this.delegate,
          mediaTime,videoTime:v.currentTime,callbackMono,selectedMono:capturedMono,inferenceStartMono:t0,
          captureMono:packet?(packet.sensorRealtime?capturedMono:null):metadata?.captureTime??null,videoSubmitMono:metadata?.presentationTime??null,
          videoExpectedDisplayMono:metadata?.expectedDisplayTime??null,
          presentedFrames:metadata?.presentedFrames??null,
          skippedVideoFrames:metadata&&lastPresentedFrames!==undefined?Math.max(0,metadata.presentedFrames-lastPresentedFrames-1):null,
          videoWidth:this.frameWidth,videoHeight:this.frameHeight,
        }:null;
        if(Number.isFinite(metadata?.presentedFrames))lastPresentedFrames=metadata.presentedFrames;
        const accept=(res,inferenceMs,t1,workerTiming,pairedFrame)=>{
          if(!this.running||this.runId!==runId||streamGeneration!==this.gen)return;
          if(!inferred)this.diagnose('first-inference',null,inferenceMs);
          let hands = res.landmarks || [],worlds=res.worldLandmarks||[];
          const modelHands=hands.length;
          const handed = res.handednesses || res.handedness || [];
          // the model's own confidence for each detected hand (the "raw landmark confidence"), and which hand it thinks it is
          let scores = hands.map((_, i) => ({ score: handed[i]?.[0]?.score ?? null, side: handed[i]?.[0]?.categoryName ?? '?' }));
          if (TUNING.minScore > 0) {                       // drop hands the model is not sure about
            const keep = hands.map((_, i) => scores[i].score === null || scores[i].score >= TUNING.minScore);
            hands = hands.filter((_, i) => keep[i]); scores = scores.filter((_, i) => keep[i]);
            worlds=worlds.filter((_,i)=>keep[i]);
          }
          const wrist=hands[0]?.[0],side=scores[0]?.side;
          if(wrist&&(side==='Left'||side==='Right')){
            const observation={x:wrist.x,y:wrist.y,side,at:capturedMono};
            const different=activeHand&&capturedMono-activeHand.at<350&&activeHand.side!==side&&
              Math.hypot(wrist.x-activeHand.x,wrist.y-activeHand.y)>.18;
            if(different&&(!pendingHand||pendingHand.side!==side||
                Math.hypot(wrist.x-pendingHand.x,wrist.y-pendingHand.y)>.18)){
              pendingHand=observation;hands=[];scores=[];worlds=[];
            }else{activeHand=observation;pendingHand=null;}
          }
          const aspect = this.aspect;
          const now = performance.now();
          this.frameTimes.push(now); if (this.frameTimes.length > 20) this.frameTimes.shift();
          if (this.frameTimes.length > 1) this.fps = (this.frameTimes.length - 1) * 1000 / (now - this.frameTimes[0]);
          const classifyStart=trace?performance.now():0;
          const s = { aspect, capturedAt, capturedMono, inferenceMs, inferenceEndedMono:t1, modelHands, at: now, has: hands.length > 0, count: countHands(hands, aspect), gesture: classifyHands(hands, aspect), hands, scores, worlds, fps: this.fps };
          if(trace){Object.assign(trace,workerTiming,{inferenceMs,inferenceEndMono:t1,landmarksReadyMono:now,classifiedMono:performance.now(),classificationMs:performance.now()-classifyStart});}
          if (this.overlay.skin === 'painting') {
            const dt = this.lastPaint ? (now - this.lastPaint) / 1000 : 0;
            this.lastPaint = now;
            if (this.paintFist.update(s.has, s.count, dt)) {
              rerollPainting();
              this.overlay.rec = resolveLoadout('painting', this.overlay.stack, this.overlay.baseColor);
            }
          }
          if (this.debug) s.dbg = hands.map(lm => fingerDebug(lm, aspect));
          const stalePhoto=this.samples.at(-5);
          if(stalePhoto)stalePhoto.pairedFrame=null;
          this.samples.push(s);
          if (this.samples.length > SAMPLES) this.samples.shift();
          const asynchronous=!!workerTiming&&workerTiming.execution!=='sync';
          s.streamGeneration=this.gen;
          s.asynchronous=asynchronous;
          s.pairedFrame=pairedFrame;
          if(trace)s.pipeline=trace;
          if(asynchronous){
            if(trace)trace.deliveryMono=performance.now();
            this.onFrame?.(s);
            if(trace)trace.deliveryCompleteMono=performance.now();
            if(packet)this.onNativeObservation?.(s,packet,callbackMono,performance.now());
            if(!this.running||this.runId!==runId)return;
          }
          const paintObservation=()=>{
          if(this.inferenceOnly){if(trace)this.onTiming?.(trace,s);return;}
          const layered=!!this.cameraX||this.matchPreview&&this.layeredMatchPreview&&!this.overlay.cloak;
          const cost=this.timing.detect+this.timing.draw;
          const spacing=cost>40?65:cost>22?48:0;
          const changed=this.lastOverlayHands!==hands.length;
          const paint=!layered||changed||hands.length>0&&
            (asynchronous&&this.interpolatePreview||now-(this.lastOverlayPaint??-Infinity)>=spacing);
          let previewRendered=layered;
          const drawStart=performance.now();
          if(paint&&(!this.skipOverlay||!layered)){
            const scale=layered&&this.fitPreviewBacking?displayedBackingScale(this.frameWidth,this.frameHeight,this.previewBox,globalThis.devicePixelRatio):
              layered&&this.previewSize?Math.min(1,this.previewSize/Math.max(this.frameWidth,this.frameHeight)):1;
            const width=Math.max(1,Math.round(this.frameWidth*scale)),height=Math.max(1,Math.round(this.frameHeight*scale));
            if(this.canvas.width!==width||this.canvas.height!==height){
              this.canvas.width=width;this.canvas.height=height;
              this.hd=[];
            }
            this.ctx.clearRect(0,0,width,height);
            if(layered)this.canvas.classList?.remove?.('camera-composited');
            else if(this.matchPreview&&!this.hideLocalVideo){
              try{
                this.ctx.drawImage(v,0,0,this.canvas.width,this.canvas.height);
                this.canvas.classList?.add('camera-composited');
                previewRendered=true;
              }catch{
                this.canvas.classList?.remove?.('camera-composited');
              }
            }
            this.lastOverlayPaint=now;this.lastOverlayHands=hands.length;
          }
          if(trace){trace.puppetStartMono=drawStart;trace.clearResizeMs=performance.now()-drawStart;}
          if(paint&&!this.skipOverlay){
            if(this.basicPreview)drawSkeleton(this.ctx,hands,this.canvas.width,this.canvas.height,3);
            else if(asynchronous&&this.interpolatePreview&&layered&&this.overlay.puppet){
              s.renderPose=this.#followPreview(s,trace);
            }else s.renderPose=this.#drawOverlay(hands,scores,s.count,worlds,trace);
          }
          const t2 = performance.now();
          this.timing = { detect: this.timing.detect * 0.8 + inferenceMs * 0.2, draw: this.timing.draw * 0.8 + (t2 - drawStart) * 0.2 };
          lastInference=t2;inferred=true;
          s.timing = this.timing;
          s.puppetPaintMs=t2-drawStart;
          s.previewWorkMs=drawStart-t1;
          s.previewRendered=previewRendered&&!this.ctx.isContextLost?.();
          s.streamGeneration=this.gen;
          if(trace){
            trace.canvasSubmittedMono=paint&&!this.skipOverlay?t2:null;
            trace.observationAgeAtDrawMs=trace.captureMono==null||trace.canvasSubmittedMono==null?null:t2-trace.captureMono;
            if(!asynchronous)trace.deliveryMono=performance.now();
          }
          if(!asynchronous)this.onFrame?.(s);
          if(trace){
            if(!asynchronous)trace.deliveryCompleteMono=performance.now();
            this.onTiming?.(trace, s);
          }
          };
          if(asynchronous){
            lastInference=t1;inferred=true;
            if(this.inferenceOnly){paintObservation();return;}
            this.pendingObservationPaint=paintObservation;
            if(this.observationPaintFrame===undefined){
              this.observationPaintFrame=requestAnimationFrame(()=>{
                this.observationPaintFrame=undefined;
                const paint=this.pendingObservationPaint;
                this.pendingObservationPaint=null;
                if(this.running&&this.runId===runId&&this.gen===s.streamGeneration){
                  try{paint?.();}catch(error){this.diagnose('preview-failure',error);}
                }
              });
            }
          }else paintObservation();
        };
        if(packet){
          accept(nativeFrame.result,packet.inferenceMs,(packet.inferenceEndMs??packet.completedMs)+this.nativeClockOffset,
            {execution:'camerax',prepareMs:packet.prepareMs,sensorRealtime:packet.sensorRealtime});
          return true;
        }
        if(this.inference){
          const frameGeneration=this.gen,client=this.inference,deliver=this.onFrame;
          const scope=this.observationScope?.();
          void client.detect(v,t0,this.trackerOptions?.width,this.capturePairedFrame?.()?bitmap=>this.#pairFrame(bitmap):undefined,this.longestInferenceEdge).then(response=>{
            if(!response||this.inference!==client||this.gen!==frameGeneration||runId!==this.runId||
               this.onFrame!==deliver||this.observationScope?.()!==scope)return;
            if(capturedMono<=lastDelivered)return;
            lastDelivered=capturedMono;
            const {result,inferenceMs,bitmapMs,roundTripMs,dispatchMs,prepareMs,responsePackMs,responseMs,decodeMs}=response;
            accept(result,inferenceMs,performance.now(),{execution:this.trackerOptions?.native?'native':'worker',bitmapMs,roundTripMs,dispatchMs,prepareMs,responsePackMs,responseMs,decodeMs},response.pairedFrame);
          },error=>{
            if(this.inference!==client||!this.running||this.runId!==runId)return;
            this.workerFallback=error?.message??'Worker inference failed';
            fail('worker-fallback',error,error?.elapsedMs??performance.now()-t0);
          }).catch(error=>this.diagnose('preview-failure',error));
          return true;
        }
        let input=v;
        const width=this.trackerOptions?.width;
        if(width&&v.videoWidth>width){
          const resized=this.inferenceCanvas??=document.createElement('canvas');
          const height=Math.round(v.videoHeight*width/v.videoWidth);
          if(resized.width!==width||resized.height!==height){resized.width=width;resized.height=height;}
          resized.getContext('2d').drawImage(v,0,0,width,height);
          input=resized;
        }
        let res;
        const inferenceStart=performance.now();
        try { res = this.landmarker.detectForVideo(input, t0); } catch (e) {
          if (this.delegate==='GPU'&&!this.pendingCpu&&!this.trackerOptions?.strictDelegate){
            this.diagnose('gpu-fallback',e);
            this.pendingCpu=this.#fallbackToCpu().catch(error=>this.diagnose('tracker-load',error)).finally(()=>{this.pendingCpu=null;});
          }   // retried on the next frame with the CPU delegate
          throw e;
        }

        const end=performance.now();
        accept(res,end-inferenceStart,end,{execution:'sync',resizeMs:inferenceStart-t0});
        return true;
      }
      return false;
    };
    let bad=0;
    const fail=(stage,error,elapsed)=>{
      this.diagnose(stage,error,elapsed);
      this.pause();
      if(stage==='frame-stall')this.stopCamera();
      else if(!this.pendingCpu)this.invalidateTracker();
      if(this.cameraX){this.cameraXRecovery=true;this.stopCamera();}
      if(this.onFailure)this.onFailure(stage);
      else this.onError?.('Hand tracking stopped. Retry the camera.');
    };
    const clearScheduled=()=>{
      if(this.frameCallback!==undefined){v.cancelVideoFrameCallback(this.frameCallback);this.frameCallback=undefined;}
      if(this.animationCallback!==undefined){globalThis.cancelAnimationFrame?.(this.animationCallback);this.animationCallback=undefined;}
      clearTimeout(this.frameTimer);this.frameTimer=undefined;
    };
    this.cancelScheduledFrame=clearScheduled;
    let scheduled=0;
    const schedule=()=>{
      if(!this.running||this.runId!==runId)return;
      const ticket=++scheduled;
      const next=(stamp,metadata)=>{if(ticket===scheduled)loop(stamp,metadata);};
      const arm=()=>{
        if(videoCallbacks){
          this.frameCallback=v.requestVideoFrameCallback(next);
          // A paused or stalled video may never deliver its callback.
          this.frameTimer=setTimeout(()=>next(performance.now()),350);
        }else if(this.cameraX)this.frameTimer=setTimeout(()=>next(performance.now()),250);
        else this.animationCallback=requestAnimationFrame(next);
      };
      if(this.pendingCpu||bad)this.frameTimer=setTimeout(arm,this.backoffMs);
      else arm();
    };
    const loop=(callbackMono=performance.now(),metadata)=>{
      if(!this.running||this.runId!==runId)return;
      clearScheduled();
      const now=performance.now();
      if(this.flipping||globalThis.document?.hidden){lastFrame=lastInference=now;}
      else{
        // Sample the video before treating delayed scheduling as a dead camera.
        if(!this.pendingCpu)try{if(step(callbackMono,metadata))bad=0;}catch(error){
          if(!bad)this.diagnose('inference',error,now-lastInference);
          if(++bad>=MAX_BAD_FRAMES){fail('tracker-stopped',error,now-lastInference);return;}
        }
        if(!this.running||this.runId!==runId)return;
        if(now-lastFrame>(receivedFrame?2500:startupMs)&&!this.pendingCpu){fail('frame-stall',null,now-lastFrame);return;}
        if(now-lastInference>(inferred?8000:startupMs)){fail('inference-stall',null,now-lastInference);return;}
      }
      schedule();
    };
    if(this.cameraX){
      this.#showNativePreview();
      const pull=async()=>{
        while(this.running&&this.runId===runId&&this.nativeRunning){
          try{
            const pending=this.nativeRead??=this.cameraX.next({after:this.nativeSequence});
            const packet=await pending;
            if(this.nativeRead===pending)this.nativeRead=null;
            if(this.runId!==runId||!this.running||!this.nativeRunning)return;
            if(packet?.error)throw Object.assign(Error(packet.message),{operation:packet.error});
            if(!packet?.sequence)continue;
            if(packet.sequence<=this.nativeSequence)continue;
            this.nativeSequence=packet.sequence;
            const received=performance.now();
            const readyAge=received-(packet.completedMs+this.nativeClockOffset);
            const selectedAge=received-(packet.captureMs+this.nativeClockOffset);
            if(readyAge>180||selectedAge>500){this.nativeObsolete++;continue;}
            step(received,null,packet);
          }catch(error){
            this.nativeRead=null;
            if(this.runId===runId&&this.running)fail('camerax-frame',error);
            return;
          }
        }
      };
      void this.cameraX.sampling({active:true}).then(()=>{if(this.runId===runId&&this.running)void pull();}).catch(error=>{if(this.runId===runId&&this.running)fail('camerax-resume',error);});
    }
    if(videoCallbacks)schedule();else loop();
  }

  /** The picture drawn over MY camera view follows what my opponent sees: puppet views get the puppet, the others the skeleton. */
  setOverlay(view, skin, stack, baseColor = null, skel = null, skelStyle = null, useCameraCloak = true) {
    const v = viewOf(view);
    this.nativePhotoMode=v.startsWith('photo-');
    if(this.cameraX&&this.running)this.#showNativePreview();
    this.skel = cleanColor(skel); this.skelStyle = cleanSkelStyle(skelStyle) || 'classic';
    if (this.overlay.skin !== skinIdOf(skin)) { this.cloak.clear(); this.comic.clear(); }
    if (this.overlay.skin !== skinIdOf(skin)) { this.paintFist = new PaintingFist(); this.lastPaint = 0; }
    const rec = resolveLoadout(skin, stack, baseColor);
    this.overlay = { puppet: v.endsWith('puppet') && !this.puppetBroken, skin: skinIdOf(skin), rec, stack, baseColor };
    const localCloak = !this.cameraX&&useCameraCloak && v.endsWith('puppet') && CLOAK_SKINS.includes(rec.skin.id);
    this.overlay.cloak = localCloak;
    this.particles.setEmitters(v.endsWith('puppet') ? (localCloak ? rec.emitters.slice(rec.skin.particles.length) : rec.emitters) : []);
    if (!localCloak) this.cloak.clear();
    if (!v.endsWith('puppet')) this.comic.clear();
    this.particles.setHandStyle(v.endsWith('puppet') ? rec.skin.id : null);
    this.particles.setElement(v.endsWith('puppet') ? rec.skin.id==='sand'?'sand':rec.skin.id==='elemental'?gen.el:null : null);
    this.particles.setFit(rec.skin.fit);
    this.particles.setSand(v.endsWith('puppet') ? rec.skin.sand : null);       // a sand hand crumbles when shaken (js/sand.js)
    this.video.classList?.toggle('feed-hidden', !v.startsWith('photo-'));   // Only explicitly selected photo views show camera pixels.
  }

  #cancelPreviewMotion(){
    if(this.previewMotionFrame!==undefined)globalThis.cancelAnimationFrame?.(this.previewMotionFrame);
    this.previewMotionFrame=undefined;
  }

  #followPreview(sample,trace){
    this.#cancelPreviewMotion();
    const from=this.previewPose, target=sample.hands[0];
    const side=sample.scores[0]?.side;
    this.previewPose=target?{points:target,count:sample.count,gesture:sample.gesture,side}:null;
    const draw=(points,entry)=>this.#drawOverlay(points?[points]:sample.hands,
      sample.scores,sample.count,sample.worlds,entry,true);
    const wrist=target?.[0], previousWrist=from?.points[0];
    const canBlend=sample.hands.length===1&&from?.points.length===target.length&&
      from.side===side&&from.count===sample.count&&from.gesture===sample.gesture&&
      Math.hypot(previousWrist.x-wrist.x,previousWrist.y-wrist.y)<.12&&
      this.timing.draw<(this.cameraX?8:12)&&typeof globalThis.requestAnimationFrame==='function';
    if(!canBlend)return draw(null,trace);
    if(this.cameraX){
      // Sub-pixel transitions need only the fresh target paint.
      const pixels=Math.max(this.canvas.width,this.canvas.height);
      if(!target.some((point,i)=>Math.hypot(point.x-from.points[i].x,point.y-from.points[i].y)*pixels>=2))
        return draw(null,trace);
    }
    const runId=this.runId, generation=this.gen, started=performance.now();
    const blend=amount=>target.map((point,index)=>{
      const previous=from.points[index];
      return {
        x:previous.x+(point.x-previous.x)*amount,
        y:previous.y+(point.y-previous.y)*amount,
        z:Number.isFinite(previous.z)&&Number.isFinite(point.z)
          ?previous.z+(point.z-previous.z)*amount:point.z,
      };
    });
    const paint=stamp=>{
      this.previewMotionFrame=undefined;
      if(!this.running||this.runId!==runId||this.gen!==generation||globalThis.document?.hidden)return;
      const amount=this.cameraX?1:Math.min(1,.45+Math.max(0,stamp-started)/55);
      this.ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
      const points=amount===1?target:blend(amount);
      this.previewPose={points,count:sample.count,gesture:sample.gesture,side};
      draw(points);
      if(amount<1)this.previewMotionFrame=requestAnimationFrame(paint);
      else this.onVisualTiming?.({
        kind:'puppet-transition',selectedMono:sample.capturedMono,
        completedMono:performance.now(),
      });
    };
    this.previewMotionFrame=requestAnimationFrame(paint);
    this.previewPose={points:blend(this.cameraX ? .65 : .45),count:sample.count,gesture:sample.gesture,side};
    return draw(this.previewPose.points,trace);
  }

  #drawOverlay(hands, scores = [], count = 0, worlds = [], trace, direct=false) {
    const w = this.canvas.width, h = this.canvas.height;
    if(!hands.length){this.particles.update(0,[]);this.hd=[];}
    if(!hands.length&&this.overlay.rec?.skin.id==='comic')this.comic.clear();
    let cloakPts = null;
    if (this.overlay.cloak) {
      cloakPts = hands.map(lm => lm.map(p => ({ x: p.x * w, y: p.y * h })));
      this.cloak.update(this.video, cloakPts, w, h, this.overlay.rec.skin.id, performance.now(),this.overlay.rec.skin.fit);
    }
    if (this.overlay.puppet && hands.length) {
      try {
        const image=hands.map(hand=>imagePoints(hand,w,h));
        const rec = this.overlay.rec;
        const now = performance.now(), dt = this.lastDraw ? (now - this.lastDraw) / 1000 : 0;
        this.lastDraw=now;
        const histories=this.hd;
        const used=new Set();
        const pts=[],normals=[],nails=[];
        this.hd=image.map((hand,i)=>{
          const side=scores[i]?.side;
          const width=Math.max(1,Math.hypot(hand[5].x-hand[17].x,hand[5].y-hand[17].y));
          const closest=histories.filter(d=>d&&!used.has(d)&&d.pose)
            .sort((a,b)=>Math.hypot(hand[0].x-a.pose[0].x,hand[0].y-a.pose[0].y)-Math.hypot(hand[0].x-b.pose[0].x,hand[0].y-b.pose[0].y))[0];
          const nearby=closest&&Math.hypot(hand[0].x-closest.pose[0].x,hand[0].y-closest.pose[0].y)<width*.6;
          const d=nearby?closest:new HandDynamics();
          used.add(d);
          if(side==='Left'||side==='Right'){
            d.sideFrames=d.observedSide===side?(d.sideFrames??0)+1:1;
            d.observedSide=side;
            if(!d.poseSide||d.sideFrames>=3)d.poseSide=side;
          }
          const target=renderLandmarks(hand,worlds[i]);
          d.pose=direct||this.unsmoothedPreview?target:smoothRenderHand(d.pose,target,dt,width);
          if(trace){
            trace.poseUpdatedMono=performance.now();
            trace.smoothingDistance=Math.max(trace.smoothingDistance??0,
              ...d.pose.map((point,j)=>Math.hypot(point.x-target[j].x,point.y-target[j].y)/width));
          }
          d.update(d.pose,dt,rec.skin,rec.layers,handBack(d.pose,d.poseSide));
          const frames=nailNormals(d.pose,d.poseSide,CHAIN);
          pts.push(d.pose);
          normals.push(frames);
          nails.push(d.visibleNails(frames?.map((frame,j)=>!!frame&&frame.z<(d.nailFrames[j]===2?-.07:-.16))));
          return d;
        });
        if(trace)trace.puppetPoseMs=performance.now()-trace.puppetStartMono-trace.clearResizeMs;
        const effectsStart=trace?performance.now():0;
        this.lastPts=pts;
        if (this.particles.active) this.particles.update(dt, pts);
        if (this.overlay.cloak) this.cloak.draw(this.ctx, w, h);
        this.particles.drawBackdrop(this.ctx);
        const rasterStart=trace?performance.now():0;
        this.#drawStyled(this.ctx,pts,rec,this.hd.map(d=>d.back),this.hd,this.overlay.cloak,nails,normals);
        const rasterEnd=trace?performance.now():0;
        if (rec.skin.id === 'comic') { this.comic.update(pts, count, dt, w, h); this.comic.draw(this.ctx, w, h, { mirrorGlyphs: this.facing === 'user' }); }
        if (this.particles.active) {                       // effects ride the same frame: no second loop, capped, off under reduced motion
          this.particles.draw(this.ctx);
        }
        if(trace){trace.puppetSubmitMs=rasterEnd-rasterStart;trace.effectsMs=performance.now()-effectsStart-trace.puppetSubmitMs;}
        return this.hd.map(d=>({points:d.pose,height:h,side:d.poseSide}));
      }
      catch (e) {                            // a puppet that cannot be drawn must not take the camera down: show the skeleton and say why, once
        this.puppetBroken = true; this.overlay.puppet = false;
        try { this.onError?.('Puppet could not be drawn, showing the skeleton instead (' + (e?.name || 'Error') + ': ' + (e?.message || e) + ')'); } catch { /* ignore */ }
      }
    }
    drawSkeleton(this.ctx, hands, w, h, 3, this.skel, this.skelStyle);       // the same landmarks the tracker just produced: no second pass over the frame
  }

  #drawStyled(ctx, pts, rec, backs, dynamics = null, cloak = this.overlay.cloak, nails = null, normals = null) {
    const elemental=['elemental','sand'].includes(rec.skin.id)&&this.particles.drawBody(ctx,pts);
    if (!elemental && (!cloak || !CLOAK_SKINS.includes(rec.skin.id))) return drawPuppet(ctx, this.particles.visualHands(pts), rec.skin, rec.layers, backs, this.particles.bodyAlphas(), dynamics, this.particles.partAlphas(), nails, normals);
    // Cloak is real local camera compositing. Never repaint a cartoon hand over it.
    pts.forEach((lm,i)=>drawPuppetHand(ctx,lm,rec.skin,rec.layers,backs?.[i],dynamics?.[i],nails?.[i],normals?.[i],{overlayOnly:true}));
  }

  paintComparison(sample){
    const parent=this.video.parentElement;
    if(!parent)return;
    if(!this.comparisonCanvas){
      this.comparisonCanvas=document.createElement('canvas');
      this.comparisonCanvas.setAttribute('aria-label','Immediate unsmoothed landmarks');
      this.comparisonContext=this.comparisonCanvas.getContext('2d');
    }
    if(this.comparisonCanvas.parentElement!==parent)parent.append(this.comparisonCanvas);
    parent.classList.add('camera-compare');
    this.comparisonCanvas.className=this.facing==='user'?'immediate-landmarks mirror':'immediate-landmarks';
    const canvas=this.comparisonCanvas,ctx=this.comparisonContext;
    if(!ctx)return;
    const {videoWidth:w,videoHeight:h}=this.video;
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    ctx.clearRect(0,0,w,h);
    drawSkeleton(ctx,sample.hands,w,h,3);
  }

  setMatchPreview(enabled,layered=false){
    this.#cancelPreviewMotion();this.previewPose=null;
    this.matchPreview=enabled;
    this.layeredMatchPreview=layered;
    this.previewObserver?.disconnect();
    this.previewObserver=null;this.previewBox=null;
    if(enabled&&this.fitPreviewBacking&&typeof ResizeObserver==='function'){
      this.previewObserver=new ResizeObserver(([entry])=>{this.previewBox=entry.contentRect;});
      this.previewObserver.observe(this.canvas);
    }
    this.lastOverlayPaint=undefined;this.lastOverlayHands=undefined;
    if(!enabled)this.canvas.classList?.remove?.('camera-composited');
  }

  pause() {
    if(this.cameraX){
      this.#clearNativePreview();
      void this.cameraX.sampling({active:false}).catch(error=>this.diagnose('camerax-pause',error));
    }
    if(this.observationPaintFrame!==undefined)globalThis.cancelAnimationFrame?.(this.observationPaintFrame);
    this.observationPaintFrame=undefined;this.pendingObservationPaint=null;
    this.#cancelPreviewMotion();this.previewPose=null;
    this.canvas.classList?.remove?.('camera-composited');
    this.running = false;this.runId=(this.runId||0)+1;
    this.cancelScheduledFrame?.();this.cancelScheduledFrame=null;
    this.video.parentElement?.classList.remove('camera-compare');
    this.comparisonCanvas?.remove();
    cameraLoops.delete(this);
    this.cloak.clear();
    this.comic.clear();
    this.particles.clear(); this.lastPaint = 0; this.lastDraw = 0; this.lastPts = null;
    this.samples=[];this.hd=[];
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
  }

  /** Switches the camera OFF (tracks stopped, so the phone's camera light goes out), not just the analysis. */
  stopCamera() {
    if(this.cameraX&&(this.nativeRunning||this.nativeOpening)){
      const plugin=this.cameraX;
      this.#clearNativePreview();
      this.nativeRunning=this.nativeOpening=false;
      retireNative(()=>plugin.stop().catch(error=>this.diagnose('camerax-stop',error)));
    }
    this.gen++;                                  // cancels a camera start that is still pending
    try { this.stream?.getTracks().forEach(t => t.stop()); } catch { /* ignore */ }
    this.stream = null;
    cameraStreams.delete(this);
    try { this.video.pause(); this.video.srcObject = null; } catch { /* ignore */ }
  }

  /** Pause + camera off + forget the frames. The camera is opened again (startCamera) only for the next guess window. */
  release() {
    this.releaseId++;
    this.setMatchPreview(false);
    this.pause();
    this.stopCamera();
    this.samples = [];this.puppetBroken=false;this.hd=[];
  }

  async dispose() {
    this.release();
    await Promise.allSettled([this.loading,this.pendingCpu]);
    this.invalidateTracker();
  }

  get cameraOn() { return this.cameraX?!!this.nativeRunning:!!this.stream && this.stream.getTracks().some(t => t.readyState === 'live'); }

  /**
   * The answer for this round: the count, any gesture, and how to show the hand. [style] = {mode, skin} where mode is
   * one of VIEWS. Always returns the structured finger data (`hands`, and `lm` landmarks) so the receiver can draw a
   * cartoon or skeleton itself; `photo` is a JPEG only for the photo-based modes, otherwise ''.
   */
  snap(style = {}, {freshnessMs, min=0, now=performance.now(), sample=null, withNumbers=true, pairedFrame=null}={}) {
    const mode = viewOf(style.mode);
    const recent = this.samples.slice(-Math.round(TUNING.frames));
    const candidates=sample?[sample]:freshnessMs===undefined?recent:this.samples;
    const seen = candidates.filter(s=>s.has&&s.count>=min&&
      (freshnessMs===undefined||now-s.at<=freshnessMs&&now>=s.at)).slice(-Math.round(TUNING.frames));
    const winningCount=mode_(seen.map(s=>s.count)).value;
    const noHand = sample?!sample.has:freshnessMs===undefined
      ? recent.length===0||seen.length*2<recent.length
      : seen.length<2||seen.filter(s=>s.count===winningCount).length<2;
    const count = noHand ? 0 : winningCount;
    const v = this.video;
    // the frame whose finger count matches the answer, so the picture agrees with the number
    const best = noHand ? null : ([...seen].reverse().find(s => s.count === count) || seen[seen.length - 1]);
    const ar=Math.min(3,Math.max(.3,best?.aspect??(this.frameWidth&&this.frameHeight?this.aspect:1.333)));
    const hands = best ? best.hands.slice(0, 2) : [];
    // Classify the exact frame that will be shown, including its depth information.
    const gesture = best?.gesture || null;
    const states = hands.map(lm => fingerStates(lm, ar));
    const points=hands.map((hand,i)=>{
      const sampled=best?.renderPose?.[i];
      if(!sampled)return renderLandmarks(imagePoints(hand,ar,1),best?.worlds?.[i]);
      return sampled.points.map(p=>({x:p.x/sampled.height,y:p.y/sampled.height,
        ...(Number.isFinite(p.z)?{z:p.z/sampled.height}:{})}));
    });
    const side=i=>best?.renderPose?.[i]?.side??best?.scores?.[i]?.side;
    const backs=points.map((hand,i)=>handBack(hand,side(i)));
    const normals=points.map((hand,i)=>nailNormals(hand,side(i),CHAIN));
    const nails = normals.map(frame=>frame?.map(normal=>!!normal&&normal.z<-.12)??null);
    const renderDepth=points.map(hand=>hand.every(p=>Number.isFinite(p.z))?
      hand.map(p=>Math.max(-1500,Math.min(1500,Math.round((p.z-hand[0].z)*1000/ar)))):null);
    const depths = hands.map(hand=>hand.every(p=>Number.isFinite(p.z))?
      hand.map(p=>Math.max(-1500,Math.min(1500,Math.round((p.z-hand[0].z)*1000)))):null);       // from the raw landmarks, before any mirroring
    const mirror = this.facing === 'user';
    const screenNormals=normals.map(frame=>frame?.map(normal=>normal&&({...normal,x:mirror?-normal.x:normal.x}))??null);
    const q = x => Math.max(0, Math.min(1000, Math.round(x * 1000)));
    const lm=points.length?points.map(hand=>hand.map(p=>[q(mirror?1-p.x/ar:p.x/ar),q(p.y)])):null;
    const photoMode = mode.startsWith('photo-');
    let photo='';
    const paired=pairedFrame??best?.pairedFrame;
    if(photoMode&&hands.length&&(paired||!best?.asynchronous&&
        (!sample||this.samples.at(-1)===sample&&now-sample.at<=180)&&
        (freshnessMs===undefined||recent.at(-1)?.has&&now-best.at<=180))){
      try{photo=this.#photo(hands,states,mode,ar,skinIdOf(style.skin),style.stack,style.baseColor,style.skel,backs,style.skelStyle,nails,points,screenNormals,withNumbers,paired);}
      catch(error){console.warn('[FingerFight] round photo unavailable',error?.name||'Error');}
    }
    // photo-based views without a photo (no hand) are shown as a cartoon by the receiver
    if (this.lastPts) this.particles.trigger('snap', this.lastPts);   // the snap effect of an equipped item (the live view is about to switch off; the reveal shows a still of it)
    return { count, gesture, noHand, photo, view: mode, skin: skinIdOf(style.skin), ...genWire(skinIdOf(style.skin)), ...(style.skin === 'comic' && this.comic.snapshot().length ? { cb: this.comic.snapshot(mirror) } : {}), lay: stackToWire(style.stack), bc: cleanColor(style.baseColor), sk: cleanColor(style.skel) || undefined, ss: cleanSkelStyle(style.skelStyle) || undefined, bk: backs.some(x => x !== undefined) ? backs.map(x => (x === undefined ? null : x)) : undefined, hands: states, lm, ar, dz: depths.some(Boolean)?depths:undefined, nv:nails.some(Boolean)?nails:undefined, pd:renderDepth.some(Boolean)?renderDepth:undefined, nf:screenNormals.some(Boolean)?screenNormals.map(frame=>frame?.map(n=>n&&[n.x,n.y,n.z].map(v=>Math.round(v*100)))??null):undefined };
  }

  #pairFrame(bitmap){
    try{
      const canvas=document.createElement('canvas');
      canvas.width=PHOTO_WIDTH;
      canvas.height=Math.round(PHOTO_WIDTH*bitmap.height/bitmap.width);
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
      return canvas;
    }catch{return null;}
  }

  #photo(hands, states, mode, ar, skinId, stack, baseColor, skel = null, backs = [], skelStyle = null, nails = null, points = null, normals = null, withNumbers=true, paired=null) {
    const v = this.video;
    if (!this.frameWidth) return '';
    const w = PHOTO_WIDTH, h = Math.round(w / this.aspect);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d');
    const mirror = this.facing === 'user';
    ctx.save();
    if (mirror) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(paired??v, 0, 0, w, h);
    if (mode === 'photo-skeleton') drawSkeleton(ctx, hands, w, h, 2, skel, skelStyle);
    ctx.restore();
    if (mode === 'photo-puppet') {                // the puppet sets its own transform, so the mirroring is done on the points
      const rec = resolveLoadout(skinId, stack, baseColor);
      const useCloak=!paired&&CLOAK_SKINS.includes(skinId);
      if(useCloak)this.cloak.draw(ctx,w,h,mirror);
      this.#drawStyled(ctx,points.map(hand=>hand.map(p=>({x:(mirror?w-p.x*h:p.x*h),y:p.y*h,z:Number.isFinite(p.z)?p.z*h:undefined}))),rec,backs,null,!paired,nails,normals);
      if (skinId === 'comic') this.comic.draw(ctx, w, h, { mirrorPositions: mirror });
    }
    const tips = [];
    hands.forEach((lm, i) => {
      for (const f of FINGERS) if (states[i] && states[i][f]) { const p = lm[TIP_ID[f]]; tips.push({ finger: f, x: (mirror ? 1 - p.x : p.x) * w, y: p.y * h }); }
    });
    if (withNumbers && skinId !== 'comic') annotate(ctx, tips, Math.max(8, h * 0.07));
    return c.toDataURL('image/jpeg', 0.6);
  }
}

/** Stand-in for the camera: the player sets the count and gesture by hand. Same interface as HandCam. */
export class SimCam {
  constructor() { this.sim = { count: 0, gesture: null, noHand: false }; this.onFrame = null; }
  async load() { /* nothing to download */ }
  async startCamera() { return null; }
  async flip() { return null; }
  run() { this.onFrame?.({ has: !this.sim.noHand, count: this.sim.count, gesture: this.sim.gesture }); }
  pause() {}
  release() {}
  stopCamera() {}
  get cameraOn() { return false; }
  set(patch) { Object.assign(this.sim, patch); this.run(); }
  snap(style = {}) {
    const mode = viewOf(style.mode);
    const { count, gesture, noHand } = this.sim;
    const hands = noHand ? [] : statesFromCount(count);
    const photoMode = mode.startsWith('photo-');
    let photo = '';
    if (photoMode && !noHand) {              // a stand-in "photo" so the photo path can be tested without a camera
      const c = document.createElement('canvas');
      c.width = 240; c.height = 180;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#1e293b'; ctx.fillRect(0, 0, 240, 180);
      ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 90px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(count), 120, 110);
      photo = c.toDataURL('image/jpeg', 0.6);
    }
    return { count: noHand ? 0 : count, gesture: noHand ? null : gesture, noHand, photo, view: mode, skin: skinIdOf(style.skin), ...genWire(skinIdOf(style.skin)), hands, lm: null, ar: 1.333, lay: stackToWire(style.stack), bc: cleanColor(style.baseColor), sk: cleanColor(style.skel) || undefined, ss: cleanSkelStyle(style.skelStyle) || undefined };
  }
}
