import test from 'node:test';
import assert from 'node:assert/strict';
import { RPS, classifyRps, lightningBefore, observeRps, stableRps, resolveRps, rpsDigest } from '../js/lightning-round.js';
import { applyResult,newGame,normalizeSettings,pointerFor } from '../js/logic.js';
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
