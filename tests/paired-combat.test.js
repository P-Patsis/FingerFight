import test from 'node:test';
import assert from 'node:assert/strict';
import {createSparringBudget,createSparringSequence,sparringCatalogue,fingerGuessCatalogue,selectFingerGuessAnimation} from '../js/paired-combat.js';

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

test('ordinary slow frames keep all 22 exchanges and six stances moving across shuffle boundaries',()=>{
  const sequence=createSparringSequence(52),budget=createSparringBudget();
  const entries=new Set(),stances=new Set();
  let previous,offset=0;
  for(let i=0;i<66;i++){
    for(let j=0;j<35;j++)assert.ok(Number.isFinite(budget.interval(57,46)));
    const frame=sequence(offset);
    assert.notEqual(frame.entry.id,previous);
    entries.add(frame.entry.id);stances.add(frame.stance);
    assert.equal(sequence(offset+100).elapsed,100);
    previous=frame.entry.id;offset+=frame.entry.duration;
  }
  assert.equal(entries.size,22);assert.equal(stances.size,6);
  for(let i=0;i<30;i++)budget.interval(120,75);
  assert.equal(budget.interval(120,75),Infinity);
  assert.ok(budget.reason);
  for(let i=0;i<90;i++)budget.interval(17,18);
  assert.ok(Number.isFinite(budget.interval(17,18)));
});
