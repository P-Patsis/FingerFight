import test from 'node:test';
import assert from 'node:assert/strict';
import {Matchmaker} from '../js/matchmaking.js';
test('an idle paired lobby makes no queue requests and a relay capacity failure backs off',async()=>{
 let requests=0,relay=0,notices=0;
 const service={base:'https://api.test',async request(){requests++;return{};},async prepareRelay(){relay++;throw Object.assign(Error('capacity'),{status:503,retryAfter:60});}};
 const search=new Matchmaker(service,{storage:null,renewMs:4});search.client=crypto.randomUUID();search.onRelay=()=>{};search.needsRelay=()=>false;
 try{
  search.renew(search.client,crypto.randomUUID(),()=>notices++);
  await new Promise(r=>setTimeout(r,25));assert.equal(relay,0);assert.equal(requests,0);
  search.needsRelay=()=>true;
  await new Promise(r=>setTimeout(r,30));assert.equal(relay,1);assert.equal(notices,1);assert.equal(requests,0);
 }finally{await search.cancel();}
});

test('an HTML quota rejection still carries the provider status and retry hint',async()=>{
 const {Service}=await import('../js/service.js');
 const api=new Service('https://capacity.invalid',{storage:null,
   fetch:async()=>new Response('<h1>Too many requests</h1>',{status:429,headers:{'Retry-After':'90'}})});
 await assert.rejects(()=>api.request('/queue/join','POST',{}),{status:429,retryAfter:90});
});

test('a wait with no assignment and a failed admission report different operations and reasons', async()=>{
 const {matchmakingFailure}=await import('../js/matchmaking.js');
 const peer='ffight-q-'+'a'.repeat(48);
 const search=new Matchmaker({
   base:'https://example.test',async ensurePlayer(){},
   async request(path){return {peer};},
 },{storage:null,timeout:-1});
 await assert.rejects(()=>search.start('Fixture',{openPeer:async()=>{}}),error=>{
  assert.deepEqual(matchmakingFailure(error),{operation:'poll',code:'empty_queue',status:undefined,message:'No compatible opponent found. Try again later.'});
  return true;
 });
 search.service.request=async path=>{
  if(path==='/queue/join')throw Object.assign(Error('Matchmaking unavailable'),{status:503,code:'queue_disabled'});
 };
 await assert.rejects(()=>search.start('Fixture',{}),error=>{
  assert.equal(matchmakingFailure(error).operation,'join');
  assert.equal(matchmakingFailure(error).code,'queue_disabled');
  return true;
 });
 const codes=[{status:429},{status:409},{status:503,code:'relay_credential_capacity'},
  {status:503,code:'relay_usage_unverified'},{status:503,code:'backend_capacity'},{status:500}];
 const expected=['rate_limited','stale_search','relay_credential_capacity','relay_usage_unverified','backend_capacity','unavailable'];
 assert.deepEqual(codes.map(error=>matchmakingFailure(error).code),expected);
 assert.equal(new Set(codes.map(error=>matchmakingFailure(error).message)).size,codes.length);
});
