import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseCpuPresentation,cpuReaction} from '../js/cpu-presentation.js';
import {cleanFighterLook,FIGHTER_PRESETS} from '../js/fighters.js';

test('CPU cosmetics use validated complete presets with independent personality selection',()=>{
  const seen=new Set();
  for(let i=0;i<Object.keys(FIGHTER_PRESETS).length;i++){
    const appearance=chooseCpuPresentation(undefined,()=> (i+.25)/Object.keys(FIGHTER_PRESETS).length);
    assert.deepEqual(appearance.look,cleanFighterLook(FIGHTER_PRESETS[appearance.preset]));
    assert.notEqual(chooseCpuPresentation(appearance.preset,()=>0).preset,appearance.preset);
    for(const event of ['think','attack','hit','draw'])assert.ok(cpuReaction(appearance.personality,event));
    assert.equal(cpuReaction(appearance.personality,'unsupported'),'');
    seen.add(appearance.preset);
  }
  assert.equal(seen.size,Object.keys(FIGHTER_PRESETS).length);
});
