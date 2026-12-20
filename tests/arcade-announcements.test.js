import test from 'node:test';
import assert from 'node:assert/strict';
import {access} from 'node:fs/promises';
import {defs, styles, voiceFor} from '../js/announcements/registry.mjs';
import {
  announcementTiming, roundAnnouncementPlan, rpsCalls, guessAnnouncement, signatureAnnouncement,
} from '../js/announcements/gameplay.mjs';
import {VOICE_RECORDINGS} from '../js/audio.js';

test('round titles have fixed local-role schedules and preserve the acquired time budget',()=>{
  const attacker=roundAnnouncementPlan(1,'guess');
  const defender=roundAnnouncementPlan(1,'show');
  const rps=roundAnnouncementPlan(1,null);
  assert.deepEqual(attacker.map(cue=>cue.id),['round1','guess','fight']);
  assert.deepEqual(defender.map(cue=>cue.id),['round1','show','fight']);
  assert.deepEqual(attacker.map(cue=>cue.ms),defender.map(cue=>cue.ms));
  assert.deepEqual(rps.map(cue=>cue.id),['round1','fight']);
  assert.deepEqual(rpsCalls,['rock','paper','scissors','shoot']);
  assert.equal(roundAnnouncementPlan(7,'guess')[0].silent,true);
  assert.deepEqual(roundAnnouncementPlan(7,'guess')[0].lines,['ROUND','7']);
  for(const id of rpsCalls){
    const timing=announcementTiming(id,2000/3);
    assert.ok(timing.every(n=>n>0));
    assert.ok(Math.abs(timing.reduce((x,y)=>x+y)-2000/3)<.001);
    assert.ok(timing[1]>300);
  }
});

test('approved calls resolve to offline effects and only existing approved recordings',async()=>{
  assert.equal(defs.length,45);
  for(const style of styles){
    for(const tone of new Set(defs.map(call=>call.tone))){
      await access(new URL('../assets/audio/announcements/'+style.id+'-'+tone+'.ogg',import.meta.url));
    }
  }
  for(const [style,cues] of Object.entries(VOICE_RECORDINGS)){
    for(const call of defs){
      const metadata=voiceFor(call,style);
      const file=cues[call.voice];
      assert.equal(Boolean(metadata),Boolean(file));
      if(metadata)await access(new URL('../'+metadata.path,import.meta.url));
      if(rpsCalls.includes(call.id))assert.equal(metadata,null);
    }
  }
});

test('combat move IDs select their approved title template',()=>{
  assert.equal(guessAnnouncement('guess-a08-v1'),'a8');
  assert.equal(guessAnnouncement('guess-a12-v1'),'a12');
  assert.equal(guessAnnouncement('guess-d01-v1'),'d1');
  assert.equal(guessAnnouncement('invalid'),null);
  assert.equal(signatureAnnouncement('signature-mummy-polish-v1'),'mummy');
  assert.equal(signatureAnnouncement(null,'Phantom Slice'),'phantom');
  assert.equal(signatureAnnouncement('rps-paper-newspaper-attack-v3','Newspaper Attack'),'mummy');
});

test('arcade effects and existing voices share the game mixer and cancel together',async()=>{
  const prior={window:globalThis.window,fetch:globalThis.fetch};
  const active=[];
  let decoded=0;
  const node=()=>({connect(){},disconnect(){}});
  class FixtureAudio {
    state='running';
    currentTime=0;
    destination=node();
    createGain(){return {...node(),gain:{value:1,cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}}};}
    decodeAudioData(bytes){decoded++;return Promise.resolve({tag:Buffer.from(bytes).subarray(0,4).toString(),duration:2.5});}
    createBufferSource(){
      return {...node(),playbackRate:{value:1},start(){active.push(this);},stop(){this.stopped=true;}};
    }
  }
  globalThis.window={AudioContext:FixtureAudio};
  const {readFile}=await import('node:fs/promises');
  globalThis.fetch=async path=>new Response(await readFile(new URL(path,new URL('../',import.meta.url))));
  const {announcer,sfx,createGameAnnouncementAudio,preloadAnnouncementEffects}
    =await import('../js/audio.js?ff089-fixture');
  const bridge=createGameAnnouncementAudio();
  const until=async predicate=>{
    for(let i=0;i<100;i++){
      if(predicate())return;
      await new Promise(resolve=>setTimeout(resolve,5));
    }
    assert.ok(predicate());
  };
  try{
    sfx.unlock();announcer.setStyle('dragon',false);
    preloadAnnouncementEffects(0,['round','fight']);
    announcer.preload(['round-1','fight']);
    await until(()=>decoded===4);
    bridge.start({id:'round1',style:0,tone:'round',voiceCall:'round-1',voice:true,offsetMs:0,speed:1,totalMs:1750});
    await until(()=>active.length===2);
    assert.deepEqual(active.map(s=>s.buffer.tag).sort(),['OggS','RIFF']);
    bridge.start({id:'fight',style:0,tone:'fight',voiceCall:'fight',voice:true,offsetMs:0,speed:1,totalMs:1350});
    await until(()=>active.length===4);
    assert.ok(active.slice(0,2).every(source=>source.stopped));
    bridge.stop();
    assert.ok(active.every(source=>source.stopped));
  }finally{
    bridge.stop();sfx.stopMatch();
    globalThis.window=prior.window;globalThis.fetch=prior.fetch;
  }
});

test('new peers retain the opening role title and use shorter later sequences',()=>{
  assert.deepEqual(roundAnnouncementPlan(1,'show',true).map(c=>c.id),['round1','show','fight']);
  assert.deepEqual(roundAnnouncementPlan(2,'show',true).map(c=>c.id),['round2','fight']);
  assert.ok(roundAnnouncementPlan(2,'guess',true).reduce((sum,c)=>sum+c.ms,0)
    <roundAnnouncementPlan(1,'guess',true).reduce((sum,c)=>sum+c.ms,0));
  assert.deepEqual(roundAnnouncementPlan(2,'show').map(c=>c.id),['round2','show','fight']);
});

test('negotiated introductions reserve silence before acquisition and preserve the legacy plan',()=>{
  const opening=roundAnnouncementPlan(1,'show',true,true);
  assert.deepEqual(opening.map(({id,ms,gap})=>[id,ms,gap]),[
    ['round1',1800,300],['show',1200,300],['fight',1300,300],
  ]);
  assert.deepEqual(roundAnnouncementPlan(2,'show',true,true).map(({id,ms,gap})=>[id,ms,gap]),[
    ['round2',1500,160],['fight',1100,150],
  ]);
  assert.equal(roundAnnouncementPlan(1,null,true).reduce((total,cue)=>total+cue.ms+cue.gap,0),3100);
});
