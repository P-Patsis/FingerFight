import test from 'node:test';
import assert from 'node:assert/strict';
import { EMOTES, EMOTE_MS, EmoteGate, QuickEmotes, emoteHand } from '../js/quick-emotes.js';
import { installBrowser } from './harness.js';

const host={room:'room-a',side:'host',remote:'guest',space:'game'};
const guest={...host,side:'guest',remote:'host'};
function pair(){
  let clock=10000, sequence=0;
  const options={clock:()=>clock,monotonic:()=>clock,ticket:()=>('test_event_'+String(++sequence).padStart(6,'0'))};
  return {host:new EmoteGate(options),guest:new EmoteGate(options),tick:ms=>{clock+=ms;}};
}

test('the complete fixed catalogue uses stable identifiers and never transmits speech text',()=>{
  const expected=['Hey!','Good luck!','Good game!','Nice one!','Thanks!','Respect!','Bring it on!',
    'Talk to the hand!','Ha ha!','Oh no!','Too easy!','Rematch?'];
  assert.deepEqual(EMOTES.map(e=>e.label),expected);
  assert.equal(new Set(EMOTES.map(e=>e.id)).size,12);
  const p=pair();
  assert.equal(p.host.create('free text',host,null),null);
  const sent=p.host.create('nice',host,{skin:'robot',photo:'never transmitted',lm:[[1]],lay:[]});
  assert.deepEqual(sent.hand,{skin:'robot',lay:[]});
  assert.equal(sent.text,undefined);
  assert.deepEqual(p.guest.accept(sent,guest),sent);
  assert.equal(emoteHand({skin:'<b>'}),null);
});

test('peer attribution, room, screen, accepted seat and timestamp are checked before receiving',()=>{
  const p=pair();
  const sent=p.host.create('respect',host,{skin:'cartoon'});
  for(const packet of [
    {...sent,id:'toString'},
    {...sent,room:'another-room'},
    {...sent,from:'guest'},
    {...sent,space:'over'},
    {...sent,at:sent.at+5000},
    {...sent,text:'custom text'},
  ])assert.equal(p.guest.accept(packet,guest),null);
  assert.equal(p.guest.accept(sent,{...guest,remote:null}),null);
  p.tick(EMOTE_MS);
  assert.equal(p.guest.accept(sent,guest),null);
});

test('each direction enforces a two-second cooldown and drops duplicate, delayed and replaced-room events',()=>{
  const p=pair();
  const sent=p.host.create('hey',host,{skin:'cartoon'});
  assert.ok(p.guest.accept(sent,guest));
  assert.ok(p.host.accept(p.guest.create('luck',guest,null),host));
  p.tick(EMOTE_MS-1);
  assert.equal(p.host.create('bow',host,null),null);
  assert.equal(p.guest.accept({...sent,event:'another_event_1234'},guest),null);
  assert.equal(p.guest.accept(sent,guest),null);
  p.tick(1);
  const fresh=p.host.create('thanks',host,null);
  assert.equal(p.guest.accept(fresh,{...guest,room:'room-b'}),null);
  assert.ok(p.guest.accept(fresh,guest));
  assert.equal(p.guest.accept({...sent,event:'delayed_event_1234'},guest),null);
});

test('muting suppresses remote presentation while local presentation survives transport and art failure',()=>{
  installBrowser('?sim=1');
  let muted=true, errors=[];
  const element=document.createElement('div');
  const context={...guest,canSend:true,presentationAllowed:()=>true,anchor:()=>element,rig:()=>element};
  const quick=new QuickEmotes({
    doc:document,context:()=>context,hand:()=>({skin:'robot'}),fighter:()=>{throw Error('missing asset');},
    send:()=>{throw Error('lost connection');},muted:()=>muted,trace:event=>errors.push(event),
  });
  const p=new EmoteGate();
  quick.receive(p.create('hey',host,{skin:'cartoon'}));
  assert.equal(quick.bubbles.size,0);
  muted=false;
  quick.select('ohNo');
  const reaction=quick.bubbles.get('guest');
  assert.equal(reaction.bubble.children.length,1);
  assert.equal(reaction.bubble.firstElementChild.textContent,'Oh no!');
  assert.equal(reaction.rig.dataset.quickReaction,'facepalm');
  assert.deepEqual(errors,['emote-send','emote-art']);
  quick.clear();
  assert.equal(element.children.length,0);
  assert.equal(element.dataset.quickReaction,undefined);
});
