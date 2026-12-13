import test from 'node:test';
import assert from 'node:assert/strict';
import {createSparringSequence,sparringCatalogue,fingerGuessCatalogue,selectFingerGuessAnimation} from '../js/paired-combat.js';

test('approved sparring rotates deterministically through all 22 entries',()=>{
  const first=createSparringSequence(54),second=createSparringSequence(54);
  const seen=new Set();
  let elapsed=0,previous;
  for(let i=0;i<44;i++){
    const selection=first(elapsed);
    assert.deepEqual(selection,second(elapsed));
    assert.notEqual(selection.entry.id,previous);
    assert.equal(selection.elapsed,0);
    previous=selection.entry.id;
    if(i<22)seen.add(previous);
    elapsed+=selection.entry.duration;
  }
  assert.deepEqual(seen,new Set(sparringCatalogue.map(entry=>entry.id)));
});

for(const [reason,category,score,size] of [
  ['correct','Successful Attacks',[2,2],12],
  ['miss','Defensive Exchanges',[2,3],8],
]){
  test('Finger Guess '+reason+' rotates its approved pool from reconcilable scores',()=>{
    const expected=fingerGuessCatalogue.filter(entry=>entry.category===category);
    const history=[];
    let previous;
    const seen=new Set();
    for(let i=0;i<size*2;i++){
      const entry=selectFingerGuessAnimation(reason,1337,history);
      assert.ok(expected.includes(entry));
      assert.notEqual(entry.id,previous);
      previous=entry.id;
      if(i<size)seen.add(entry.id);
      history.push(score,[null,3],[2,null],undefined);
    }
    assert.equal(seen.size,size);
    assert.equal(selectFingerGuessAnimation(reason,1337,history),selectFingerGuessAnimation(reason,1337,JSON.parse(JSON.stringify(history))));
  });
}

test('missing inputs have no paired resolved animation',()=>{
  assert.equal(selectFingerGuessAnimation('nohand',12,[]),null);
  assert.equal(selectFingerGuessAnimation('noguess',12,[]),null);
});
