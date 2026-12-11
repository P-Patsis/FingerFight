import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {APPROVED_IDS} from '../js/animations/registry.mjs';
import {chooseCombatAttack, chooseCombatFinisher, approvedCombatAnimation, combatSeed, PIANO_PREVIEW_ID, GHOST_PREVIEW_ID} from '../js/combat-animation.js';

const manifest = JSON.parse(readFileSync(new URL('../js/animations/approved-animation-manifest.json',import.meta.url),'utf8'));

test('gameplay eligibility matches the final approval manifest', () => {
  assert.deepEqual(new Set(APPROVED_IDS), new Set(manifest.approvedIds));
  for (const id of [PIANO_PREVIEW_ID,GHOST_PREVIEW_ID,'unknown','constructor']) {
    assert.equal(approvedCombatAnimation(id,'final-strike'),null);
  }
  assert.equal(approvedCombatAnimation(manifest.approvedIds[0],'final-strike'),null);
});

test('the host chooses from each gesture pool and the receiver resolves the same eligible ID', () => {
  for (const gesture of ['rock','paper','scissors']) {
    const selected = new Set();
    let previous;
    for (let round = 0; round < 250; round++) {
      const ticket = 'match-ticket-' + round;
      const random = () => combatSeed(ticket) / 0x100000000;
      const host = chooseCombatAttack(gesture,true,previous,random);
      const guest = approvedCombatAnimation(host.id,'rps');
      assert.equal(host.id,guest.id);
      assert.equal(host.gesture,gesture);
      assert.equal(host.family,'rps');
      assert.notEqual(host.id,previous);
      selected.add(host.id);
      previous=host.id;
      const lightning=chooseCombatAttack(gesture,false);
      assert.equal(lightning.family,'signature');
      assert.equal(lightning.gesture,gesture);
    }
    assert.deepEqual(selected,new Set(manifest.entries.filter(entry=>entry.family==='rps'&&entry.gesture===gesture).map(entry=>entry.id)));
  }
  assert.equal(chooseCombatAttack(null,true),null);
});

test('Final Strike selection stays inside its approved family and avoids the previous ID', () => {
  const first=chooseCombatFinisher(null,()=>0);
  const next=chooseCombatFinisher(first.id,()=>0);
  assert.notEqual(first.id,next.id);
  assert.equal(approvedCombatAnimation(first.id,'final-strike'),first);
  assert.equal(approvedCombatAnimation(next.id,'final-strike'),next);
});
