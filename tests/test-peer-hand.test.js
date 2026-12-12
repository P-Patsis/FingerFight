import test from 'node:test';
import assert from 'node:assert/strict';
import {testHandObservation} from '../tools/test-peer-hand.mjs';
import {fingerStates} from '../js/gestures.js';
import {readRps,rpsHand} from '../js/lightning-round.js';

test('engineering peer gestures classify from the same poses used for snapshots',()=>{
  for(const gesture of ['rock','paper','scissors']){
    const observation=testHandObservation(gesture,100,75,1);
    assert.equal(readRps(observation,4/3).value,gesture);
    assert.deepEqual(fingerStates(observation.hands[0],4/3),rpsHand(gesture));
  }
});

test('engineering peer landmarks produce all supported counts, including a closed fist',()=>{
  for(let count=0;count<=10;count++){
    const observation=testHandObservation(count,100,75,1);
    assert.equal(observation.count,count);
    assert.ok(observation.has);
    assert.equal(observation.hands.length,count>5?2:1);
  }
  assert.equal(testHandObservation(null,100,75,1).has,false);
});
