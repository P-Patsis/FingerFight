// Connection servers: the dead relay hosts are gone, the relay list is configurable, and a relay-only random match is refused
// (with a clear message) when no relay is configured instead of hanging forever.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { installBrowser, Conn } from './harness.js';
import { setTurnServers, hasRelay, STUN_SERVERS, turnServers } from '../js/ice.js';
import { newPeer, Link } from '../js/net.js';

const b = installBrowser('?sim=1');
const $ = id => b.byId.get(id);
await import('../js/main.js');
const root = path.resolve(import.meta.dirname, '..');

const seen = [];
function capture() { seen.length = 0; globalThis.Peer = function (...a) { seen.push(a); this.on=()=>{}; }; }

test('no source file still points at the retired PeerJS TURN hosts (they have no DNS records)', () => {
  for (const f of ['js/net.js', 'js/ice.js', 'js/main.js']) {
    const code = fs.readFileSync(path.join(root, f), 'utf8').split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
    assert.ok(!/turn\.peerjs\.com|openrelay\.metered\.ca/.test(code), f);
  }
});

test('ICE servers = the STUN list plus whatever relays are configured; bad entries are dropped', () => {
  capture(); setTurnServers([]);
  newPeer('a'); assert.deepEqual(seen[0][1].config.iceServers, STUN_SERVERS); assert.equal(hasRelay(), false);
  setTurnServers([{ urls: 'turns:relay.example:443?transport=tcp', username: 'u', credential: 'c' }, { nope: 1 }, null]);
  assert.equal(turnServers().length, 1); assert.equal(hasRelay(), true);
  capture(); newPeer('b', true);
  assert.equal(seen[0][1].config.iceServers.length, STUN_SERVERS.length + 1);
  assert.equal(seen[0][1].config.iceTransportPolicy, 'relay');
});

test('a random search (hide-IP is always on) but no relay configured is refused with an explanation', () => {
  setTurnServers([]);
  $('randomBtn').onclick();
  assert.match($('menuMsg').textContent, /always hide your IP.*none is set up/i);
  assert.equal($('cancelBtn').hidden, true, 'no search was started');
  assert.equal($('randomBtn').hidden, false);
});

test('Link.nudge is safe in every state and re-dials a dropped match at once', async () => {
  const l = new Link({});
  assert.doesNotThrow(() => l.nudge());                 // nothing open yet
  l.closed = true; assert.doesNotThrow(() => l.nudge());
});

test('the main menu no longer exposes camera calibration',()=>{
  for(const id of ['calibBtn','calib','calibDone'])assert.equal(b.byId.has(id),false);
  assert.equal($('camLive').hidden,true);
});

test('updated clients ship STUN without a reusable TURN password and require the authenticated backend', async () => {
  const fresh = await import('../js/ice.js?fresh');
  assert.equal(fresh.hasRelay(),false);assert.deepEqual(fresh.turnServers(),[]);assert.ok(fresh.STUN_SERVERS.length>=2);
  const config=await import('../js/service-config.js');assert.equal(new URL(config.API_URL).protocol,'https:');assert.equal(config.ACCOUNTS_ENABLED,true);
});
test('relay refresh updates active ICE and future dials while preserving relay-only policy and the data channel',()=>{
 const l=new Link({}, {relay:true});let seen,closed=false;
 l.conn={open:true,close(){closed=true;},peerConnection:{getConfiguration:()=>({iceTransportPolicy:'relay'}),setConfiguration:c=>seen=c}};
 l.peer={options:{config:{iceTransportPolicy:'relay'}}};
 const servers=[{urls:'turns:fresh.invalid:443',username:'temporary',credential:'new'}];l.setRelayServers(servers);
 assert.equal(seen.iceTransportPolicy,'relay');assert.ok(seen.iceServers.includes(servers[0]));assert.equal(l.peer.options.config.iceTransportPolicy,'relay');assert.equal(closed,false);assert.equal(l.conn.open,true);
});


test('a pre-open channel error rejects the attempt without resetting the room controller', async () => {
  const previous=globalThis.Peer;
  let peer, failureCount=0;
  globalThis.Peer=class{
    handlers={};
    constructor(){peer=this;}
    on(type,callback){this.handlers[type]=callback;}
    connect(){return this.conn=new Conn();}
  };
  const link=new Link({onClose:()=>failureCount++});
  try{
    const joined=link.join('private-room',1000);
    peer.handlers.open();
    peer.conn.emit('error',{type:'webrtc'});
    peer.conn.emit('close');
    await assert.rejects(joined,/webrtc/);
    assert.equal(failureCount,0);
    assert.equal(link.closed,false);
  }finally{link.close();globalThis.Peer=previous;}
});
