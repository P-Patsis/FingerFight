import { PLAYABLE_ARENAS, arenaTrack } from '../js/arena-catalog.js';
// The launch arena drives menu music. Saved match preferences remain independent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installBrowser, until, peers, Conn } from './harness.js';

const b = installBrowser('?sim=1');
const ls = globalThis.localStorage;
ls.setItem('ff-bg', '3'); ls.setItem('ff-music', '2');              // what the previous version remembered from the host's last lobby choice
const $ = id => b.byId.get(id);
const { music } = await import('../js/audio.js');
const played = []; const orig = music.setArena.bind(music); music.setArena = i => { played.push(i); return orig(i); };
await import('../js/main.js');
const launchBackground=$('stage').className;
let returnedBackground;
const menuTrack=arenaTrack(Number(launchBackground.slice(3)));
const cardButton=(picker,value)=>$(picker).children.map(card=>card.firstElementChild)
  .find(button=>Number(button.dataset.value)===value);
const selectedCard=picker=>$(picker).children.map(card=>card.firstElementChild)
  .find(button=>button.classList.contains('sel'))?.dataset.value;
const hostPeer = () => peers.find(p => p.id?.startsWith('ffight-p-'));

test('first run after the update: the old last lobby choice becomes the first favourite (background and song)', () => {
  assert.equal(ls.getItem('ff-bg'),'3');
  assert.match(launchBackground,/^bg-\d+$/);
  assert.equal(played.at(-1), menuTrack, 'the menu plays the launch arena soundtrack');
});

test('Profile: two independent horizontally scrolling pickers; any background with any song; gameplay choices persist independently of menu music', () => {
  $('profileBtn').onclick();
  const bg = $('favBgPicker'), song = $('favSongPicker');
  assert.match(bg.className, /\bhrow\b/); assert.match(song.className, /\bhrow\b/);
  assert.equal(bg.children.length, PLAYABLE_ARENAS.length); assert.equal(song.children.length, PLAYABLE_ARENAS.length);
  assert.deepEqual([bg.children.filter(x => x.classList.contains('sel')).map(x => x.dataset.value), song.children.filter(x => x.classList.contains('sel')).map(x => x.dataset.value)], [['3'], ['2']]);
  bg.children.find(tile=>tile.dataset.value==='1').onclick();                                          // Neon Street background and soundtrack
  assert.equal($('stage').className,'bg-1'); assert.equal(ls.getItem('ff-favbg'), '1'); assert.equal(ls.getItem('ff-favsong'), '2', 'an arena selection preserves an explicit soundtrack');
  $('favSongPicker').children.find(tile=>tile.dataset.value==='4').onclick();                          // Space Station song with the Neon Street background
  assert.equal(played.at(-1),4,'the chosen track previews immediately'); assert.equal(ls.getItem('ff-favsong'), '4'); assert.equal($('stage').className,'bg-1','the background stays');
  assert.deepEqual($('favBgPicker').children.filter(x => x.classList.contains('sel')).map(x => x.dataset.value), ['1'], 'the picker marks the choice');
  $('matchArenaMusic').onclick();
  assert.equal(ls.getItem('ff-favsong'), '-1'); assert.equal(played.at(-1),1,'Match arena previews the profile arena track');
  $('favSongPicker').children.find(tile=>tile.dataset.value==='2').onclick();
  $('profileBack').onclick();
  returnedBackground=$('stage').className;
  assert.notEqual(returnedBackground,launchBackground);
  assert.equal(played.at(-1),arenaTrack(Number(returnedBackground.slice(3))));
  assert.equal(ls.getItem('ff-favbg'),'1');
  assert.equal(ls.getItem('ff-favsong'),'2');
});

test('hosting preselects the favourites; the lobby can still override them without changing the favourites', async () => {
  $('nameInput').value = 'Hank';
  await $('createBtn').onclick();
  assert.deepEqual(b.visible(), ['lobby']);
  assert.equal($('stage').className, 'bg-1', 'the lobby previews the match arena');
  assert.equal(selectedCard('bgPicker'), '1');
  assert.equal(selectedCard('musicPicker'), '2', 'and my favourite song');
  const conn = new Conn(); hostPeer().emit('connection', conn); conn.emit('open');
  conn.emit('data', { t: 'hello', v: 2, kind: 'private', name: 'Pal' }); $('acceptBtn').onclick();
  cardButton('bgPicker',12).onclick();
  assert.equal(played.at(-1),arenaTrack(Number(returnedBackground.slice(3))));
  assert.equal(conn.sent.filter(m=>m.t==='settings').at(-1).settings.music,2,'changing arena preserves the explicit track');
  assert.equal($('stage').className,'bg-12');
  cardButton('musicPicker',0).onclick();
  assert.equal(played.at(-1),0);
  assert.deepEqual(conn.sent.filter(m => m.t === 'settings').at(-1).settings.background, 12);
  assert.equal(ls.getItem('ff-favbg'), '1'); assert.equal(ls.getItem('ff-favsong'), '2', 'the favourites are untouched by a lobby change');
  $('matchArenaMusic').onclick();
  $('randomArena').onclick();
  const random=conn.sent.filter(m=>m.t==='settings').at(-1).settings;
  assert.notEqual(random.background,12);
  assert.equal(random.music,arenaTrack(random.background));
  $('randomMatchMusic').onclick();
  const playlist=conn.sent.filter(m=>m.t==='settings').at(-1).settings;
  assert.equal(playlist.musicMode,'random');
  assert.ok(PLAYABLE_ARENAS.includes(playlist.music));
  assert.notEqual(playlist.music,random.music);
  assert.equal(ls.getItem('ff-favbg'),'1');
  $('leaveBtn').onclick();
  await until(() => b.visible()[0] === 'menu', 'menu');
  assert.notEqual($('stage').className,returnedBackground);
  assert.equal(played.at(-1),arenaTrack(Number($('stage').className.slice(3))));
});

test('a favourite song of "none" starts rooms on the arena\'s own track', async () => {
  ls.setItem('ff-match-defaults',JSON.stringify({finger:{settings:{background:3,music:7,musicMode:'specific'}}}));
  $('profileBtn').onclick(); $('favBgPicker').children.find(tile=>tile.dataset.value==='2').onclick(); $('matchArenaMusic').onclick(); $('profileBack').onclick();
  await $('createBtn').onclick();
  assert.equal(selectedCard('musicPicker'), '2', 'no favourite song: the background\'s own track');
  $('leaveBtn').onclick();
  setTimeout(() => process.exit(0), 50).unref();
});


test('title arena pin and shared music mixer preserve gameplay preferences',()=>{
  $('profileBtn').onclick();
  $('favBgPicker').children.find(tile=>tile.dataset.value==='4').onclick();
  const music=ls.getItem('ff-favsong');
  $('pinMenuArena').onclick();
  assert.equal(ls.getItem('ff-pinned-menu-arena'),'4');
  $('profileBack').onclick();
  assert.equal($('stage').className,'bg-4');
  assert.equal(played.at(-1),arenaTrack(4));
  $('profileBtn').onclick();
  $('profileBack').onclick();
  assert.equal($('stage').className,'bg-4');
  $('profileBtn').onclick();
  $('selectorMusicVolume').oninput({target:{value:'35'}});
  assert.equal($('mixMusic').value,'35');
  assert.equal(ls.getItem('ff-mix-music'),'0.35');
  $('mixMusic').oninput({target:{value:'60'}});
  assert.equal($('selectorMusicVolume').value,'60');
  $('pinMenuArena').onclick();
  $('profileBack').onclick();
  assert.notEqual($('stage').className,'bg-4');
  assert.equal(ls.getItem('ff-favbg'),'4');
  assert.equal(ls.getItem('ff-favsong'),music);
});
