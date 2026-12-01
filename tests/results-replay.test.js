import test from 'node:test';
import assert from 'node:assert/strict';
import { ResultsReplay } from '../js/results-replay.js';
import { PLAYABLE_ARENAS, arenaFrameTheme } from '../js/arena-catalog.js';
import { cleanFighterLook, fighterSVG, VICTORY_ANIMATIONS } from '../js/fighters.js';

function fixture(reduced=false) {
  const handlers={};
  const scroller={
    scrollLeft:322,clientWidth:350,style:{setProperty(){}},
    addEventListener(event,handler){handlers[event]=handler;},
    scrollTo({left}){this.scrollLeft=left;},
  };
  const progress={hidden:true};
  const card=(i,round,lightning=false)=>({
    offsetLeft:90+i*156,offsetWidth:150,dataset:{roundLabel:round},
    classList:{contains:key=>lightning&&key==='rps-history',toggle(k,v){this.active=v;}},
  });
  const cards=[card(0,'Round 1'),card(1,'Round 2'),card(2,'Lightning Round',true),card(3,'Round 3')];
  const replay=new ResultsReplay(scroller,progress,()=>reduced);
  replay.load(cards);
  return {scroller,progress,replay,cards,handlers};
}

test('results start at round 1, hold lightning longer and stop at the final card',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {scroller,progress,replay,cards}=fixture();
  replay.enter();
  assert.equal(scroller.scrollLeft,0);
  assert.match(progress.textContent,/1 \/ 4/);
  t.mock.timers.tick(1499);
  assert.equal(scroller.scrollLeft,0);
  t.mock.timers.tick(1);
  assert.equal(scroller.scrollLeft,156);
  t.mock.timers.tick(1500);
  assert.match(progress.textContent,/Lightning Round/);
  t.mock.timers.tick(2499);
  assert.equal(scroller.scrollLeft,312);
  t.mock.timers.tick(1);
  assert.ok(cards[3].classList.active);
  t.mock.timers.tick(10000);
  assert.equal(scroller.scrollLeft,468);
  assert.equal(replay.timer,null);
});

test('manual interaction cancels playback across layout updates, while a fresh match replays from the start',t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const {scroller,progress,replay,cards,handlers}=fixture();
  replay.enter();
  handlers.pointerdown();
  scroller.scrollLeft=300;
  handlers.scroll();
  assert.match(progress.textContent,/Lightning Round/);
  replay.load(cards.slice());
  t.mock.timers.tick(10000);
  assert.equal(scroller.scrollLeft,300);
  replay.exit();
  replay.enter();
  assert.equal(scroller.scrollLeft,0);
  const accessible=fixture(true);
  accessible.replay.enter();
  t.mock.timers.tick(10000);
  assert.equal(accessible.scroller.scrollLeft,0);
  assert.equal(accessible.replay.timer,null);
});

test('every playable arena has a frame palette and victory choices survive fighter look validation',()=>{
  assert.ok(PLAYABLE_ARENAS.every(index=>typeof arenaFrameTheme(index)==='string'));
  assert.equal(arenaFrameTheme(3),'ember');
  assert.equal(arenaFrameTheme(10),'water');
  assert.equal(arenaFrameTheme(11),arenaFrameTheme(4));
  assert.equal(Object.keys(VICTORY_ANIMATIONS).length,7);
  for(const victory of Object.keys(VICTORY_ANIMATIONS)){
    const look=cleanFighterLook({victory,outfit:'santa',prop:'gifts'});
    assert.deepEqual(cleanFighterLook(JSON.parse(JSON.stringify(look))),look);
    assert.equal(look.victory,victory);
    assert.match(fighterSVG('host',look,{mood:'victory'}),/fighter-prop-gifts/);
    assert.notEqual(fighterSVG('host',look,{mood:'defeat'}),fighterSVG('host',look,{mood:'victory'}));
  }
  assert.equal(cleanFighterLook({victory:'unknown'}).victory,undefined);
});
