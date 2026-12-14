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
