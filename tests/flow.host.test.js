// Drives the real js/main.js as the HOST of a PRIVATE match (simulator mode) against a scripted guest: a declined
// stranger, then a friend who is accepted, then two whole games (a correct guess; a critical hit) and a clean exit.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installBrowser, peers, network, sleep, until, Conn } from './harness.js';

const b = installBrowser('?sim=1');localStorage.setItem('ff-favbg','0');localStorage.setItem('ff-favsong','0');
const $ = id => b.byId.get(id);
await import('../js/main.js');

const sentOf = (conn, t) => conn.sent.filter(m => m.t === t);
const simButton = (sel, value) => $('bottomContent').querySelectorAll(sel).find(x => Object.values(x.dataset)[0] === value);
let conn;                                   // the accepted friend's connection (the test's side of it is `conn.remote`)
const hostPeer = () => peers.find(p => p.id?.startsWith('ffight-p-'));
const connect = () => { const c = new Conn(); hostPeer().emit('connection', c); c.emit('open'); return c; };
const picture = (over = {}) => ({ view: 'puppet', skin: 'cartoon', hands: [{ thumb: false, index: true, middle: false, ring: false, pinky: false }], lm: null, ar: 1.333, photo: '', ...over });

test('the menu offers create / join / random; creating a match gives a long unique code', async () => {
  assert.deepEqual(b.visible(), ['menu']);
  for (const id of ['createBtn', 'joinBtn', 'randomBtn']) assert.ok($(id), id);
  $('nameInput').value = 'Hank';
  await $('createBtn').onclick();
  assert.deepEqual(b.visible(), ['lobby']);
  assert.match($('roomCode').textContent, /^([A-HJ-NP-Z2-9]{4}-){3}[A-HJ-NP-Z2-9]{4}$/, '16 characters in 4 groups');
  const code = $('roomCode').textContent.replaceAll('-', '');
  assert.equal(hostPeer().id, 'ffight-p-' + code);
  assert.equal($('privateBox').hidden, false);
  assert.equal($('randomNote').hidden, true);
});

test('copy puts the code on the clipboard', async () => {
  let copied = null;
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async t => { copied = t; } } }, configurable: true });
  await $('copyBtn').onclick();
  assert.equal(copied, $('roomCode').textContent);
});

test('someone with the wrong protocol or match kind is turned away', async () => {
  const c = connect();
  c.emit('data', { t: 'hello', v: 1, kind: 'private', name: 'Old' });
  assert.deepEqual(sentOf(c, 'rejected').length, 1);
  const c2 = connect();
  c2.emit('data', { t: 'hello', v: 2, kind: 'random', name: 'Wrong' });
  assert.equal(sentOf(c2, 'rejected').length, 1, 'a random-match hello is not accepted into a private match');
  assert.equal($('joinPrompt').hidden, true);
});

test('a joiner is shown to the host; declining sends them away and the room stays open', async () => {
  const stranger = connect();
  stranger.emit('data', { t: 'hello', v: 2, kind: 'private', name: 'Strang<b>er' });
  assert.equal($('joinPrompt').hidden, false);
  assert.match($('joinText').textContent, /Strangb?er wants to join/);
  assert.equal(sentOf(stranger, 'welcome').length, 0, 'nothing is revealed before the host accepts');
  $('rejectBtn').onclick();
  assert.equal(sentOf(stranger, 'rejected').length, 1);
  assert.equal($('joinPrompt').hidden, true);
  assert.equal($('nameGuest').textContent, 'Waiting for the other player…');
});

test('a friend joins and is accepted; both get ready; the host configures the fight', async () => {
  conn = connect();
  conn.emit('data', { t: 'hello', v: 2, kind: 'private', name: 'Guest<script>' });
  assert.equal($('joinPrompt').hidden, false);
  $('acceptBtn').onclick();
  assert.equal($('nameGuest').textContent, 'Guestscript', 'markup characters stripped');
  assert.equal(sentOf(conn, 'welcome')[0].name, 'Hank');
  assert.equal($('startBtn').textContent,'Ready to Fight');assert.equal(sentOf(conn,'start').length,0,'camera preparation never starts a match');
  conn.emit('data', { t: 'ready', ready: true });
  await until(() => !$('startBtn').disabled, 'start enabled once both are ready');

  // a third connection is told the room is full
  const late = connect();
  assert.equal(late.sent.filter(m => m.t === 'full').length, 1, 'a third connection is told the match is full');

  const click = step => $('settingsCard').fire('click', { target: { closest: () => ({ dataset: { step } }) } });
  click('hits:-1'); click('hits:-1'); click('seconds:-1'); click('seconds:-1');
  const { music } = await import('../js/audio.js');
  const played = []; const origArena = music.setArena.bind(music); music.setArena = i => { played.push(i); return origArena(i); };
  $('bgPicker').children[3].onclick();
  assert.deepEqual(sentOf(conn, 'settings').at(-1).settings, { seconds: 3, hits: 1, maxFingers: 5, background: 3, music: 3, shrink: true }, 'the arena selects its soundtrack');
  assert.equal($('stage').className, 'bg-3');
  // the music is its own choice: Sci-fi background with Dojo music, then Neon music with the same background
  $('musicPicker').children[1].onclick();
  assert.deepEqual(sentOf(conn, 'settings').at(-1).settings, { seconds: 3, hits: 1, maxFingers: 5, background: 3, music: 1, shrink: true });
  assert.equal($('stage').className, 'bg-3', 'changing the music leaves the background'); assert.equal(played.at(-1), 1, 'and plays that track');
  $('bgPicker').children[4].onclick();
  assert.equal(sentOf(conn, 'settings').at(-1).settings.music, 4, 'selecting an arena replaces the manual soundtrack'); assert.equal(sentOf(conn, 'settings').at(-1).settings.background, 4);
  assert.equal(globalThis.localStorage.getItem('ff-favbg'), '0', 'a lobby change is for this match only: the favourites are set in the Profile');
  // a preset is a background together with its own music
  $('bgPicker').children[2].onclick();$('musicPicker').children[2].onclick();
  assert.deepEqual([sentOf(conn, 'settings').at(-1).settings.background, sentOf(conn, 'settings').at(-1).settings.music], [2, 2]);
  assert.equal(played.at(-1), 2);
  $('bgPicker').children[3].onclick(); $('musicPicker').children[0].onclick();
  assert.deepEqual([sentOf(conn, 'settings').at(-1).settings.background, sentOf(conn, 'settings').at(-1).settings.music], [3, 0]);
  music.setArena = origArena;conn.emit('data',{t:'ready',ready:true});
});

test('game 1: the host points, the guesser is right, the host loses', async () => {
  $('startBtn').onclick();
  assert.deepEqual(b.visible(), ['game']);
  await until(() => sentOf(conn, 'round').length === 1, 'round 1 announced');
  await until(() => simButton('[data-count]', '4'), 'camera (simulator) controls for the pointer');
  simButton('[data-count]', '4').onclick();
  await until(() => sentOf(conn, 'reveal').length === 1, 'the pointer snaps and sends at 0', 9000);
  const rev = sentOf(conn, 'reveal')[0];
  assert.equal(rev.count, 4); assert.equal(rev.noHand, false); assert.equal(rev.gesture, null);
  assert.equal(rev.view, 'photo-puppet', 'private matches default to Photo + Puppet'); assert.match(rev.photo,/^data:image\/jpeg/);
  assert.equal(rev.hands[0].index && rev.hands[0].pinky, true, 'finger data for 4 fingers');

  for (const bad of [{ guess: 99, ...picture() }, { guess: 4, ...picture({ view: 'gif' }) }, { guess: 4 }]) {
    conn.emit('data', { t: 'guess', n: 1, ...bad });
  }
  conn.emit('data', { t: 'guess', n: 7, guess: 4, ...picture() });         // wrong round
  await sleep(150);
  assert.equal($('topContent').children[0].textContent, 'Opponent’s hand is hidden', 'still waiting: nothing invalid was accepted');

  conn.emit('data', { t: 'guess', n: 1, guess: 4, ...picture({view:'photo-puppet',photo:'http://evil/x.jpg'}) }); // valid input, unusable photo
  await until(() => b.visible()[0] === 'over', 'game over screen', 20000);
  assert.equal($('overTitle').textContent, 'YOU LOSE');
  assert.equal($('topContent').children[0].children[0].tagName,'CANVAS','an external image URL is discarded while the valid input still scores');
  assert.ok($('botHp').children[0].classList.contains('lost'));
  assert.equal($('collage').hidden, false, 'the final screen shows the collage');
  assert.equal($('collage').children[0].children.length, 2, 'a label column plus one column for the one round played');
  assert.equal($('againBtn').disabled, false);
  const st = () => JSON.parse(globalThis.localStorage.getItem('ff-stats'));
  assert.deepEqual([st().w, st().l], [0, 1], 'the loss is counted once'); assert.equal(st().shown[4], 1, 'I showed a 4 as the pointer'); assert.equal(st().guessed.reduce((a, b) => a + b), 0);
});

test('game 2 (rematch): wrong guess + middle finger is only a miss (and the filter hides it); the host then wins', async () => {
  $('againBtn').onclick();assert.equal(b.visible()[0],'lobby');conn.emit('data',{t:'ready',ready:true});$('startBtn').onclick();
  assert.equal(sentOf(conn, 'start').length, 2);
  await until(() => sentOf(conn, 'round').length === 2, 'round 1 of the rematch');
  await until(() => simButton('[data-count]', '4'), 'controls again');
  simButton('[data-count]', '4').onclick();
  simButton('[data-g]', 'middle').onclick();
  await until(() => sentOf(conn, 'reveal').length === 2, 'reveal sent', 9000);
  assert.equal(sentOf(conn, 'reveal')[1].gesture, 'middle', 'the gesture is still detected and sent');
  conn.emit('data', { t: 'guess', n: 1, guess: 3, gesture: 'sideways', ...picture() });
  await until(() => $('topContent').children[0]?.className === 'reveal', 'reveal shown', 5000);
  assert.ok(!/SIDEWAYS/i.test($('topContent').textContent), 'the filter hides the guesser’s gesture label');
  assert.ok($('topContent').children[0].children.every(node=>!['IMG','CANVAS'].includes(node.tagName)), 'the filter hides the guesser’s picture');
  await until(()=>$('bottomFighter').classList.contains('block'),'the pointer blocks the wrong guess');
  assert.ok($('topFighter').classList.contains('punch'));
  assert.equal($('roleLabel').children.at(-1).textContent,'Attack blocked!');
  assert.equal($('opponentContext').children.at(-1).textContent,'Wrong guess');
  assert.equal($('topHp').children[0].classList.contains('lost'), false, 'no damage for a wrong guess');
  await until(() => sentOf(conn, 'round').length === 3, 'round 2: the guest points', 12000);
  await until(() => simButton('[data-count]', '2'), 'guess controls');
  simButton('[data-count]', '2').onclick();
  conn.emit('data', { t: 'reveal', n: 2, count: 2, gesture: null, noHand: false, ...picture() });
  await until(() => b.visible()[0] === 'over', 'game over', 20000);
  assert.equal($('overTitle').textContent, 'YOU WIN!');
  const firstRound=$('collage').children[0].children[1];
  assert.equal(firstRound.children[1].children[0].textContent,'Gesture hidden','the pointer’s image stays hidden in history');
  assert.equal(firstRound.children[2].children[0].textContent,'Gesture hidden','the guesser’s image stays hidden in history');
  assert.ok($('topHp').children[0].classList.contains('lost'));
  const st = JSON.parse(globalThis.localStorage.getItem('ff-stats'));
  assert.deepEqual([st.w, st.l], [1, 1], 'the win is counted'); assert.equal(st.shown[4], 2); assert.equal(st.guessed[2], 1, 'my guess of 2 as the guesser');
});

test('round photos drift only while visible and pause after manual input', () => {
  const scroller=$('collage'), originalRaf=globalThis.requestAnimationFrame;
  let frame, scheduled=0;
  globalThis.requestAnimationFrame=callback=>{frame=callback;return ++scheduled;};
  try{
    Object.assign(scroller,{scrollWidth:650,clientWidth:320,scrollLeft:0});
    $('rudeBtn').onclick();
    const time=performance.now()+1650;
    frame(time);
    frame(time+50);
    assert.ok(scroller.scrollLeft>0&&scroller.scrollLeft<2);
    scroller.fire('wheel');
    const before=scroller.scrollLeft;
    frame(time+100);
    assert.equal(scroller.scrollLeft,before,'wheel input pauses autoplay');
    frame(time+4600);
    assert.ok(scroller.scrollLeft>before,'autoplay resumes gently after the pause');
    scroller.scrollWidth=scroller.clientWidth;
    const pending=scheduled;
    frame(time+4650);
    assert.equal(scheduled,pending,'autoplay stops when the photos fit');
  }finally{globalThis.requestAnimationFrame=originalRaf;}
});

test('the opponent leaving after the fight keeps the result screen; the room stays open and can be reopened', () => {
  assert.equal($('settingsBtn').hidden, false, 'private matches offer "back to lobby" after a fight');
  conn.emit('data', { t: 'bye' });
  assert.deepEqual(b.visible(), ['over']);
  assert.match($('overMsg').textContent, /left\. Your room is still open/);
  assert.equal($('againBtn').disabled, false);
  assert.equal($('againBtn').textContent, 'Open the room again');
});

test('"Back to lobby" after a fight keeps the room (no leave, no bye) so settings can be changed; Leave returns to the menu', () => {
  $('settingsBtn').onclick();
  assert.deepEqual(b.visible(), ['lobby']);
  assert.equal(conn.sent.filter(m => m.t === 'bye').length, 0);
  assert.equal($('settingsCard').hidden, false, 'the host sees the arena / rules again');
  assert.equal($('styleCard').hidden, false);
  $('overLeave').onclick();
  assert.deepEqual(b.visible(), ['menu']);
  setTimeout(() => process.exit(0), 50).unref();
});
