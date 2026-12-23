import test from 'node:test';
import assert from 'node:assert/strict';
import { RPS, classifyRps, lightningBefore, observeRps, stableRps, resolveRps, rpsDigest, standaloneRpsBeat } from '../js/lightning-round.js';
import { applyResult,newGame,normalizeSettings,pointerFor,standaloneRpsSeconds } from '../js/logic.js';
import { makeHand,ALL,FAN } from './helpers.js';

const winners=[[null,'guest','host'],['host',null,'guest'],['guest','host',null]];
for(const [i,host] of RPS.entries())for(const [j,guest] of RPS.entries()){
  test(host+' against '+guest+' produces the correct single-hit outcome',()=>{
    const result=resolveRps(host,guest),game=applyResult(newGame({hits:1}),result);
    assert.equal(result.winner,winners[i][j]);
    assert.equal(result.damage,Number(!!result.winner));
    assert.equal(game.winner,result.winner);
    assert.equal(game.over,!!result.winner);
  });
}

test('invalid gestures and absence are separate from a fist, including in mirrors',()=>{
  const capture=(hand)=>({has:true,hands:[hand]});
  for(const mirror of [false,true]){
    for(const [expected,hand] of [
      ['rock',makeHand()],['paper',makeHand(ALL,FAN)],
      ['scissors',makeHand({index:true,middle:true})],[null,makeHand({ring:true,pinky:true})],
    ])assert.equal(classifyRps(capture(hand.map(point=>({...point,x:mirror?1-point.x:point.x}))),1),expected);
  }
  assert.equal(classifyRps({has:false,hands:[]}),null);
  assert.equal(classifyRps({has:true,hands:[makeHand(),makeHand()]}),null);
});

test('a gesture needs successive frames and a stability span, with resets for interruptions',()=>{
  let state=observeRps(null,'rock',0);
  state=observeRps(state,'rock',80);
  assert.equal(stableRps(state),false);
  state=observeRps(state,'rock',155);
  assert.equal(stableRps(state),true);
  assert.equal(stableRps(observeRps(state,'scissors',170)),false);
  assert.equal(stableRps(observeRps(state,'rock',1000)),false);
  assert.equal(observeRps(state,null,180),state);
  assert.equal(observeRps(state,null,600),null);
});

test('low inference rates can still establish a fresh, stable scissors gesture',()=>{
  let state=observeRps(null,'scissors',0);
  state=observeRps(state,'scissors',480);
  assert.equal(stableRps(state),false);
  state=observeRps(state,'scissors',990);
  assert.equal(stableRps(state),true);
  assert.equal(stableRps(observeRps(state,'scissors',1800)),false);
});

test('scheduling follows the active reduction rules and preserves regular roles and explicit disablement',()=>{
  assert.equal(lightningBefore(normalizeSettings({quickRounds:true})),3);
  assert.equal(lightningBefore(normalizeSettings({quickRounds:false})),5);
  assert.equal(lightningBefore(normalizeSettings({shrink:false})),3);
  assert.equal(lightningBefore(normalizeSettings({maxFingers:2,quickRounds:true})),3);
  assert.equal(normalizeSettings({lightning:false}).lightning,false);
  assert.equal(pointerFor(2),'guest');
  assert.equal(pointerFor(3),'host');
});

test('one missing gesture loses, both missing do no damage and commitments bind salt, gesture and ticket',async()=>{
  assert.equal(resolveRps(null,'paper').winner,'guest');
  assert.equal(resolveRps('rock',null).target,'guest');
  assert.equal(resolveRps(null,null).damage,0);
  const lock={value:'rock',salt:'sample'};
  const digest=await rpsDigest('match/round',lock);
  assert.equal(await rpsDigest('match/round',{...lock,picture:'unavailable'}),digest);
  assert.notEqual(await rpsDigest('other/round',lock),digest);
  assert.notEqual(await rpsDigest('match/round',{...lock,value:'paper'}),digest);
});

test('deadline picks recent changes, rejects late input, and tolerates one missed frame',async()=>{
  const {pushRpsFrame,deadlineGesture,readRps}=await import('../js/lightning-round.js');
  const end=5000;
  for(const [before,after,delta] of [['rock','paper',900],['paper','scissors',450],['scissors','rock',90]]){
    let frames=[];
    for(const [value,at] of [[before,end-delta-50],[after,end-delta],[after,4990],[null,4998],[before,5001]]){
      frames=pushRpsFrame(frames,{value,confidence:.99},at,0,end);
    }
    assert.equal(deadlineGesture(frames,end)?.value,after);
  }
  assert.equal(deadlineGesture([{value:'paper',confidence:.95,at:4999}],end)?.value,'paper');
  for(const at of [4300,5000,5001])assert.equal(deadlineGesture([{value:'rock',confidence:1,at}],end),null);
  assert.equal(deadlineGesture([],end),null);
  for(const [value,hand] of [['rock',makeHand({thumb:true})],['paper',makeHand({...ALL,thumb:false})],['scissors',makeHand({index:true,middle:true,thumb:true})]]){
    for(const sign of [-1,1])for(const scale of [.24,1,2]){
      const rotated=hand.map(({x,y})=>({x:sign*scale*(x*.96-y*.28),y:scale*(x*.28+y*.96)}));
      assert.equal(readRps({has:true,hands:[rotated],scores:[{score:.45}]}).value,value);
    }
  }
});

test('accepted inputs persist and use capture order and deadline for both modes',async()=>{
  const {acceptInput}=await import('../js/lightning-round.js');
  for(const values of [[0,1,2,3,4,5],['rock','paper','scissors']]){
    let accepted=null;
    assert.equal(acceptInput(accepted,null,{},200,0,5000),null);
    for(const [i,value] of values.entries()){
      const at=4900+i*15;
      const sample={id:i};
      accepted=acceptInput(accepted,value,sample,at,0,5000);
      assert.deepEqual(accepted,{value,sample,at});
      for(const [next,captured] of [[null,4999],[values[0],5000],[values[0],at-1]]){
        assert.equal(acceptInput(accepted,next,{},captured,0,5000),accepted);
      }
    }
    assert.equal(acceptInput(accepted,values[0],{},4999,0,5000).value,values[0]);
  }
});

test('RPS follows same-frame counting evidence even when world coordinates disagree',async()=>{
  const {readRps,confirmRpsChange}=await import('../js/lightning-round.js');
  const {makeHand}=await import('./helpers.js');
  const paper=makeHand({index:true,middle:true,ring:true,pinky:true});
  const rock=readRps({has:true,hands:[makeHand({thumb:true})],worlds:[paper]});
  assert.equal(rock.value,'rock');
  assert.equal(rock.scores.paper,0);
  assert.equal(readRps({has:true,hands:[makeHand({index:true,ring:true})]}).value,null);
  const scissors=readRps({has:true,hands:[makeHand({index:true,middle:true})],worlds:[paper]});
  assert.equal(scissors.value,'scissors');
  const open=readRps({has:true,hands:[paper]});
  const first=confirmRpsChange('rock',null,open,100);
  assert.equal(first.value,null);
  assert.equal(confirmRpsChange('rock',first.pending,rock,130).value,'rock');
  assert.equal(confirmRpsChange('rock',first.pending,open,140).value,'paper');
});

test('valid replacement survives one ambiguous read and a mobile inference gap',async()=>{
 const {confirmRpsChange}=await import('../js/lightning-round.js');
 const first=confirmRpsChange('rock',null,{value:'paper',confidence:1},0);
 assert.equal(first.value,null);
 const unclear=confirmRpsChange('rock',first.pending,{value:null},100);
 assert.equal(confirmRpsChange('rock',unclear.pending,{value:'paper',confidence:1},230).value,'paper');
 assert.equal(confirmRpsChange('rock',null,{value:'scissors',confidence:.93},230).value,'scissors');
});

test('standalone RPS beats follow every configured timer and Shoot is exactly the deadline',()=>{
  for(const settings of [
    {rpsTiming:'a',seconds:8},{rpsTiming:'b',seconds:8},
    ...[3,4,7,12,20].map(seconds=>({rpsTiming:'fixed',seconds})),
  ])for(const n of [1,2,5]){
    const duration=standaloneRpsSeconds(settings,n)*1000;
    assert.equal(standaloneRpsBeat(duration,duration),0);
    assert.equal(standaloneRpsBeat(Math.floor(duration*2/3),duration),1);
    assert.equal(standaloneRpsBeat(Math.floor(duration/3),duration),2);
    assert.equal(standaloneRpsBeat(1,duration),2);
    assert.equal(standaloneRpsBeat(0,duration),3);
    assert.equal(standaloneRpsBeat(-50,duration),3);
  }
});

test('RPS keeps an established hand when an incidental hand appears',async()=>{
 const {selectTrackedRpsHand}=await import('../js/lightning-round.js');
 const state={};
 const left=[{x:.24,y:.5}],right=[{x:.78,y:.5}];
 const single={hands:[left],scores:[{side:'Left'}]};
 const both={hands:[right,left],scores:[{side:'Right'},{side:'Left'}]};
 assert.equal(selectTrackedRpsHand(both,state),both);
 assert.equal(selectTrackedRpsHand(single,state),single);
 assert.deepEqual(selectTrackedRpsHand(both,state).hands,[left]);
 const ambiguous={hands:[[{x:.25,y:.5}],[{x:.26,y:.5}]]};
 assert.equal(selectTrackedRpsHand(ambiguous,state),ambiguous);
});

test('scissors ignores legitimate thumb extension while Finger Fight counts it',async()=>{
  const {countHand}=await import('../js/gestures.js');
  for(const thumb of [false,true]){
    const hand=makeHand({index:true,middle:true,thumb});
    assert.equal(classifyRps({has:true,hands:[hand]}),'scissors');
    assert.equal(countHand(hand),thumb?3:2);
  }
});
