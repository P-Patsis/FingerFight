import test from 'node:test';
import assert from 'node:assert/strict';
import {comboSequence,validCombo,comboStep,stableComboFrame,chooseFinisher,FINISHERS} from '../js/final-combo.js';
import {resolveRps} from '../js/lightning-round.js';
test('Final Combo sequences start at one and skip adjacent repeats',()=>{
  assert.deepEqual(comboSequence(()=>0),[1,2,1]);
  for(let n=0;n<100;n++)assert.ok(validCombo(comboSequence()));
  for(const move of FINISHERS)assert.notEqual(chooseFinisher(move,()=>0),move);
});
test('wrong, absent, repeated and late inputs do not advance or erase progress',()=>{
  let state={values:[0,5,0],start:100,end:5100,step:0,last:-Infinity};
  assert.equal(comboStep(state,null,110),state);
  state=comboStep(state,0,120);
  assert.equal(state.step,1);
  assert.equal(comboStep(state,0,130),state);
  assert.equal(comboStep(state,5,120),state);
  state=comboStep(state,5,5050);
  assert.equal(comboStep(state,0,5100),state);
  assert.equal(comboStep(state,0,5099).step,3);
});
test('signature attacks still score one hit; draws score zero',()=>{
  for(const [a,b,move] of [['rock','scissors','Meteor Crush'],['paper','rock','Mummy Wrap'],['scissors','paper','Phantom Slice']]){
    assert.equal(resolveRps(a,b).move,move);
    assert.equal(resolveRps(a,b).damage,1);
    assert.equal(resolveRps(a,a).damage,0);
  }
});
test('Final Strike requires a continuous hold, fresh frames and a gap between targets',()=>{
  let state={values:[0,3,1],start:100,end:6100,step:0,last:-Infinity};
  const frame=(count,at)=>{state=stableComboFrame(state,count,at);};
  frame(0,100);frame(0,190);frame(null,200);frame(0,210);frame(0,330);frame(0,455);
  assert.equal(state.step,0);
  frame(0,460);assert.equal(state.step,1);
  frame(3,600);assert.equal(state.heldAt,null);
  frame(3,610);frame(3,735);frame(3,860);assert.equal(state.step,2);
  frame(1,5750);frame(1,5875);frame(1,6099);assert.equal(state.step,2);
  frame(1,6100);assert.equal(state.step,2);
});

test('every legal target completes in every position and third steps can finish one millisecond before deadline',()=>{
 for(const mode of ['finger','rps']){
  const domain=mode==='finger'?[1,2,3,4,5]:['rock','paper','scissors'];
  for(let i=0;i<domain.length;i++){
   const values=[0,1,2].map(offset=>domain[(i+offset)%domain.length]);
   assert.ok(validCombo(values,mode));
   let state={values,start:0,end:6000,step:0,last:-Infinity};
   for(const [step,begin] of [0,500,5749].entries()){
    for(const dt of [0,125,250])state=stableComboFrame(state,values[step],begin+dt);
    assert.equal(state.step,step+1);
   }
  }
 }
 assert.equal(validCombo([0,1,2]),false);
 assert.equal(validCombo(['rock','rock','paper'],'rps'),false);
 assert.deepEqual(comboSequence(()=>0,'rps'),['rock','paper','rock']);
});
