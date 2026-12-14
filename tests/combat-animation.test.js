import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {APPROVED_IDS} from '../js/animations/registry.mjs';
import {createCombatAttackPicker, combatAttackFamily, createCombatFinisherPicker, approvedCombatAnimation, PIANO_PREVIEW_ID, GHOST_PREVIEW_ID} from '../js/combat-animation.js';

const manifest = JSON.parse(readFileSync(new URL('../js/animations/approved-animation-manifest.json',import.meta.url),'utf8'));

test('gameplay eligibility matches the final approval manifest', () => {
  assert.deepEqual(new Set(APPROVED_IDS), new Set(manifest.approvedIds));
  for (const id of [PIANO_PREVIEW_ID,GHOST_PREVIEW_ID,'unknown','constructor']) {
    assert.equal(approvedCombatAnimation(id,'final-strike'),null);
  }
  assert.equal(approvedCombatAnimation(manifest.approvedIds[0],'final-strike'),null);
});

test('the host chooses from each gesture pool and the receiver resolves the same eligible ID', () => {
  assert.equal(combatAttackFamily(false,false),'signature');
  assert.equal(combatAttackFamily(false,true),'rps');
  assert.equal(combatAttackFamily(true,false),'rps');
  const pick=createCombatAttackPicker(()=>.25);
  for (const gesture of ['rock','paper','scissors']) {
    const pool = manifest.entries.filter(entry=>entry.family==='rps'&&entry.gesture===gesture);
    let previous;
    for (let cycle=0;cycle<3;cycle++) {
      const selected=new Set();
      for (const ignored of pool) {
        const attack=pick(gesture,combatAttackFamily(false,true),previous);
        assert.equal(approvedCombatAnimation(attack.id,'rps'),attack);
        assert.equal(attack.gesture,gesture);
        assert.notEqual(attack.id,previous);
        selected.add(attack.id);
        previous=attack.id;
      }
      assert.deepEqual(selected,new Set(pool.map(entry=>entry.id)));
    }
    assert.equal(pick(gesture,combatAttackFamily(false,false)).family,'signature');
  }
  assert.equal(pick(null,'rps'),null);
});

test('unused live reservations stay available and each approved finisher plays once per bag',()=>{
  const picker=createCombatAttackPicker(()=>.25);
  const paper=manifest.entries.filter(entry=>entry.family==='rps'&&entry.gesture==='paper');
  const seen=new Set();
  for(let i=0;i<paper.length;i++){
    const reserve=picker.reserve('paper','rps');
    assert.equal(picker.reserve('paper','rps'),reserve);
    assert.ok(!seen.has(reserve.id));
    seen.add(reserve.id);
    picker.consume('paper','rps',reserve.id);
  }
  assert.deepEqual(seen,new Set(paper.map(entry=>entry.id)));
  const finisher=createCombatFinisherPicker(()=>0);
  const eligible=manifest.entries.filter(entry=>approvedCombatAnimation(entry.id,'final-strike'));
  let last;
  for(let cycle=0;cycle<3;cycle++){
    const selected=new Set();
    for(const entry of eligible){
      const next=finisher();
      assert.notEqual(next.id,last);
      assert.equal(approvedCombatAnimation(next.id,'final-strike'),next);
      selected.add(next.id);last=next.id;
    }
    assert.deepEqual(selected,new Set(eligible.map(entry=>entry.id)));
  }
});

test('approved finishers schedule their cues on the game mixer and stop when effects are muted or playback is cancelled', async () => {
  const {sfx, animationEffects}=await import('../js/audio.js');
  const {createCombatAudio}=await import('../js/combat-animation.js');
  const sources=[];
  const gain=()=>({
    gain:{value:0,setValueAtTime(){},linearRampToValueAtTime(){}},
    connect(destination){this.destination=destination;return destination;},
    disconnect(){},
  });
  globalThis.window={AudioContext:class {
    state='running';
    currentTime=5;
    destination={};
    createGain(){return gain();}
    createBuffer(channels,length){return {getChannelData:()=>new Float32Array(length)};}
    createBufferSource(){
      const source={...gain(),playbackRate:{value:1},
        start(at){this.at=at;},stop(){this.stopped=true;}};
      sources.push(source);
      return source;
    }
  }};
  try{
    sfx.setMuted(false,false);
    sfx.setVolume(.4);
    sfx.setEffectsMuted(false,false);
    sfx.setLevel('effects',.65);
    sfx.unlock();
    const bus=animationEffects.getDestination();
    assert.equal(bus.gain.value,.65);
    assert.equal(bus.destination.gain.value,.4*(.55+.45*.4));
    for(const id of ['final-strike-wind-v3','final-strike-f09-grand-finale-v4']){
      const entry=approvedCombatAnimation(id,'final-strike');
      const player=createCombatAudio(entry,animationEffects);
      const schedule=()=>player.schedule(entry.audioCues,entry.duration,0,1,42);
      const first=sources.length;
      assert.equal(schedule(),entry.audioCues.length);
      const playback=sources.slice(first);
      assert.deepEqual(playback.map(source=>source.at),entry.audioCues.map(cue=>5+cue.at/1000));
      assert.ok(playback.every(source=>source.destination.destination===bus));
      sfx.setEffectsMuted(true,false);
      assert.equal(schedule(),0);
      assert.ok(playback.every(source=>source.stopped));
      sfx.setEffectsMuted(false,false);
      assert.equal(schedule(),entry.audioCues.length);
      player.stop();
      assert.ok(sources.every(source=>source.stopped));
    }
    sfx.setMuted(true,false);
    assert.equal(animationEffects.isEnabled(),false);
  }finally{delete globalThis.window;}
});
