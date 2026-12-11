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
test('Final Strike handles slow and variable inference at all three positions',()=>{
  for(const cadence of [[50],[100],[150],[200],[250],[350],[50,350,100,200,150]]){
    let state={values:['scissors','rock','paper'],start:100,end:6100,step:0,last:-Infinity};
    let at=100;
    for(const [index,target] of state.values.entries()){
      state=stableComboFrame(state,target,at);
      assert.equal(state.step,index);
      for(let frame=0;state.step===index&&frame<10;frame++){
        const interval=cadence[frame%cadence.length];
        if(frame===0)state=stableComboFrame(state,null,at+interval/2);
        at+=interval;
        state=stableComboFrame(state,target,at);
      }
      assert.equal(state.step,index+1,JSON.stringify(cadence));
      at+=150;
    }
  }
});

test('Final Strike rejects wrong, duplicate, stale, transitional and late frames',()=>{
  let state={values:[2,3,1],start:100,end:6100,step:0,last:-Infinity};
  const frame=(count,at)=>{state=stableComboFrame(state,count,at);};
  frame(2,100);
  const original=state;
  frame(2,100);frame(2,99);
  assert.equal(state,original);
  frame(3,300);frame(2,400);frame(null,500);frame(2,649);
  assert.equal(state.step,0);
  frame(2,650);assert.equal(state.step,1);
  frame(3,799);assert.equal(state.observation,null);
  frame(3,800);frame(3,1501);assert.equal(state.step,1);
  frame(3,1751);assert.equal(state.step,2);
  frame(1,5900);frame(1,6100);assert.equal(state.step,2);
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
