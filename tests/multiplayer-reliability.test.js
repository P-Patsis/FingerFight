import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser,peers,Conn} from './harness.js';
import {resolveRound,applyResult,newGame,pointerFor,effectiveMin,effectiveMax} from '../js/logic.js';
import {music} from '../js/audio.js';

const browser=installBrowser('?sim=1'),$=id=>browser.byId.get(id);
const realNow=Date.now;
let clock=2_000_000,seed=73921;
Date.now=()=>clock;
const visibility=[];
document.addEventListener=(type,fn)=>{if(type==='visibilitychange')visibility.push(fn);};
await import('../js/main.js');
test.after(()=>{Date.now=realNow;});
const random=max=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%max;};
function advance(ms){
  clock+=ms;
  for(const fn of visibility)fn();
}
const RESUME_TOKEN='ABCDEFGHJKLMNPQRSTUVWXYZ';
function packet(conn,t,n){return conn.sent.find(m=>m.t===t&&(n===undefined||m.n===n));}
function stats(){return ['botHp','topHp'].map(id=>$(id).children.filter(hp=>!hp.classList.contains('lost')).length);}

async function open(hits=2){
  await $('createBtn').onclick();
  const host=peers.findLast(p=>p.id?.startsWith('ffight-p-'));
  const conn=new Conn();
  host.emit('connection',conn);
  conn.emit('open');
  conn.emit('data',{t:'hello',v:2,kind:'private',cameraClock:1,inputAck:1,idleFive:true,skipIdle:true,token:RESUME_TOKEN,name:'Guest',fighter:{outfit:'karate'}});
  $('acceptBtn').onclick();
  if(hits===1)$('settingsCard').fire('click',{target:{closest:()=>({dataset:{step:'hits:-1'}})}});
  conn.emit('data',{t:'ready',ready:true});
  await $('startBtn').onclick();
  assert.deepEqual(browser.visible(),['game']);
  assert.match($('topFighter').innerHTML,/fighter-body-size/);
  return {conn,host};
}

function clockRound(conn,n){
  const intro=packet(conn,'round',n);
  assert.ok(intro?.ticket,'round has a unique ticket');
  const latency=80+random(190);
  advance(latency);
  conn.emit('data',{t:'camera-ready',n,ticket:intro.ticket,received:intro.sent+latency/2+1300,ready:intro.sent+latency/2+1300});
  const plan=packet(conn,'camera-start',n);
  assert.ok(plan,'both cameras have a scheduled start');
  conn.emit('data',{t:'camera-armed',n,ticket:intro.ticket});
  advance(plan.start-1300-clock);
  assert.equal($('mid').dataset.phase,'tracking');
  return intro;
}

async function exercise(faulty){
  const room=await open();
  let {conn}=room;
  const settings=packet(conn,'start').settings;
  let model=newGame(settings);
  advance(300);
  for(let n=1;n<=50;n++){
    const intro=clockRound(conn,n),pointer=pointerFor(n),min=effectiveMin(settings,n),max=effectiveMax(settings,n);
    const choose=()=>min+random(max-min+1);
    const own=choose(),remote=choose();
    const same=n%3===0;
    const missing=faulty&&n<=4&&n%2===1;
    const peerMissing=faulty&&n<=4&&n%3===1;
    $('bottomContent').querySelectorAll('[data-count]').find(control=>control.dataset.count===String(own)).onclick();
    if(missing!==$('bottomContent').querySelector('[data-nohand]').classList.contains('sel'))$('bottomContent').querySelector('[data-nohand]').onclick();
    const target=same?own:remote;
    const data={n,ticket:intro.ticket,view:'puppet',skin:'cartoon',hands:[],ar:1.333,lm:null,photo:''};
    const remoteInput=pointer==='host'
      ?{...data,t:'guess',guess:peerMissing?null:target}
      :{...data,t:'reveal',count:target,noHand:peerMissing};
    if(faulty)conn.emit('data',{...remoteInput,ticket:'stale-ticket'});
    advance(settings.seconds*1000);
    const typ=pointer==='host'?'reveal':'guess';
    const locked=packet(conn,typ,n);
    assert.ok(locked,'local input emitted at the deadline');
    if(faulty){
      advance(1001);
      assert.ok(conn.sent.filter(m=>m.t===typ&&m.n===n).length>=2,'lost acknowledgement retries identical input');
      assert.equal($('mid').dataset.phase,'locked');
    }
    if(faulty&&n===2){
      conn.emit('close');
      $('gameMenuBtn').onclick();
      assert.equal($('gameReconnect').hidden,false);
      $('gameReconnect').onclick();
      advance(299000);
      assert.equal($('mid').dataset.phase,'locked');
      const replacement=new Conn();
      room.host.emit('connection',replacement);
      replacement.emit('open');
      replacement.emit('data',{t:'resume',token:RESUME_TOKEN});
      assert.ok(packet(replacement,'resumed'));
      assert.deepEqual(packet(replacement,typ,n),locked,'reconnect replays the same lock');
      conn=replacement;
    }
    conn.emit('data',remoteInput);
    if(faulty)conn.emit('data',remoteInput);
    conn.emit('data',{t:'input-ack',n,ticket:intro.ticket});
    assert.equal($('mid').dataset.phase,'result');
    const count=pointer==='host'?own:target,guess=pointer==='host'?target:own;
    model=applyResult({...model,round:n},resolveRound({pointer,count,
      guess:(pointer==='host'?peerMissing:missing)?null:guess,
      noHand:pointer==='host'?missing:peerMissing}));
    advance(2500);
    if(model.over){
      assert.deepEqual(stats(),[model.health.host,model.health.guest]);
      advance(3600);
      assert.deepEqual(browser.visible(),['over']);
      $('overLeave').onclick();
      assert.deepEqual(browser.visible(),['menu']);
      return n;
    }
    assert.deepEqual(stats(),[model.health.host,model.health.guest]);
  }
  throw Error('match did not reach a terminal outcome');
}

test('100 scripted multiplayer matches converge on the score model; 30 inject missed hands, reconnects, delayed locks and duplicates',async()=>{
  const original=music.setArena;
  let rounds=0;
  music.setArena=()=>{throw new TypeError('injected audio controller fault');};
  try{
    rounds+=await exercise(false);
  }finally{music.setArena=original;}
  for(let i=1;i<100;i++)rounds+=await exercise(false);
  for(let i=0;i<30;i++)rounds+=await exercise(true);
  console.info(JSON.stringify({matches:130,faultInjected:30,rounds}));
});

test('a peer that never submits reaches an explicit timeout instead of waiting forever',async()=>{
  const {conn}=await open();
  advance(300);
  clockRound(conn,1);
  advance(packet(conn,'start').settings.seconds*1000);
  assert.equal($('mid').dataset.phase,'locked');
  advance(299999);
  assert.deepEqual(browser.visible(),['game']);
  advance(1);
  assert.deepEqual(browser.visible(),['lobby']);
  assert.match($('lobbyMsg').textContent,/could not be confirmed/);
  $('leaveBtn').onclick();
});

test('reopening the host room restores the already-locked round and the guest fighter',async()=>{
  const {conn}=await open();
  const guestLook=$('topFighter').innerHTML;
  advance(300);
  const intro=clockRound(conn,1);
  $('bottomContent').querySelectorAll('[data-count]').find(b=>b.dataset.count==='2').onclick();
  advance(packet(conn,'start').settings.seconds*1000);
  assert.equal($('mid').dataset.phase,'locked');
  const locked=packet(conn,'reveal',1);
  assert.equal(locked.count,2);
  const saved=JSON.parse(localStorage.getItem('ff-session'));
  assert.ok(saved.live);
  assert.equal(saved.live.round.lockedInput.photo,'','checkpoint omits the photograph');
  await $('rejoinBtn').onclick();
  assert.deepEqual(browser.visible(),['game']);
  assert.equal($('mid').dataset.phase,'locked');
  assert.equal($('topFighter').innerHTML,guestLook);
  const host=peers.findLast(p=>p.id?.startsWith('ffight-p-'));
  const resumed=new Conn();
  host.emit('connection',resumed);
  resumed.emit('open');
  resumed.emit('data',{t:'resume',token:RESUME_TOKEN});
  assert.equal(packet(resumed,'reveal',1)?.count,2);
  assert.equal(packet(resumed,'reveal',1)?.ticket,intro.ticket);
  resumed.emit('data',{t:'resume',token:RESUME_TOKEN});
  assert.equal(resumed.sent.filter(message=>message.t==='resumed').length,2);
  assert.equal(resumed.sent.filter(message=>message.t==='reveal').length,1,'retry re-acknowledges without replaying round recovery');
  resumed.emit('data',{t:'guess',n:1,ticket:intro.ticket,guess:2,view:'puppet',skin:'cartoon',hands:[],lm:null,ar:1.333,photo:''});
  resumed.emit('data',{t:'input-ack',n:1,ticket:intro.ticket});
  assert.equal($('mid').dataset.phase,'result');
  advance(800);
  assert.deepEqual(stats(),[1,2]);
  $('leaveBtn').onclick();
});


test('a normal knockout checkpoint survives host reload before the victory animation completes',async()=>{
  const {conn}=await open(1);
  advance(300);
  const intro=clockRound(conn,1);
  $('bottomContent').querySelectorAll('[data-count]').find(b=>b.dataset.count==='0').onclick();
  advance(packet(conn,'start').settings.seconds*1000);
  conn.emit('data',{t:'guess',n:1,ticket:intro.ticket,guess:0,view:'puppet',skin:'cartoon',hands:[],ar:1.333,lm:null,photo:''});
  conn.emit('data',{t:'input-ack',n:1,ticket:intro.ticket});
  const saved=JSON.parse(localStorage.getItem('ff-session'));
  assert.equal(saved.live.terminal,true);
  assert.deepEqual(saved.live.health,{host:0,guest:1});
  await $('rejoinBtn').onclick();
  assert.deepEqual(browser.visible(),['game']);
  assert.deepEqual(stats(),[0,1]);
  assert.equal($('mid').dataset.phase,'result');
  const host=peers.findLast(p=>p.id?.startsWith('ffight-p-'));
  const resumed=new Conn();
  host.emit('connection',resumed);
  resumed.emit('open');
  resumed.emit('data',{t:'resume',token:RESUME_TOKEN});
  advance(2600);
  advance(2500);
  assert.deepEqual(browser.visible(),['over']);
  assert.equal($('overTitle').textContent,'YOU LOSE');
  $('leaveBtn').onclick();
});
