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

  async load(config){return this.request({config},[],config.backend==='lite'?10000:6000);}

  get busy(){return !!(this.creating||this.pending);}

  async detect(video,stamp,width,captureFrame){
    if(this.closed)throw Error('Inference worker closed');
    if(this.busy)return null;
    this.creating=true;
    let frame;
    const start=performance.now();
    try{
      const options=width&&video.videoWidth>width
        ? {resizeWidth:width,resizeHeight:Math.round(video.videoHeight*width/video.videoWidth),resizeQuality:'low'}
        : undefined;
      frame=await createImageBitmap(video,options);
      if(this.closed)return null;
      const pairedFrame=captureFrame?.(frame);
      const bitmapMs=performance.now()-start,posted=performance.now();
      const pending=this.request({frame,stamp},[frame],5000);
      frame=null;
      const response=await pending;
      return {...response,pairedFrame,bitmapMs,roundTripMs:performance.now()-posted};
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
  detect(video,stamp,width,captureFrame){
    for(let offset=0;offset<this.clients.length;offset++){
      const index=(this.next+offset)%this.clients.length;
      if(!this.clients[index].busy){
        this.next=(index+1)%this.clients.length;
        return this.clients[index].detect(video,stamp,width,captureFrame);
      }
    }
    return Promise.resolve(null);
  }
  close(){for(const client of this.clients)client.close();}
}
