export function decodedCounter(video){
  const quality=video.getVideoPlaybackQuality?.();
  if(quality&&quality.totalVideoFrames>0)return quality.totalVideoFrames-quality.droppedVideoFrames;
  const decoded=video.webkitDecodedFrameCount, dropped=video.webkitDroppedFrameCount??0;
  return decoded>0?decoded-dropped:null;
}

export function sampleAcquisition(video,mode,active,ms=4500){
  return new Promise(resolve=>{
    const useVideo=mode==='video';
    const initial=decodedCounter(video), start=performance.now();
    let token,last,previousStamp,callbacks=0,distinct=0,presentedGaps=0,previousPresented;
    const timestampSpacingMs=[];
    const tick=(now,metadata)=>{
      callbacks++;
      const counter=decodedCounter(video);
      const presented=metadata?.presentedFrames;
      if(presented&&previousPresented!==undefined)presentedGaps+=Math.max(0,presented-previousPresented-1);
      if(presented)previousPresented=presented;
      const stamp=metadata?.mediaTime??video.currentTime;
      const key=metadata?.mediaTime??counter;
      if(video.readyState>=2&&key!=null&&key!==last){
        distinct++;
        if(previousStamp!==undefined)timestampSpacingMs.push((stamp-previousStamp)*1000);
        previousStamp=stamp;
        last=key;
      }
      schedule();
    };
    const schedule=()=>{
      if(active()&&performance.now()-start<ms)token=useVideo?video.requestVideoFrameCallback(tick):requestAnimationFrame(tick);
    };
    const finish=()=>{
      if(token!==undefined)(useVideo?video.cancelVideoFrameCallback(token):cancelAnimationFrame(token));
      const final=decodedCounter(video);
      const track=video.srcObject?.getVideoTracks?.()[0]?.getSettings?.();
      resolve({mode,durationMs:performance.now()-start,callbacks,distinct,presentedGaps,timestampSpacingMs,
        decodedDelta:initial==null||final==null?null:Math.max(0,final-initial),
        width:video.videoWidth,height:video.videoHeight,reportedFps:track?.frameRate??null,
        exposureTime:track?.exposureTime??null,unsupported:useVideo&&typeof video.requestVideoFrameCallback!=='function'});
    };
    if(useVideo&&typeof video.requestVideoFrameCallback!=='function'){finish();return;}
    schedule();
    setTimeout(finish,ms);
  });
}

export async function sampleCameraX(plugin,delegate,active){
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const start=performance.now(),samples=[];
  let packet,issue,readyMs,firstFrameMs,firstHandMs,previous=0;
  try{
    await Promise.race([plugin.start({delegate}),wait(5000).then(()=>{throw Error('CAMERAX_START_TIMEOUT');})]);
    readyMs=performance.now()-start;
    while(active()&&performance.now()-start<9500){
      packet=await plugin.poll();
      if(packet.error){issue=packet.error+': '+packet.message;break;}
      if(packet.sequence>previous){
        firstFrameMs??=performance.now()-start;
        if(packet.handObservations>0)firstHandMs??=performance.now()-start;
        const {result,...timing}=packet;
        samples.push({...timing,hasLandmarks:!!result?.landmarks?.[0]?.length});
        previous=packet.sequence;
      }
      if(!samples.length&&performance.now()-start>6500){issue='CAMERAX_NO_FRAME';break;}
      await wait(45);
    }
  }catch(error){issue=(error?.code?error.code+': ':'')+error.message;}
  finally{await Promise.race([plugin.stop().catch(()=>{}),wait(1200)]);}
  const handObservations=samples.at(-1)?.handObservations??0;
  return {delegate,readyMs,firstFrameMs,firstHandMs,frames:samples.at(-1)?.sequence??0,handObservations,
    issue:issue??(!samples.length?'CAMERAX_NO_FRAME':delegate!=='off'&&!handObservations?'CAMERAX_NO_LANDMARKS':null),samples};
}
