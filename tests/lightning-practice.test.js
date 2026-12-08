import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser} from './harness.js';
import {sfx} from '../js/audio.js';
import {Computer} from '../js/computer.js';
const b=installBrowser('?sim=1&lightning-test'),$=id=>b.byId.get(id);
const listeners=[];
document.addEventListener=(name,fn)=>{if(name==='visibilitychange')listeners.push(fn);};
const now=Date.now;
let clock=3_000_000;
Date.now=()=>clock;
const begin=Computer.prototype.begin;
Computer.prototype.begin=function(n,settings){begin.call(this,n,settings);this.round.answer=2;this.round.guess=2;};
let choices=0;
Computer.prototype.lightning=function(){choices++;return 'scissors';};
const advance=ms=>{clock+=ms;for(const fn of listeners)fn();};
await import('../js/main.js');
test.after(()=>{Date.now=now;});
test('practice CPU commits its own gesture, Lightning deals one hit, and normal round 3 retains its role',async()=>{
  await $('computerBtn').onclick();
  $('shrinkBtn').onclick();
  await $('startBtn').onclick();
  assert.deepEqual(b.visible(),['game']);
  advance(2500);
  for(let n=1;n<=2;n++){
    advance(4100);
    const buttons=$('bottomContent').querySelectorAll('[data-count]');
    buttons.find(button=>Number(button.dataset.count)===1).onclick();
    advance(5001);
    assert.equal($('mid').dataset.phase,'result');
    advance(6000);
  }
  assert.equal(choices,1);
  assert.equal($('roundLabel').textContent,'LIGHTNING ROUND');
  advance(2000);
  const pick=value=>$('bottomContent').querySelectorAll('[data-rps]').find(b=>b.dataset.rps===value)?.onclick();
  pick('paper');
  advance(4450);
  pick('scissors');
  pick('rock');
  const hit=sfx.hit;
  sfx.hit=()=>{throw Error('test audio failure');};
  advance(4950);
  assert.equal($('mid').dataset.phase,'result');
  try{advance(1250);advance(1400);}finally{sfx.hit=hit;}
  assert.equal($('topHp').children.filter(i=>i.classList.contains('lost')).length,1);
  advance(2000);
  assert.equal($('roundLabel').textContent,'ROUND 3');
  assert.match($('roleLabel').children[0].textContent,/^CHOOSE TO DEFEND$/);
  assert.equal(choices,1);
  $('leaveBtn').onclick();
});

test('standalone CPU RPS advances to another RPS round',async()=>{
  await $('computerBtn').onclick();
  $('rpsMode').onclick();
  await $('startBtn').onclick();
  advance(2501);
  advance(1);
  assert.equal($('roundLabel').textContent,'ROUND 1');
  assert.equal($('matchStage').classList.contains('lightning-stage'),false);
  $('bottomContent').querySelectorAll('[data-rps]').find(b=>b.dataset.rps==='rock').onclick();
  advance(5001);
  assert.equal($('mid').dataset.phase,'result');
  advance(4600);
  assert.equal($('roundLabel').textContent,'ROUND 2');
  $('leaveBtn').onclick();
});
