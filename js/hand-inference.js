const activeWorkers=new Set();
export const inferenceWorkerCount=()=>activeWorkers.size;

// A busy client owns exactly one bitmap creation or posted frame. Callers skip busy frames.
export class HandInference {
  constructor(worker=new Worker(new URL('./hand-inference-worker.js',import.meta.url))){
    this.worker=worker;
    this.nextId=0;
    activeWorkers.add(this);
    worker.onmessage=({data})=>{
      const pending=this.pending;
      if(!pending||data.id!==pending.id)return;
      if(data.error)pending.finish(null,Object.assign(Error(data.message??data.error),{
        name:data.error,operation:data.operation,delegate:data.delegate,elapsedMs:data.elapsedMs,
      }));
      else pending.finish(data);
    };
    worker.onerror=event=>this.close(Error(event.message||'Inference worker execution failed'));
    worker.onmessageerror=()=>this.close(Error('Inference worker response could not be read'));
  }

  async load(config){return this.request({config},[],config.backend==='lite'?10000:config.warmup?8000:6000);}

  get busy(){return !!(this.creating||this.pending);}

  async detect(video,stamp,width,captureFrame,longestEdge=false){
    if(this.closed)throw Error('Inference worker closed');
    if(this.busy)return null;
    this.creating=true;
    let frame;
    const start=performance.now();
    try{
      const edge=longestEdge?Math.max(video.videoWidth,video.videoHeight):video.videoWidth;
      const options=width&&edge>width
        ? {resizeWidth:Math.max(1,Math.round(video.videoWidth*width/edge)),
          resizeHeight:Math.max(1,Math.round(video.videoHeight*width/edge)),resizeQuality:'low'}
        : undefined;
      frame=await createImageBitmap(video,options);
      if(this.closed)return null;
      const pairedFrame=captureFrame?.(frame);
      const bitmapMs=performance.now()-start,posted=performance.now();
      const pending=this.request({frame,stamp,profile:this.profile},[frame],5000);
      frame=null;
      const response=await pending;
      const received=performance.now(), clock=response.workerClock;
      const originDelta=clock?clock.origin-performance.timeOrigin:0;
      return {...response,pairedFrame,bitmapMs,roundTripMs:received-posted,...(clock?{
        dispatchMs:clock.received+originDelta-posted,
        prepareMs:clock.infer-clock.received,
        responsePackMs:clock.posting-clock.done,
        responseMs:received-(clock.posting+originDelta),
      }:{})};
    }finally{
      frame?.close();
      this.creating=false;
    }
  }

  request(message,transfer,timeout){
    return new Promise((resolve,reject)=>{
      if(this.closed||this.pending){reject(Error('Inference worker unavailable'));return;}
      const id=++this.nextId;
      const timer=setTimeout(()=>this.close(Error('Inference worker timed out')),timeout);
      this.pending={id,finish:(result,error)=>{
        clearTimeout(timer);
        this.pending=null;
        if(error)reject(error);else resolve(result);
      }};
      try{this.worker.postMessage({id,...message},transfer);}
      catch(error){
        for(const item of transfer)item.close?.();
        this.pending.finish(null,error);
      }
    });
  }

  close(error=Error('Inference worker disposed')){
    if(this.closed)return;
    this.closed=true;
    activeWorkers.delete(this);
    this.worker.terminate();
    this.pending?.finish(null,error);
  }
}

// Performance Lab only. Each worker has one slot and consumes its own video stream of observations.
export class StaggeredHandInference {
  constructor(secondary){
    this.secondary=secondary;
    this.clients=[new HandInference()];
    try{this.clients.push(new HandInference());}
    catch(error){this.close();throw error;}
    this.next=0;
  }
  get busy(){return this.clients.every(client=>client.busy);}
  get closed(){return this.clients.some(client=>client.closed);}
  async load(config){
    const ready=await Promise.all(this.clients.map((client,index)=>client.load({
      ...config,delegate:index===0?config.delegate:this.secondary,
    })));
    return {
      delegate:ready[0].delegate===ready[1].delegate?ready[0].delegate:'CPU+GPU',
      gpuError:ready.find(item=>item.gpuError)?.gpuError,
    };
  }
  detect(video,stamp,width,captureFrame,longestEdge=false){
    for(let offset=0;offset<this.clients.length;offset++){
      const index=(this.next+offset)%this.clients.length;
      if(!this.clients[index].busy){
        this.next=(index+1)%this.clients.length;
        return this.clients[index].detect(video,stamp,width,captureFrame,longestEdge=false);
      }
    }
    return Promise.resolve(null);
  }
  close(){for(const client of this.clients)client.close();}
}

// Staging feasibility only. Measure the WebView frame copy and local bridge separately
// from native inference before considering a native-owned camera.
export class NativeHandInference {
  constructor(){
    const capacitor=globalThis.Capacitor;
    this.plugin=capacitor.Plugins?.NativeTracking??capacitor.registerPlugin?.('NativeTracking');
    if(!this.plugin)throw Error('NativeTracking plugin registration unavailable');
    this.canvas=document.createElement('canvas');
  }
  load({delegate}){return this.request('start',{delegate});}
  async request(operation,value){
    let timer;
    try{return await Promise.race([this.plugin[operation](value),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Native '+operation+' timed out')),6000);
    })]);}catch(error){throw Object.assign(Error(error?.message??String(error)),{operation:error?.code??'native-'+operation});}
    finally{clearTimeout(timer);}
  }
  async detect(video,stamp,width=320){
    if(this.busy||this.closed)return null;
    this.busy=true;
    const started=performance.now();
    try{
      const scale=Math.min(1,width/Math.max(video.videoWidth,video.videoHeight));
      const w=Math.max(1,Math.round(video.videoWidth*scale)),h=Math.max(1,Math.round(video.videoHeight*scale));
      if(this.canvas.width!==w||this.canvas.height!==h){this.canvas.width=w;this.canvas.height=h;}
      this.canvas.getContext('2d').drawImage(video,0,0,w,h);
      const jpeg=this.canvas.toDataURL('image/jpeg',.86).split(',')[1];
      const sent=performance.now(), frameStamp=Math.floor(stamp);
      const response=await this.request('detect',{jpeg,stamp:frameStamp});
      if(this.closed||response.stamp!==frameStamp)return null;
      return {...response,bitmapMs:sent-started,roundTripMs:performance.now()-sent};
    }finally{this.busy=false;}
  }
  close(){
    this.closed=true;
    this.canvas.width=this.canvas.height=1;
    void this.plugin.stop().catch(()=>{});
  }
}
