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
