import {syntheticJpeg} from './photo-fixture.js';
// Random matchmaking, path 1: nobody is waiting, so the searcher claims a slot and a stranger connects to it.
// Also: cancelling a search, and starting a new one straight after, must not interfere. Strangers only ever exchange drawn data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installBrowser, peers, network, FakePeer, sleep, until } from './harness.js';

const b = installBrowser('?sim=1');
const $ = id => b.byId.get(id);
await import('../js/main.js');

const simButton = (sel, value) => $('bottomContent').querySelectorAll(sel).find(x => Object.values(x.dataset)[0] === value);
const picture = (over = {}) => ({ view: 'puppet', skin: 'robot', hands: [{ thumb: false, index: true, middle: true, ring: true, pinky: false }], lm: null, ar: 1.333, photo: '', ...over });
const slotHeld = () => [...network.keys()].filter(k => k.startsWith('ffight-r-'));

test('searching shows a cancel button; with nobody around it claims a slot and waits', async () => {
  $('profileBtn').onclick();
  const ghost=()=>$('profileGrid').children.find(node=>node.dataset.id==='ghost');
  await until(ghost,'Ghost is available in the profile');
  ghost().onclick();
  $('profileBack').onclick();
  $('randomBtn').onclick();
  assert.equal($('cancelBtn').hidden, false); assert.equal($('randomBtn').hidden, true); assert.equal($('createBtn').disabled, true);
  await until(() => slotHeld().length === 1, 'a waiting slot is registered');
  assert.deepEqual(slotHeld(), ['ffight-r-0']);
  assert.match($('menuMsg').textContent, /Waiting for an opponent/);
});

test('cancelling frees the slot and restores the menu; a new search straight afterwards works normally', async () => {
  $('cancelBtn').onclick();
  assert.equal($('cancelBtn').hidden, true); assert.equal($('randomBtn').hidden, false); assert.equal($('createBtn').disabled, false);
  assert.match($('menuMsg').textContent, /cancelled/i);
  await until(() => slotHeld().length === 0, 'the slot is released');
  $('randomBtn').onclick();                                    // immediately search again
  await until(() => slotHeld().length === 1, 'waiting again');
  await sleep(400);                                            // the cancelled search finishes unwinding meanwhile
  assert.deepEqual(slotHeld(), ['ffight-r-0'], 'the stale search did not tear down the new one');
});

let stranger, conn, got = [];
test('a stranger connects and is accepted at once (no approval); the lobby is the safe one', async () => {
  stranger = new FakePeer();
  conn = stranger.connect('ffight-r-0');
  conn.on('data', m => got.push(m));
  conn.on('open', () => conn.send({ t: 'hello', v: 2, kind: 'random', name: 'Fighter' }));
  await until(() => b.visible()[0] === 'lobby' && got.some(m => m.t === 'welcome'), 'matched: lobby and welcome sent');
  const welcome = got.find(m => m.t === 'welcome');
  assert.equal(welcome.kind, 'random');
  assert.equal(welcome.name, 'Fighter', 'random opponents see the profile name (no typed name here, so the default)');
  assert.equal($('joinPrompt').hidden, true);
  assert.equal($('randomNote').hidden, false); assert.equal($('privateBox').hidden, true);
  assert.equal($('settingsCard').hidden, true); assert.equal($('startBtn').hidden, false);
  assert.equal(welcome.yourName, 'Fighter (2)', 'two players called Fighter: the guest is numbered');
  assert.equal($('nameGuest').textContent, 'Fighter (2)');
  assert.equal($('randomBtn').hidden, false, 'search UI is reset');
});

test('the random lobby accepts only the occupied guest seat and its room emotes', async () => {
  assert.equal($('hostLobbyEmote').hidden,false);
  assert.equal($('guestLobbyEmote').hidden,true);
  const packet={t:'quick-emote',id:'hey',room:'ffight-r-0',space:'lobby',from:'guest',
    event:crypto.randomUUID(),at:Date.now(),hand:{skin:'robot'}};
  conn.send({...packet,room:'unrelated-room'});
  conn.send({...packet,from:'host'});
  await sleep(30);
  assert.equal($('guestPlayerRow').querySelector('.quick-emote-bubble'),null);
  assert.equal($('hostPlayerRow').querySelector('.quick-emote-bubble'),null);
  conn.send(packet);
  await until(()=>$('guestPlayerRow').querySelector('.quick-emote-bubble'),'random guest emote');
  assert.equal($('guestPlayerRow').querySelector('.quick-emote-bubble').children.at(-1).textContent,'Hey!');
});

test('photo reveal styles are not offered against a random opponent and cannot be forced', async () => {
  const modes = $('modePicker').children;
  assert.deepEqual(modes.filter(x => !x.hidden).map(x => x.dataset.mode).sort(), ['puppet'], 'strangers see Puppet only');
  assert.ok(modes.filter(x => x.hidden).map(x => x.dataset.mode).sort().join() === 'photo-puppet');
  modes.find(x => x.dataset.mode === 'photo-puppet').onclick();
  assert.ok(['puppet', 'skeleton'].includes(modes.find(x => x.classList.contains('sel')).dataset.mode), 'the click was refused');
  assert.equal($('photoRow').hidden, true);
  assert.match($('styleNote').textContent, /no camera photo is stored or sent/i);
});

test('the match waits for both Ready buttons; the round carries only drawn data', async () => {
  conn.send({ t: 'ready', ready: true });
  await sleep(100);$('custBtn').onclick();assert.equal(b.visible()[0],'lobby');
  await sleep(1700);assert.equal(got.some(m=>m.t==='start'),false,'autostart waits while customising');
  $('custDone').onclick();assert.equal(b.visible()[0],'lobby');assert.equal(got.some(m=>m.t==='start'),false,'camera preparation does not consent');$('startBtn').onclick();
  await until(() => got.some(m => m.t === 'start'), 'the host auto-starts the random match', 8000);
  await until(() => got.some(m => m.t === 'round'), 'round 1');
  await until(() => simButton('[data-count]', '3'), 'controls');
  simButton('[data-count]', '3').onclick();
  await until(() => got.some(m => m.t === 'reveal'), 'reveal', 9000);
  const rev = got.find(m => m.t === 'reveal');
  assert.equal(rev.photo, ''); assert.equal(rev.view, 'puppet'); assert.equal(rev.count, 3);
  assert.equal(rev.skin,'ghost','the chosen Ghost renders as a synthetic asset');
  assert.equal(localStorage.getItem('ff-puppet'),'ghost','the private skin preference is kept');

  // a stranger tries to push an image: every variant is refused, and nothing resolves
  const photo = syntheticJpeg;
  for(const extra of [
    {photo:'data:image/png;base64,AAAA'},
    {photo:'data:image/webp;base64,AAAA'},
    {photo:'AAAA'},
    {photo:'https://example.test/local-fixture.jpg'},
    {photo:new Uint8Array([255,216])},
    {photo:'A'.repeat(200001)},
    {lay:[{id:'glove',image:photo}]},
    {skin:'chameleon',variant:'camera'},
    {skin:'ghost',variant:'camera'},
    {kind:'private'},
    {friend:true},
  ])conn.send({t:'guess',n:1,guess:3,...picture(),...extra});
  for(const t of ['camera-enable','camera-switch','snapshot-photo'])conn.send({t,fixture:true});
  for (const bad of [{ view: 'photo', photo }, { view: 'avatar', photo }, { view: 'blur', photo: '' }, { view: 'photo-skeleton', photo }, { view: 'photo-puppet', photo }]) {
    conn.send({ t: 'guess', n: 1, guess: 3, ...picture(), ...bad });
  }
  await sleep(200);
  assert.equal($('topContent').children[0].textContent, 'Opponent’s hand is hidden', 'no photo-carrying message was accepted');
  conn.send({ t: 'guess', n: 1, guess: 3, ...picture() });
  await until(() => $('topContent').children[0]?.className === 'reveal', 'a cartoon guess is accepted', 5000);
  assert.equal($('topContent').children[0].children[0].tagName, 'CANVAS');
  setTimeout(() => process.exit(0), 50).unref();
});
