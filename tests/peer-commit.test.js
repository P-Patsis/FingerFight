import test from 'node:test';
import assert from 'node:assert/strict';
import {peerCommitDigest,lockedValue,roundNonce,validCommitDigest} from '../js/peer-commit.js';

test('normal commitment binds context, role and zero independently of missing input',async()=>{
 const nonce=roundNonce();
 const inputs=['match','ticket',1,'host','pointer',0,nonce];
 const digest=await peerCommitDigest(...inputs);
 assert.ok(validCommitDigest(digest));
 for(const [index,value] of ['other','old',2,'guest','guesser',null,roundNonce()].entries()){
  const changed=[...inputs];changed[index]=value;
  assert.notEqual(await peerCommitDigest(...changed),digest);
 }
 assert.equal(lockedValue({t:'reveal',count:0,noHand:true}),null);
 assert.equal(lockedValue({t:'reveal',count:0,noHand:false}),0);
 assert.equal(lockedValue({t:'guess',guess:0}),0);
});
