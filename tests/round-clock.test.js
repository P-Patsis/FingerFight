import test from 'node:test';
import assert from 'node:assert/strict';
import {DeadlineQueue} from '../js/round-clock.js';
import {initialFavourites} from '../js/preferences.js';
test('overdue round work catches up exactly once and skips cancelled rounds',()=>{
 let now=0,generation=1;const events=[],scheduled=[],queue=new DeadlineQueue({now:()=>now,schedule:fn=>{scheduled.push(fn);return scheduled.length;},cancel(){}});
 queue.after(500,()=>events.push('snap'),()=>generation===1);queue.after(1000,()=>{events.push('next');generation++;},()=>generation===1);queue.after(1200,()=>events.push('stale'),()=>generation===1);
 now=20000;queue.flush();assert.deepEqual(events,['snap','next']);for(const fn of scheduled)fn();assert.deepEqual(events,['snap','next']);assert.equal(queue.jobs.size,0);
});
test('new users match the arena soundtrack and saved values are preserved',()=>{
 assert.deepEqual(initialFavourites(()=>null,5,5,()=>.8),{bg:4,music:-1});
 assert.equal(initialFavourites(key=>key==='ff-favsong'?'broken':null,5,5).music,-1);
 const data={'ff-bg':'3','ff-music':'-1'};assert.deepEqual(initialFavourites(k=>data[k]??null,5,5),{bg:3,music:-1});
});

test('default round timers retain the WebView timer receiver', () => {
 const originalSchedule=globalThis.setTimeout,originalCancel=globalThis.clearTimeout;
 let callback,cancelled=false;
 globalThis.setTimeout=function(fn){
  assert.equal(this,globalThis);
  callback=fn;
  return 1;
 };
 globalThis.clearTimeout=function(id){
  assert.equal(this,globalThis);
  assert.equal(id,1);
  cancelled=true;
 };
 try{
  const queue=new DeadlineQueue();
  let started=false;
  queue.after(1500,()=>{started=true;});
  callback();
  assert.equal(cancelled,true);
  assert.equal(started,true);
 }finally{
  globalThis.setTimeout=originalSchedule;
  globalThis.clearTimeout=originalCancel;
 }
});

test('paused deadlines keep their remaining delay and run only once after resume',()=>{
 let now=0, calls=0;
 const callbacks=[];
 const queue=new DeadlineQueue({now:()=>now,schedule:fn=>callbacks.push(fn),cancel(){}});
 queue.after(1000,()=>calls++);
 now=400;
 queue.pause();
 now=4000;
 queue.flush();
 callbacks[0]();
 assert.equal(calls,0);
 assert.equal(queue.resume(),3600);
 now=4599;
 queue.flush();
 assert.equal(calls,0);
 now=4600;
 queue.flush();
 callbacks[1]();
 assert.equal(calls,1);
});
