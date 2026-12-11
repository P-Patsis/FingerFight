// Profile & opponent-view layout: no favourite arena, sound grouped with the app settings, the four-or-two matrix in the
// real lobby, and the puppet skin picker (selection state).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installBrowser, peers, network, FakePeer, until, Conn } from './harness.js';

const b = installBrowser('?sim=1');
globalThis.localStorage.setItem('ff-favbg','1');
localStorage.setItem('ff-last-menu-arena','4');
const originalRandom=Math.random;Math.random=()=>0;
const $ = id => b.byId.get(id);
const html = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '../index.html'), 'utf8');
await import('../js/main.js');
Math.random=originalRandom;
const visibleModes = () => $('modePicker').children.filter(x => !x.hidden).map(x => x.dataset.mode);
const section = id => {
  const start=html.indexOf('<section id="'+id+'"');
  return html.slice(start,id==='lobby'?html.indexOf('<!-- ===== Game ===== -->',start):html.indexOf('</section>',start));
};

test('Profile opens the shared Arena and Music panels using only favourite controls', () => {
  $('profileBtn').onclick();
  $('profileArena').onclick();
  assert.equal($('lobbyArena').hidden,false);
  assert.equal($('randomFavArena').hidden,false);
  assert.equal($('randomArena').hidden,true);
  assert.equal($('bgPicker').hidden,true);
  $('closeArena').onclick();
  $('profileMusic').onclick();
  assert.equal($('lobbyMusic').hidden,false);
  assert.equal($('favSongPicker').hidden,false);
  assert.equal($('musicPicker').hidden,true);
  $('closeMusic').onclick();
  $('profileBack').onclick();
});

test('Profile: Player card, then how the opponent sees my hand, then App settings with the sound controls inside', () => {
  const profile = section('profile');
  assert.ok(profile.indexOf('Your name') < profile.indexOf('id="profileHand"') && profile.indexOf('id="profileHand"') < profile.indexOf('id="profileAppSettings"'));
  const app = html.slice(html.indexOf('id="appCard"'), html.indexOf('</div></div>', html.indexOf('id="appCard"')));
  for (const id of ['muteBtn', 'volSlider', 'rudeBtn', 'photoBtn']) assert.ok(app.includes('id="' + id + '"'), id + ' is in the App settings card');
  const style = html.slice(html.indexOf('id="styleCard"'), html.indexOf('id="appSlot"'));
  assert.ok(!style.includes('muteBtn') && !style.includes('volSlider'), 'sound is not mixed into the hand-style card');
  assert.ok(!/blur|Cartoon hand/i.test(html.slice(html.indexOf('id="styleCard"'), html.indexOf('id="lobbyMsg"'))), 'no leftover old options');
  $('profileBtn').onclick();
  assert.deepEqual(b.visible(), ['profile']);
  assert.equal($('styleCard').parentElement, $('styleSlotProfile'));
  assert.equal($('appCard').parentElement, $('appSlotProfile'));
  assert.deepEqual(visibleModes(), ['puppet', 'photo-puppet'], 'a profile is not a match: all four are shown');
  $('profileBack').onclick();
});

test('the title fighter opens its editor and normal Profile entry starts collapsed', () => {
  $('menuFighter').onclick();
  assert.deepEqual(b.visible(), ['profile']);
  assert.equal($('fighterOptions').open, true);
  $('profileAppSettings').open = true;
  $('profile').scrollTop = 220;
  $('menu').scrollTop = 120;
  $('profileBack').onclick();
  assert.equal($('menu').scrollTop, 0);
  $('profileBtn').onclick();
  assert.equal($('profile').scrollTop, 0);
  assert.equal($('fighterOptions').open, false);
  assert.equal($('profileAppSettings').open, false);
  $('profileBack').onclick();
});

test('the title duel waits for contact, replaces the defeated opponent, and stops off-screen', () => {
  const scene=$('menuDuel'),first=$('menuFoeArt').innerHTML;
  assert.match(first, /<svg/);
  const frameBefore=globalThis.requestAnimationFrame,mediaBefore=globalThis.matchMedia,randomBefore=Math.random;
  Math.random=()=>0; // Exercise the grounded duel rather than the zero-gravity arena.
  let frame;
  globalThis.requestAnimationFrame=callback=>{frame=callback;return 1;};
  globalThis.matchMedia=()=>({matches:true});
  scene.clientWidth=390;
  const props=new Map();
  for(const id of ['menuDuel','menuFighter','menuFoe'])$(id).style.setProperty=(key,value)=>props.set(id+key,value);
  try {
    $('profileBtn').onclick();
    $('profileBack').onclick();
    for(let t=1;t<3600;t+=16){
      frame(t);
      if(t<1950)assert.equal(scene.classList.contains('ground-fight'),false);
    }
    assert.equal(scene.classList.contains('ground-fight'),true);
    for(let t=3601;t<8500;t+=16)frame(t);
    assert.notEqual($('menuFoeArt').innerHTML,first);
    assert.equal(scene.classList.contains('ground-fight'),false);
  } finally {
    $('profileBtn').onclick();
    const pending=frame;frame=null;
    pending(8600);
    assert.equal(frame,null);
    globalThis.requestAnimationFrame=frameBefore;
    globalThis.matchMedia=mediaBefore;
    Math.random=randomBefore;
    $('profileBack').onclick();
  }
});

test('HANDS live in the Hand category (no separate row): one card per owned hand, the saved choice is marked, tapping saves it', async () => {
  $('profileBtn').onclick();
  const cards = () => $('profileGrid').children.filter(c => c.matches('.item-card')&&c.dataset.id!=='skeleton');
  await until(() => cards().length === 19, 'the nineteen free hands as cards (locked ones are unlocked in the Store)');
  assert.deepEqual($('profileLayers').children.map(x => x.dataset.value)[0], 'base', 'Hand is the first chip, and the one that is open');
  assert.deepEqual(cards().map(x => x.dataset.id), ['cartoon', 'robot', 'neon', 'paw', 'gauntlet', 'lowpoly', 'frog', 'duck', 'toybrick', 'floppy', 'gridmesh', 'bone', 'sand', 'inksketch', 'hook', 'comic', 'elemental', 'chameleon', 'ghost']);
  assert.deepEqual(cards().filter(x => x.classList.contains('eq')).map(x => x.dataset.id), ['cartoon'], 'default is the built-in cartoon');
  cards().find(x => x.dataset.id === 'robot').onclick();
  assert.equal(globalThis.localStorage.getItem('ff-puppet'), 'robot');
  assert.deepEqual(cards().filter(x => x.classList.contains('eq')).map(x => x.dataset.id), ['robot']);
  assert.equal(b.byId.get('skinPicker'), undefined, 'no separate "Choose your Hand" grid any more'); assert.equal(b.byId.get('skelRow'), undefined, 'no standalone skeleton colour row');
  $('modePicker').children.find(x => x.dataset.mode === 'photo-puppet').onclick();
  assert.equal(globalThis.localStorage.getItem('ff-mode'), 'photo-puppet');
  assert.equal(cards().length, 19, 'a puppet view opens the Hand category');
  $('profileBack').onclick();
});


test('switching photo mode keeps the current category and vertical scroll position',()=>{
  $('profileBtn').onclick();
  $('profileLayers').children.find(button=>button.dataset.value==='ring').onclick();
  const profile=$('profile');
  profile.scrollTop=180;
  for(const option of $('modePicker').children){
    option.onclick();
    assert.equal(profile.scrollTop,180);
    assert.equal($('profileLayers').children.find(button=>button.classList.contains('sel')).dataset.value,'ring');
  }
  $('profileBack').onclick();
});

const hostPeer = () => peers.find(p => p.id?.startsWith('ffight-p-'));
test('private and random lobbies expose both local appearance choices with sharing controls hidden', async () => {
  $('nameInput').value = 'Hank';
  await $('createBtn').onclick();
  const conn = new Conn(); hostPeer().emit('connection', conn); conn.emit('open');
  conn.emit('data', { t: 'hello', v: 2, kind: 'private', name: 'Ghost' });
  $('acceptBtn').onclick();
  await until(() => b.visible()[0] === 'lobby', 'private lobby');
  assert.deepEqual(visibleModes(), ['puppet','photo-puppet']);
  assert.equal($('modePicker').children.find(x => x.classList.contains('sel')).dataset.mode, globalThis.localStorage.getItem('ff-mode'));
  assert.equal($('styleCard').parentElement, $('styleSlot')); assert.equal($('appCard').parentElement, $('appSlot'));
  assert.equal($('photoRow').hidden, true);

  $('leaveBtn').onclick();
  await until(() => b.visible()[0] === 'menu', 'menu');
  $('randomBtn').onclick();
  await until(() => network.has('ffight-r-0'), 'waiting slot');
  const stranger = new FakePeer(); const c = stranger.connect('ffight-r-0');
  c.on('open', () => c.send({ t: 'hello', v: 2, kind: 'random', name: 'Stranger' }));
  await until(() => b.visible()[0] === 'lobby', 'random lobby');
  assert.deepEqual(visibleModes(), ['puppet','photo-puppet'], 'both are local appearance preferences');
  assert.equal($('photoRow').hidden, true);
  // Changing local appearance does not expose a sharing control.
  $('modePicker').children.find(x => x.dataset.mode === 'photo-puppet').onclick();
  assert.equal(globalThis.localStorage.getItem('ff-mode'), 'photo-puppet', 'the friend choice is untouched');
  assert.deepEqual($('modePicker').children.filter(x => x.classList.contains('sel')).map(x => x.dataset.mode), ['photo-puppet'], 'the local selector reflects the saved choice');
  setTimeout(() => process.exit(0), 50).unref();
});
