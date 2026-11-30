// Drives the real js/main.js as the GUEST of a PRIVATE match (simulator mode): join through a shared link, be declined once,
// join again, be accepted, then two games. A friend's real photo is displayed; the guesser's own message never carries one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installBrowser, peers, network, FakePeer, sleep, until } from './harness.js';

const CODE = 'ABCDEFGHJKLMNPQR';
const b = installBrowser('?sim=1', '#room=ABCD-EFGH-JKLM-NPQR');
const $ = id => b.byId.get(id);
await import('../js/main.js');

const SETTINGS = { seconds: 3, hits: 1, maxFingers: 10, background: 2 };
const simButton = (sel, value) => $('bottomContent').querySelectorAll(sel).find(x => Object.values(x.dataset)[0] === value);
const picture = (over = {}) => ({ view: 'puppet', skin: 'cartoon', hands: [{ thumb: false, index: true, middle: true, ring: true, pinky: true }], lm: null, ar: 1.333, photo: '', ...over });

// The test plays the HOST: a fake peer holding the room id and answering the guest's hello.
let hostConn, hostPeer, hello;
function openRoom() {
  hostPeer = new FakePeer('ffight-p-' + CODE);
  hostPeer.on('connection', c => { hostConn = c; c.on('data', m => { if (m.t === 'hello') hello = m; }); });
}
const sentByGuest = t => hostConn.received.filter(m => m.t === t);

test('the shared link opens a join panel and is then removed from the address bar', async () => {
  await until(() => !$('joinOverlay').hidden, 'shared room join panel');
  assert.equal($('codeInput').value, '');
  assert.equal($('joinConfirm').textContent, 'Join match');
  $('joinDismiss').onclick();
  assert.equal(globalThis.history.calls.length, 1, 'the fragment is cleared after reading');
  assert.equal(globalThis.history.calls[0][2], '/fingerfight/?sim=1', 'only the #fragment is removed; the rest of the address stays');
});

test('a wrong code says there is no such match', async () => {
  $('codeInput').value = '1111-2222-3333-4444';
  await $('joinBtn').onclick();
  assert.match($('menuMsg').textContent, /no match with that code/i);
  assert.deepEqual(b.visible(), ['menu']);
  $('codeInput').value = 'tooshort';
  await $('joinBtn').onclick();
  assert.match($('menuMsg').textContent, /16 letters and digits/);
});

test('joining: the guest says hello and waits for the host to accept; a decline sends it back to the menu', async () => {
  openRoom();
  await sleep(20);
  $('codeInput').value = 'abcd-efgh-jklm-npqr';                  // pasted in lower case with dashes
  $('nameInput').value = 'Gina';
  await $('joinBtn').onclick();
  assert.deepEqual(b.visible(), ['lobby']);
  await until(() => hello, 'hello reaches the host');
  assert.match(hello.token, /^[A-Z0-9]{24}$/, 'a resume token is offered');
  delete hello.token;
  assert.deepEqual(hello, { t: 'hello', v: 2, kind: 'private', cameraClock: 1, inputAck: 1, idleFive: true, lightning: 2, skipIdle: true, name: 'Gina' });
  assert.equal($('lobbyMsg').textContent, 'Waiting for the host to accept you…');
  hostConn.send({ t: 'rejected' });
  await until(() => b.visible()[0] === 'menu', 'declined: back to the menu');
  assert.match($('menuMsg').textContent, /declined/i);
});

test('joining again; accepted; settings shown and locked; guest reports ready', async () => {
  hello = null;
  await $('joinBtn').onclick();
  await until(() => hello, 'second hello');
  hostConn.send({ t: 'welcome', v: 2, kind: 'private', name: 'Hank<b>', settings: SETTINGS, ready: true });
  await until(() => $('nameHost').textContent === 'Hankb', 'welcome processed');
  assert.equal($('stage').className, 'bg-2');
  assert.equal($('startBtn').hidden, false, 'guest has an explicit Ready control');
  assert.ok($('settingsCard').classList.contains('locked'));
  $('settingsCard').fire('click', { target: { closest: () => ({ dataset: { step: 'hits:1' } }) } });
  assert.equal($('valHits').textContent, '1', 'a guest cannot change settings');
  assert.equal($('privateBox').hidden,false,'the guest can see the room code');
  assert.equal($('shareBtn').hidden,true,'sharing remains a host control');
  await until(()=>!$('startBtn').disabled,'camera prepared');assert.equal(sentByGuest('ready').some(m=>m.ready),false);$('startBtn').onclick();
  await until(() => sentByGuest('ready').some(m => m.ready === true), 'guest explicitly agrees to start');
});

test('a welcome of the wrong kind is ignored', async () => {
  const before = $('nameHost').textContent;
  hostConn.send({ t: 'welcome', v: 2, kind: 'random', name: 'Evil', settings: SETTINGS, ready: true });
  await sleep(40);
  assert.equal($('nameHost').textContent, before);
});

test('game 1: the guesser shows 4 fingers and is right; the friend\'s photo is displayed', async () => {
  $('openRules').onclick();
  assert.equal($('rulesOverlay').hidden,false);
  hostConn.send({ t: 'start', settings: SETTINGS });
  await until(() => b.visible()[0] === 'game', 'game screen');
  assert.equal($('rulesOverlay').hidden,true,'an incoming start closes the read-only overlay');
  hostConn.send({ t: 'round', n: 5 });                                      // out of order: ignored
  hostConn.send({ t: 'round', n: 1 });
  await until(() => simButton('[data-count]', '4'), 'the guesser also gets camera controls (no number pad)');
  assert.match($('roleLabel').children[0].textContent,/YOUR TURN TO GUESS/);
  assert.match($('opponentContext').children[0].textContent,/choosing/);
  assert.equal($('bottomContent').querySelectorAll('[data-g]').length, 0, 'the guesser has no gesture controls');
  simButton('[data-count]', '4').onclick();
  await until(() => sentByGuest('guess').length === 1, 'the guesser snaps and sends at 0', 9000);
  assert.equal($('bottomContent').children[0].className,'reveal','local captured representation stays visible after lock');
  const g = sentByGuest('guess')[0];
  assert.equal(g.n, 1); assert.equal(g.guess, 4); assert.equal(g.view, 'photo-puppet'); assert.match(g.photo,/^data:image\/jpeg/);

  for (const bad of [{ count: 99 }, { gesture: 'rude' }]) {
    hostConn.send({ t: 'reveal', n: 1, count: 4, gesture: null, noHand: false, ...picture(), ...bad });
  }
  await sleep(150);
  assert.equal($('topContent').children[0].textContent, 'Opponent’s hand is hidden', 'nothing invalid was accepted');
  hostConn.send({ t: 'reveal', n: 1, count: 4, gesture: null, noHand: false, ...picture({ view: 'photo', photo: 'data:image/jpeg;base64,AAAA' }) });
  await until(() => $('topContent').children[0]?.className === 'reveal', 'result shown', 5000);
  const card = $('topContent').children[0];
  const pictureFrame=card.children[0];
  assert.equal(pictureFrame.children[0].tagName,'CANVAS','puppet stays visible while the photo decodes');
  const image=pictureFrame.children[1];
  assert.equal(image.hidden,true);
  assert.equal(image.src,'data:image/jpeg;base64,AAAA');
  image.onerror();
  assert.deepEqual(pictureFrame.children.map(child=>child.tagName),['CANVAS']);
  await until(() => b.visible()[0] === 'over', 'game over', 20000);
  assert.equal($('overTitle').textContent, 'YOU WIN!');
  assert.equal($('againBtn').disabled, true);
});

test('game 2 preserves the hand picture when the gesture filter is off and the score is capped', async () => {
  hostConn.send({t:'lobby'});
  await until(()=>b.visible()[0]==='lobby','back to lobby');
  $('rudeBtn').onclick();
  assert.equal($('rudeBtn').textContent,'Off');
  $('startBtn').onclick();
  hostConn.send({ t: 'start', settings: {...SETTINGS,maxFingers:5} });
  hostConn.send({ t: 'round', n: 1 });
  await until(() => simButton('[data-count]', '5'), 'controls again');
  simButton('[data-count]', '5').onclick();
  await until(() => sentByGuest('guess').length === 2, 'guess sent', 9000);
  hostConn.send({ t: 'reveal', n: 1, count: 6, gesture: 'middle', noHand: false,
    ...picture({view:'photo',photo:'data:image/jpeg;base64,AAAA'}) });
  await until(() => $('topContent').children[0]?.className === 'reveal', 'result shown', 5000);
  const reveal=$('topContent').children[0];
  assert.equal(reveal.children[0].children[0].tagName,'CANVAS','the pose is still rendered while the photo loads');
  assert.equal($('opponentContext').children[1].textContent,'5','the score still caps at the round limit');
  await until(() => b.visible()[0] === 'over', 'game over', 20000);
  assert.equal($('overTitle').textContent, 'YOU WIN!');
  const historyPicture=$('collage').children[0].children[1].children[1].children[0];
  historyPicture.children[1].onload();
  assert.equal(historyPicture.children[0].tagName,'IMG');
  assert.equal(historyPicture.children[0].hidden,false);
  setTimeout(() => process.exit(0), 50).unref();
});
