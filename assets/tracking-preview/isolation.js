import {fighterSVG,backgroundHTML} from '../js/fighters.js';
import {createSparringSequence,mountSparring} from '../js/paired-combat.js';
import {createAnnouncements} from '../js/announcements/controller.mjs';
import {announcementTiming} from '../js/announcements/gameplay.mjs';
import {audioDiagnostics,createGameAnnouncementAudio,music,sfx} from '../js/audio.js';
import {readRps} from '../js/lightning-round.js';

const measures=['inferenceMs','bitmapMs','roundTripMs','dispatchMs','prepareMs','responsePackMs','responseMs','classificationMs',
  'clearResizeMs','puppetPoseMs','puppetSubmitMs','effectsMs','selectedToConsumeMs','captureToConsumeMs','rafMs',
  'hudMs','announcementMs','sparringMs','longTaskMs'];
const order=['A','B','C','D','E','F','A2','F','E','D','C','B','A3'];
const levels={A:0,A2:0,A3:0,B:1,C:2,D:3,E:4,F:5};
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const summary=values=>{
  const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
  const p=f=>sorted[Math.floor((sorted.length-1)*f)]??null;
  return {count:sorted.length,p50:p(.5),p95:p(.95),p99:p(.99)};
};
const frameSize=(canvas)=>({width:canvas.width,height:canvas.height,cssWidth:canvas.clientWidth,cssHeight:canvas.clientHeight});

function sceneFrom(html,host){
  const template=new DOMParser().parseFromString(html,'text/html');
  const arena=template.querySelector('#stage');
  const game=template.querySelector('#game');
  game.hidden=false;game.dataset.arena='0';
  game.querySelector('.match-toolbar').hidden=true;
  for(const id of ['#topName','#botName'])game.querySelector(id).textContent=id==='#topName'?'CPU':'PLAYER';
  for(const id of ['#botHp','#topHp'])game.querySelector(id).innerHTML='<i></i>'.repeat(5);
  const stage=game.querySelector('#matchStage');
  const left=stage.querySelector('#bottomFighter'),right=stage.querySelector('#topFighter');
  left.innerHTML=fighterSVG('host',{}, {grounded:true});
  right.innerHTML=fighterSVG('guest',{}, {grounded:true});
  arena.querySelector('#scenery').innerHTML=backgroundHTML(0).replaceAll('src="assets/','src="../assets/');
  host.append(arena,game);
  return {arena,game,stage,left,right,layer:game.querySelector('#combatAnnouncements'),hud:game.querySelector('#timerNum')};
}

export async function runIsolation({camera,status,active,update,environment,unlock}){
  const host=document.getElementById('isolationScene');
  const preview=document.querySelector('.preview');
  const result={environment,order,configuration:{delegate:'GPU',worker:true,width:320,hands:1,runtime:'0.10.14'},
    input:'live webcam, repeat identical five-second Rock, Paper and Scissors holds',
    unsupported:['GPU execution duration','DOM paint duration','GPU utilisation','GPU temperature'],stages:[],errors:[]};
  let frame,observer,rig,controller,stage,firstObservation,ownership;
  let record;
  const sample=(metric,value)=>{
    if(!record||!Number.isFinite(value)||value<0)return;
    record.series[metric].push(value);
  };
  const completed=[];
  const begin=(code,kind,duration)=>{
    const started=performance.now();
    record={code,kind,targetMs:duration,started,series:Object.fromEntries(measures.map(key=>[key,[]])),
      frames:0,busy:0,observations:0,rejected:0,agreement:0,labelled:0,submissions:0,peaks:0,buckets:{}};
  };
  const end=()=>{
    const {started,series,buckets,...counts}=record;
    record=null;
    const durationMs=performance.now()-started;
    const report={...counts,durationMs,backing:frameSize(camera.canvas),
      visibleVideo:Number(!preview.classList.contains('undrawn-preview')),camera:{width:camera.video.videoWidth,height:camera.video.videoHeight,
        reportedFps:camera.stream?.getVideoTracks?.()[0]?.getSettings?.().frameRate??null},
      surfaces:[...document.querySelectorAll('canvas,video,svg')].reduce((totals,node)=>{
        if(node.getClientRects().length)totals[node.localName]=(totals[node.localName]??0)+1;
        return totals;
      },{}),fps:counts.observations*1000/durationMs,
      timing:Object.fromEntries(Object.entries(series).map(([key,values])=>[key,summary(values)])),buckets:Object.values(buckets)};
    result.stages.push(report);update(result);
  };
  try{
    await unlock;
    camera.onDiagnostic=event=>{if(result.errors.length<30)result.errors.push(event);};
    camera.onFailure=reason=>{result.failure=reason;};
    camera.onAcquisition=({busy})=>{
      if(!record)return;
      record.frames++;record.busy+=Number(busy);record.peaks=1;
    };
    camera.onFrame=sample=>{
      firstObservation??=performance.now();
      const read=readRps(sample,camera.video.videoWidth/camera.video.videoHeight||1);
      if(!record||sample.capturedMono<record.started)return;
      record.observations++;
      if(!read.value)record.rejected++;
      const at=performance.now()-record.started,index=Math.floor(at/5000);
      const bucket=record.buckets[index]??={offsetMs:index*5000,count:0,inferenceMs:0,maxInferenceMs:0};
      bucket.count++;bucket.inferenceMs+=sample.inferenceMs;bucket.maxInferenceMs=Math.max(bucket.maxInferenceMs,sample.inferenceMs);
      if(record.kind==='measure'&&at%5000>600){
        record.labelled++;record.agreement+=Number(read.value===['rock','paper','scissors'][index%3]);
      }
      sample.pipeline.selectedToConsumeMs=performance.now()-sample.capturedMono;
      if(sample.pipeline.captureMono!=null)sample.pipeline.captureToConsumeMs=performance.now()-sample.pipeline.captureMono;
    };
    camera.onTiming=entry=>{
      if(!record||entry.selectedMono<record.started)return;
      for(const key of measures)sample(key,entry[key]);
      record.submissions+=Number(entry.canvasSubmittedMono!=null);
    };
    const html=await fetch('../index.html').then(response=>{if(!response.ok)throw Error('Game scene unavailable');return response.text();});
    stage=sceneFrom(html,host);
    host.hidden=true;preview.classList.add('undrawn-preview');camera.canvas.hidden=true;
    camera.trackerOptions={worker:true,width:320,strictDelegate:true};
    camera.preferredDelegate='GPU';
    camera.basicPreview=false;
    camera.setOverlay('photo-puppet','cartoon',[]);
    camera.setMatchPreview(true,true);
    camera.inferenceOnly=true;
    const init=performance.now();
    const [cameraError]=await Promise.all([camera.startCamera(),camera.load()]);
    if(cameraError)throw Error(cameraError);
    if(!active())return result;
    result.cameraAndModelMs=performance.now()-init;
    result.actualDelegate=camera.delegate;
    ownership={stream:camera.stream,worker:camera.inference};
    camera.run();
    if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
      observer=new PerformanceObserver(list=>{for(const task of list.getEntries())if(record&&task.startTime>=record.started)sample('longTaskMs',task.duration);});
      observer.observe({type:'longtask'});
    }else result.unsupported.push('long tasks');
    let lastFrame;
    const raf=stamp=>{
      if(lastFrame!==undefined)sample('rafMs',stamp-lastFrame);
      lastFrame=stamp;
      frame=requestAnimationFrame(raf);
    };
    frame=requestAnimationFrame(raf);
    const render=level=>{
      rig?.cancel();rig=null;
      controller?.dispose();controller=null;
      music.stop();sfx.stopMatch();
      host.hidden=level<2;preview.classList.toggle('undrawn-preview',level===0);
      camera.canvas.hidden=level<4;
      camera.inferenceOnly=level<4;
      host.classList.toggle('isolation-full',level===5);
      host.getAnimations({subtree:true}).forEach(animation=>level===5?animation.play():animation.pause());
      if(level>=3)rig=mountSparring(stage.stage,stage.left,stage.right,{reduced:false});
      if(level===5){
        controller=createAnnouncements(stage.layer,{audio:createGameAnnouncementAudio(),onError:error=>result.errors.push({stage:'audio',message:String(error?.message??error)})});
        void Promise.resolve(music.setArena(0)).catch(error=>result.errors.push({stage:'music',message:String(error?.message??error)}));
      }
    };
    const period=async(code,kind,duration)=>{
      begin(code,kind,duration);
      const from=record.started;
      const sequence=createSparringSequence(137);
      let paint=0,label=-1,tone=-1,animationId;
      const animate=stamp=>{
        if(!record||record.started!==from||!active())return;
        const elapsed=stamp-from;
        if(rig&&stamp-paint>=32){
          const started=performance.now(),{entry,reverse,variant,stance,previousStance,elapsed:time}=sequence(elapsed);
          rig.frame(entry,time,reverse,{variant,stance,previousStance});
          sample('sparringMs',performance.now()-started);paint=stamp;
        }
        if(!host.hidden&&Math.floor(elapsed/1000)!==label){
          label=Math.floor(elapsed/1000);
          const started=performance.now();
          stage.hud.textContent=String(5-label%5);sample('hudMs',performance.now()-started);
        }
        if(controller&&Math.floor(elapsed/2500)!==tone){
          tone=Math.floor(elapsed/2500);
          const id=['rock','paper','scissors','shoot'][tone%4],started=performance.now();
          controller.start(id,{durations:announcementTiming(id,900),effectQuality:'low'});
          sample('announcementMs',performance.now()-started);
        }
        animationId=requestAnimationFrame(animate);
      };
      if(!host.hidden)animationId=requestAnimationFrame(animate);
      try{
        let shown=-1;
        while(active()&&!result.failure&&performance.now()-from<duration){
          const group=Math.floor((performance.now()-from)/5000);
          if(shown!==group){shown=group;status.textContent=code+' · '+kind+' · '+['ROCK','PAPER','SCISSORS'][group%3];}
          await wait(100);
        }
      }finally{cancelAnimationFrame(animationId);end();}
    };
    const device=globalThis.Capacitor?.Plugins?.NativeTracking;
    const deviceState=async()=>{
      if(!device?.deviceState)return null;
      try{return await device.deviceState();}catch{return null;}
    };
    result.deviceStart=await deviceState();
    await period('A','warm-up',6000);
    result.firstObservationMs=firstObservation==null?null:firstObservation-init;
    if(firstObservation==null)throw Error('GPU worker produced no inference during warm-up');
    for(const code of order){
      if(!active()||result.failure)break;
      if(camera.stream!==ownership.stream||camera.inference!==ownership.worker)throw Error('Continuous-session ownership changed');
      render(levels[code]);
      await period(code,'settling',1600);
      if(!active()||result.failure)break;
      const deviceBefore=await deviceState();
      const started=Date.now();
      await period(code,'measure',code==='A2'||code==='F'&&!completed.includes('F')?45000:15000);
      completed.push(code);
      result.stages.at(-1).deviceBefore=deviceBefore;
      result.stages.at(-1).audioEvents=audioDiagnostics().filter(event=>event.at>=started).length;
      update(result);
    }
    result.completed=completed;
    const measured=result.stages.filter(item=>item.kind==='measure');
    const measuredMs=measured.reduce((sum,stage)=>sum+stage.durationMs,0);
    result.activeFps=measuredMs?measured.reduce((sum,stage)=>sum+stage.observations,0)*1000/measuredMs:null;
    result.sessionMs=performance.now()-init;
    result.sessionFps=result.stages.reduce((sum,stage)=>sum+stage.observations,0)*1000/result.sessionMs;
    result.deviceEnd=await deviceState();
  }catch(error){result.failure=error?.message??String(error);}
  finally{
    cancelAnimationFrame(frame);observer?.disconnect();rig?.cancel();controller?.dispose();
    music.stop();sfx.stopMatch();camera.release();camera.invalidateTracker();
    camera.onAcquisition=camera.onFrame=camera.onTiming=camera.onDiagnostic=camera.onFailure=null;
    camera.inferenceOnly=false;host.replaceChildren();host.hidden=true;preview.classList.remove('undrawn-preview');camera.canvas.hidden=false;
  }
  return result;
}
