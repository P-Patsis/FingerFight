// Classic worker: the pinned MediaPipe WASM loader uses importScripts().
let tracker;
self.onmessage=async ({data})=>{
  const {id,config,frame,stamp}=data;
  try{
    if(config){
      const {FilesetResolver,HandLandmarker}=await import(config.module);
      const files=await FilesetResolver.forVisionTasks(config.wasm);
      const make=delegate=>HandLandmarker.createFromOptions(files,{
        baseOptions:{modelAssetPath:config.model,delegate},runningMode:'VIDEO',
        numHands:config.hands,canvas:new OffscreenCanvas(1,1),
      });
      let delegate=config.delegate,gpuError;
      try{tracker=await make(delegate);}
      catch(error){
        if(delegate!=='GPU')throw error;
        gpuError=error.name;delegate='CPU';tracker=await make(delegate);
      }
      self.postMessage({id,delegate,gpuError});
      return;
    }
    const start=performance.now();
    const result=tracker.detectForVideo(frame,stamp);
    const inferenceMs=performance.now()-start;
    const {landmarks,worldLandmarks,handedness}=result;
    self.postMessage({id,result:{landmarks,worldLandmarks,handedness:result.handednesses??handedness},inferenceMs});
  }catch(error){
    self.postMessage({id,error:error?.name??'Error'});
  }finally{
    frame?.close();
  }
};
