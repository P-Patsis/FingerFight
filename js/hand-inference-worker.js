// Classic worker: the pinned MediaPipe WASM loader uses importScripts().
let tracker, lite, delegate;
const cdn='https://cdn.jsdelivr.net/npm/';
async function loadLite(useGpu){
  importScripts(cdn+'@tensorflow/tfjs@4.22.0/dist/tf.min.js');
  if(!useGpu){
    const wasm=cdn+'@tensorflow/tfjs-backend-wasm@4.22.0/dist/';
    importScripts(wasm+'tf-backend-wasm.min.js');
    self.tf.wasm.setWasmPaths(wasm);
  }
  const backend=useGpu?'webgl':'wasm';
  if(!await self.tf.setBackend(backend))throw Error('TF.js '+backend+' backend unavailable');
  await self.tf.ready();
  importScripts(cdn+'@tensorflow-models/hand-pose-detection@2.0.1/dist/hand-pose-detection.min.js');
  const api=self.handPoseDetection;
  lite=await api.createDetector(api.SupportedModels.MediaPipeHands,{runtime:'tfjs',modelType:'lite',maxHands:1});
}
async function detectLite(frame){
  const width=frame.width,height=frame.height;
  const pixels=new OffscreenCanvas(width,height);
  pixels.getContext('2d').drawImage(frame,0,0);
  const tensor=self.tf.browser.fromPixels(pixels);
  try{
    const results=await lite.estimateHands(tensor,{flipHorizontal:false});
    return {
      landmarks:results.map(hand=>hand.keypoints.map(({x,y,z})=>({x:x/width,y:y/height,z:Number.isFinite(z)?z/width:0}))),
      worldLandmarks:results.map(hand=>hand.keypoints3D??[]),
      handedness:results.map(hand=>[{categoryName:hand.handedness,score:hand.score}]),
    };
  }finally{tensor.dispose();}
}
self.onmessage=async ({data})=>{
  const {id,config,frame,stamp,profile}=data;
  const start=performance.now();
  let operation=config?'runtime-import':'detect';
  try{
    if(config){
      delegate=config.delegate;
      if(config.backend==='lite'){
        operation='lite-initialize';
        await loadLite(delegate==='GPU');
      }else{
        const {FilesetResolver,HandLandmarker}=await import(config.module);
        operation='wasm-resolve';
        const files=await FilesetResolver.forVisionTasks(config.wasm);
        operation='delegate-initialize';
        tracker=await HandLandmarker.createFromOptions(files,{
          baseOptions:{modelAssetPath:config.model,delegate},runningMode:'VIDEO',
          numHands:1,canvas:new OffscreenCanvas(1,1),
        });
      }
      const initialized=performance.now();
      if(config.warmup&&tracker) {
        operation='synthetic-warmup';
        tracker.detectForVideo(new OffscreenCanvas(256,192),0);
      }
      self.postMessage({id,delegate,initializeMs:initialized-start,
        ...(config.warmup?{warmupMs:performance.now()-initialized}:{})});
      return;
    }
    const infer=performance.now();
    const result=lite?await detectLite(frame):tracker.detectForVideo(frame,stamp);
    const done=performance.now();
    const {landmarks,worldLandmarks,handedness}=result;
    self.postMessage({id,result:{landmarks,worldLandmarks,handedness:result.handednesses??handedness},inferenceMs:done-infer,
      ...(profile?{workerClock:{origin:performance.timeOrigin,received:start,infer,done,posting:performance.now()}}:{})});
  }catch(error){
    self.postMessage({id,error:error?.name??'Error',message:String(error?.message??error).slice(0,300),
      operation,delegate,elapsedMs:performance.now()-start});
  }finally{
    frame?.close();
  }
};
