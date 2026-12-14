import {createAnnouncements as createStudioAnnouncements} from '../js/announcements/controller.mjs';
import {APPROVED_IDS, getAnimation, createGhostHandAdapter} from '../js/animations/registry.mjs';
import {duration as arcadeDuration} from '../js/announcements/registry.mjs';
import {PIANO_PREVIEW_ID, GHOST_PREVIEW_ID} from '../js/combat-animation.js';
// Appended to the staging-only arena module, where it can invoke the real controllers.
createAnnouncements=createStudioAnnouncements;
const studioCatalogue=[];
function studioItem(category,id,name,duration,run,reason){
  studioCatalogue.push({category,id,name,duration,run,ready:!!run,reason});
}
let studioCleanup,studioRun=null;
const studioNativeTimeout=window.setTimeout.bind(window);
const studioNativeInterval=window.setInterval.bind(window);
const studioTimers=new Map();
let studioClock=null;
let studioAnimationBirth=new WeakMap();
function studioRememberAnimations(){
  for(const animation of document.getAnimations())if(!studioAnimationBirth.has(animation))studioAnimationBirth.set(animation,studioClock.now);
}
function studioSchedule(fn,delay,repeat,args){
  if(!studioClock)return (repeat?studioNativeInterval:studioNativeTimeout)(fn,delay,...args);
  const job={fn,args,repeat,delay:Math.max(1,Number(delay)||0),at:studioClock.now+Math.max(0,Number(delay)||0)};
  const id=Symbol();studioTimers.set(id,job);return id;
}
const studioNativeClear=window.clearTimeout.bind(window);
const studioNativeClearInterval=window.clearInterval.bind(window);
window.setTimeout=(fn,ms,...args)=>studioSchedule(fn,ms,false,args);
window.setInterval=(fn,ms,...args)=>studioSchedule(fn,ms,true,args);
window.clearTimeout=id=>typeof id==='symbol'?studioTimers.delete(id):studioNativeClear(id);
window.clearInterval=id=>typeof id==='symbol'?studioTimers.delete(id):studioNativeClearInterval(id);
const studioOldSchedule=deadlines.schedule;
const studioOldCancel=deadlines.cancel;
const studioOldNow=deadlines.now;
deadlines.schedule=(fn,ms)=>studioClock?studioSchedule(fn,ms,false,[]):studioOldSchedule(fn,ms);
deadlines.cancel=id=>typeof id==='symbol'?studioTimers.delete(id):studioOldCancel(id);
deadlines.now=()=>studioClock?.now??studioOldNow();

function studioSparring(entry,side){
  const rig=mountSparring($('matchStage'),$('bottomFighter'),$('topFighter'),{});
  const next=entry?null:createSparringSequence(42);
  const draw=()=>{
    const shot=entry?{entry,elapsed:studioClock.now,reverse:side==='guest',variant:0,stance:'karate'}:next(studioClock.now);
    rig.frame(shot.entry,shot.elapsed,shot.reverse,{variant:shot.variant,stance:shot.stance});
  };
  studioCleanup=()=>rig.cancel();
  draw();setInterval(draw,16);
}
for(const entry of sparringCatalogue)studioItem('Idle sparring',entry.id,entry.name,entry.duration,side=>studioSparring(entry,side));
studioItem('Idle sparring','sparring-automatic-v9','Automatic sparring sequence',24000,side=>studioSparring(null,side));
for(const entry of fingerGuessCatalogue){
  const category=entry.category==='Successful Attacks'?'Finger Fight hits':'Finger Fight blocks';
  studioItem(category,entry.id,entry.name,entry.duration,side=>{
    const {winner,loser}=studioRun.options;
    const looks={[side]:fighterPreset(FIGHTER_PRESETS[winner]),[other(side)]:fighterPreset(FIGHTER_PRESETS[loser])};
    const rig=mountGuessPresentation(entry,side,{stance:'karate',variant:0,looks});
    studioCleanup=()=>rig.cancel();
    const draw=()=>rig.frame(studioClock.now);
    draw();setInterval(draw,16);
  });
}
studioItem('Standard combat','idle','Idle',2800,()=>{for(const side of ['host','guest'])fighterEl(side).classList.add('idle');});
for(const [i,[name,right,left,leg,lift,lean]] of menuMoves.entries()){
  studioItem('Standard combat','spar-'+i,name,3300,winner=>{
    const rig=fighterEl(winner);
    for(let slot=0;slot<3;slot++)for(const [key,value,unit] of [['arm',right,'deg'],['guard',left,'deg'],['leg',leg,'deg'],['lift',lift,'px'],['lean',lean,'deg']])
      rig.style.setProperty('--'+key+'-'+slot,value+unit);
    $('matchStage').classList.add('sparring');rig.classList.add('idle');
  });
}
studioItem('Standard combat','attack','Successful attack and hit reaction',2550,winner=>playResult({target:other(winner),damage:1,reason:'correct'},{}, {host:3,guest:3}));
studioItem('Standard combat','defence','Successful defence',2400,()=>playResult({target:null,reason:'miss'},{}, {host:3,guest:3}));
studioItem('Standard combat','knockout','Knockout presentation',2450,winner=>{
  showBanner('KNOCKOUT','',2200,'crit knockout');sfx.ko();void announcer.play('knockout');burstAt(other(winner),{color:'#f43f5e',power:1.15});
  playFighterOutcome(fighterEl(other(winner)),'defeat','slump');
});
for(const move of ['slump','stomp'])studioItem('Standard combat','defeat-'+move,'Defeat · '+move,2750,winner=>playFighterOutcome(fighterEl(other(winner)),'defeat',move));
for(const [key,label] of Object.entries(FIGHTER_CHOICES.victory)){
  studioItem('Standard combat','victory-'+key,'Victory · '+label,2750,winner=>playFighterOutcome(fighterEl(winner),'victory',key));
}
// Each selectable entry starts the same renderer, rig adapter and audio bridge as matches.
for(const id of [...APPROVED_IDS,PIANO_PREVIEW_ID,GHOST_PREVIEW_ID]){
  const entry=getAnimation(id);
  const category=entry.family==='rps'?'RPS signature attacks':entry.family==='signature'?'Lightning signature attacks':'Generic finishers';
  studioItem(category,id,entry.name,entry.duration,side=>studioPlayCombat(entry,side));
}
studioItem('Generic finishers','ghost-hand-camera', 'Ghost Hand Slap · live camera',getAnimation(GHOST_PREVIEW_ID).duration,side=>{
  void studioGhostCamera(side,studioRun);
});
studioCatalogue.at(-1).liveCamera=true;
studioItem('RPS signature attacks','clash','Draw clash',2300,()=>playLightning({winner:null,damage:0},{host:3,guest:3}));
studioItem('Special events','lightning-intro','Lightning introduction',2150,()=>{
  lightningInstructions();showBanner('WARNING','STORM INCOMING',650,'lightning-warning');sfx.stormWarning();
  later(650,()=>{showBanner('LIGHTNING ROUND','ROCK PAPER SCISSORS',1350,'lightning-title');void announcer.play('lightning');sfx.noise(.65,.36,540,.7,'lowpass',82);});
},null);
studioItem('Special events','lightning-chant','Lightning countdown',5000,()=>{
  lightningInstructions();round.seconds=9.4;
  for(const elapsed of [0,2000,2800,3600,4400])later(elapsed,()=>lightningCue(round,9400-elapsed));
});
studioItem('Special events','lightning-reveal','Lightning reveal',1800,()=>{
  lightningInstructions();renderLightningReveal({host:{value:'rock',picture:lightningPuppet('rock','cartoon')},guest:{value:'scissors',picture:lightningPuppet('scissors','cartoon')}});
  showBanner('ROCK BEATS SCISSORS','LIGHTNING HIT',1250,'lightning-reveal');sfx.stormReveal();
});
function studioStrike(winner, steps=0, finish=false){
  game.winner=winner;
  openFinalCombo([1,3,0],true,()=>studioClock.now);
  if(!steps)return;
  later(1750,()=>finalCombo?.start());
  for(let i=1;i<=steps;i++)later(1750+i*700,()=>{
    finalCombo.state.step=i;drawCombo(finalCombo);
    sfx.tone(450+i*160,.12,'triangle',.17);
    if(i===3&&finish)finishComboMove('Giant Hammer','final-strike-hammer-v4');
  });
}
studioItem('Special events','strike-intro','Final Strike introduction',1950,winner=>studioStrike(winner));
studioItem('Special events','strike-sequence','Sequential gesture reveal',4100,winner=>studioStrike(winner,2));
studioItem('Special events','strike-lock','Gesture confirmation',3250,winner=>studioStrike(winner,1));
studioItem('Special events','strike-win','Final Strike success',7500,winner=>studioStrike(winner,3,true));
studioItem('Special events','strike-fail','Final Strike timeout',8500,winner=>{
  studioStrike(winner);later(1750,()=>finalCombo?.start());
});
for(const [arena,name,move] of [
  ['Dojo','Dragon Strike'],['Cyberpunk','System Overload'],['Rooftop Sunset','Sky Launch'],['Volcano','Magma Eruption'],
  ['Space Station','Alien Abduction','Alien Abduction'],['Midnight Express','Express Delivery'],['Snow Summit','Avalanche'],
  ['Desert Ruins','Sandstorm'],['Forest Canopy',"Nature’s Revenge"],['Toy Room','Giant Hammer','Giant Hammer'],
  ['Open Ocean','Tidal Wave'],['Endless Staircase','Black Hole','Black Hole'],
]){
  studioItem('Arena finishers','arena-'+arena,arena+' · '+name,FINISH_MS+100,move?
    winner=>{studioPlayCombat(APPROVED_IDS.map(getAnimation).find(entry=>entry.family==='final-strike'&&entry.name===move),winner);}:null,
    'No shared arena animation exists yet.');
  studioCatalogue.at(-1).arena=BACKGROUNDS.indexOf(arena);
}
function studioArcadeSequence(calls){
  let start=0;
  for(const cue of calls){
    const play=()=>showCombatCue(cue.id,arcadeCalls[cue.id].text,cue.ms,'',{speed:studioRun.options.rate});
    if(start)later(start,play);else play();
    start+=cue.ms;
  }
}
for(const call of Object.values(arcadeCalls)){
  const ms=arcadeDuration(call).reduce((sum,time)=>sum+time,0);
  studioItem('Arcade announcements','arcade-'+call.id,call.text,ms,()=>studioArcadeSequence([{id:call.id,ms}]));
}
const arcadeDemoRps=rpsCalls.map((id,i)=>({id,ms:i===3?650:1000}));
for(const [id,name,calls] of [
  ['guess','Finger Fight · Guess',roundAnnouncementPlan(1,'guess')],
  ['show','Finger Fight · Show',roundAnnouncementPlan(1,'show')],
  ['rps','Standalone RPS · Round to Shoot',[...roundAnnouncementPlan(1,null),...arcadeDemoRps]],
  ['lightning','Lightning Round',[{id:'lightning',ms:LIGHTNING_TITLE_MS},...arcadeDemoRps]],
  ['exchange','Hit and defence',[{id:'a1',ms:1280},{id:'d1',ms:1280}]],
  ['final','Final Strike to victory',[{id:'finalstrike',ms:FINAL_STRIKE_INTRO_MS},{id:'ko',ms:KNOCKOUT_TITLE_MS},{id:'win',ms:OUTCOME_TITLE_MS}]],
  ['defeat','Knockout to defeat',[{id:'ko',ms:KNOCKOUT_TITLE_MS},{id:'lose',ms:OUTCOME_TITLE_MS}]],
]){
  studioItem('Arcade sequences','arcade-demo-'+id,name,introductionLength(calls),()=>studioArcadeSequence(calls));
}
function studioAudio(options){
  sfx.setMuted(!options.effects&&!options.music&&!options.voice,false);
  sfx.setEffectsMuted(!options.effects,false);music.setMuted(!options.music,false);
  announcer.setStyle(options.voice?(options.voiceStyle??'dragon'):'off',false);
  if(Number.isFinite(options.effectsLevel))sfx.setLevel('effects',options.effectsLevel,false);
  activeCombatAnimation?.refreshAudio();
}
function studioPlayCombat(entry,side,options={}){
  const run=studioRun;
  const rig=document.createElement('template');
  rig.innerHTML=fighterSVG(side,fighterPreset(FIGHTER_PRESETS[run.options.winner]),{effects:false,grounded:true,mood:'defeat'});
  run.controller=startMountedCombat(entry,side,{
    seed:0, initialSpeed:run.options.rate, moodHead:rig.content.querySelector('.head')?.innerHTML,
    autoGhostDemo:entry.id===GHOST_PREVIEW_ID, ...options,
    onComplete:event=>{
      if(studioRun!==run)return;
      run.ended=true;
      options.onComplete?.(event);
    },
  });
  return run.controller;
}

async function studioGhostCamera(side,run){
  const camera=cam??=getMatchCamera();
  run.pending=true;
  run.status='Starting camera. Open your palm and swipe when the hand appears.';
  const stop=()=>{
    studioNativeClear(watchdog);
    releaseCamera();
  };
  const fail=message=>{
    if(studioRun!==run)return;
    run.status=message;
    run.pending=false;
    run.ended=true;
    cancelCombatAnimation();
    stop();
  };
  const watchdog=studioNativeTimeout(()=>fail('Camera did not start.'),20000);
  const stillStarting=()=>studioRun===run&&!run.ended;
  studioCleanup=stop;
  try{
    await camera.load();
    if(!stillStarting())return;
    const error=await camera.startCamera();
    if(!stillStarting())return;
    if(error)throw Error(error);
    camera.onLost=camera.onFailure=()=>fail('Camera tracking stopped.');
    // Start the same approved controller on the first sample from HandCam.
    camera.onFrame=sample=>{
      if(!stillStarting())return;
      try{
        studioNativeClear(watchdog);
        run.pending=false;
        run.status='Open your palm and swipe.';
        studioPlayCombat(getAnimation(GHOST_PREVIEW_ID),side,{
          autoGhostDemo:false, liveGhost:true,
          onComplete:event=>{
            if(event.status==='completed')run.status=run.slapped?'Swipe detected.':'No swipe detected.';
            stop();
          },
        });
        const aspect=camera.video.videoWidth/camera.video.videoHeight||1;
        const adapter=createGhostHandAdapter($('matchStage'),{
          mirror:camera.facing==='user',
          isOpenPalm:(hand,frame)=>readRps(frame,aspect).value==='paper',
          mapPoint:(x,y,{width,height})=>{
            const fittedWidth=Math.min(width,height*aspect);
            const fittedHeight=fittedWidth/aspect;
            return [(width-fittedWidth)/2+x*fittedWidth,(height-fittedHeight)/2+y*fittedHeight];
          },
        });
        camera.onFrame=frame=>{
          if(stillStarting()&&!run.slapped)run.slapped=adapter.update(frame);
        };
        camera.onFrame(sample);
      }catch(error){fail(error.message||'Camera preview could not start.');}
    };
    camera.run();
  }catch(error){fail(error.message||'Camera unavailable.');}
}

function studioStop(){
  delete $('game').dataset.terminalView;
  studioRun=null;cancelCombatAnimation();studioCleanup?.();studioCleanup=null;
  signatureCleanup?.();signatureCleanup=null;
  arcadePreview=null;clearFinalCombo();clearLightningUi();deadlines.clear();studioTimers.clear();studioClock=null;
  sfx.stopMatch();fx.clearFx();
  $('banner').replaceChildren();$('fx').replaceChildren();
}
function studioStart(item,options){
  studioStop();
  arcadePreview={style:cleanArcadeStyle(options.arcadeStyle),quality:options.arcadeQuality??'low',reduced:options.arcadeReduced,voice:options.voice};
  studioAudio(options);sfx.unlock();
  if(item.id.startsWith('arcade-')){
    preloadAnnouncementEffects(arcadeStyles.findIndex(value=>value.id===arcadePreview.style),Object.values(arcadeCalls).map(call=>call.tone));
    announcer.preload(Object.values(arcadeCalls).map(call=>call.voice).filter(Boolean));
  }
  const arena=typeof item.arena==='number'?item.arena:options.arena;
  me='host';matchKind='computer';inGame=false;settings=normalizeSettings({background:arena,music:arenaTrack(arena)});
  game=newGame(settings);round={n:1,pointer:options.side||'host',rps:{},synced:true};
  names={host:'',guest:''};
  show('game');setBackground(settings.background);composeMatchArena(settings.background);
  if(options.music)playArenaMusic(settings.music);else music.stop();
  setMatchPhase('result');
  $('matchStage').classList.remove('sparring');
  for(const side of ['host','guest']){
    const rig=fighterEl(side),preset=side===options.side?options.winner:options.loser;
    rig.className='fighter';rig.removeAttribute('style');playFighterOutcome(rig,null);
    rig.innerHTML=fighterSVG(side,fighterPreset(FIGHTER_PRESETS[preset]),{grounded:true,effects:false});
    contentEl(side).replaceChildren();matchContext(side).replaceChildren();
  }
  alignMatchScenery();
  studioClock={now:0};studioRun={item,options,previous:performance.now(),paused:false,ended:false};
  studioAnimationBirth=new WeakMap();
  item.run(options.side);studioRememberAnimations();
}
function studioAdvance(to){
  if(!studioClock)return;
  for(let n=0;n<300;n++){
    const next=[...studioTimers].filter(([,job])=>job.at<=to).sort((a,b)=>a[1].at-b[1].at)[0];
    if(!next)break;
    const [id,job]=next;studioClock.now=job.at;
    if(job.repeat)job.at+=job.delay;else studioTimers.delete(id);
    job.fn(...job.args);studioRememberAnimations();
  }
  studioClock.now=to;
}
function studioFrame(at){
  const run=studioRun;
  if(run&&!run.controller&&!run.pending&&!run.paused&&!run.ended){
    studioAdvance(Math.min(run.item.duration,studioClock.now+Math.min(100,at-run.previous)*run.options.rate));
    for(const animation of document.getAnimations())animation.playbackRate=run.options.rate;
    if(studioClock.now>=run.item.duration){run.ended=true;studioCleanup?.();signatureCleanup?.();sfx.stopMatch();}
  }
  if(run)run.previous=at;
  requestAnimationFrame(studioFrame);
}
document.body.classList.add('animation-studio-arena');
show('game');
requestAnimationFrame(studioFrame);
window.animationStudio={
  catalogue:studioCatalogue.map(({run,...item})=>item),
  arenas:PLAYABLE_ARENAS.map(i=>[i,BACKGROUNDS[i]]),
  fighters:Object.entries(FIGHTER_PRESETS).map(([id,preset])=>[id,preset.label||id]),
  play(id,options){const item=studioCatalogue.find(i=>i.id===id);if(item?.ready)studioStart(item,options);},
  stop:studioStop,audio:studioAudio,
  state:()=>({
    progress:studioRun?(studioRun.controller?.elapsed??studioClock.now)/studioRun.item.duration:0,
    ended:!studioRun||studioRun.ended,status:studioRun?.status,
  }),
  speed(rate){if(studioRun){studioRun.options.rate=rate;studioRun.controller?.setSpeed(rate);for(const animation of document.getAnimations())animation.playbackRate=rate;}},
  pause(){
    if(!studioRun||studioRun.ended)return false;
    if(studioRun.pending||studioRun.item.liveCamera)return false;
    studioRun.paused=!studioRun.paused;
    if(studioRun.controller)studioRun.paused?studioRun.controller.pause():studioRun.controller.resume();
    for(const animation of document.getAnimations())studioRun.paused?animation.pause():animation.play();
    if(studioRun.paused)sfx.stopMatch();
    return studioRun.paused;
  },
  seek(fraction){
    if(!studioRun||studioRun.item.liveCamera)return;
    const {item,options}=studioRun;
    studioStart(item,{...options,effects:false,voice:false});
    if(studioRun.controller)studioRun.controller.seek(item.duration*fraction);
    else studioAdvance(item.duration*fraction);
    studioRun.options=options;studioRun.paused=true;studioAudio(options);
    for(const animation of document.getAnimations()){
      animation.pause();
      const timing=animation.effect?.getComputedTiming();
      if(timing&&Number.isFinite(timing.endTime))animation.currentTime=Math.min(timing.endTime,Math.max(0,studioClock.now-(studioAnimationBirth.get(animation)??0)));
    }
  },
};
