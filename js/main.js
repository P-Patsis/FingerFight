import { TERRAIN, stageSurface, terrainImage, groundedFall } from './arena-terrain.js';
import { arenaThumbnail, panoramaHTML } from './arena-art.js';
import { arenaTrack, playableArena, PLAYABLE_ARENAS } from './arena-catalog.js';
import {MatchFriends} from './match-friends.js';
import {FriendInvites} from './friend-invites.js';
import { API_URL, ACCOUNTS_ENABLED } from './service-config.js';
import { bindStickyScroll, revealStickyControl } from './panel-scroll.js';
import { initialFavourites } from './preferences.js';
import { DeadlineQueue } from './round-clock.js';
import { PreviewMotion, bindPreviewDrag } from './preview-motion.js';
import { DEVELOPMENT_TOOLS } from './dev-tools.js';
import { Service } from './service.js';
import { Matchmaker } from './matchmaking.js';
import { initSocial } from './social.js';
import { Computer } from './computer.js';
import { FIT_DEFAULT, FIT_LIMITS } from './fit.js';
import { ComicMotion } from './handfx.js';
import { ELEMENTS } from './special-skins.js';
// Finger Fight: the controller. Screens (menu, lobby, game, over), the room link, and the round state machine.
//
// A round: the POINTER holds up fingers while the GUESSER guesses the total. When the timer ends the pointer's phone
// snaps a photo + the count + any gesture and sends it; the guesser's phone sends the guess. Each side then runs
// resolveRound() on the same inputs, so both screens show the same result. The host starts every round.
import { sfx, music, bindPageFocus, TRACK_NAMES } from './audio.js';
import * as fx from './fx.js';
import { Link, newCode, cleanCode, formatCode, privateId, randomId, CODE_LEN, newToken, validToken } from './net.js';
import { HandCam, SimCam } from './hands.js';
import { createWakeLock } from './wake.js';
import { drawFromMessage, drawPuppetPicture, drawViewPreview, drawSkeletonPicture, statesFromCount, previewHandPx, SKELETON_COLOR } from './avatars.js';
import { setMotionStrength } from './dynamics.js';
import { statesToLandmarks } from './puppet.js';
import { skinIds, getSkin, skinIdOf, loadUserSkins, isUserSkin } from './skins.js';
import { loadCatalog, catalog, filterCatalog, entryOf, resolveLoadout, gen, genWire, setGen, rerollPainting } from './cosmetics.js';
import { cleanGc, GC_MIN, GC_MAX, newSeed } from './generated.js';
import { CATEGORIES, CATEGORY_LABELS, LAYERS, LAYER_LABELS, MAX_STACK, PROFILE_LAYERS, SKELETON_STYLES, cleanSkelStyle, INTENSITY_MIN, INTENSITY_MAX, INTENSITY_DEFAULT, cleanColor } from './layers.js';
import { Inventory } from './inventory.js';
import { Stats } from './stats.js';
import { Looks, sameGetup, MAX_LOOKS } from './looks.js';
import { hsvToHex, hexToHsv, drawSV, svAt } from './colorpick.js';
import { unlockItem, unlockLabel, unlockProviderName } from './unlock.js';
import { ParticleSystem } from './particles.js';
import {
  NAME_MAX, DEFAULTS, normalizeSettings, newGame, pointerFor, other, resolveRound, applyResult, describe,
  sanitizeName, validGuessMsg, validReveal, viewOf, safeViewOf, isSafeView, cameraWarning, RANDOM_SLOTS, RUDE_GESTURES, effectiveMax, effectiveMin, autoCameraWanted, shrinkNotice, turnMessage, HIT_MS, newIdle, trackIdle, IDLE_ROUNDS,
} from './logic.js';
import { cleanName, uniqueName, flagEmoji, countryCode, countryFromText, isObscene } from './names.js';
import { FIGHTER_CHOICES, FIGHTER_SHAPES, FIGHTER_HEAD_SIZES, FIGHTER_BODY_SIZES, FIGHTER_PRESETS, cleanFighterLook, fighterColors, fighterSVG, backgroundHTML, BACKGROUNDS, GESTURE_NAMES } from './fighters.js';
import { isRudeMessage as looksRude, loadTuning } from './gestures.js';
import { createDebugPanel } from './debug.js';
import { hasRelay } from './ice.js';
import {submitMatchResult,MATCH_ID,mergeScoreRounds} from './match-results.js';
import {InviteNotifications} from './notifications.js';
import {completeNativeSignIn,cancelNativeSignIn,isNative} from './native-auth.js';

const missingIds = [];
/** A missing element must not stop the whole script (every handler after it would stay dead); it is reported on screen instead. */
const $ = id => document.getElementById(id) || (missingIds.push(id), document.createElement('div'));

/** Anything that goes wrong in the page is written on screen (in whichever message line is visible), so a silent failure can be reported. */
function showFatal(e) {
  const text = String(e?.message || e || 'unknown error');
  if (/ResizeObserver|^Script error/i.test(text)) return;
  for (const id of ['camStatus', 'lobbyMsg', 'menuMsg']) { try { const m = $(id); m.textContent = 'Error: ' + text; m.classList.add('err'); } catch { /* not there */ } }
}
globalThis.addEventListener?.('error', ev => showFatal(ev.error || ev.message));
globalThis.addEventListener?.('unhandledrejection', ev => showFatal(ev.reason));
const SIM = new URLSearchParams(location.search).has('sim');   // ?sim=1: no camera, set the hand by tapping (for testing)
const PROTOCOL = 2;

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------
let link = null;
let me = null;                          // 'host' | 'guest'
let names = { host: '', guest: '' };
let flags = { host: '', guest: '' };       // optional 2-letter country codes the players chose to show (never derived from an IP address)
let pendingFlag = '';
let profile = null;                     // set below: name lives in the input, the rest here (see "Profile")
let settings = { ...DEFAULTS };                   // replaced by freshSettings() once the profile is read
let ready = { host: false, guest: false };   // camera + hand model ready on that phone
let cam = null, camReady = false;
let camBusy = false, camAutoFailed = false, readyRequest = null;
let game = null;                        // see logic.js newGame()
let round = null;                       // the round in progress
let streak = { side: null, n: 0 };      // consecutive landed hits by one side (combo pulse)
let scoreRounds=[], skipPrivateIdle=false, liveCheckpoint=null;
let fightLog = [];                       // every resolved round of this game, for the final collage
let inGame = false;
const wake = createWakeLock();                 // screen stays on while the game screen is showing
let idle = newIdle();                          // consecutive rounds each player showed no hand (anti-grief)
let token = 0;                          // bumped to cancel pending timeouts from an old round or game
let bannerTimer = null;

let socialController=null;
let privateRelayTimer=null;
let serverMatchId=null,friendOpponentId=null,serverMatchUsed=false,serverStartBusy=false;
let computer=null,customiseReturn='menu',editingMatch=false,camPreparation=null,storePreviewId=null,storePreviewColor=null;
let matchKind = null;                   // 'private' (friends, long code) | 'random' (strangers: puppet/skeleton only)
let roomCodeRaw = '';                   // the private match code, without dashes
let pendingGuest = null;                // private match: a guest waiting for the host to accept
let hideRude = store_get('ff-rude') !== '0';   // default ON: never show a rude gesture, only the number (my own choice, on my phone)
let showPhotos = true;                  // private match: display a friend's real photo if they send one
let helloTimer = null;                  // host: drop a connection that never says hello
let searching = false, searchId = 0;    // random matchmaking in progress
let matchWaiter = null, hostWaiter = null, queueSearch = null, queueCleanup = Promise.resolve();
let autoStarted = false;
let opponentGone = false;               // the other phone closed after the fight was decided
const hideIp = true;                            // always on: random matches go through the relay only, so a stranger never sees my IP address
let guestToken = null;                  // host: the resume token the pending guest offered in hello

const MODE_LABELS = { puppet: 'Puppet', 'photo-puppet': 'Photo + puppet' };
// what I show my opponent: a view (see VIEWS in logic.js; older saved values are mapped) and a puppet skin (see SKINS.md), both remembered on this phone
try{setGen({fit:JSON.parse(store_get('ff-fit')||'null')});}catch{ /* bad saved fit uses defaults */ }
setGen({ gc: Number(store_get('ff-polylevel')), fi: Number(store_get('ff-fire')), nl: Number(store_get('ff-naillength') ?? 5), el: store_get('ff-element') });                  // how many facets the Geometric hand has (1 chunky - 5 fine), mine; it travels as `gc`
setMotionStrength(10); // Always full idle animation; reduced-motion preference still takes precedence.
let style = { mode: viewOf(store_get('ff-mode')||'photo-puppet'), skin: store_get('ff-puppet') || 'cartoon', baseColor: null, skel: cleanColor(store_get('ff-skel')), skelStyle: cleanSkelStyle(store_get('ff-skelstyle')), stack: [] };   // stack = worn items in the order equipped, last on top: [{id, color}]; see COSMETICS.md
const cust = { on: false };                                           // the Profile's customise / try-on mode (see custBtn)
const tryOn = { on: false, busy: false, token: 0 };      // the live camera try-on in the Store / Profile (see startTryOn)
function store_get(k) { try { return localStorage.getItem(k); } catch { return null; } }
const store = {
  get: store_get,
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
/** Copies what the inventory says is worn into the style that is drawn and sent. */
function takeLoadout() { const L = inv.loadout(); style.skin = L.base; style.baseColor = L.baseColor; style.stack = L.stack; }
const stats = new Stats({ getItem: store_get, setItem: (k, v) => store.set(k, v) });   // local play statistics (this phone only)
const practiceStats=new Stats({getItem:store_get,setItem:(k,v)=>store.set(k,v)},'ff-practice-stats');
const matchStats=()=>matchKind==='computer'?practiceStats:stats;
const savedLooksPanel=$('savedLooksPanel');
let savedLooksOpen=false;
const looks = new Looks({ getItem: store_get, setItem: (k, v) => store.set(k, v) });   // saved looks (this phone only)
const inv = new Inventory({ getItem: store_get, setItem: (k, v) => store.set(k, v) });   // owned items and equipment (this phone only)
takeLoadout();

// ---------------------------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------------------------
// ---- the phone's BACK button: while in a room / fight / sub-screen we hold one extra history entry, so Back lands here instead of leaving the site
let currentScreen = 'menu', navPushed = false, ignorePop = 0;
function navPush() { try { globalThis.history.pushState({ ff: 1 }, ''); navPushed = true; } catch { /* no history API */ } }
function navSync(id) {
  const deep = id !== 'menu';
  if (deep && !navPushed) navPush();
  else if (!deep && navPushed) { navPushed = false; ignorePop++; try { globalThis.history.back(); } catch { ignorePop--; } }
}
/** Leaving a room ends the match for both players, so it is always confirmed. */
function askLeave(id) {
  const msg = id === 'game' ? 'Leave the fight? Your opponent will be told you left.'
    : matchKind === 'random' ? 'Leave this match?'
    : 'Leave this room? Your opponent will be told, and the match code stops working until you open a room again.';
  return typeof globalThis.confirm === 'function' ? globalThis.confirm(msg) : true;
}
globalThis.addEventListener?.('popstate', () => {
  if (ignorePop > 0) { ignorePop--; return; }
  if (!navPushed) return;
  navPushed = false;                                      // the browser has already taken our entry away
  if (currentScreen === 'lobby' || currentScreen === 'game' || currentScreen === 'over') {
    if (askLeave(currentScreen)) leave(); else navPush();   // "stay": put the entry back, the room and the connection are untouched
  }
  else if(currentScreen==='profile'&&editingMatch)closeMatchCustomise();
  else show('menu');
});

function show(id) {
  if(currentScreen==='profile'&&id!=='profile')finishInstallSetup();
  if(id!==currentScreen&&['profile','social'].includes(currentScreen)){socialController?.close();cancelNativeSignIn();}
  if (tryOn.on || tryOn.busy) stopTryOn();                // the try-on camera never outlives its screen
  if (cust.on && id !== currentScreen) {leaveCust();editingMatch=false;}           // and the Profile's customise mode ends with the Profile
  for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== id;
  if(currentScreen==='store'&&id!=='store'){storePreviewId=null;storePreviewColor=null;}
  if(id==='menu'&&currentScreen!=='menu'){
    for(const panel of $(currentScreen).querySelectorAll('details'))panel.open=false;
    for(const key of ['settingsCard','fighterOptions','lobbyArena','lobbyMusic','profileAppSettings'])$(key).open=false;
  }
  if(id!==currentScreen)$(id).scrollTop=0;
  currentScreen = id;
  if(id!=='menu'){if(joinPromptState)closeJoinPanel();menuMsg('');}
  if (['profile','store','lobby','over'].includes(id)) previewMotion.reset();
  wake.want(id === 'game');
  // the style and sound cards are shared by the Profile screen and the lobby: the same controls, so nothing is duplicated or out of step
  $('custOnly').hidden = !['profile','lobby'].includes(id);                // customise / try-on lives in the Profile only (the lobby shares the opponent-view part)
  if (id === 'store') { $('wearSlotStore').append($('wearCard')); layoutWear('store'); }
  if (id === 'profile') { $('fighterSlotProfile').append($('fighterOptions'));$('styleSlotProfile').append($('styleCard')); $('appSlotProfile').append($('appCard')); layoutWear('profile'); renderProfileItems(); }
  else if (id === 'lobby') { $('fighterSlotLobby').append($('fighterOptions'));$('fighterOptions').open=false;$('styleSlot').append($('styleCard')); $('appSlot').append($('appCard'));layoutWear('profile');renderProfileItems(); }
  else if(id==='over'&&!$('overStyleSlot').hidden){$('overStyleSlot').append($('styleCard'));layoutWear('profile');}
  if (id === 'menu') {paintMenuFighters();void recoverContinuation();updateRejoin();void refreshMenuInvites();}
  if (id === 'lobby' || id === 'game' || id === 'over') { if (currentMusic >= 0) music.setArena(currentMusic); }   // a match: the arena's loop (lazy, silent if the file is missing)
  else appScene();                                               // everywhere else: my favourite background and song
  if (id === 'profile') {
    renderFav();
    if (!$('profileAccountSlot').hidden) {
      $('profileAccountSlot').append($('accountOptions'));
      $('profileNotifySlot').append($('pushPreferences'));
      void socialController.open({friends:false,ensure:!!service.token||$('accountOptions').open});
    }
  }
  navSync(id);
}

let currentBg = -1, currentMusic = -1;
/** The scenery only; the music is its own choice (setMusic). */
function setBackground(index) {
  const i=playableArena(index);
  if (i === currentBg) return;
  currentBg = i;
  $('stage').className = 'bg-' + i;
  $('scenery').innerHTML = backgroundHTML(i);
  $('titleScenery').dataset.arena=i;
  $('titleScenery').innerHTML = panoramaHTML(i,{scroll:true});
}

// ---- favourite background + song (Profile): the menus wear the background and play the song; a new room starts with both (the host can still change them in the lobby)
const fav=initialFavourites(store_get,BACKGROUNDS.length,TRACK_NAMES.length,
  Math.random,PLAYABLE_ARENAS);
fav.bg=playableArena(fav.bg);
if(fav.music>=0)fav.music=arenaTrack(fav.music);
if(store_get('ff-favbg')!==String(fav.bg))store.set('ff-favbg',String(fav.bg));
if(store_get('ff-favsong')!==String(fav.music))store.set('ff-favsong',String(fav.music));
/** The scene outside a match (menu, Profile, Store, Stats...): the favourite background, and the favourite song if there is one. */
function appScene() {
  setBackground(fav.bg);
  if (fav.music >= 0) music.setArena(fav.music); else music.stop();
}
/** Picking in the Profile takes effect at once (live preview) and is remembered on this phone. */
function setFav(change) {
  if ('bg' in change) { fav.bg = playableArena(change.bg); store.set('ff-favbg', String(fav.bg)); }
  if ('music' in change) { fav.music = Number.isInteger(change.music) && change.music >= 0 && change.music < TRACK_NAMES.length ? arenaTrack(change.music) : -1; store.set('ff-favsong', String(fav.music)); }
  appScene(); renderFav();
}
function renderFav() {
  const bgBox = $('favBgPicker'), songBox = $('favSongPicker');
  bgBox.replaceChildren(); songBox.replaceChildren();
  PLAYABLE_ARENAS.forEach(i => {
    const name=BACKGROUNDS[i];
    const b=arenaPreviewButton(name,i);
    b.classList.toggle('sel',i===fav.bg);
    b.onclick=()=>setFav({bg:i,music:arenaTrack(i)});
    bgBox.append(b);
  });
  const none = el('button', 'song' + (fav.music < 0 ? ' sel' : ''), 'No song'); none.type = 'button'; none.dataset.value = '-1'; none.onclick = () => setFav({ music: -1 });
  songBox.append(none);
  PLAYABLE_ARENAS.forEach(i=>{
    const name=TRACK_NAMES[i];
    const s = el('button', 'song' + (i === fav.music ? ' sel' : ''), name); s.type = 'button'; s.dataset.value = String(i); s.onclick = () => setFav({ music: i });
    songBox.append(s);
  });
}
$('randomFavArena').onclick=()=>{
  const bg=pickDifferent(PLAYABLE_ARENAS,fav.bg);
  setFav({bg,music:arenaTrack(bg)});
};
function setMusic(i) {
  currentMusic = i;
  if ($('menu').hidden) music.setArena(i);
}
/** Shows the match's background and plays its music: two separate settings. */
function setScene() { setBackground(settings.background); setMusic(settings.music); }

const deadlines=new DeadlineQueue();
function later(ms,fn){const t=token;deadlines.after(ms,fn,()=>t===token);}

function showBanner(big, small = '', ms = 900, cls = '') {
  const b = $('banner');
  b.className = cls;
  b.replaceChildren();
  const e = document.createElement('b'); e.textContent = big; b.append(e);
  if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s); }
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => b.replaceChildren(), ms);
}

const panelOf = side => (side === me ? 'bottom' : 'top');
const fighterEl = side => $(panelOf(side) + 'Fighter');
const hpEl = side => $(panelOf(side) === 'top' ? 'topHp' : 'botHp');
const contentEl = side => $(panelOf(side) + 'Content');
const send = obj => link?.send(obj);

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

// ---------------------------------------------------------------------------------------------
// Menu
// ---------------------------------------------------------------------------------------------
$('nameInput').value = store.get('ff-name') || '';
profile = { flag: store.get('ff-flag') === '1', country: store.get('ff-country') || detectCountry() };
/** A guess for the flag field only: the region of the browser's language setting (el-GR -> GR). No network, no IP involved. */
function detectCountry() {
  try {
    const tags = [...(navigator.languages || []), navigator.language || ''];
    for (const l of tags) { const c = /[-_]/.test(l) ? countryCode(l) : ''; if (c) return c; }              // a tag with a region: el-GR -> GR
    for (const l of tags) { const c = countryCode(l, true); if (c) return c; }        // otherwise the main country of the language: el -> GR
  } catch { /* ignore */ }
  return '';                                                                            // unknown: no flag is shown
}
const myFlag = () => (profile.flag ? countryCode(profile.country) || undefined : undefined);
const freshSettings = () => normalizeSettings({ ...DEFAULTS, background: fav.bg, music: fav.music >= 0 ? fav.music : arenaTrack(fav.bg) });   // a new room starts with my favourite background and song (no song: the arena's own track); the lobby can still change them
const invitationParams=new URLSearchParams((location.hash||'').slice(1));
const sharedRoom=invitationParams.get('room'), sharedTurn=invitationParams.get('turn');
const cleanTurnCode=value=>{const code=String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return /^T[A-HJ-NP-Z2-9]{16}$/.test(code)?code:null;};
$('codeInput').addEventListener('input', e => { e.target.value = formatCode(cleanTurnCode(e.target.value)||String(e.target.value).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,CODE_LEN+1)); });
const renderSound = () => { $('muteBtn').textContent = sfx.muted ? 'Off' : 'On'; $('muteBtn').classList.toggle('on', !sfx.muted); };
$('muteBtn').onclick = () => { sfx.unlock(); sfx.setMuted(!sfx.muted); renderSound(); };
$('volSlider').value = String(Math.round(sfx.volume * 100));
$('volSlider').oninput = e => { sfx.unlock(); sfx.setVolume(Number(e.target.value) / 100); if (sfx.muted && Number(e.target.value) > 0) { sfx.setMuted(false); renderSound(); } };
$('volSlider').onchange = () => sfx.ui();
renderSound();
// every button gets a small tap sound (capture phase, so it also covers buttons built later)
document.addEventListener?.('click', e => { if (e.target?.closest?.('button')) { sfx.unlock(); sfx.ui(); } }, true);
fx.initFx($('game'));


settings = freshSettings();

// ---- Profile & settings (everything is saved on this phone and used in every match)
function renderWho() { $('whoAmI').textContent = sanitizeName($('nameInput').value); }
function renderProfile() {
  const n = sanitizeName($('nameInput').value);
  $('nameNote').textContent = isObscene(n) ? 'This name is not allowed. In matches you will appear as "Naughty Player #…".' : '';
  $('flagBtn').textContent = profile.flag ? 'On' : 'Off';
  $('flagBtn').classList.toggle('on', profile.flag);
  $('countryRow').hidden = !profile.flag;               // the input sits inline on the same row, only while the flag is on
  $('countryInput').value = profile.country || '';
  $('countryHint').textContent = flagEmoji(profile.country);
  renderWho();
}
$('nameInput').onchange=()=>{if(service.user)void service.updateName(myName()).then(()=>socialController?.refresh()).catch(()=>{});};
$('nameInput').oninput = () => { store.set('ff-name', sanitizeName($('nameInput').value)); renderProfile(); };
$('flagBtn').onclick = () => { profile.flag = !profile.flag; store.set('ff-flag', profile.flag ? '1' : '0'); renderProfile(); };
$('countryInput').oninput = e => {
  const c = countryFromText(e.target.value);      // the box keeps what was typed; only the matching code is saved
  profile.country = c; store.set('ff-country', c); $('countryHint').textContent = flagEmoji(c);
};
$('profileBtn').onclick = () => { customiseReturn='menu';editingMatch=false; if (!inGame) setGen({ sd: newSeed() }); buildStyleCard(); renderProfile(); show('profile'); };
$('profileBack').onclick = () => editingMatch?closeMatchCustomise():show('menu');
function openMatchCustomise(){
  if(inGame)return;
  customiseReturn=currentScreen;editingMatch=true;autoStarted=false;$('custOnly').hidden=false;
  if(me){ready[me]=false;send({t:'ready',ready:false});}
  if(currentScreen==='over'){$('overStyleSlot').hidden=false;$('overStyleSlot').append($('styleCard'));}
  buildStyleCard();layoutWear('profile');enterCust();renderLobby();
}
function closeMatchCustomise(){
  stopTryOn();leaveCust();editingMatch=false;
  if(currentScreen==='over')$('overStyleSlot').hidden=true;
  if(me&&matchKind==='computer')ready[me]=camReady;
  hookCamera();renderViewPreview(effectiveStyle().mode);renderLobby();
}
$('overCustomise').onclick=openMatchCustomise;
renderWho();
const service=new Service(API_URL);
function renderInviteBadges(invites) {
  menuInvites=invites;
  const active=invites.filter(invite=>invite.status==='pending');
  for(const id of ['friendsBadge','invitationBadge']){
    const badge=$(id);
    const count=active.length+(id==='friendsBadge'?pendingFriends:0);
    badge.hidden=!count;
    badge.textContent=count?'✉ '+count:'';
  }
  $('menuInvite').hidden=!invites.length;
  $('menuInviteReview').textContent=invites.length===1?'Join match':'Review invitations';
  const message=invites.length===1?`${invites[0].name} invited you to play.`:
    invites.length>1?`You have ${invites.length} match invitations.`:'';
  if($('menuInviteText').textContent!==message)$('menuInviteText').textContent=message;
}
let menuInvites=[],pendingFriends=0,joinPromptState=null;
const joinStatus=(message,error=false)=>{
  $('joinStatus').textContent=message;
  $('joinStatus').classList.toggle('err',error);
};
function closeJoinPanel(){
  joinPromptState=null;
  $('joinOverlay').hidden=true;
}
function showJoinPanel(target){
  if(link||searching)return;
  show('menu');
  joinPromptState=target;
  $('joinOverlay').hidden=false;
  $('joinTitle').textContent='Join private match';
  $('joinDetail').textContent=target.name?`${target.name} invited you to play.`:'Join the private room from your invitation.';
  $('joinConfirm').textContent='Join match';
  $('joinConfirm').disabled=!target.id&&!target.code&&!target.turn;
  $('joinDismiss').disabled=false;
  joinStatus('');
  $('joinConfirm').focus?.();
}
async function openMatchNotification(id){
  if(link||searching)return;
  const target={};showJoinPanel(target);
  joinStatus('Loading invitation…');
  try{
    const {invites}=await service.request('/invites');
    if(joinPromptState!==target)return;
    updateInviteBadges(invites);
    const invite=invites.find(item=>item.id===id);
    if(!invite){joinStatus('This invitation has expired or the host cancelled it.',true);return;}
    showJoinPanel({id,name:invite.name});
  }catch{if(joinPromptState===target)joinStatus('Could not load the invitation. Check your connection and try again.',true);}
}
$('joinDismiss').onclick=()=>{
  if(joinPromptState?.joining)resetAll();
  closeJoinPanel();
};
$('joinConfirm').onclick=async()=>{
  const target=joinPromptState;
  if(!target||target.joining)return;
  target.joining=true;
  $('joinConfirm').disabled=true;
  try{
    if(target.turn){await joinTurnCode(target.turn,()=>joinPromptState===target);return;}

    const room=target.id?await service.request('/invites/'+target.id,'PATCH',{accept:true}):target;
    if(joinPromptState!==target)return;
    const ok=await joinPrivate(room.code,(message,error)=>{
      if(joinPromptState===target)joinStatus(message,error);
    });
    if(ok&&room.match)adoptTrackedMatch(room.match);
  }catch(e){if(joinPromptState===target)joinStatus(e.message||'Could not join the invitation.',true);}
  finally{
    target.joining=false;
    if(joinPromptState===target){$('joinConfirm').disabled=false;$('joinConfirm').textContent='Retry';}
  }
};
let inviteRequest=null,inviteOwner=null,inviteRevision=0;
function updateInviteBadges(invites){
  inviteRevision++;
  inviteOwner=service.user?.id;
  renderInviteBadges(invites);
}
function refreshMenuInvites(){
  if(currentScreen!=='menu'||document.hidden||!accountsAvailable)return;
  const user=service.user?.id,session=service.token;
  if(inviteOwner!==user){inviteOwner=user;pendingFriends=0;renderInviteBadges([]);}
  if(!user||!session||inviteRequest===session)return;
  inviteRequest=session;
  const revision=inviteRevision;
  return Promise.all(['/invites','/friends'].map(path=>service.request(path,'GET',undefined,{token:session}))).then(([{invites},{friends}])=>{
    if(service.token===session&&service.user?.id===user&&revision===inviteRevision){
      pendingFriends=friends.filter(friend=>friend.status==='pending'&&friend.recipient===user).length;
      updateInviteBadges(invites);
    }
  }).catch(()=>{}).finally(()=>{if(inviteRequest===session)inviteRequest=null;});
}
const notifications=new InviteNotifications(service,{onInvite:(id,{opened,kind='friend-invite'}={})=>{
  if(kind==='match-turn'){
    if(opened&&!inGame&&!link)void openAsyncMatch(id);
    else if(currentScreen==='social'&&$('savedTurns').open)void refreshAsyncMatches();
    return;
  }
  if(opened&&['menu','social','profile','store','stats'].includes(currentScreen)){
    if(kind==='friend-invite')void openMatchNotification(id);
    else void openSocial(true,false,{id,kind});
    return;
  }
  if(kind==='friend-request') {if(currentScreen==='social')void social.refresh();return;}
  if(currentScreen==='social')void social.refresh();
  else if(currentScreen==='menu')void refreshMenuInvites();
  else if(inGame)showBanner('FRIEND INVITE','Open Friends after this match.',3500);
}});
let peerContactCard=null,myContactCard=null;
function syncIdentity(user){if(!user?.name)return;$('nameInput').value=user.name;store.set('ff-name',user.name);renderWho();}
function refreshMatchFriends(){const name=me&&matchKind!=='computer'?names[other(me)]:null;matchFriends.set(name?{name,...(matchKind==='random'?{match:serverMatchId}:{room:roomCodeRaw,card:peerContactCard})}:null);$('inviteFriendsBtn').hidden=matchKind!=='private'||me!=='host'||!!names.guest||!!pendingGuest;}
const matchFriends=new MatchFriends(service,{getName:()=>myName(),onChanged:()=>send({t:'friend-update'}),onResolved:result=>{
 if(matchKind==='private'&&serverMatchId&&friendOpponentId&&result.other!==friendOpponentId){const old=serverMatchId;serverMatchId=null;friendOpponentId=null;serverMatchUsed=false;void service.request('/matches/'+old+'/cancel','POST',{}).catch(()=>{});saveSession();}
}});
matchFriends.bind(['lobbyAddFriend','gameAddFriend','overAddFriend'].map($),['lobbyFriendMsg','gameFriendMsg','overFriendMsg'].map($));
async function sharePrivateContact(){
 if(matchKind!=='private'||!link||!names.host||!names.guest||!service.enabled)return;
 const room=link,code=roomCodeRaw,owner=service.user?.id;
 try{if(!myContactCard||myContactCard.room!==code||myContactCard.owner!==owner||Date.now()-myContactCard.at>6*3600000){const r=await service.request('/contacts/card','POST',{room:code});if(link!==room||roomCodeRaw!==code)return;myContactCard={room:code,owner,at:Date.now(),card:r.card};}if(link===room&&roomCodeRaw===code)send({t:'contact',card:myContactCard.card});}catch{ /* Match creation/counting remain independent of social availability. */ }
}
async function inviteFriend(target,reuse=false){
 if(reuse&&turnBasedDraft){
  await turnRoomWrites;
  const {match}=await service.request('/async-matches/redeem','POST',{code:roomCodeRaw,opponent:target});
  resetAll();
  await openAsyncMatch(match.id);
  return {match:match.id,target};
 }
 if(!reuse)await createLiveMatch();
 if(matchKind!=='private'||me!=='host'||!roomCodeRaw||names.guest||pendingGuest)throw new Error('Create an empty private room first');
 const room=link,code=roomCodeRaw;let mid,invitation;
 try{const tracked=await service.request('/matches','POST',{opponent:target,settings});mid=tracked.id;if(link!==room||roomCodeRaw!==code)throw new Error('Room changed; try again');invitation=await service.request('/invites','POST',{target,code,match:mid});if(link!==room||roomCodeRaw!==code)throw new Error('Room changed; try again');serverMatchId=mid;friendOpponentId=target;serverMatchUsed=false;saveSession();const result={id:invitation.id,target,match:mid};friendInvites.remember(result);$('lobbyMsg').textContent='Invitation sent. Approve your friend when they join.';return result;}catch(e){if(invitation)void service.request('/invites/'+invitation.id,'DELETE').catch(()=>{});if(mid)void service.request('/matches/'+mid+'/cancel','POST',{}).catch(()=>{});if(link===room)$('lobbyMsg').textContent=e.message||'Could not send invitation';throw e;}
}
const friendInvites=new FriendInvites(service,{getName:()=>myName(),getRoom:()=>matchKind==='private'&&me==='host'&&!names.guest&&!pendingGuest?{code:roomCodeRaw}:null,send:target=>inviteFriend(target,true),onCancel:sent=>{if(serverMatchId===sent.match){serverMatchId=null;friendOpponentId=null;serverMatchUsed=false;saveSession();}}});
const social=initSocial(service,{getName:()=>myName(),onIdentity:syncIdentity,onBack:()=>{cancelNativeSignIn();show('menu');},invite:target=>inviteFriend(target),onJoinInvite:invite=>showJoinPanel({id:invite.id,name:invite.name}),leaderboards:true,notifications,onInvites:updateInviteBadges,inviteAsync:target=>startAsyncMatch(target),onPendingFriends:count=>{pendingFriends=count;renderInviteBadges(menuInvites);}});socialController=social;
globalThis.addEventListener?.('online',()=>{void notifications.sync().catch(()=>{});});
const refreshInviteDevice=()=>{if(notifications.state().pendingDisable||notifications.enabled)void notifications.sync().catch(()=>{});};
globalThis.addEventListener?.('ff-native-ready',refreshInviteDevice,{once:true});
if(!notifications.native||typeof globalThis.FF_ANDROID_PUSH_CONFIGURED==='boolean')refreshInviteDevice();
const accountsAvailable=ACCOUNTS_ENABLED&&service.enabled;
$('menuSocial').hidden=$('profileAccountSlot').hidden=$('profileNotifySlot').hidden=!accountsAvailable;
const firstRun=$('firstRun');
let setupProfile=false;
async function offerInstallSetup(){
  if(!isNative()||currentScreen!=='menu'||joinPromptState||!globalThis.Capacitor?.registerPlugin)return;
  try{
    const {freshInstall}=await Capacitor.registerPlugin('InstallSetup').claim();
    if(freshInstall&&currentScreen==='menu'&&!joinPromptState&&!sharedRoom&&!sharedFriend&&!sharedTurn&&!notificationLink){
      firstRun.hidden=false;
      $('firstProfile').focus?.();
    }
  }catch{ /* onboarding is optional */ }
}
globalThis.addEventListener?.('ff-native-ready',offerInstallSetup,{once:true});
$('firstDismiss').onclick=()=>{firstRun.hidden=true;};
$('firstProfile').onclick=()=>{
  firstRun.hidden=true;
  setupProfile=true;
  $('profileTitle').textContent='SET UP';
  $('profileBack').hidden=true;
  $('setupDone').hidden=false;
  $('firstCamera').hidden=false;
  $('firstStatus').hidden=false;
  $('profileBtn').onclick();
  $('profileAppSettings').open=true;
  $('nameInput').focus?.();
};
function finishInstallSetup(){
  if(!setupProfile)return;
  setupProfile=false;
  $('profileTitle').textContent='PROFILE';
  $('profileBack').hidden=false;
  $('setupDone').hidden=true;
  $('firstCamera').hidden=true;
  $('firstStatus').hidden=true;
}
$('setupDone').onclick=()=>show('menu');
$('profileAppSettings').ontoggle=()=>{
  if(currentScreen==='profile'&&$('profileAppSettings').open&&accountsAvailable&&!service.token)void social.open({friends:false});
};
$('firstCamera').onclick=async()=>{
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
    stream.getTracks().forEach(track=>track.stop());
    $('firstStatus').textContent='Camera allowed.';
  }catch{$('firstStatus').textContent='Camera permission is unavailable. Check Android app settings.';}
};
const inviteTimer=setInterval(()=>void refreshMenuInvites(),12000);
inviteTimer.unref?.();
document.addEventListener?.('visibilitychange',()=>void refreshMenuInvites());
globalThis.addEventListener?.('online',()=>void refreshMenuInvites());
$('menuInviteReview').onclick=()=>menuInvites.length===1?showJoinPanel({id:menuInvites[0].id,name:menuInvites[0].name}):openSocial(true,true);
function openSocial(friends=true,revealInvites=false,pushFocus=null){
  if(pushFocus?.kind==='friend-request')$('friendsListSection').open=true;
  if(friends&&(revealInvites||!$('invitationBadge').hidden))$('invitationSection').open=true;
  show('social');
  $('socialTitle').textContent=friends?'Friends':'Account';
  $('friendsContent').hidden=!friends;
  $('socialAccountSlot').append($('accountOptions'));
  $('profileNotifySlot').append($('pushPreferences'));
  $('accountOptions').open=!friends;
  return social.open({friends,pushFocus}).then(()=>{if(friends&&$('savedTurns').open)void refreshAsyncMatches();});
}
$('friendsBtn').onclick=()=>openSocial();
$('accountOptions').ontoggle=()=>{
  if(currentScreen==='profile'&&$('accountOptions').open&&!service.token){
    void social.open({friends:false});
  }
};
globalThis.addEventListener?.('ff-app-url',async event=>{
  try {
    const raw=event.detail?.url;
    const parsed=new URL(raw),turn=cleanTurnCode(parsed.protocol==='fingerfight:'&&parsed.host==='join'?parsed.searchParams.get('turn'):
      parsed.origin===API_URL&&parsed.pathname==='/join'?new URLSearchParams(parsed.hash.slice(1)).get('turn'):null);
    if(turn){showJoinPanel({turn});return;}
    const joinLink=privateRoomFromURL(raw);
    if(joinLink){showJoinPanel({code:joinLink});return;}
    const friendCode=friendFromURL(raw);
    if(friendCode){await openSharedFriend(friendCode);return;}
    if(await completeNativeSignIn(service,raw)){
      syncIdentity(service.user);
      void notifications.sync().catch(()=>{});
      if(['profile','social'].includes(currentScreen)){
        $('accountOptions').open=true;
        void social.refresh();
      }else if(!inGame)void openSocial(false);
    }
  } catch(e){$('accountMsg').textContent=e.message||'Could not sign in';}
});
function privateRoomFromURL(raw){
  try{
    const url=new URL(raw),fragment=new URLSearchParams(url.hash.slice(1));
    const room=url.protocol==='fingerfight:'&&url.host==='join'?url.searchParams.get('room'):
      url.origin===API_URL&&url.pathname==='/join'?fragment.get('room'):null;
    return /^[A-HJ-NP-Z2-9]{16}$/.test(room||'')?room:null;
  }catch{return null;}
}
function friendFromURL(raw){
  try{
    const url=new URL(raw);
    const code=url.protocol==='fingerfight:'&&url.host==='join'?url.searchParams.get('friend'):
      new URLSearchParams(url.hash.slice(1)).get('friend');
    return /^[A-Z0-9_-]{12}$/.test(code||'')?code:null;
  }catch{return null;}
}
async function openSharedFriend(code){
  if(inGame)return;
  await openSocial();
  $('friendCode').value=code;
  $('friendCode').closest('details').open=true;
  $('friendCode').focus?.();
}
const sharedFriend=friendFromURL(location.href);
const notificationLink=/^#(invite|friend-request|match-turn)=([a-f0-9-]{36})$/.exec(location.hash);
if(location.hash==='#account'||notificationLink||sharedRoom||sharedFriend||sharedTurn){
  history.replaceState(null,'',location.pathname+location.search);
  setTimeout(()=>{
    if(sharedTurn&&cleanTurnCode(sharedTurn)){showJoinPanel({turn:sharedTurn});return;}
    if(sharedFriend){void openSharedFriend(sharedFriend);return;}
    if(sharedRoom){const code=cleanCode(sharedRoom);if(code.length===CODE_LEN)showJoinPanel({code});return;}
    if(!notificationLink){void openSocial(false);return;}
    if(notificationLink[1]==='match-turn'){void openAsyncMatch(notificationLink[2]);return;}
    if(notificationLink[1]==='invite')void openMatchNotification(notificationLink[2]);
    else void openSocial(true,false,{id:notificationLink[2],kind:'friend-request'});
  },0);
}

let asyncSelection=null, asyncBusy=false;
const asyncButton=(label,action)=>{
  const button=el('button','btn small',label);
  button.type='button';button.onclick=action;return button;
};
$('savedTurns').ontoggle=()=>{if($('savedTurns').open)void refreshAsyncMatches();};
$('asyncMatchBack').onclick=()=>{asyncSelection=null;$('savedTurns').open=true;void openSocial().then(refreshAsyncMatches);};
$('asyncRefresh').onclick=()=>asyncSelection&&openAsyncMatch(asyncSelection);
async function refreshAsyncMatches(){
  const list=$('asyncMatchList');
  if(!service.token){list.replaceChildren();return;}
  const session=service.token;
  try{
    const {matches}=await service.request('/async-matches');
    if(service.token!==session)return;
    list.replaceChildren();
    for(const match of matches){
      const status=match.yourTurn?'Your turn':match.state==='pending'?'Invitation sent':
        match.state==='active'?'Waiting':match.state==='done'?'Finished':match.state==='expired'?'Expired':'Closed';
      list.append(asyncButton(match.opponent+' · '+status,()=>openAsyncMatch(match.id)));
    }
  }catch{if(service.token===session)list.replaceChildren(el('p','hint','Could not load turn-based matches.'));}
}
async function startAsyncMatch(opponent,matchSettings=freshSettings()){
  if(asyncBusy)return;
  asyncBusy=true;
  try{
    const {match}=await service.request('/async-matches','POST',{opponent,settings:matchSettings});
    if(privateDraft)resetAll();
    await openAsyncMatch(match.id);
  }finally{asyncBusy=false;}
}
async function openAsyncMatch(id){
  if(inGame||link||!service.token)return;
  asyncSelection=id;
  const card=$('asyncMatchCard'),status=$('asyncStatus');
  if(currentScreen!=='asyncMatch'){card.replaceChildren();show('asyncMatch');}
  status.textContent='Loading…';
  try{
    const {match}=await service.request('/async-matches/'+id);
    if(asyncSelection!==id||currentScreen!=='asyncMatch')return;
    status.textContent='';
    renderAsyncMatch(match);
  }catch(error){if(asyncSelection===id)status.textContent=error.message||'Could not open match.';}
}
function renderAsyncMatch(match){
  const card=$('asyncMatchCard');
  const title=el('h3','card-h',match.opponent);
  const active=['active','pending'].includes(match.state);
  const note=match.state==='done'?(match.won?'You won!':'You lost.'):
    match.state==='expired'?'The seven-day turn deadline passed.':
    !active?'Match closed.':!match.yourTurn?'Waiting for '+match.opponent+'.':
    match.phase==='invite'?'Accept the invitation to play.':
    match.phase==='point'?'Choose how many fingers to show.':'Guess how many fingers your opponent chose.';
  card.replaceChildren(title,el('p','',note));
  if(match.state!=='pending')card.append(el('p','hint','Round '+match.round+' · Your health '+match.health[0]+' · Opponent health '+match.health[1]));
  if(match.lastRound)card.append(el('p','hint','Last round · Shown '+match.lastRound.answer+' · Guess '+match.lastRound.guess));
  if(active)card.append(el('p','hint','Deadline '+new Date(match.deadline*1000).toLocaleString()));
  if(!match.yourTurn)return;
  const submit=async action=>{
    if(asyncBusy)return;
    asyncBusy=true;
    try{
      const result=await service.request('/async-matches/'+match.id,'POST',{revision:match.revision,...action});
      if(asyncSelection===match.id&&currentScreen==='asyncMatch'){ $('asyncStatus').textContent='';renderAsyncMatch(result.match); }
    }catch(error){$('asyncStatus').textContent=error.message||'Could not save your turn. Use Refresh before retrying.';}
    finally{asyncBusy=false;}
  };
  const choices=el('div','row wrap');
  if(match.phase==='invite')choices.append(asyncButton('Accept',()=>submit({accept:true})),asyncButton('Decline',()=>submit({accept:false})));
  else for(let value=match.min;value<=match.max;value++)choices.append(asyncButton(String(value),()=>submit({value})));
  card.append(choices);
}

let menuMessageTimer;
function menuMsg(text, err = false) {
  clearTimeout(menuMessageTimer);
  $('menuMsg').textContent = text;
  if(text&&(err||!text.endsWith('…'))){
    menuMessageTimer=setTimeout(()=>menuMsg(''),err?12000:5500);
    menuMessageTimer?.unref?.();
  }
  $('menuMsg').classList.toggle('err', err);
  if(err&&currentScreen==='menu'&&!joinPromptState)$('menuMsg').scrollIntoView?.({block:'nearest'});
}

function myName() {
  store.set('ff-name', sanitizeName($('nameInput').value));
  return cleanName($('nameInput').value, NAME_MAX);      // what others see: cleaned, or "Naughty Player #123" if obscene
}

const sleep = ms => new Promise(r => setTimeout(r, ms));
/** Resolves true as soon as cond() is true, or false after ms. */
async function waitFor(cond, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (cond()) return true; await sleep(150); }
  return cond();
}

function makeLink(quiet = false, iceServers = null, forceRelay=false) {
  return new Link({
    onOpen: onLinkOpen,
    onMessage: onMessage,
    onClose: reason => onLinkClosed(reason),
    canResume: () => !searching && !!names.host && !!names.guest,
    keepRoom: () => me === 'host' && (matchKind === 'private' || (matchKind === 'random' && !names.guest)),   // a private room outlives its guest; a waiting random host survives an aborted probe
    canReplaceSeat: () => me === 'host' && matchKind === 'private' && !inGame,       // nothing to protect between fights
    onSeatReplaced: () => { names.guest = ''; ready.guest = false; pendingGuest = null; guestToken = null; netBadge(''); },
    onSeatFreed: reason => hostSeatFreed(reason),
    onReconnecting: () => {
      netBadge(me === 'host' ? (names.guest || 'Your opponent') + ' disconnected. Waiting…' : 'Connection lost. Reconnecting…');
      if(inGame&&!game?.over){
        token++;
        if(round&&!round.resolved){round.phase='reconnecting';round.cameraPrep=null;}
        releaseCamera();
      }
    },
    onReconnected: () => onReconnected(),
    onStatus: t => { if (!quiet) menuMsg(t); },
  }, { relay: forceRelay || matchKind === 'random' && hideIp, iceServers, reconnectMs:matchKind==='private'?300000:60000 });
}

/** Private rooms use the same server-issued relay fallback as the random queue. */
async function preparePrivateRelay(){
  if(!service.enabled)return null;
  await service.ensurePlayer(myName());
  return service.prepareRelay();
}
function refreshPrivateRelay(room){
  clearInterval(privateRelayTimer);
  if(!service.enabled||!room?.iceServers)return;
  const timer=setInterval(async()=>{
    if(link!==room||room.closed||matchKind!=='private'){clearInterval(timer);return;}
    try{const servers=await service.prepareRelay();if(link===room&&!room.closed)room.setRelayServers(servers);}
    catch(e){if(link===room&&service.relayUntil<=Date.now())showBanner('ONLINE RELAY UNAVAILABLE','Finish this match and try again.',4000);}
  },30000);privateRelayTimer=timer;timer.unref?.();
}

/** Tears down a link. With [only], a stale search attempt closes just its own link and never touches a newer one. */
function cleanupLink(only) {
  if (only && link !== only) { only.closed = true; try { only.close(); } catch { /* ignore */ } return; }
  if (link) { link.closed = true; try { link.close(); } catch { /* ignore */ } }
  link = null; me = null; names = { host: '', guest: '' }; flags = { host: '', guest: '' };
  clearTimeout(helloTimer);
}

$('computerBtn').onclick=async()=>{
  cancelNativeSignIn();
  sfx.unlock();resetAll();clearSession();matchKind='computer';me='host';names={host:myName(),guest:'Computer'};settings=freshSettings();
  await loadCatalog();
  if(matchKind!=='computer')return;
  computer=new Computer({skins:()=>skinIds()});
  link={open:true,send(){},close(){this.open=false;}};ready.guest=true;enterLobby();
};

// ---- private match: a long unique code to share
let createModeRequest=0, privateDraft=false, turnBasedDraft=false;
function closeUnstartedRoom(room=link){
  if(!room)return;
  if(link===room)link=null;
  room.closed=true;
  room.close();
}
$('createBtn').onclick=()=>{
  resetAll();
  matchKind='private';
  me='host';
  names.host=myName();
  privateDraft=true;
  turnBasedDraft=false;
  $('settingsCard').open=false;
  enterLobby(false);
  return createLiveMatch(true);
};
$('turnDuration').onclick=()=>{
  if(!privateDraft||!accountsAvailable||pendingGuest||names.guest||serverMatchId||asyncBusy)return;
  turnBasedDraft=!turnBasedDraft;
  createModeRequest++;
  $('createPrivateStatus').textContent='';
  if(turnBasedDraft){
    closeUnstartedRoom();
    clearInterval(privateRelayTimer);privateRelayTimer=null;
    roomCodeRaw='';
    clearSession();
    releaseCamera();
    cam=null;camPreparation=null;camBusy=false;camAutoFailed=false;camReady=false;readyRequest=null;
    ready={host:false,guest:false};
  }else roomCodeRaw='';
  renderStyle();
  renderLobby();
  return turnBasedDraft?createTurnRoom():createLiveMatch(true);
};
let turnRoomWrites=Promise.resolve();
async function createTurnRoom(){
  const request=++createModeRequest,status=$('createPrivateStatus'),code='T'+newCode();
  const current=()=>request===createModeRequest&&turnBasedDraft&&currentScreen==='lobby';
  status.textContent='';
  try{
    await service.ensurePlayer(myName());
    if(!current())return;
    const sentSettings=settings;
    await service.request('/async-matches/room','POST',{code,settings:sentSettings});
    if(!current())return;
    roomCodeRaw=code;
    $('roomCode').textContent=formatCode(code);
    if(settings!==sentSettings)saveTurnRoomSettings();
    status.textContent='';
    renderLobby();
  }catch(error){if(current())status.textContent=error.message||'Could not create the room.';}
}
function saveTurnRoomSettings(){
  if(!turnBasedDraft||!roomCodeRaw)return;
  const code=roomCodeRaw,snapshot=settings;
  turnRoomWrites=turnRoomWrites.catch(()=>{}).then(()=>service.request('/async-matches/room','POST',{code,settings:snapshot}));
  turnRoomWrites.catch(error=>{
    if(roomCodeRaw===code)$('createPrivateStatus').textContent=error.message||'Could not save match settings.';
  });
}
async function joinTurnCode(code,current=()=>true){
  try{
    await service.ensurePlayer(myName());
    if(!current())return;
    const {match}=await service.request('/async-matches/redeem','POST',{code});
    if(!current())return;
    closeJoinPanel();
    await openAsyncMatch(match.id);
  }catch(error){if(current())joinStatus(error.message||'Could not join this match.',true);}
}
async function createLiveMatch(fromDraft=false){
  cancelNativeSignIn();
  sfx.unlock();
  if(!fromDraft){
    resetAll();
    matchKind='private';
    me='host';
    names.host=myName();
  }
  const request=++createModeRequest, attempt=token;
  const current=()=>attempt===token&&request===createModeRequest&&(!fromDraft||privateDraft&&!turnBasedDraft);
  const status=$('createPrivateStatus');
  if(fromDraft){status.textContent='';renderLobby();}
  const fail=message=>{
    if(!current())return;
    if(fromDraft){status.textContent=message;renderLobby();}
    else {resetAll();menuMsg(message,true);}
  };
  let servers;
  try{servers=await preparePrivateRelay();}
  catch(error){fail(error.message||'Could not prepare multiplayer.');return;}
  if(!current())return;
  for(let i=0;i<6;i++){
    const code=newCode(), room=makeLink(fromDraft,servers);
    link=room;
    try{await room.host(privateId(code));}
    catch(error){
      closeUnstartedRoom(room);
      if(!current())return;
      if(error.message==='taken')continue;
      fail('Could not create a match ('+error.message+'). Check your internet connection.');
      return;
    }
    if(!current()){closeUnstartedRoom(room);return;}
    roomCodeRaw=code;
    $('roomCode').textContent=formatCode(code);
    refreshPrivateRelay(room);
    saveSession();
    status.textContent='';
    if(fromDraft){renderLobby();if(!camReady&&!camBusy&&!camAutoFailed)void enableCamera();}
    else enterLobby();
    return;
  }
  fail('Could not create a match. Try again.');

}

$('joinBtn').onclick=()=>{
  const raw=$('codeInput').value,turn=cleanTurnCode(raw);
  if(turn){showJoinPanel({turn});return;}
  return joinPrivate(raw);
};
async function joinPrivate(rawCode,status=menuMsg) {
  cancelNativeSignIn();
  sfx.unlock();
  const code = cleanCode(rawCode);
  if (code.length !== CODE_LEN) { status('A match code has ' + CODE_LEN + ' letters and digits. Paste the whole code.', true); return; }
  resetAll();
  matchKind = 'private';
  me = 'guest';
  names.guest = myName();

  const attempt=token;let servers;
  try{servers=await preparePrivateRelay();}catch(e){if(attempt!==token)return;status(e.message||'Could not prepare multiplayer.',true);resetAll();return;}
  if(attempt!==token)return;
  link = makeLink(false,servers);
  try {
    link.setToken(newToken());
    try{await link.join(privateId(code));}
    catch(e){
      if(attempt!==token||!servers?.length||!['timeout','webrtc'].includes(e.message))throw e;
      link.close();
      status('Connection timed out. Trying the relay…');
      link=makeLink(true,servers,true);
      link.setToken(newToken());
      await link.join(privateId(code),12000);
    }
  } catch (e) {
    if(attempt!==token)return;
    const why = {
      'no-room': 'There is no match with that code (or the host already left).',
      timeout: 'Could not connect to the room' + (servers?.length?' after trying the relay.':'.') + ' Ask the host to keep it open, then retry.',
      network: 'Could not reach the matchmaking server (0.peerjs.com). Check this device\'s internet, VPN or ad-blocker.',
      'server-error': 'The matchmaking server did not answer. Try again in a minute.',
      'socket-error': 'Could not reach the matchmaking server. Check internet, VPN or ad-blocker.',
      'socket-closed': 'The matchmaking connection was closed. Try again.',
      webrtc: 'This browser could not set up the peer link (WebRTC).',
      'browser-incompatible': 'This browser does not support the peer link (WebRTC).',
    }[e.message];
    status(why || 'Could not connect (' + e.message + ').', true);
    resetAll();
    return;
  }
  if(attempt!==token)return;
  roomCodeRaw = code;
  refreshPrivateRelay(link);enterLobby();
  return true;
}

// ---- random opponent: strangers meet in a few well-known slots, with no server of ours.
// Look in each slot for someone waiting; if nobody is, claim the first free slot and wait there.
function setSearching(on) {
  searching = on;
  $('randomBtn').hidden = on;
  $('cancelBtn').hidden = !on;
  $('createBtn').disabled = on;
  $('joinBtn').disabled = on;
}

$('cancelBtn').onclick = () => { resetAll(); menuMsg('Search cancelled.'); };

/** Look at every slot at once and join the player who has waited longest (see Link.joinAny). */
async function tryJoinRandom(name, active) {
  me = 'guest'; names = { host: '', guest: name };
  const l = makeLink(true); link = l;
  let mine;
  const matched = new Promise(res => { mine = res; matchWaiter = res; });
  const done = () => { if (matchWaiter === mine) matchWaiter = null; };
  try { await l.joinAny(Array.from({ length: RANDOM_SLOTS }, (_, i) => randomId(i)), 9000); } catch { done(); cleanupLink(l); return false; }
  const ok = await Promise.race([matched, sleep(3500).then(() => false)]);   // a host answers 'welcome' straight away
  done();
  if (!ok || !active()) { cleanupLink(l); return false; }
  return true;
}

async function tryHostRandom(i, name, active, since) {
  me = 'host'; names = { host: name, guest: '' };
  let mine;
  const matched = new Promise(res => { mine = res; hostWaiter = res; });    // set up BEFORE opening, so an early guest isn't missed
  const done = () => { if (hostWaiter === mine) hostWaiter = null; };
  const l = makeLink(true); link = l;
  l.queueSince = since;                         // joiners see how long this player has been waiting overall
  try { await l.host(randomId(i)); } catch (e) { done(); cleanupLink(l); return e.message === 'taken' ? 'taken' : 'error'; }
  menuMsg('Waiting for an opponent…');
  const r = await Promise.race([matched, waitFor(() => !active(), 7000 + Math.random() * 6000).then(() => 'timeout')]);
  done();
  if (r === true && active()) return 'matched';
  cleanupLink(l);
  return 'timeout';
}

/** Server pairing is shared by native and website clients; the PeerJS link still carries game messages. */
async function findQueuedOpponent() {
  resetAll();matchKind='random';const id=++searchId;setSearching(true);
  const active=()=>searching&&id===searchId;
  const finder=new Matchmaker(service);queueSearch=finder;
  let paired;
  menuMsg('Preparing multiplayer…');
  try {
    await queueCleanup;if(!active())return;
    await finder.start(myName(),{
      openPeer:async (peer,iceServers)=>{if(!active())throw new Error('Search cancelled');link=makeLink(true,iceServers);await link.host(peer);if(!active())throw new Error('Search cancelled');},
      onPair:pair=>{
        if(!active())throw new Error('Search cancelled');me=pair.role;serverMatchId=pair.id;names={host:'',guest:''};names[me]=myName();settings=normalizeSettings(pair.settings);
        link.expectPair(pair);if(me==='guest')link.setToken(newToken());
        paired=new Promise(resolve=>{if(me==='host')hostWaiter=resolve;else matchWaiter=resolve;});
      },
      connect:async pair=>{
        if(!active())throw new Error('Search cancelled');
        if(pair.role==='guest')await link.dialRegistered(pair.hostPeer);
        const ok=await Promise.race([paired,sleep(16000).then(()=>false)]);
        if(!ok)throw new Error('Could not connect to your opponent. Please try again.');
      },
      onRelay:servers=>{if(queueSearch===finder&&link)link.setRelayServers(servers);},
      onStatus:t=>{if(queueSearch===finder){if(searching)menuMsg(t);else netBadge(t);}},
    });
    if(!active())return;
    hostWaiter=null;matchWaiter=null;setSearching(false);enterLobby();
  } catch(e) {
    if(id!==searchId)return;
    resetAll();menuMsg(e.message||'Multiplayer could not connect. Please try again.',true);
  }
}

$('randomBtn').onclick = async () => {
  cancelNativeSignIn();
  sfx.unlock();
  if(service.enabled)return findQueuedOpponent();
  if (hideIp && !hasRelay()) {      // relay-only needs a TURN relay (see ice.js); without one a random match could never connect
    menuMsg('Random matches always hide your IP behind a relay server, and none is set up. Invite a friend with a private match instead.', true);
    return;
  }
  resetAll();
  matchKind = 'random';
  const id = ++searchId;
  setSearching(true);
  const active = () => searching && id === searchId;
  const myRandom = myName();                       // random opponents see the profile name too (filtered; clashes are numbered by the host)
  const started = Date.now(), deadline = started + 120_000;
  menuMsg('Looking for an opponent…');
  let matched = false;
  while (!matched && active() && Date.now() < deadline) {
    if (active()) matched = await tryJoinRandom(myRandom, active);
    for (let i = 0; i < RANDOM_SLOTS && active() && !matched; i++) {
      const r = await tryHostRandom(i, myRandom, active, started);
      if (r === 'matched') matched = true;
      else if (r !== 'taken') break;               // timed out or failed: go back to looking
    }
    if (!matched && active()) await sleep(150 + Math.random() * 450);      // jitter so two searchers don't move in lockstep
  }
  if (id !== searchId) return;                     // cancelled
  setSearching(false);
  if (matched) { enterLobby(); return; }
  cleanupLink(); matchKind = null;
  menuMsg('No opponent found right now. Try again in a minute.' + (hideIp ? ' (If this keeps happening, the relay may be blocked on this network.)' : ''), true);
};

// ---------------------------------------------------------------------------------------------
// Network
// ---------------------------------------------------------------------------------------------
const allowPhotos = () => matchKind === 'private' || matchKind === 'computer';          // random opponents never send, and are never shown, photos
const pictureOf = m => ({ ...genWire(m.skin,m),cb:m.cb, photo: m.photo, view: m.view, skin: matchKind==='random'&&!usableRandomHand(m.skin)?'cartoon':m.skin, lay: m.lay, bc: m.bc, sk: m.sk, ss: m.ss, bk: m.bk, cos: m.cos, hands: m.hands, lm: m.lm, ar: m.ar, dz:m.dz, nv:m.nv, pd:m.pd, nf:m.nf });

function onLinkOpen() {
  if (me === 'guest') send({ t: 'hello', v: PROTOCOL, kind: matchKind, skipIdle:true, name: names.guest, flag: myFlag(), ...(Object.keys(fighterLook).length?{fighter:fighterLook}:{}), token: link?.token || undefined, pair: link?.pairProof?.() });
  if (me === 'host') {                                     // a connection that never says hello must not hog the room
    clearTimeout(helloTimer);
    helloTimer = setTimeout(() => { if (me === 'host' && !names.guest && !pendingGuest) link?.dropGuest(); }, 8000);
  }
}

function onLinkClosed(reason) {
  if (!me || searching) return;
  if (game?.over) {                                  // the fight is decided: the other phone closing now is normal, keep the result screen
    opponentGone = true;
    $('againBtn').disabled = me !== 'host' || matchKind !== 'private';
    $('settingsBtn').disabled = me !== 'host' || matchKind !== 'private';
    if (matchKind === 'private') $('overMsg').textContent = 'Your opponent has left.';
    return;
  }
  const wasPlaying = inGame && game && !game.over;
  if(wasPlaying&&continueAfterDrop(reason))return;
  const randomFight = wasPlaying && matchKind === 'random';
  const iDropped = reason !== 'left' && globalThis.navigator?.onLine === false;
  if(matchKind==='private'&&reason!=='left')saveSession();else clearSession();
  if (randomFight && !iDropped) { forfeitWin(); return; }       // a stranger who drops or quits the fight loses it
  resetAll();
  show('menu');
  menuMsg(reason==='round-timeout'?'The other player did not answer before the round deadline. Match ended.':randomFight ? 'You lost the match: your connection dropped.'
    : wasPlaying ? 'Your opponent left the fight.' : 'The connection closed (' + reason + ').', true);
}

function saveLiveCheckpoint(){
  if(matchKind!=='private'||!settings.continueByTurn||!skipPrivateIdle||!MATCH_ID.test(serverMatchId||''))return;
  const id=serverMatchId, currentSettings=settings, rounds=Array.from(scoreRounds,pair=>pair&&[...pair]);
  if(rounds.length>500||rounds.some(pair=>!pair))return;
  const run=()=>service.request('/async-matches/'+id+'/checkpoint','POST',{settings:currentSettings,rounds});
  const pending=(liveCheckpoint?.id===id?liveCheckpoint.pending:Promise.resolve()).catch(()=>{}).then(run);
  liveCheckpoint={id,pending};
  pending.catch(()=>{});
}
let continuingRoom=null;
async function recoverContinuation(){
  if(currentScreen!=='menu'||!service?.token||continuingRoom)return;
  const id=store.get('ff-turn-continuation:'+service.user?.id);
  if(!MATCH_ID.test(id||''))return;
  continuingRoom=id;
  const key='ff-turn-continuation:'+service.user.id;
  try{
    await service.request('/async-matches/'+id+'/continue','POST',{});
    localStorage.removeItem(key);
    if(currentScreen==='menu'&&!link)await openAsyncMatch(id);
  }catch(error){
    if([400,401,403,404,409].includes(error.status))localStorage.removeItem(key);
    if(currentScreen==='menu')menuMsg(error.message||'Could not continue the match yet.',true);
  }finally{continuingRoom=null;}
}
function continueAfterDrop(reason){
  if(!['timeout','round-timeout'].includes(reason)||matchKind!=='private'||!settings.continueByTurn||!skipPrivateIdle||
    !service.user?.id||!MATCH_ID.test(serverMatchId||''))return false;
  const id=serverMatchId,owner=service.user.id;
  const pending=liveCheckpoint?.id===id?liveCheckpoint.pending.catch(()=>{}):Promise.resolve();
  clearSession();resetAll();show('menu');
  menuMsg('Saving the match for turn-based play…');
  store.set('ff-turn-continuation:'+owner,id);
  void pending.then(recoverContinuation);
  return true;
}
globalThis.addEventListener?.('online',()=>void recoverContinuation());

/** Random match: the other player is gone mid-fight. I win; the connection is finished, nothing more is accepted. */
function forfeitWin() {
  endOfMatch(true);
  token++;
  releaseCamera();
  round = null;
  inGame = false;
  game.over = true; game.winner = me;
  try { link?.close(); } catch { /* ignore */ }
  link = null;
  renderCollage();
  $('overTitle').textContent = 'YOU WIN!';
  $('overText').textContent = names[other(me)] + ' disconnected, so you win by forfeit.';
  $('againBtn').hidden = true;
  $('overMsg').textContent = 'Random matches end here. Find another opponent from the menu.';
  show('over');
  sfx.win();
}

// ---- reconnecting and rejoining (private matches only)
const SESSION_KEY = 'ff-session';
const SESSION_MAX_AGE = 5 * 60 * 1000;     // long enough to reload the page or switch apps, short enough to never be stale
function saveSession() {
  if (matchKind !== 'private' || !roomCodeRaw || turnBasedDraft || !me || (me === 'guest' && !link?.token)) return;
  store.set(SESSION_KEY, JSON.stringify({ role: me, code: roomCodeRaw, token: link?.token || null, names,serverMatchId,friendOpponentId,serverMatchUsed,skipPrivateIdle,settings,t: Date.now() }));
}
function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } updateRejoin(); }
function loadSession() {
  try {
    const x = JSON.parse(store.get(SESSION_KEY) || 'null');
    if (!x || (x.role !== 'host' && x.role !== 'guest') || x.code?.length !== CODE_LEN || (x.token ? !validToken(x.token) : x.role !== 'host') || Date.now() - x.t > SESSION_MAX_AGE) return null;
    return { role: x.role, code: cleanCode(x.code), token: x.token || null, names: { host: sanitizeName(x.names?.host, 20), guest: sanitizeName(x.names?.guest, 20) },serverMatchId:MATCH_ID.test(x.serverMatchId||'')?x.serverMatchId:null,friendOpponentId:MATCH_ID.test(x.friendOpponentId||'')?x.friendOpponentId:null,serverMatchUsed:!!x.serverMatchUsed,skipPrivateIdle:x.skipPrivateIdle===true,settings:x.settings?normalizeSettings(x.settings):null };
  } catch { return null; }
}
function updateRejoin() {
  const x = loadSession();
  $('rejoinBtn').hidden = !x;
  if (x) $('rejoinBtn').textContent = 'Rejoin your last match (' + (x.role === 'host' ? x.names.guest || 'friend' : x.names.host || 'host') + ')';
}

function netBadge(text) {
  $('netBadge').textContent = text;
  $('netBadge').hidden = !text;
}

/** Private room, host side: the guest left or vanished. The room stays open with a free seat instead of being thrown away. */
function hostSeatFreed(reason) {
  peerContactCard=null;matchFriends.clear();
  if (me !== 'host' || matchKind !== 'private' || !link) return;
  if(inGame&&!game?.over&&continueAfterDrop(reason))return;
  const who = names.guest || 'Your opponent';
  names.guest = ''; ready = { host: false, guest: false }; pendingGuest = null; guestToken = null; netBadge('');
  opponentFighter={};pendingFighter={};skipPrivateIdle=false;
  const why = reason === 'left' ? who + ' left.' : who + ' disconnected.';
  if (game?.over) {                                  // keep the result screen; the host chooses when to reopen the room
    opponentGone = true;
    $('againBtn').disabled = false; $('againBtn').textContent = 'Open the room again';
    $('overMsg').textContent = why + ' Your room is still open.';
    return;
  }
  backToLobby(why + ' Your room is still open: the same code works for a new or returning player.');
}

function backToLobby(msg, keepGuest = false, keepReady = false) {
  token++;
  releaseCamera();
  editingMatch=false;customiseReturn='menu';
  round = null; inGame = false; game = null; autoStarted = false; opponentGone = false;
  fightLog = [];scoreRounds=[]; streak = { side: null, n: 0 };
  idle = newIdle();
  if (!keepGuest) { names.guest = ''; pendingGuest = null; guestToken = null; }
  if (!keepReady || matchKind!=='computer') ready = { host: matchKind==='computer'&&camReady, guest:matchKind==='computer' };      // keepReady: both cameras are already enabled, so nobody could ready up again
  fx.clearFx(); $('banner').replaceChildren(); netBadge('');
  setScene();
  show('lobby');
  renderLobby();
  $('lobbyMsg').textContent = msg || '';
  saveSession();
}

function onReconnected() {
  netBadge('');
  showBanner('RECONNECTED', '', 1200);
  send({ t: 'ready', ready: ready[me] });
  if (me !== 'host') return;
  send({ t: 'settings', settings });
  if (!inGame && !game) send({ t: 'abort' });                 // we just reloaded: a fight the guest still shows is gone
  if (inGame && game && !game.over) {
    // an unresolved round is replayed from scratch: nobody loses a hit because of a dropped connection
    if (!round?.resolved) game.round = Math.max(0, (round?.n || game.round) - 1);
    token++;
    round = null; releaseCamera();
    send({ t: 'sync', health: game.health, round: game.round,scoreRounds });
    later(1500, nextRound);
  } else if (inGame && game?.over) {
    send({ t: 'sync', health: game.health, round: game.round, over: true, winner: game.winner,scoreRounds });
  }
}

function applySync(m) {
  const max = settings.hits;
  const hp = v => (Number.isInteger(v) && v >= 0 && v <= max ? v : null);
  const h = hp(m.health?.host), g = hp(m.health?.guest);
  if (h === null || g === null || !Number.isInteger(m.round) || m.round < 0 || m.round > 999) return;
  scoreRounds=mergeScoreRounds(scoreRounds,m.scoreRounds,settings,m.round);
  game.health = { host: h, guest: g };
  game.round = m.round;
  renderHp('host'); renderHp('guest');
  if (m.over && (m.winner === 'host' || m.winner === 'guest') && !game.over) {
    game.over = true; game.winner = m.winner;
    token++; knockout();
    return;
  }
  if (!m.over) { token++; round = null; releaseCamera(); }
}

let rejoinInFlight=false;
$('rejoinBtn').onclick=async()=>{
  if(rejoinInFlight)return;
  rejoinInFlight=true;
  $('rejoinBtn').disabled=true;
  try{await rejoinPrivateRoom();}
  finally{rejoinInFlight=false;$('rejoinBtn').disabled=false;}
};
async function rejoinPrivateRoom(){
  cancelNativeSignIn();
  sfx.unlock();
  const x = loadSession();
  if (!x) { updateRejoin(); return; }
  resetAll();
  matchKind = 'private'; me = x.role; names = { ...x.names }; roomCodeRaw = x.code;serverMatchId=x.serverMatchId;friendOpponentId=x.friendOpponentId;serverMatchUsed=x.serverMatchUsed;skipPrivateIdle=x.skipPrivateIdle;if(x.settings)settings=x.settings;
  menuMsg('Rejoining…');
  const attempt=token;let servers;
  try{servers=await preparePrivateRelay();}catch(e){if(attempt!==token)return;menuMsg(e.message||'Could not prepare multiplayer.',true);resetAll();return;}
  if(attempt!==token)return;
  link = makeLink(false,servers);
  try {
    if (x.role === 'guest') await link.join(privateId(x.code), 20000, x.token);
    else { link.setToken(x.token); await link.rehost(privateId(x.code)); if (x.names.guest && x.token) link.expectResume(); else names.guest = ''; }
  } catch (e) {
    if(attempt!==token)return;
    menuMsg(x.role === 'guest' ? 'Could not rejoin. The match may be over.' : 'Could not reopen the match (' + e.message + '). Try again in a minute.', true);
    resetAll();updateRejoin();
    return;
  }
  if(attempt!==token)return;
  $('roomCode').textContent = formatCode(x.code);
  refreshPrivateRelay(link);enterLobby();
  if (x.role === 'guest') { void sharePrivateContact(); send({ t: 'rejoined' }); send({t:'fighter-look',fighter:fighterLook}); send({ t: 'ready', ready: ready.guest }); }
  else menuMsg('');
  saveSession();
}

/** A player's name with their flag, if they chose to show one. */
function labelOf(side) { return (flags[side] ? flagEmoji(flags[side]) + ' ' : '') + (names[side] || ''); }

function acceptGuest(name) {
  pendingGuest = null;
  name = uniqueName(name, [names.host]);                 // two players called "Pano": the second becomes "Pano (2)"
  names.guest = name;
  flags.guest = countryCode(pendingFlag);
  opponentFighter=pendingFighter;
  link?.setToken(guestToken);
  saveSession();
  send({ t: 'welcome', v: PROTOCOL, kind: matchKind, skipIdle:skipPrivateIdle, name: names.host, yourName: name, flag: myFlag(), ...(Object.keys(fighterLook).length?{fighter:fighterLook}:{}), settings, ready: ready.host, pair: link?.pairProof?.() });
  hostWaiter?.(true);
  void sharePrivateContact();refreshMatchFriends();
  renderLobby();
}

$('acceptBtn').onclick = () => { if (me === 'host' && pendingGuest) acceptGuest(pendingGuest); };
$('rejectBtn').onclick = () => {
  if (me !== 'host' || !pendingGuest) return;
  send({ t: 'rejected' });
  pendingGuest = null;
  link?.dropGuest();
  renderLobby();
};

function onMessage(m) {
  switch (m.t) {
    case 'fighter-look':
      if(me&&names.host&&names.guest&&!inGame)opponentFighter=cleanFighterLook(m.fighter);
      break;
    case 'contact':
      if(matchKind==='private'&&names.host&&names.guest&&typeof m.card==='string'&&/^[A-Za-z0-9_-]{43}$/.test(m.card)&&m.card!==peerContactCard){peerContactCard=m.card;refreshMatchFriends();void matchFriends.refresh();}
      break;
    case 'friend-update':
      if(names.host&&names.guest&&matchKind!=='computer')void matchFriends.refresh();
      break;
    case 'bye':
      if (me === 'host' && matchKind === 'private' && link) { link.freeSeat(); hostSeatFreed('left'); }     // the guest left on purpose: free the seat at once
      else onLinkClosed('left');
      break;
    case 'lobby':                                   // the opponent went back to the lobby to change settings (never in the middle of a fight)
      if (!me || matchKind !== 'private' || !names.host || !names.guest || (inGame && game && !game.over)) break;
      backToLobby(names[other(me)] + ' went back to the lobby. Change anything you like, then press ready.', true, true);
      break;
    case 'rejoined':
      send({t:'fighter-look',fighter:fighterLook});
      void sharePrivateContact();                                // host: the guest reloaded their page, so their side of any fight is gone
      if (me === 'host' && inGame && !game?.over) { send({ t: 'abort' }); backToLobby('The fight was cancelled because ' + (names.guest || 'your opponent') + ' reloaded their page. Press ready to start again.', true); }
      break;
    case 'abort':                                   // guest: the host reloaded (or cancelled): back to the lobby, seats kept
      if (me === 'guest' && (inGame || !$('over').hidden)) backToLobby('The fight was cancelled (the host reloaded the page). Press ready to start again.', true);
      break;
    case 'full':
      if (matchWaiter) { matchWaiter(false); break; }
      resetAll(); show('menu'); menuMsg('That match already has two players.', true);
      break;
    case 'rejected':
      if (matchWaiter) { matchWaiter(false); break; }
      resetAll(); show('menu'); menuMsg('The host declined your request.', true);
      break;
    case 'hello':                                   // host: someone connected
      if (me !== 'host' || names.guest || pendingGuest) break;
      if (m.v !== PROTOCOL || m.kind !== matchKind) { send({ t: 'rejected' }); link?.dropGuest(); break; }
      clearTimeout(helloTimer);
      guestToken = validToken(m.token) ? m.token : null;
      skipPrivateIdle=matchKind==='private'&&m.skipIdle===true;
      pendingFlag = m.flag;
      pendingFighter=cleanFighterLook(m.fighter);
      if (matchKind === 'private') { pendingGuest = cleanName(m.name); renderLobby(); $('joinPrompt').scrollIntoView?.({block:'nearest'}); }
      else acceptGuest(cleanName(m.name));
      break;
    case 'welcome':                                 // guest: accepted; here are the host's details
      if (me !== 'guest' || m.kind !== matchKind) break;
      skipPrivateIdle=matchKind==='private'&&m.skipIdle===true;
      names.host = cleanName(m.name);
      if (typeof m.yourName === 'string') names.guest = cleanName(m.yourName, 20);       // the host may have numbered us ("Pano (2)")
      flags.host = countryCode(m.flag);
      opponentFighter=cleanFighterLook(m.fighter);
      settings = normalizeSettings(m.settings);
      ready.host = m.ready === true;
      send({ t: 'ready', ready: ready.guest });
      saveSession();
      matchWaiter?.(true);
      void sharePrivateContact();refreshMatchFriends();
      renderLobby();
      break;
    case 'settings':
      if (me !== 'guest' || !names.host || inGame) break;
      invalidateReady();settings = normalizeSettings(m.settings);
      renderLobby();
      break;
    case 'ready':
      if (!names.host || !names.guest) break;
      ready[other(me)] = m.ready === true;
      renderLobby();
      break;
    case 'start':
      if (me !== 'guest' || !names.host || editingMatch || !ready.guest || !camReady) break;
      settings = normalizeSettings(m.settings);
      startGame();
      if(matchKind==='private'&&m.matchId)adoptTrackedMatch(m.matchId);
      break;
    case 'sync':                                    // guest: the host's view of the fight after a reconnect
      if (me !== 'guest' || !inGame || !game) break;
      applySync(m);
      break;
    case 'advance':
      if(me==='host'&&inGame&&game&&!game.over&&Number.isInteger(m.n)&&m.n===game.round+1&&(!round||round.resolved))nextRound();
      break;
    case 'phase':
      if(inGame&&round&&m.n===round.n&&round.phase==='intro')startGuessPhase();
      break;
    case 'forfeit':
      if(inGame&&game&&!game.over&&m.n===(round?.n||0))forfeitWin();
      break;
    case 'round':
      if (me === 'guest' && inGame && Number.isInteger(m.n) && m.n === game.round + 1) beginRound(m.n);
      break;
    case 'reveal':
      if (round && m.n === round.n && !round.reveal && round.pointer === other(me) && validReveal(m, allowPhotos())) {
        round.reveal = { count: m.count, gesture: m.gesture, noHand: m.noHand, ...pictureOf(m) };
        tryResolve();
      }
      break;
    case 'guess':
      if (round && m.n === round.n && !round.guessMsg && round.pointer === me && validGuessMsg(m, allowPhotos())) {
        round.guessMsg = { guess: m.guess, gesture: m.gesture, ...pictureOf(m) };
        tryResolve();
      }
      break;
    default: break;
  }
}

// ---------------------------------------------------------------------------------------------
// Lobby
// ---------------------------------------------------------------------------------------------
function enterLobby(prepareCamera=true) {
  menuMsg('');
  if (me) flags[me] = myFlag() || '';
  setScene();
  buildBgPicker();
  buildStyleCard();
  show('lobby');
  renderLobby();
  if (prepareCamera&&autoCameraWanted({ ready: camReady, busy: camBusy, failed: camAutoFailed })) enableCamera();   // no separate tap; never blocks the lobby
}

/** Host-only changes to the arena: [change] is {background?, music?}; remembered on this phone and sent to the guest with the other settings (validated on arrival). */
function invalidateReady(){if(matchKind==='computer')return;ready={host:false,guest:false};send({t:'ready',ready:false});}
function setArena(change) {
  if (me !== 'host') return;
  settings = normalizeSettings({ ...settings, ...change });                  // this match only: the favourites are changed in the Profile
  invalidateReady();setScene(); send({ t: 'settings', settings }); saveTurnRoomSettings(); renderLobby();
}
function arenaPreviewButton(name,index){
  const button=el('button','arena-tile');
  const preview=el('span','arena-preview bg-'+index);
  preview.innerHTML=arenaThumbnail(index);
  preview.setAttribute('aria-hidden','true');
  button.type='button';
  button.dataset.value=String(index);
  button.append(preview,el('span','arena-label',name));
  return button;
}
$('randomArena').onclick=()=>{
  if(me!=='host')return;
  const background=pickDifferent(PLAYABLE_ARENAS,settings.background);
  setArena({background,music:arenaTrack(background)});
};
function buildBgPicker() {
  const box = $('bgPicker'), music = $('musicPicker');
  box.replaceChildren(); music.replaceChildren();
  PLAYABLE_ARENAS.forEach(i => {
    const name=BACKGROUNDS[i];
    const b=arenaPreviewButton(name,i);
    b.onclick = () => setArena({ background: i, music: arenaTrack(i) });
    box.append(b);
  });
  PLAYABLE_ARENAS.forEach(i=>{
    const name=TRACK_NAMES[i];
    const m = el('button', '', name); m.type = 'button'; m.dataset.value = String(i);
    m.onclick = () => setArena({ music: i });                      // the music alone
    music.append(m);
  });
}

// ---- what my opponent sees of my hand
// The whole matrix: friends (private) may get any of VIEWS; strangers (random) only the drawn ones. A photo choice is KEPT while a
// random match is on screen (only displayed as its drawn twin), so it is back for the next private match.
const restrictedSkins=new Set(['ghost','chameleon']);
let randomFallback=null;
const usableRandomHand=id=>!restrictedSkins.has(id);
function pickDifferent(choices,current){
  const other=choices.filter(choice=>choice!==current);
  const pool=other.length?other:choices;
  return pool[Math.floor(Math.random()*pool.length)];
}
function effectiveStyle(){
  if(matchKind!=='random')return style;
  const mode=safeViewOf(style.mode);
  if(!usableRandomHand(style.skin)){
    randomFallback||=pickDifferent(skinIds().filter(id=>usableRandomHand(id)&&!isUserSkin(id)&&inv.owns(id)),style.skin)||'cartoon';
    return {...style,mode,skin:randomFallback,baseColor:null};
  }
  return {...style,mode};
}
function handPreviewLoadout(){
  const selected=effectiveStyle();
  return {base:selected.skin,stack:selected.stack,baseColor:selected.baseColor};
}
/** The camera view's overlay follows the choice (puppet views draw the puppet over my own camera picture). */
/** The STORE's try-on has no view choice: a photo view shows my live camera picture behind the puppet, any other view the puppet alone (the items are what is tried on).
 *  The Profile's top window shows the selected view itself (skeleton, puppet, with or without the live photo); its puppet fitting lives in the customise controls. Preview only, never sent. */
const tryOnView = () => (effectiveStyle().mode.startsWith('photo-') ? 'photo-puppet' : 'puppet');
const previewScreen=()=>['profile','lobby','over'].includes(currentScreen);
const inProfileCust = () => cust.on && previewScreen();
function storePreviewLoadout(){const load=storePreviewId?inv.loadoutWith(storePreviewId):inv.loadout();if(storePreviewId&&storePreviewColor){if(entryOf(storePreviewId)?.layer==='base')load.baseColor=storePreviewColor;else load.stack=load.stack.map(s=>({...s,color:storePreviewColor}));}return load;}
const applyOverlay=()=>{const load=currentScreen==='store'?storePreviewLoadout():handPreviewLoadout();cam?.setOverlay?.(tryOn.on?(previewScreen()?effectiveStyle().mode:tryOnView()):effectiveStyle().mode,load.base,load.stack,load.baseColor,style.skel,style.skelStyle);};   // a try-on shows the puppet alone on a dark background, or over my own live picture when Photo is on (preview only, never sent)

$('randomPuppet').onclick=()=>{
  const choices=skinIds().filter(id=>inv.owns(id)&&(matchKind!=='random'||usableRandomHand(id)));
  const skin=pickDifferent(choices,effectiveStyle().skin);
  if(!skin)return;
  inv.toggle(skin);
  const available=catalog().filter(item=>item.layer!=='base'&&inv.owns(item.id));
  inv.clear();
  const layers=LAYERS.filter(layer=>layer!=='base');
  for(const layer of layers){
    const options=available.filter(item=>item.layer===layer);
    if(options.length&&(layer==='nails'||Math.random()<.65))inv.toggle(pickDifferent(options).id);
  }
  if(!inv.loadout().stack.length&&available.length)inv.toggle(pickDifferent(available).id);
  viewKind('puppet');
  syncStyle();
};
$('randomFighter').onclick=()=>{
  const look={};
  for(const [category,choices] of Object.entries(FIGHTER_CHOICES)){
    look[category]=pickDifferent(Object.keys(choices),fighterLook[category]);
  }
  for(const part of Object.keys(fighterColourLabels)){
    const hue=Math.random()*360;
    look[part]=hsvToHex(hue,.42+Math.random()*.43,.54+Math.random()*.44);
  }
  look.skin=hsvToHex(12+Math.random()*24,.25+Math.random()*.52,.37+Math.random()*.61);
  saveFighterLook(look);
};

function buildStyleCard() {
  const modes = $('modePicker');
  modes.replaceChildren();
  for (const v of Object.keys(MODE_LABELS)) {
    const b = el('button', isSafeView(v) ? '' : 'real', MODE_LABELS[v]);
        b.type = 'button';
    b.dataset.mode = v;
    b.onclick = () => {
      if (matchKind==='random')return;
      if(inGame)return;
      if(me&&matchKind!=='computer'){ready[me]=false;send({t:'ready',ready:false});}
      const skeleton=style.mode.endsWith('skeleton');
      style.mode = (v.startsWith('photo-')?'photo-':'')+(skeleton?'skeleton':'puppet');
      store.set('ff-mode',style.mode);
      const screen=$(currentScreen),scrollTop=screen.scrollTop;
      renderStyle();
      if(me&&currentScreen==='lobby')renderLobby();
      screen.scrollTop=scrollTop;
    };
    modes.append(b);
  }
  $('photoBtn').onclick = () => { showPhotos = !showPhotos; renderStyle(); };
  $('rudeBtn').onclick = () => {
    hideRude = !hideRude;
    store.set('ff-rude', hideRude ? '1' : '0');
    renderStyle();
    if(currentScreen==='over')renderCollage();
  };
  renderStyle();
}

/** The Profile/lobby preview of the current choice, drawn with the selected skin (a stand-in picture, never the real camera). */
function renderViewPreview(mode) {
  const c = $('viewPreview');
  try { const load=handPreviewLoadout(),rec=resolveLoadout(load.base,load.stack,load.baseColor); drawViewPreview(c.getContext('2d'), c.width, c.height, mode, rec.skin, { ...rec, backs: [true] }, style.skel || SKELETON_COLOR, style.skelStyle || undefined); } catch { /* the preview is decoration */ }   // previews show the back of the hand: that is where the nail polish is
  $('viewPreviewLabel').textContent = 'Preview: ' + ({ skeleton: 'skeleton of your hand', puppet: 'your puppet', 'photo-skeleton': 'camera picture + skeleton', 'photo-puppet': 'camera picture + puppet' }[mode] || '');
}

function renderStyle() {
  const random = matchKind === 'random';
  const mode = effectiveStyle().mode;
  const selected=mode.startsWith('photo-')?'photo-puppet':'puppet';
  for (const b of $('modePicker').children) {
    b.hidden = random&&b.dataset.mode!=='puppet';                 // strangers never even see a photo option
    b.classList.toggle('sel', b.dataset.mode === selected);
  }
  $('photoRow').hidden = random || matchKind === 'computer';
  $('photoBtn').textContent = showPhotos ? 'On' : 'Off';
  $('photoBtn').classList.toggle('on', showPhotos);
  $('rudeBtn').textContent = hideRude ? 'On' : 'Off';
  $('rudeBtn').classList.toggle('on', hideRude);
  const photoShared=matchKind==='private'&&!turnBasedDraft&&mode.startsWith('photo-');
  $('styleNote').textContent=photoShared?cameraWarning(mode):'In random matches, no camera photo is stored or sent to your opponent. Only the selected puppet is shared.';
  $('styleNote').hidden=(!random&&!photoShared)||currentScreen==='profile';
  $('styleNote').classList.remove('err');
  renderViewPreview(mode);
  if(storeAnim.rec)refreshPreview();
  applyOverlay();
  layoutPreview();
}

// the skin files load in the background; the picker and the saved choice are checked against what actually loaded
loadCatalog().then(() => { loadUserSkins({ getItem: store_get }, id => !!entryOf(id)); inv.load(); syncStyle(); }).catch(() => {});   // your own hands (ff-userhands) join the built-in ones in the picker

/** The equipment changed (Store, picker, or the catalogue just loaded): refresh what depends on it. */
function syncStyle() {
  takeLoadout();
  if ($('modePicker').children.length) renderStyle(); else applyOverlay();
  if (cust.on) { renderProfileItems(); renderLooks(); }           // the Profile's Hand cards / Skeleton styles follow the choice; the saved-look marker follows the getup
  if (!$('store').hidden) renderStore();
  if (!$('profile').hidden) renderProfileItems();
}

function renderLobby() {
  refreshMatchFriends();
  const random = matchKind === 'random';
  $('privateBox').hidden = !(matchKind === 'private' && me === 'host'&&roomCodeRaw);
  const week=privateDraft&&turnBasedDraft;
  $('turnDurationRow').hidden=!privateDraft||!accountsAvailable;
  $('privateStart').hidden=!privateDraft;
  $('turnDuration').setAttribute('aria-pressed',String(week));
  $('turnDuration').disabled=!!(pendingGuest||names.guest||serverMatchId);
  $('secondsToGuess').hidden=week;
  $('playerActions').hidden=week||(privateDraft&&!roomCodeRaw);
  if(me)$(me==='host'?'hostPlayerRow':'guestPlayerRow').append($('playerActions'));
  $('randomNote').hidden = !random;
  $('nameHost').textContent = labelOf('host') || '-';
  $('nameGuest').textContent = labelOf('guest') || 'Waiting for the other player…';
  $('dotHost').classList.toggle('on', !!names.host);
  $('dotGuest').classList.toggle('on', !!names.guest);
  $('stHost').textContent = names.host ? (ready.host ? 'Ready' : ready.guest ? 'Waiting to ready up' : 'Not ready') : '';
  $('stGuest').textContent = matchKind==='computer'?'Ready':names.guest ? (ready.guest ? 'Ready' : ready.host ? 'Waiting to ready up' : 'Not ready') : '';
  $('valSeconds').textContent = settings.seconds;
  $('valHits').textContent = settings.hits;
  $('valMax').textContent = settings.maxFingers;
  $('continueTurnRow').hidden=matchKind!=='private'||!serverMatchId||!skipPrivateIdle;
  $('continueTurnToggle').disabled=me!=='host';
  $('continueTurnToggle').textContent=settings.continueByTurn?'On':'Off';
  $('continueTurnToggle').classList.toggle('on',!!settings.continueByTurn);
  $('shrinkBtn').textContent = settings.shrink ? 'On' : 'Off';
  $('shrinkBtn').classList.toggle('on', !!settings.shrink);
  [...$('bgPicker').children].forEach((b, i) => b.classList.toggle('sel', i === settings.background));
  [...$('musicPicker').children].forEach((b, i) => b.classList.toggle('sel', i === settings.music));
  setScene();
  $('settingsCard').hidden = random;
  $('settingsCard').classList.toggle('locked', me !== 'host');
  const mini=$('arenaMini');
  if(mini.dataset.arena!==String(settings.background)){
    mini.dataset.arena=settings.background;
    mini.className='arena-preview bg-'+settings.background;
    mini.innerHTML=arenaThumbnail(settings.background);
  }
  for(const id of ['lobbyArena','lobbyMusic']){
    $(id).hidden=random;
    $(id).classList.toggle('locked',me!=='host');
  }
  $('randomArena').disabled=me!=='host';
  $('joinPrompt').hidden = !pendingGuest;
  if (pendingGuest) $('joinText').textContent = pendingGuest + ' wants to join your match.';
  const previewing=editingMatch||cust.on||tryOn.on||tryOn.busy||(currentScreen==='lobby'&&$('fighterOptions').open);
  const canStart=!previewing&&me==='host'&&link?.open&&!!names.guest&&ready.host&&ready.guest;
  $('startBtn').hidden=previewing;
  $('startBtn').textContent=readyRequest?'Setting up…':camAutoFailed?'Retry camera':
    matchKind==='computer'?'Start fight':ready[me]?'Cancel ready':'Ready';
  $('startBtn').disabled=previewing||!me||!link||week||!!readyRequest;
  if(!$('over').hidden)$('againBtn').disabled=matchKind==='computer'?!canStart:me!=='host'||!link?.open||editingMatch;
  $('lobbyMsg').textContent=week?'':pendingGuest?'Accept or decline the player above.':!names[other(me)]?(me==='guest'&&matchKind==='private'?'Waiting for the host to accept you…':''):editingMatch?'Choose your puppet, then tap Done.':'';
  if(!canStart)autoStarted=false;
  if(matchKind!=='computer'&&canStart&&!autoStarted&&!inGame&&currentScreen==='lobby'){autoStarted=true;launchMatch();}

}

$('settingsCard').addEventListener('click', e => {
  if (me !== 'host') return;
  const step = e.target.closest?.('[data-step]');
  if (!step) return;
  const [key, delta] = step.dataset.step.split(':');
  settings = normalizeSettings({ ...settings, [key]: settings[key] + Number(delta) });
  invalidateReady();send({ t: 'settings', settings });
  saveTurnRoomSettings();
  renderLobby();
});
$('continueTurnToggle').onclick=()=>{
  if(me!=='host'||!serverMatchId||!skipPrivateIdle)return;
  settings=normalizeSettings({...settings,continueByTurn:!settings.continueByTurn});
  invalidateReady();send({t:'settings',settings});renderLobby();
};
$('shrinkBtn').onclick = () => { if (me === 'host') { settings = normalizeSettings({ ...settings, shrink: !settings.shrink }); invalidateReady();send({ t: 'settings', settings }); saveTurnRoomSettings();renderLobby(); } };

const noticeTimers=new WeakMap();
function temporaryNotice(status,text){
  clearTimeout(noticeTimers.get(status));
  status.textContent=text;
  const timer=setTimeout(()=>{
    if(status.textContent===text)status.textContent='';
    noticeTimers.delete(status);
  },6500);
  timer?.unref?.();
  noticeTimers.set(status,timer);
}
$('copyBtn').onclick = async () => {
  const code=roomCodeRaw;
  try {
    if(turnBasedDraft)await turnRoomWrites;
    if(roomCodeRaw!==code||!code)return;
    await navigator.clipboard.writeText(formatCode(code));temporaryNotice($('lobbyMsg'),'Code copied.');
  }
  catch { $('lobbyMsg').textContent = 'Could not copy. Select the code above and copy it by hand.'; }
};
async function shareInvitation(key,value,description,status){
  const url=(API_URL?API_URL + '/join':location.origin+location.pathname)+'#'+key+'='+encodeURIComponent(value);
  try{
    if(isNative()&&globalThis.Capacitor?.registerPlugin){
      await Capacitor.registerPlugin('InviteShare').open({text:description+' '+url});return;
    }
    if(navigator.share){await navigator.share({title:'Finger Fight',text:description,url});return;}
  }catch(error){if(error.name==='AbortError')return;}
  try{await navigator.clipboard.writeText(url);temporaryNotice(status,'Invitation link copied.');}
  catch{status.textContent='Share this link: '+url;}
}
$('shareBtn').onclick=async()=>{
  const code=roomCodeRaw,turn=turnBasedDraft;
  try{if(turn)await turnRoomWrites;}
  catch{return;}
  if(code&&code===roomCodeRaw&&turn===turnBasedDraft)return shareInvitation(turn?'turn':'room',code,'Join my Finger Fight match!',$('lobbyMsg'));
};
$('friendShare').onclick=()=>{
  if(service.user?.code)return shareInvitation('friend',service.user.code,'Add me in Finger Fight!',$('socialMsg'));
};
$('leaveBtn').onclick = () => { if (askLeave(currentScreen)) leave(); };
$('gameMenuBtn').onclick=()=>{$('gameMenu').hidden=!$('gameMenu').hidden;};
$('gameResume').onclick=()=>{$('gameMenu').hidden=true;};
$('gameForfeit').onclick=()=>{if(!askLeave('game'))return;send({t:'forfeit',n:round?.n||0});if(serverMatchId&&service.enabled)void service.request('/matches/'+serverMatchId+'/concede','POST',{}).catch(()=>{});if(inGame&&game&&!game.over)endOfMatch(false);clearSession();resetAll();show('menu');menuMsg('Match forfeited.');};
$('overLeave').onclick = () => { if (askLeave(currentScreen)) leave(); };

function leave() {
  send({ t: 'bye' });
  clearSession();
  resetAll();
  show('menu');
  menuMsg('');
}

function enableCamera() {
  sfx.unlock();if(camReady)return Promise.resolve();if(camPreparation)return camPreparation;
  camBusy=true;if(me)renderLobby();
  const pending=enableCameraNow().finally(()=>{if(camPreparation===pending){camBusy=false;camPreparation=null;if(me)renderLobby();updateTryOnButtons();}});
  camPreparation=pending;return pending;
}

async function enableCameraNow() {
  const failed = () => { camAutoFailed = true; };
  const status = t => { $('camStatus').textContent = t; };
  status('');
  cam = cam || (SIM ? new SimCam() : new HandCam($('video'), $('overlayCanvas')));
  const target=cam;
  hookCamera();
  try {
    await target.load();
  } catch (e) {
    if(cam!==target)return;
    status('Could not load the hand model (' + (e.message || e) + '). Check your internet connection (or a VPN / ad-blocker blocking cdn.jsdelivr.net or storage.googleapis.com).');
    failed();
    return;
  }
  if (cam!==target) return;                           // the player left while the model was loading
  let err;
  try { err = await target.startCamera({playback:false}); } catch (e) { err = 'Could not start the camera (' + (e.message || e) + ').'; }
  if(cam!==target){target.release?.();return;}
  if (err === 'cancelled') return;
  if (err) { status(err); failed(); return; }
  cam.stopCamera();                              // permission and model are checked; the camera stays OFF until a guess window opens
  camReady = true;camAutoFailed=false;
  ready[me] = matchKind==='computer'&&!editingMatch;
  status('');
  send({ t: 'ready', ready: ready[me] });
  renderLobby();
}

async function launchMatch(){
  if(me!=='host'||editingMatch||cust.on||!ready.host||!ready.guest||!link?.open)return;
  if(serverStartBusy)return;const attempt=token,room=link;
  if(matchKind==='private'&&friendOpponentId&&serverMatchUsed){
    const pendingStart={};serverStartBusy=pendingStart;
    try{const next=await service.request('/matches','POST',{opponent:friendOpponentId,settings});if(token!==attempt||link!==room)return;serverMatchId=next.id;}
    catch{if(token!==attempt||link!==room)return;serverMatchId=null;}finally{if(serverStartBusy===pendingStart)serverStartBusy=false;}
    if(!ready.host||!ready.guest||editingMatch||cust.on)return;
  }
  stopTryOn();send({t:'start',settings,...(serverMatchId?{matchId:serverMatchId}:{})});startGame();
}
$('startBtn').onclick=async()=>{
  if(!me||!link||readyRequest||turnBasedDraft||editingMatch||cust.on||tryOn.on||tryOn.busy)return;
  if(!camReady){
    const request={room:link,side:me};
    readyRequest=request;
    renderLobby();
    try{await enableCamera();}
    finally{
      if(readyRequest===request){
        readyRequest=null;
        if(currentScreen==='lobby')renderLobby();
      }
    }
    if(!camReady||link!==request.room||me!==request.side||currentScreen!=='lobby'||editingMatch||cust.on||tryOn.on||tryOn.busy)return;
  }
  if(matchKind==='computer'){ready.host=true;launchMatch();return;}
  ready[me]=!ready[me];
  if(names[other(me)])send({t:'ready',ready:ready[me]});
  renderLobby();
};

// ---------------------------------------------------------------------------------------------
// Store and Profile items (cosmetics). TAP an item to wear it, tap it again to take it off. What is worn is an ordered stack
// (the order you tapped; the last is drawn on top) that can be re-ordered in the "Wearing" card, where each colourable item also
// has a colour picker. Unlocking goes through js/unlock.js, which is a STUB for now (no ads, no payments): see the boundary comment there.
// ---------------------------------------------------------------------------------------------
const storeView = { category: 'all', layer: 'all', reset: false };
const profileView = { category: 'all', layer: 'base', reset: false };
const previewMotion=new PreviewMotion();
let storeAnim = { epoch:0, raf: 0, ps: null, last: 0, rec: null, hd: [], comic: new ComicMotion() };
const wearVisible = () => currentScreen==='store'||currentScreen==='profile'||currentScreen==='lobby'||currentScreen==='over'&&!$('overStyleSlot').hidden;
const storeMsg = t => { $('storeMsg').textContent = t; };

function sampleLandmarks() { return [statesToLandmarks({ thumb: true, index: true, middle: true, ring: true, pinky: true })]; }

/** A small still of the puppet wearing [load] ({base, baseColor, stack}): used on every item card. */
const thumbnailLoads=new WeakMap();
function drawCard(canvas, load) {
  if(!thumbnailLoads.has(canvas))canvas.addEventListener?.('contextrestored',()=>drawCard(canvas,thumbnailLoads.get(canvas)));
  thumbnailLoads.set(canvas,load);
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});if(!ctx)return;
  try {ctx.reset?.();ctx.setTransform?.(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    const rec=resolveLoadout(load.base,load.stack,load.baseColor);
    drawPuppetPicture(ctx,canvas.width,canvas.height,sampleLandmarks(),[],1,rec.skin,false,{...rec,backs:[true],seed:load.base+JSON.stringify(load.stack)});
  }catch{ctx.setTransform?.(1,0,0,1,0,0);ctx.globalAlpha=1;drawSkeletonPicture(ctx,canvas.width,canvas.height,sampleLandmarks(),[],1,false);}
}
function redrawThumbnails(){
  const cards=[...$('profileGrid').children,...$('storeGrid').children];
  for(const row of $('puppetPackList').children)cards.push(...row.children[1].children);
  for(const card of cards)for(const node of card.children){const load=thumbnailLoads.get(node);if(load)drawCard(node,load);}
}

function chip(box, value, label, current, onPick, rerender) {
  const b = el('button', value === current ? 'sel' : '', label);
  b.type = 'button'; b.dataset.value = value;
  b.onclick = () => { onPick(value); rerender(); };
  box.append(b);
}

/** One tile: tap = wear / take off. A locked tile has an unlock button instead (a STUB today) and does nothing when tapped. */
function itemCard(e) {
  const owned = inv.owns(e.id), worn = inv.isEquipped(e.id);
  const card = el('div', 'item-card' + (worn && !(currentScreen!=='store'&&e.layer==='base'&&style.mode.endsWith('skeleton')) ? ' eq' : '') + (owned ? '' : ' locked'));
  card.dataset.id = e.id;
  card.setAttribute('role', 'button'); card.setAttribute('tabindex', '0');
  card.setAttribute('aria-pressed', worn ? 'true' : 'false');
  const cv = document.createElement('canvas'); cv.width = 96; cv.height = 96;
  drawCard(cv, inv.loadoutWith(e.id));                            // the item on the puppet, with what is already worn
  const where = worn && e.layer !== 'base' ? 'Worn · #' + inv.position(e.id) : worn ? 'In use' : owned ? 'Owned' : 'Locked';
  card.append(cv, el('b', '', e.name), el('div', 'tags', CATEGORY_LABELS[e.category] + ' · ' + LAYER_LABELS[e.layer] + (e.whole ? ' · whole hand' : '') + (e.tint ? ' · colour' : '')),
    el('span', 'badge ' + (owned ? 'own' : 'lock'), where));
  if (owned) {
    card.onclick = () => {
      if(e.layer==='base'&&currentScreen!=='store')viewKind('puppet');
      if (e.id === 'painting') rerollPainting();
      const r = inv.toggle(e.id);
      if (r.full) storeMsg('You can wear up to ' + MAX_STACK + ' items. Take one off first.'); else storeMsg('');
      sfx.ui(); syncStyle();
    };
    card.onkeydown = ev => { if (ev?.key === 'Enter' || ev?.key === ' ') { ev.preventDefault?.(); card.onclick(); } };
  } else {
    card.onclick=()=>previewStoreItem(e.id);
    card.onkeydown=ev=>{if(ev?.target?.tagName!=='BUTTON'&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault?.();card.onclick();}};
    const preview=el('button','btn small ghost','Preview');preview.type='button';preview.dataset.act='preview';preview.onclick=ev=>{ev?.stopPropagation?.();previewStoreItem(e.id);};card.append(preview);
    const btn = el('button', 'btn small ghost', unlockLabel(e));
    btn.type = 'button'; btn.dataset.act = 'unlock';
    btn.onclick = async ev => {
      ev?.stopPropagation?.();
      btn.disabled = true;
      const r = await unlockItem(inv, e);                         // STUB today (js/unlock.js); a native build swaps the provider
      storeMsg(r.granted ? e.name + ' unlocked. Find it in Customise.' : 'Not unlocked' + (r.error ? ' (' + r.error + ')' : '') + '.');
      if (r.granted) sfx.ui();
      btn.disabled=false;syncStyle();
    };
    card.append(btn);
  }
  return card;
}

// ---- saved looks: the whole getup under a name, in a sideways row under the preview (inside the pinned block)
/** My getup right now as plain data: hand, its colour, worn items in order, category colours, skeleton style and colour. */
const currentGetup = () => ({ ...inv.getup(), sk: style.skel || undefined, ss: style.skelStyle || undefined });
function applyLook(look) {
  if (!look || !inv.applyGetup(look)) return;
  style.skel = cleanColor(look.sk); store.set('ff-skel', style.skel || '');
  style.skelStyle = cleanSkelStyle(look.ss); store.set('ff-skelstyle', style.skelStyle || '');
  looks.markApplied(look.id);
  sfx.ui(); syncStyle();
}
let lookNoticeTimer=null;
function lookNotice(text=''){
  clearTimeout(lookNoticeTimer);$('cMsg').textContent=text;
  if(text){lookNoticeTimer=setTimeout(()=>{if($('cMsg').textContent===text)$('cMsg').textContent='';},3000);lookNoticeTimer.unref?.();}
}
$('saveLookBtn').onclick=saveLook;
function saveLook() {
  if (looks.full) { lookNotice('You can keep ' + MAX_LOOKS + ' looks. Delete one first.'); return; }
  let name = 'Look ' + (looks.list.length + 1);
  if (typeof globalThis.prompt === 'function') { const a = globalThis.prompt('Name this look', name); if (a === null) return; name = a; }
  const look = looks.add(name, currentGetup());
  lookNotice(look ? 'Saved "' + look.name + '".' : 'Could not save this look.');
  renderLooks();
}
let editingLook = null;                                            // the look whose edit strip is open (rename / update / delete)
function renameLook(l) {
  let name = l.name;
  if (typeof globalThis.prompt === 'function') { const a = globalThis.prompt('Rename this look', l.name); if (a === null) return; name = a; }
  lookNotice(looks.rename(l.id, name) ? 'Renamed.' : 'That name is empty.');
  renderLooks();
}
function updateLook(l) {
  if (typeof globalThis.confirm === 'function' && !globalThis.confirm('Replace the look "' + l.name + '" with what you wear now?')) return;
  lookNotice(looks.update(l.id, currentGetup()) ? 'Updated "' + l.name + '".' : 'Could not update this look.');
  renderLooks();
}
function deleteLook(l) {
  if (typeof globalThis.confirm === 'function' && !globalThis.confirm('Delete the look "' + l.name + '"?')) return;
  lookNotice();looks.remove(l.id); if (editingLook === l.id) editingLook = null;
  renderLooks();
}
function renderLooks() {
  const row = $('looksRow'), strip = $('lookEdit');
  row.replaceChildren();
  if (editingLook && !looks.get(editingLook)) editingLook = null;
  $('saveLookBtn').disabled=looks.full;
  $('looksEmpty').hidden=looks.list.length>0;
  const now = currentGetup();
  for (const l of looks.list) {
    const on = looks.appliedId === l.id && sameGetup(l, now);
    const box = el('div', 'look' + (on ? ' sel' : '') + (editingLook === l.id ? ' editing' : '')); box.dataset.id = l.id;
    const use = el('button', 'look-use', l.name); use.type = 'button'; use.dataset.act = 'apply'; use.setAttribute('aria-pressed', on ? 'true' : 'false');
    use.onclick = () => applyLook(l);
    const more = el('button', 'look-x', '✎'); more.type = 'button'; more.dataset.act = 'edit'; more.setAttribute('aria-label', 'Edit look ' + l.name); more.setAttribute('aria-expanded', editingLook === l.id ? 'true' : 'false');
    more.onclick = () => { editingLook = editingLook === l.id ? null : l.id; renderLooks(); };
    box.append(use, more);
    row.append(box);
  }
  strip.replaceChildren();
  const cur = editingLook && looks.get(editingLook);
  strip.hidden = !cur;
  if (cur) {
    strip.append(el('span', 'le-name', cur.name));
    for (const [act, label, fn] of [['rename', 'Rename', () => renameLook(cur)], ['update', 'Update to what I wear now', () => updateLook(cur)], ['delete', 'Delete', () => deleteLook(cur)], ['close', 'Close', () => { editingLook = null; renderLooks(); }]]) {
      const bt = el('button', 'btn tiny' + (act === 'delete' ? ' danger' : ' ghost'), label); bt.type = 'button'; bt.dataset.act = act; bt.onclick = fn;
      strip.append(bt);
    }
  }
}

/** The other direction of the view <-> category sync: tapping the Hand / Skeleton chip switches the opponent view to the puppet / skeleton kind (a photo choice stays a photo choice). */
function viewKind(kind) {
  const next = (style.mode.startsWith('photo-') ? 'photo-' : '') + kind;
  if (next === style.mode)return;
  style.mode = next; store.set('ff-mode', next);
  renderStyle();
}

/** Puts a sideways-scrolling row back at its first item. Done AFTER the cards were replaced, and with scroll-snap off for a moment: otherwise the browser
 *  re-snaps the new content to the old position (or keeps a smooth scroll in flight), which is why setting scrollLeft before the rebuild did nothing on the phone. */
function scrollRowToStart(row) {
  row.style.scrollSnapType = 'none';
  try { row.scrollTo?.({ left: 0, behavior: 'instant' }); } catch { /* old browsers: the assignment below does it */ }
  row.scrollLeft = 0;
  if (globalThis.requestAnimationFrame) globalThis.requestAnimationFrame(() => { row.scrollLeft = 0; row.style.scrollSnapType = ''; }); else row.style.scrollSnapType = '';
}

/** Reset the new cards after layout, including the enclosing vertical screen. */
function resetCategoryItems(grid, screen, controls, sticky = null) {
  scrollRowToStart(grid); grid.scrollTop = 0;
  const align = () => {
    if (screen.hidden) return;
    const viewport = screen.getBoundingClientRect();
    const current = screen.scrollTop || 0;
    const header = sticky?.classList.contains('stuck') ? sticky.getBoundingClientRect() : null;
    const target = header
      ? current + grid.getBoundingClientRect().top - (header.bottom ?? header.top + header.height) - 8
      : current + controls.getBoundingClientRect().top - viewport.top - (screen.querySelector('.topbar')?.getBoundingClientRect().height || 0) - 12;
    const top = Math.max(0, target);
    try { screen.scrollTo?.({ top, behavior: 'instant' }); } catch { /* scrollTop works on older browsers */ }
    screen.scrollTop = top;
  };
  if (globalThis.requestAnimationFrame) globalThis.requestAnimationFrame(align); else align();
}

/** A Skeleton style card: the sample hand drawn in that style and the current skeleton colour; tap = use it (sent to the opponent as `ss`). */
function skeletonCard() {
  const on=style.mode.endsWith('skeleton'),variant=style.skelStyle||'classic';
  const card=el('button','item-card'+(on?' eq':''));
  card.type='button';
  card.dataset.id='skeleton';
  card.setAttribute('aria-pressed',String(on));
  const cv=document.createElement('canvas');cv.width=96;cv.height=96;
  try{drawSkeletonPicture(cv.getContext('2d'),96,96,sampleLandmarks(),[],1,false,style.skel||SKELETON_COLOR,variant);}catch{ /* preview */ }
  card.append(cv,el('b','','Skeleton'),el('span','badge '+(on?'own':'lock'),on?'In use':'Tap to use'));
  card.onclick=()=>{viewKind('skeleton');renderProfileItems();};
  return card;
}

function fillGrid(grid, list) {
  grid.replaceChildren();
  if (!list.length) grid.append(el('p', 'fine', 'Nothing here yet.'));
  for (const e of list) grid.append(itemCard(e));
}

function previewStoreItem(id){
  if(!entryOf(id))return;storePreviewId=id;storePreviewColor=null;
  storeMsg('Previewing '+entryOf(id).name);refreshPreview();applyOverlay();
  for(const card of $('storeGrid').children)card.classList?.toggle('previewing',card.dataset.id===id);
}
function renderPuppetPacks(){
  const list=$('puppetPackList');
  list.replaceChildren();
  const puppets=catalog().filter(item=>item.layer==='base'&&!item.free);
  $('puppetPackStore').hidden=!puppets.length;
  for(let start=0;start<puppets.length;start+=4){
    const items=puppets.slice(start,start+4);
    const pack={id:'puppet-pack-'+items[0].id,unlock:{method:'ad'}};
    const inventory={
      owns:()=>items.every(item=>inv.owns(item.id)),
      grant:(_,source)=>items.every(item=>inv.grant(item.id,source)),
    };
    const row=el('div','fighter-pack');
    const previews=el('div','pack-previews');
    for(const item of items){
      const preview=el('button','pack-item');
      preview.type='button';preview.dataset.id=item.id;
      const canvas=el('canvas');canvas.width=canvas.height=64;
      drawCard(canvas,{base:item.id,stack:[]});
      preview.append(canvas,el('span','',item.name));
      preview.onclick=()=>previewStoreItem(item.id);
      previews.append(preview);
    }
    const owned=inventory.owns();
    const button=el('button','btn small',owned?'Unlocked':packsEnabled()?unlockLabel():'Unlock unavailable');
    button.type='button';button.disabled=owned||!packsEnabled();
    button.onclick=async()=>{
      button.disabled=true;
      const result=await unlockItem(inventory,pack);
      storeMsg(result.granted?'Puppet pack unlocked. Find it in Customise.':result.error||'Could not unlock this pack.');
      syncStyle();
    };
    row.append(el('b','','Puppet pack '+(start/4+1)),previews,button);
    list.append(row);
  }
}

function renderStoreGrid() {
  renderPuppetPacks();
  const available = filterCatalog(catalog(), storeView).filter(e => e.layer!=='base'&&!inv.owns(e.id));
  fillGrid($('storeGrid'), available);
  for(const card of $('storeGrid').children)card.classList?.toggle('previewing',card.dataset.id===storePreviewId);
  if (!available.length) $('storeGrid').children[0].textContent = storeView.layer==='base'?'Find locked puppets in Puppet packs.':'You own everything in this category. Find your items in Customise.';
}

function renderStore() {
  renderFighterPacks();
  const cats = $('storeCats'), lays = $('storeLayers');
  cats.replaceChildren(); lays.replaceChildren();
  chip(cats, 'all', 'All', storeView.category, v => { storeView.category = v; storeView.reset = true; }, renderStore);
  for (const c of CATEGORIES) chip(cats, c, CATEGORY_LABELS[c], storeView.category, v => { storeView.category = v; storeView.reset = true; }, renderStore);
  chip(lays, 'all', 'Everything', storeView.layer, v => { storeView.layer = v; storeView.reset = true; }, renderStore);
  for (const l of LAYERS) chip(lays, l, LAYER_LABELS[l], storeView.layer, v => { storeView.layer = v; storeView.reset = true; }, renderStore);
  renderStoreGrid();
  renderWear();
  if (storeView.reset) { storeView.reset = false; resetCategoryItems($('storeGrid'), $('store'), $('storeCats'), $('storeSticky')); }
}

/** The Profile's customise list: one type at a time (Hand, Tattoo / scar, Nail polish, Ring, Glove, Effect) in a sideways-scrolling row, only what you own (the Store shows only items not yet owned). */
function renderProfileItems() {
  const lays = $('profileLayers');
  lays.replaceChildren();
  if(profileView.layer==='skeleton')profileView.layer='base';
  for(const l of PROFILE_LAYERS.filter(layer=>layer!=='skeleton'))chip(lays,l,LAYER_LABELS[l],profileView.layer,v=>{
    profileView.layer=v;profileView.reset=true;
  },renderProfileItems);
  const grid=$('profileGrid');
  const list=filterCatalog(catalog(),{layer:profileView.layer}).filter(e=>inv.owns(e.id)&&
    (matchKind!=='random'||e.layer!=='base'||usableRandomHand(e.id)));
  fillGrid(grid,list);
  if(profileView.layer==='base')grid.append(skeletonCard());
  const reset = profileView.reset; profileView.reset = false;
  renderWear();
  if (reset) resetCategoryItems(grid, $(previewScreen()?currentScreen:'profile'), $('profileLayers'), $('stickyTop'));
}

/** Where the shared pieces (preview / camera, category colour panel, worn list) sit: inside the Store's Wearing card, or in the Profile's customise area. */
function layoutWear(where) {
  const a = where === 'profile' ? ['cWearTop', 'cCat', 'cWearList', 'cMsg'] : ['sWearTop', 'sCat', 'sWearList', 'sMsg'];
  ['wearTop', 'catColor', 'wearListBox', 'wearMsg'].forEach((id, i) => $(a[i]).append($(id)));
  $('wearTop').classList.toggle('pmode', where === 'profile');       // Profile: the only camera control is Photo on / off
}

// ---- customise mode (Profile): the camera goes on with it and off when it ends (state: `cust`, declared at the top)
/** What the Profile's preview zone shows: EXACTLY ONE picture for the selected view, never a leftover pane.
 *  Normal: the opponent-view picture. Customise: the live camera showing the selected view itself (the skeleton, or the puppet, over the photo for the photo
 *  views); while the camera is not on, a puppet view shows the stationary puppet wearing everything, a skeleton view its static picture.
 *  The whole top block (preview, hand row, colour, type chips) is pinned while customising. */
function layoutPreview() {
  const c = inProfileCust(), live = previewScreen() && tryOn.on, puppetView = effectiveStyle().mode.endsWith('puppet');
  const photoView = effectiveStyle().mode.startsWith('photo-');
  const which = live ? 'live' : !c ? 'static' : puppetView && !photoView ? 'fit' : 'static';      // a photo view without the camera keeps its placeholder (person + hand)
  $('viewPreviewBox').hidden = which !== 'static';
  $('liveBox').hidden = which !== 'live';
  $('cWearTop').hidden = which !== 'fit';
  $('wearBox').hidden = false;
  $('stickyTop').classList.toggle('stuck', c);
  $('saveLookBtn').hidden = !c;
  $('custBtn').hidden = c; $('tryBtn').hidden = c; $('custDone').hidden = !(c||live);
  $('tryNow').hidden = !c;           // customising without the camera: the corner offers to turn it on
  $('profileLayers').hidden = !c; $('cCat').hidden = !c; $('looksRow').hidden = !c; if (!c) { $('lookEdit').hidden = true; picker.layer = null; }
  updateTryOnButtons();
  if (c) renderLooks();
  if (which === 'fit') startStoreAnim();
}
function leaveCust() {
  savedLooksOpen=false;savedLooksPanel.hidden=true;
  lookNotice();
  cust.on = false;
  $('custArea').hidden = true;
  layoutPreview();
}
$('custDone').onclick = () => { if(editingMatch){closeMatchCustomise();return;} if (cust.on||tryOn.on||tryOn.busy) { leaveCust(); stopTryOn(); } };      // the small Done in the preview's corner: camera off
/** Opens the customise area WITHOUT the camera (the camera only starts through a Try-on button). */
function enterCust() {
  if (cust.on) return;
  cust.on = true;
  $('custArea').hidden = false;
  layoutWear('profile'); renderProfileItems(); layoutPreview();
}
$('custBtn').onclick=()=>{
  if(currentScreen==='profile')enterCust();else openMatchCustomise();
  const screen=currentScreen;
  const scroll=()=>{if(currentScreen===screen&&cust.on)$('previewZone').scrollIntoView?.({block:'start',behavior:'auto'});};
  if(globalThis.requestAnimationFrame)globalThis.requestAnimationFrame(scroll);else scroll();
};                                    // "Customise": pick and arrange, no camera
$('tryBtn').onclick = () => {if(tryOn.on||tryOn.busy)stopTryOn();else startTryOn();};          // "Try on (camera)": the same area with the camera ON (says why when it cannot)
$('tryNow').onclick = () => { if(cust.on){if(tryOn.on)stopTryOn();else return startTryOn();} };          // customising without the camera and now wanting it

/** The first colour a category starts from when nothing was picked: the default of its first colourable item (the hand: the worn hand). */
function categoryDefault(layer) {
  if (layer === 'base') return entryOf(inv.baseId)?.tint?.default || null;
  return catalog().find(e => e.layer === layer && e.tint)?.tint.default || null;
}

/**
 * ONE line: [full-colour button][basic presets][Original]. The rainbow button opens OUR picker in one tap (no browser dialog): a panel under the row with a
 * hue slider, a saturation/brightness square, the colour shown and a Done button. [live] runs while dragging (nothing is rebuilt under the finger), [apply] on a
 * preset / Original / Done. Every value is a plain #rrggbb made by colorpick.js. Row and panel are appended to [box].
 */
const picker = { layer: null };                                    // which category's picker panel is open (it closes when the category changes)
function colorRow(box, layer, cur, apply, live) {
  const row = el('div', 'cprow'); row.dataset.picker = 'any'; row.dataset.layer = layer;
  const open = picker.layer === layer;
  const any = el('button', 'any-color' + (open ? ' open' : '')); any.type = 'button'; any.dataset.act = 'any'; any.setAttribute('aria-expanded', open ? 'true' : 'false');
  any.setAttribute('aria-label', LAYER_LABELS[layer] + ': pick any colour');
  any.onclick = () => { picker.layer = open ? null : layer; renderCatColor(); if(!open)revealStickyControl($('catColor').querySelector('.cp-panel')); };       // opens / closes our panel; what was dragged is already applied
  row.append(any);
  box.append(row);
  mountSavedLooks(box,row);
  if (open) box.append(colorPanel(layer, cur, apply, live));
}
/** The in-app colour panel: hue slider + saturation/brightness square. Dragging applies live; Done applies for good and closes. */
function colorPanel(layer, cur, apply, live, {
  close=()=>{picker.layer=null;}, unchanged=renderCatColor,
}={}) {
  const hsv = hexToHsv(cleanColor(cur) || '#ffffff');
  const panel = el('div', 'cp-panel'); panel.dataset.act = 'panel';
  const sv = document.createElement('canvas'); sv.className = 'cp-sv'; sv.width = 240; sv.height = 100; sv.dataset.act = 'sv'; sv.setAttribute('aria-label', 'Saturation and brightness');
  const hue = document.createElement('input'); hue.type = 'range'; hue.min = '0'; hue.max = '360'; hue.step = '1'; hue.value = String(Math.round(hsv.h)); hue.className = 'cp-hue'; hue.dataset.act = 'hue'; hue.setAttribute('aria-label', 'Hue');
  const swatch = el('span', 'cp-swatch'), code = el('code', 'cp-hex');
  const done = el('button', 'btn small', 'Done'); done.type = 'button'; done.dataset.act = 'done';
  const hex = () => hsvToHex(hsv.h, hsv.s, hsv.v);
  const paint = () => {
    const c = hex(); swatch.style.background = c; code.textContent = c;
    try { const g = sv.getContext('2d'); drawSV(g, sv.width, sv.height, hsv.h); const x = hsv.s * sv.width, y = (1 - hsv.v) * sv.height;
      g.lineWidth = 2; g.strokeStyle = '#fff'; g.beginPath(); g.arc(x, y, 7, 0, 7); g.stroke(); g.strokeStyle = '#000'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.stroke(); } catch { /* decoration */ }
  };
  const emit = () => { touched = true; paint(); live(hex()); };
  const fromPoint = e => { const r = sv.getBoundingClientRect?.() || { left: 0, top: 0, width: sv.width, height: sv.height }; Object.assign(hsv, svAt(e.clientX - r.left, e.clientY - r.top, r.width, r.height)); emit(); };
  let dragging = false, touched = false;
  sv.onpointerdown = e => { dragging = true; try { sv.setPointerCapture?.(e.pointerId); } catch { /* ignore */ } fromPoint(e); };
  sv.onpointermove = e => { if (dragging) fromPoint(e); };
  sv.onpointerup = sv.onpointercancel = () => { dragging = false; };
  hue.oninput = () => { hsv.h = Number(hue.value) || 0; emit(); };
  done.onclick = () => { close(); if (touched) apply(hex()); else unchanged(); };       // Done without touching anything changes nothing
  const original=el('button','btn small ghost','Original');original.type='button';original.dataset.act='default';original.onclick=()=>{close();apply(null);};
  const foot = el('div', 'cp-foot'); foot.append(swatch, code, done, original);
  panel.append(sv, hue, foot);
  paint();
  return panel;
}
let fighterLook={};
try {fighterLook=cleanFighterLook(JSON.parse(store_get('ff-fighter-look')));} catch { /* use the original outfit */ }
let opponentFighter={},pendingFighter={};
const fighterMotion=new PreviewMotion();
const fighterPreview=$('fighterPreview');
function turnFighterPreview(){
  const facing=Math.cos(fighterMotion.yaw);
  fighterPreview.style.setProperty('--fighter-turn',String((facing<0?-1:1)*Math.max(.30,Math.abs(facing))));
}
bindPreviewDrag(fighterPreview,fighterMotion,{repaint:turnFighterPreview});
function paintFighterPreview(look=fighterLook){
  fighterPreview.innerHTML=fighterSVG('host',look);
}
function saveFighterLook(look){
  fighterLook=cleanFighterLook(look);
  store.set('ff-fighter-look',JSON.stringify(fighterLook));
  if(link&&me)send({t:'fighter-look',fighter:fighterLook});
  paintFighterPreview();
  paintFighterMini();paintMenuFighters();
  refreshFighterControls();
}
function paintFighterMini(){
  $('fighterMini').innerHTML=fighterSVG('host',fighterLook,{effects:false});
}
const arenaFoes=[
  ['white-gi','frog','box','dojo-blue'],['digital','mech','racer','skater'],['ranger','bone','superhero','skater'],
  ['spartan','dragon','elemental','rome'],['space','alien','mech','captain','monster','santa','octopus','ufo'],
  ['captain','digital','mech'],['santa','space','ranger'],['rome','spartan','dragon'],['ranger','frog','mushroom'],
  ['duck','cloud','hotdog'],['pirate','octopus','captain'],['superhero','alien','space'],['bone','knight','mage'],['mech','racer','digital'],
];
const menuMoves=[
  // Name, right arm, left arm, right leg, lift, lean.
  ['high jab',-100,-14,0,0,-6],['high hook',-146,36,0,2,-15],
  ['front kick',-18,28,-78,7,-14],['roundhouse',36,-42,-127,16,-33],
  ['jump punch',-99,34,-18,28,-10],['jump kick',-15,-12,-116,30,-21],
  ['low punch',-64,23,-15,-6,17],['low sweep',31,26,-56,-7,22],
  ['combination',-108,-32,0,4,-10],['kick and punch',-86,18,-81,7,-20],
  ['power strike',-134,22,-21,12,12],
];
const COMBO_MS=3300;
const FOOT_ARENAS=new Set([0,2,5,7,8,9,12,13]);
function setMenuMoves(scene){
  const moves=menuMoves.slice();
  for(let i=0;i<3;i++){
    const [,right,left,leg,lift,lean]=moves.splice(Math.floor(Math.random()*moves.length),1)[0];
    for(const [key,value,unit] of [['arm',right,'deg'],['guard',left,'deg'],['leg',leg,'deg'],['lift',lift,'px'],['lean',lean,'deg']]){
      scene.style.setProperty?.('--'+key+'-'+i,value+unit);
    }
  }
}

let menuFrame=0;
let menuTime=0;
let menuTravel=0;
let groundFight=null;
let spaceContact=0;
const drifters=[{x:.16,y:.58,vx:.17,vy:-.10,spin:34,angle:0},{x:.87,y:.38,vx:-.19,vy:.08,spin:-51,angle:25}];
const rideHeight={1:12,3:15,6:4,10:10};

function paintedTrainHeight(scene,now){
  if(!groundFight)return 65;
  const cached=groundFight.trainHeight;
  if(cached&&now-cached.time<250)return cached.height;
  const image=$('titleScenery').querySelector('.painted-frame');
  if(!image?.naturalWidth)return 65;
  const frame=image.getBoundingClientRect();
  const artHeight=Math.max(frame.height,frame.width*image.naturalHeight/image.naturalWidth);
  const roof=frame.top+frame.height/2+(.615-.5)*artHeight;
  const height=scene.getBoundingClientRect().bottom-roof;
  groundFight.trainHeight={height,time:now};
  return height;
}
function poseKnockout(foe,position,knocked){
  foe.classList.toggle('deck-ko',knocked>0);
  if(!knocked)return;
  const svg=foe.querySelector('.fsvg');
  const body=svg?.querySelector('.stage-character');
  if(!body)return;
  position.koBounds??=body.getBBox();
  const angle=Math.min(90,knocked*310);
  body.setAttribute('transform',groundedFall(position.koBounds,angle,Number(svg.dataset.sole)||163));
}

function animateMenu(now){
  menuFrame=0;
  if(currentScreen!=='menu'||!matchMedia('(prefers-reduced-motion:no-preference)').matches){
    menuTime=0;
    return;
  }
  const dt=menuTime?Math.min(.05,(now-menuTime)/1000):0;
  menuTime=now;
  menuTravel+=dt;
  const scene=$('menuDuel');
  const width=scene.clientWidth;
  if(width){
    const surface=TERRAIN[fav.bg];
    if(surface)scene.style.setProperty('--scroll-ground',-(menuTravel*surface.speed%surface.width)+'px');
    if(fav.bg===4)driftInSpace(now,dt,width,scene.clientHeight);
    else moveGroundFighters(now,dt,width);
  }
  menuFrame=requestAnimationFrame(animateMenu);
}
function moveGroundFighters(now,dt,width){
  const scene=$('menuDuel');
  const home=width*.23;
  groundFight??={player:home,foe:width+66,contact:0};
  const position=groundFight;
  const reach=Math.min(fav.bg===2?52:66,width*.17);
  const terrain=TERRAIN[fav.bg];
  const trainRoof=fav.bg===5?paintedTrainHeight(scene,now):null;
  const surfaceAt=x=>{
    if(trainRoof!==null)return {height:trainRoof,lift:0,airborne:false};
    return terrain?stageSurface(terrain,x+menuTravel*terrain.speed):{height:0,lift:0,airborne:false};
  };
  if(!position.contact){
    position.player=Math.min(home+14,position.player+dt*12);
    position.foe-=dt*126;
    if(position.foe-position.player<=reach){
      position.foe=position.player+reach;
      const player=surfaceAt(position.player),foe=surfaceAt(position.foe);
      if(!player.airborne&&!foe.airborne&&Math.abs(player.height-foe.height)<=20){
        position.contact=now;
        scene.classList.add('ground-fight');
      }
    }
  }
  const fight=position.contact?now-position.contact:0;
  const knocked=Math.max(0,(fight-COMBO_MS*.78)/1000);
  const returning=Math.max(0,Math.min(1,(fight-COMBO_MS*.78)/560));
  const playerX=position.player+(home-position.player)*returning;
  const foeX=position.foe-knocked*112;
  const playerSurface=surfaceAt(playerX),foeSurface=surfaceAt(foeX);
  const deck=rideHeight[fav.bg]||0;
  scene.classList.toggle('ground-walk',FOOT_ARENAS.has(fav.bg)&&!fight&&!playerSurface.airborne);
  scene.classList.toggle('terrain-jump',playerSurface.airborne);
  const player=$('menuFighter'),foe=$('menuFoe');
  const y=surface=>-surface.height-surface.lift-deck;
  player.style.setProperty('--actor-x',playerX+'px');
  player.style.setProperty('--actor-y',y(playerSurface)+'px');
  foe.style.setProperty('--actor-x',foeX+'px');
  // A fallen opponent follows the surface, without taking the obstacle jump.
  foe.style.setProperty('--actor-y',(knocked?-foeSurface.height-deck+(foeSurface.drop||0):y(foeSurface))+'px');
  poseKnockout(foe,position,knocked);
  scene.style.setProperty('--ground-hit-x',(position.player+reach*.57)+'px');
  if(knocked&&foeX < -85){
    groundFight=null;
    scene.classList.remove('ground-fight');
    nextMenuOpponent();
  }
}

function driftInSpace(now,dt,width,height){
  const [player,foe]=drifters;
  const dx=foe.x-player.x,dy=foe.y-player.y;
  const distance=Math.hypot(dx*width,dy*height);
  if(spaceContact){
    const elapsed=now-spaceContact;
    if(elapsed>COMBO_MS+1050){
      spaceContact=0;
      Object.assign(foe,{x:.87,y:.22+Math.random()*.56,vx:-.21,vy:Math.random()<.5?.10:-.10,spin:(Math.random()-.5)*130});
      nextMenuOpponent();
    }
  }else if(distance<Math.min(76,width*.19)){
    spaceContact=now;
  }
  const fight=spaceContact?now-spaceContact:0;
  for(const [i,fighter] of drifters.entries()){
    if(!fight){
      const direction=i?-1:1;
      fighter.vx=Math.max(-.32,Math.min(.32,fighter.vx+direction*dx*dt*.18));
      fighter.vy=Math.max(-.19,Math.min(.19,fighter.vy+direction*dy*dt*.20));
      fighter.x+=fighter.vx*dt;fighter.y+=fighter.vy*dt;
      fighter.angle=(fighter.angle+fighter.spin*dt)%360;
      if(fighter.x<.14||fighter.x>.87){fighter.x=Math.max(.14,Math.min(.87,fighter.x));fighter.vx*=-1;}
      if(fighter.y<.15||fighter.y>.85){fighter.y=Math.max(.15,Math.min(.85,fighter.y));fighter.vy*=-1;}
    }
    const node=$(i?'menuFoe':'menuFighter');
    const knock=i?Math.max(0,(fight-COMBO_MS*.78)/1776):0;
    const direction=i?-1:1;
    const facesRight=direction*dx>=0;
    const angle=Math.atan2(direction*dy*height,Math.max(1,Math.abs(dx)*width))*180/Math.PI;
    const striking=fight>0&&fight<COMBO_MS*.82;
    const thrust=striking?Math.max(0,Math.sin((fight/COMBO_MS*3)*Math.PI*2-.8))*8:0;
    node.style.setProperty('--space-facing',facesRight?1:-1);
    node.style.setProperty('--space-x','calc('+(fighter.x*100-knock*107)+'cqw + '+(Math.sign(dx)*direction*thrust)+'px)');
    node.style.setProperty('--space-y','calc('+(fighter.y*100)+'cqh + '+(Math.sign(dy)*direction*thrust)+'px)');
    node.style.setProperty('--space-tilt',((striking?angle*(facesRight?1:-1):fighter.angle)+knock*110)+'deg');
    node.style.setProperty('--space-opacity',1-knock);
  }
  const scene=$('menuDuel');
  scene.classList.toggle('space-fight',fight>0&&fight<COMBO_MS);
  scene.classList.toggle('space-hit',[.26,.45,.65].some(beat=>Math.abs(fight-COMBO_MS*beat)<90));
  scene.style.setProperty('--hit-x',((player.x+foe.x)*50)+'%');
  scene.style.setProperty('--hit-y',((player.y+foe.y)*50)+'%');
}

let menuFoePreset;
let menuFoeFingers;
function paintMenuHand(id,skin,count){
  const canvas=$(id);
  const ctx=canvas.getContext?.('2d');
  if(!ctx)return;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  drawPuppetPicture(ctx,canvas.width,canvas.height,[statesToLandmarks(statesFromCount(count)[0])],[],1,skin,false,{noBg:true});
}
function nextMenuOpponent(){
  if(currentScreen!=='menu')return;
  const roster=arenaFoes[fav.bg].filter(id=>id!==menuFoePreset);
  menuFoePreset=roster.length?roster[Math.floor(Math.random()*roster.length)]:arenaFoes[fav.bg][0];
  const foe=$('menuFoe');
  foe.classList.toggle('ufo',menuFoePreset==='ufo');
  foe.classList.remove('deck-ko');
  $('menuFoeArt').innerHTML=fighterSVG('guest',FIGHTER_PRESETS[menuFoePreset==='ufo'?'alien':menuFoePreset],{effects:false,grounded:fav.bg!==4});
  const scene=$('menuDuel');
  setMenuMoves(scene);
  menuFoeFingers=pickDifferent([1,2,3,4,5],menuFoeFingers);
  const skins=['robot','neon','paw','gauntlet','cartoon'];
  paintMenuHand('menuFoeHand',getSkin(skins[Math.floor(Math.random()*skins.length)]),menuFoeFingers);
  paintMenuHand('menuPlayerHand',getSkin(store_get('ff-puppet')||'cartoon'),1+Math.floor(Math.random()*5));
}
function paintMenuFighters(){
  const scene=$('menuDuel');
  if(currentScreen==='menu'&&!menuFrame&&globalThis.requestAnimationFrame&&globalThis.matchMedia?.('(prefers-reduced-motion:no-preference)').matches){
    groundFight=null;
    spaceContact=0;
    scene.classList.remove('ground-fight','space-fight','space-hit');
    menuFrame=requestAnimationFrame(animateMenu);
  }
  const player=$('menuFighterArt');
  const art=fighterSVG('host',fighterLook,{effects:false,grounded:fav.bg!==4});
  if(player.innerHTML!==art)player.innerHTML=art;
  if(currentScreen==='menu'&&(scene.dataset.arena!==String(fav.bg)||!$('menuFoeArt').innerHTML)){
    scene.dataset.arena=fav.bg;
    if(fav.bg!==4)scene.style.setProperty?.('--ride-height',(rideHeight[fav.bg]||0)+'px');
    const terrain=TERRAIN[fav.bg];
    scene.classList.toggle('menu-terrain',!!terrain);
    if(terrain){
      scene.style.setProperty?.('--rest-floor',(stageSurface(terrain,0).height+(rideHeight[fav.bg]||0))+'px');
      const ground=scene.querySelector('.menu-ground');
      ground?.style.setProperty('--terrain-image',`url("${terrainImage(terrain)}")`);
      ground?.style.setProperty('--terrain-height',(terrain.height+(terrain.bleed||0))+'px');
      ground?.style.setProperty('--terrain-bleed',(terrain.bleed||0)+'px');
      ground?.style.setProperty('--terrain-width',terrain.width+'px');
    }
    nextMenuOpponent();
  }
}
$('menuFighter').onclick=()=>{
  $('profileBtn').onclick();
  $('fighterOptions').open=true;
  renderFighterEditor();
  $('profile').scrollTop=0;
};
paintFighterMini();
const defaultFighterChoice={
  outfit:'classic',headStyle:'human',hatStyle:'auto',glasses:'none',expression:'auto',mouth:'auto',
  graphic:'none',socks:'none',topStyle:'auto',bottomStyle:'auto',shoeStyle:'auto',mobility:'standard',prop:'none',
};
const fighterUpdates=[];
function refreshFighterControls(){
  for(const update of fighterUpdates)update();
}
function fighterPreset(preset){
  const colours=Object.fromEntries(Object.keys(fighterColourLabels)
    .filter(part=>fighterLook[part]).map(part=>[part,fighterLook[part]]));
  return {...preset,...colours,shape:fighterLook.shape||preset.shape,headSize:fighterLook.headSize,bodySize:fighterLook.bodySize};
}
function fighterSection(label,key,render,expanded=false){
  const details=el('details','fighter-section'),content=el('div','fighter-section-content');
  details.dataset.category=key;
  details.append(el('summary','',label),content);
  details.ontoggle=()=>{if(details.open&&!content.children.length)render(content);};
  if(expanded){details.open=true;render(content);}
  return details;
}
function fighterOptionLook(category,id){
  if(category==='preset')return fighterPreset(FIGHTER_PRESETS[id]);
  const look={...fighterLook,[category]:id};
  if(category==='outfit'){delete look.topStyle;delete look.bottomStyle;delete look.shoeStyle;}
  return look;
}
const freeFighterPresets=new Set([
  'dojo-red','dojo-blue','white-gi','rome','athens','mech','duck','frog','dragon','digital',
  'space','bone','box','santa','pumpkin','ghost','elemental','pride','spartan','alien',
]);
const extras=Object.keys(FIGHTER_PRESETS).filter(id=>!freeFighterPresets.has(id));
const fighterPacks=Array.from({length:Math.ceil(extras.length/5)},(_,i)=>({
  id:'fighter-pack-'+(i+1),presets:extras.slice(i*5,i*5+5),unlock:{method:'ad'},
}));
const packInventory={
  owns:id=>store.get('ff-'+id)==='1',
  grant(id){
    if(!fighterPacks.some(pack=>pack.id===id))return false;
    store.set('ff-'+id,'1');
    return this.owns(id);
  },
};
const packsEnabled=()=>unlockProviderName()!=='unavailable';
const fighterPresetAvailable=id=>!packsEnabled()||freeFighterPresets.has(id)||
  fighterPacks.some(pack=>pack.presets.includes(id)&&packInventory.owns(pack.id));
function renderFighterPacks(){
  $('fighterOutfitStore').hidden=!fighterPacks.length;
  const canUnlock=packsEnabled();
  const list=$('fighterPackList');
  list.replaceChildren();
  for(const [index,pack] of fighterPacks.entries()){
    const row=el('div','fighter-pack');
    const previews=el('div','pack-previews');
    for(const id of pack.presets){
      const item=el('div','pack-item'),art=el('span','pack-fighter');
      art.innerHTML=fighterSVG('host',FIGHTER_PRESETS[id],{effects:false});
      item.append(art,el('span','',FIGHTER_PRESETS[id].label));
      previews.append(item);
    }
    row.append(el('b','','Outfit pack '+(index+1)),previews);
    const owned=packInventory.owns(pack.id);
    const button=el('button','btn small',owned?'Unlocked':canUnlock?unlockLabel():'Available in Customise');
    button.type='button';button.disabled=owned||!canUnlock;
    button.onclick=async()=>{
      button.disabled=true;
      const result=await unlockItem(packInventory,pack);
      storeMsg(result.granted?'Outfit pack unlocked.':result.error||'Could not unlock the outfit pack.');
      if(result.granted)refreshFighterControls();
      renderFighterPacks();
    };
    row.append(button);
    list.append(row);
  }
}
function fighterRail(container,category,label){
  const rail=el('div','hrow fighter-choice-row'),presets=category==='preset';
  rail.setAttribute('aria-label',label);
  const choices=presets?Object.entries(FIGHTER_PRESETS).map(([id,look])=>[id,look.label]):
    Object.entries(FIGHTER_CHOICES[category]);
  for(const [id,name] of choices){
    const option=el('button','fighter-choice'),icon=el('span','fighter-choice-art');
    option.type='button';option.dataset.choice=id;
    option.append(icon,el('span','fighter-choice-label',name));
    let artwork='';
    const update=()=>{
      const look=fighterOptionLook(category,id);
      option.hidden=presets&&!fighterPresetAvailable(id);
      const selected=presets?JSON.stringify(cleanFighterLook(look))===JSON.stringify(fighterLook):
        id===(fighterLook[category]||defaultFighterChoice[category]||'default');
      option.classList.toggle('sel',selected);
      option.setAttribute('aria-pressed',String(selected));
      const svg=fighterSVG('host',look,{effects:false,part:category});
      if(svg!==artwork){artwork=svg;icon.innerHTML=svg;}
    };
    option.onclick=()=>{if(!presets||fighterPresetAvailable(id))saveFighterLook(fighterOptionLook(category,id));};
    if(category==='mobility'&&id==='peg')option.ondblclick=()=>saveFighterLook(fighterOptionLook(category,'pegs'));
    fighterUpdates.push(update);update();
    rail.append(option);
  }
  container.append(rail);
}
const fighterColourLabels={
  skin:'Colour',headMaterial:'Material',hat:'Colour',eyes:'Colour',glassesColor:'Colour',
  mouthColor:'Colour',graphicColor:'Colour',leftSock:'Left colour',rightSock:'Right colour',
  top:'Colour',bottom:'Colour',shoes:'Colour',trim:'Trim',propColor:'Colour',mobilityColor:'Colour',
};
function fighterColour(container,part,label=fighterColourLabels[part]){
  const section=el('details','fighter-colour');
  section.dataset.colour=part;
  section.append(el('summary','',label));
  section.ontoggle=()=>{
    if(!section.open){section.querySelector('.cp-panel')?.remove();paintFighterPreview();return;}
    if(section.children.length>1)return;
    section.append(colorPanel(part,fighterColors('host',fighterLook)[part],colour=>{
      const look={...fighterLook};
      if(colour)look[part]=colour;else delete look[part];
      if(part==='skin'){delete look.head;delete look.body;}
      saveFighterLook(look);
    },colour=>paintFighterPreview({...fighterLook,[part]:colour}),{
      close:()=>{section.open=false;},unchanged:()=>paintFighterPreview(),
    }));
  };
  container.append(section);
  return section;
}
function fighterGeometry(container){
  const shape=el('label','fighter-size fighter-shape'),select=document.createElement('select');
  select.setAttribute('aria-label','Head shape');
  for(const [id,label] of Object.entries(FIGHTER_SHAPES)){
    const option=el('option','',label);option.value=id;select.append(option);
  }
  select.onchange=()=>saveFighterLook({...fighterLook,shape:select.value});
  shape.append(el('span','','Shape'),select);container.append(shape);
  const update=()=>{select.value=fighterLook.shape||'circle';};
  fighterUpdates.push(update);update();
  fighterSize(container,'headSize',FIGHTER_HEAD_SIZES,'Head size');
}
function fighterSize(container,key,limits,label){
  const row=el('label','fighter-size'),size=document.createElement('input'),value=el('output');
  size.type='range';size.min=String(limits.min);size.max=String(limits.max);size.step='5';
  size.setAttribute('aria-label',label);
  size.oninput=()=>{value.textContent=size.value+'%';paintFighterPreview({...fighterLook,[key]:Number(size.value)});};
  size.onchange=()=>saveFighterLook({...fighterLook,[key]:Number(size.value)});
  row.append(el('span','','Size'),size,value);container.append(row);
  const update=()=>{size.value=String(fighterLook[key]||limits.default);value.textContent=size.value+'%';};
  fighterUpdates.push(update);update();
}
function fighterItem(container,key,label,parts,expanded=false){
  container.append(fighterSection(label,key,body=>{
    for(const part of parts)fighterColour(body,part);
    fighterRail(body,key,label);
  },expanded));
}
function renderFighterEditor(){
  paintFighterPreview();
  const palette=$('fighterPalettes');
  if(palette.children.length)return;
  const tabs=$('fighterTabs'),pane=el('div','fighter-tab-panels');
  const groups=[
    ['Outfits','outfits',body=>fighterRail(body,'preset','Full looks')],
    ['Body & skin','skin',body=>{
      fighterSize(body,'bodySize',FIGHTER_BODY_SIZES,'Body size');
      const skin=fighterColour(body,'skin','Skin colour');
      skin.open=true;skin.ontoggle();
    }],
    ['Head','headStyle',body=>{
      fighterGeometry(body);
      const material=fighterColour(body,'headMaterial');
      const update=()=>{material.hidden=!fighterLook.headStyle||['human','runner'].includes(fighterLook.headStyle);};
      fighterUpdates.push(update);update();
      fighterRail(body,'headStyle','Head styles');
      fighterItem(body,'expression','Eyes',['eyes']);
      fighterItem(body,'mouth','Mouth',['mouthColor']);
    }],
    ['Tops','topStyle',body=>{
      fighterColour(body,'top');fighterColour(body,'trim');
      fighterRail(body,'topStyle','Tops');
      fighterItem(body,'graphic','Shirt logos',['graphicColor']);
    }],
    ['Bottoms','bottomStyle',body=>{
      fighterColour(body,'bottom');
      fighterRail(body,'bottomStyle','Bottoms');
      fighterItem(body,'mobility','Legs & mobility',['mobilityColor']);
      fighterItem(body,'shoeStyle','Shoes',['shoes']);
      fighterItem(body,'socks','Socks',['leftSock','rightSock']);
    }],
    ['Accessories','accessories',body=>{
      fighterItem(body,'hatStyle','Hats',['hat'],true);
      fighterItem(body,'glasses','Glasses',['glassesColor']);
      fighterItem(body,'prop','Props',['propColor']);
    }],
    ['Costumes','outfit',body=>{
      for(const [part,label] of [['top','Top'],['trim','Trim'],['bottom','Bottom'],['shoes','Shoes']])fighterColour(body,part,label);
      fighterRail(body,'outfit','Costumes');
    }],
  ].map(([label,key,render])=>{
    const button=el('button','btn small ghost',label),panel=el('div','fighter-section fighter-section-content');
    button.type='button';button.dataset.category=key;
    panel.id='fighter-tab-'+key;panel.dataset.category=key;panel.hidden=true;
    button.setAttribute('aria-controls',panel.id);
    tabs.append(button);pane.append(panel);
    return {button,panel,render};
  });
  function selectCategory(category){
    pane.hidden=!category;
    for(const group of groups){
      const active=group===category;
      group.panel.hidden=!active;
      group.button.classList.toggle('sel',active);
      group.button.setAttribute('aria-expanded',String(active));
    }
    if(category&&!category.panel.children.length)category.render(category.panel);
  }
  for(const group of groups)group.button.onclick=()=>selectCategory(group.panel.hidden?group:null);
  selectCategory(groups[0]);
  const reset=el('button','btn small ghost','Reset fighter');reset.type='button';
  reset.onclick=()=>saveFighterLook({});
  palette.append(pane,reset);
}
$('fighterOptions').ontoggle=()=>{
  const open=$('fighterOptions').open;
  if(open)renderFighterEditor();
  if(currentScreen==='lobby'){
    if(open)invalidateReady();
    renderLobby();
  }
};

/** The Skeleton category's colour: the colour of the selected skeleton style's lines (plain #rrggbb, `sk`), remembered on this phone. */
function skeletonColorRow(box) {
  const set = c => { style.skel = cleanColor(c); store.set('ff-skel', style.skel || ''); };
  colorRow(box, 'skeleton', style.skel || SKELETON_COLOR, c => { set(c); renderStyle(); renderProfileItems(); }, c => { set(c); renderViewPreview(effectiveStyle().mode); applyOverlay(); });
}

/**
 * The colour picker of the CURRENT category (the Profile's type chip / the Store's type chip), ONE line: the full colour picker (any colour), a handful of
 * well-spread basic presets, and "Original". It recolours everything of that type (the Hand: the worn hand, when that hand supports it). One plain colour; no gradients.
 */
const fitControlsOpen = {profile:false,store:false};
/** Keep the list in a full-width collapsible panel, with its button between colour and sizing. */
function mountSavedLooks(box,row){
  if(!inProfileCust())return;
  if(Array.from(row.children).some(n=>n.dataset?.act==='saved-looks'))return;
  row.classList.add('has-looks');
  const button=el('button','saved-looks-toggle','Saved looks');button.type='button';button.dataset.act='saved-looks';
  button.setAttribute('aria-controls','savedLooksPanel');button.setAttribute('aria-expanded',String(savedLooksOpen));
  button.onclick=()=>{savedLooksOpen=!savedLooksOpen;savedLooksPanel.hidden=!savedLooksOpen;button.setAttribute('aria-expanded',String(savedLooksOpen));if(savedLooksOpen)revealStickyControl(savedLooksPanel);};
  row.append(button);box.append(savedLooksPanel);savedLooksPanel.hidden=!savedLooksOpen;renderLooks();
}
function renderFitControls(box){
  const section=el('details','fit-settings'),content=el('div','fit-settings-content');
  const scope=inProfileCust()?'profile':'store';
  section.open=fitControlsOpen[scope];
  section.ontoggle=()=>{fitControlsOpen[scope]=section.open;};
  section.append(el('summary','','Adjust Hand Size'),content);
  let row=box.querySelector('.cprow');
  if(!row){row=el('div','cprow');row.append(el('span','colour-spacer'));box.append(row);}
  mountSavedLooks(box,row);row.append(section);
  for(const [key,label]of [['f','Finger width'],['p','Palm width'],['c','Coverage']]){
    const ctl=el('div','ctl fit-control'),val=el('b','',gen.fit[key]+'%'),sl=document.createElement('input');
    sl.type='range';sl.min=String(FIT_LIMITS[key][0]);sl.max=String(FIT_LIMITS[key][1]);sl.step=key==='c'?'1':'5';sl.value=String(gen.fit[key]);sl.dataset.act='fit-'+key;sl.setAttribute('aria-label',label);
    sl.oninput=()=>{setGen({fit:{...gen.fit,[key]:Number(sl.value)}});val.textContent=gen.fit[key]+'%';liveColor();};
    sl.onchange=()=>{store.set('ff-fit',JSON.stringify(gen.fit));syncStyle();};
    ctl.append(el('span','fine',label),sl,val);content.append(ctl);
  }
  const reset=el('button','btn small','Reset fit');reset.dataset.act='fit-reset';reset.onclick=()=>{setGen({fit:{...FIT_DEFAULT}});store.set('ff-fit',JSON.stringify(gen.fit));syncStyle();};content.append(reset);
}

function renderCatColor() {
  const box=$('catColor');
  const layer=inProfileCust()?(profileView.layer==='base'&&style.mode.endsWith('skeleton')?'skeleton':profileView.layer):storeView.layer;
  if (picker.layer && picker.layer !== layer) picker.layer = null;        // the panel belongs to one category
  $('looksDock').append(savedLooksPanel);savedLooksPanel.hidden=true;
  box.replaceChildren();
  box.hidden = layer === 'all';
  if (layer === 'all') return;
  if(layer==='skeleton'){
    skeletonColorRow(box);
    const variants=el('div','chips');
    variants.setAttribute('aria-label','Skeleton style');
    for(const [id,name] of SKELETON_STYLES)chip(variants,id,name,style.skelStyle||'classic',value=>{
      style.skelStyle=value;
      store.set('ff-skelstyle',value);
    },syncStyle);
    box.append(variants);
    return;
  }
  if (layer === 'base' && !inv.handTintable) {
    box.append(el('p', 'fine', 'This hand keeps its own colours. Pick Cartoon, Neon or Dragon to recolour it.'));
  }
  const previewing=currentScreen==='store'&&!!storePreviewId;
  const st=inv.categoryStyle(layer),cur=previewing?(storePreviewColor||entryOf(storePreviewId)?.tint?.default||categoryDefault(layer)):(st.c||categoryDefault(layer));
  const apply=c=>{if(previewing){storePreviewColor=c;refreshPreview();applyOverlay();renderCatColor();}else{inv.setCategoryColor(layer,c);syncStyle();}};
  if(layer!=='base'||inv.handTintable)colorRow(box, layer, cur, apply, c => {if(previewing){storePreviewColor=c;refreshPreview();applyOverlay();}else{inv.setCategoryColor(layer,c);liveColor();} });
  if (layer === 'nails') {
    const ctl = el('div', 'ctl'), val = el('b', '', String(gen.nl));
    const sl = document.createElement('input'); sl.type = 'range'; sl.min = '0'; sl.max = '10'; sl.step = '1'; sl.value = String(gen.nl); sl.dataset.act = 'naillength'; sl.setAttribute('aria-label', 'Nail length');
    sl.oninput = () => { setGen({ nl: Number(sl.value) }); val.textContent = String(gen.nl); liveColor(); };
    sl.onchange = () => { store.set('ff-naillength', String(gen.nl)); syncStyle(); };
    ctl.append(el('span', 'fine', 'Nail length'), sl, val); box.append(ctl);
  }
  renderFitControls(box);
  if (layer === 'base' && inv.baseId === 'elemental') {
    const elements = el('div', 'chips'); elements.setAttribute('aria-label', 'Element');
    for (const value of ELEMENTS) chip(elements, value, value[0].toUpperCase() + value.slice(1), gen.el, v => { setGen({ el: v }); store.set('ff-element', v); }, syncStyle);
    box.append(elements);
  }
  if (layer === 'base' && inv.baseId === 'lowpoly') {
    const ctl = el('div', 'ctl'), val = el('b', '', String(gen.gc));
    const sl = document.createElement('input'); sl.type = 'range'; sl.min = String(GC_MIN); sl.max = String(GC_MAX); sl.step = '1'; sl.value = String(gen.gc); sl.dataset.act = 'polylevel'; sl.setAttribute('aria-label', 'Geometric detail: few big blocks to many small facets');
    sl.oninput = () => { setGen({ gc: Number(sl.value) }); val.textContent = sl.value; liveColor(); };
    sl.onchange = () => { try { localStorage.setItem('ff-polylevel', String(cleanGc(Number(sl.value)) || gen.gc)); } catch { /* a setting */ } syncStyle(); };
    ctl.append(el('span', 'fine', 'Detail'), sl, val); box.append(ctl);
  }
  if (layer === 'base' && (['flaming', 'burnbone'].includes(inv.baseId) || (inv.baseId === 'elemental' && gen.el === 'fire'))) {
    const ctl = el('div', 'ctl'), val = el('b', '', String(gen.fi));
    const sl = document.createElement('input'); sl.type = 'range'; sl.min = '1'; sl.max = '10'; sl.step = '1'; sl.value = String(gen.fi); sl.dataset.act = 'fire'; sl.setAttribute('aria-label', 'Fire intensity');
    sl.oninput = () => { setGen({ fi: Number(sl.value) }); val.textContent = String(gen.fi); liveColor(); };
    sl.onchange = () => { store.set('ff-fire', String(gen.fi)); syncStyle(); };
    ctl.append(el('span', 'fine', 'Fire intensity'), sl, val); box.append(ctl);
  }
  if (layer === 'effect') {
    const k = st.k || INTENSITY_DEFAULT, ctl = el('div', 'ctl'), val = el('b', '', String(k));
    const sl = document.createElement('input'); sl.type = 'range'; sl.min = String(INTENSITY_MIN); sl.max = String(INTENSITY_MAX); sl.step = '1'; sl.value = String(k); sl.dataset.act = 'intensity'; sl.setAttribute('aria-label', 'Effect intensity');
    sl.oninput = () => { if (inv.setIntensity(Number(sl.value))) { val.textContent = sl.value; liveColor(); } };   // more / bigger particles, always inside the particle caps
    sl.onchange = () => syncStyle();
    ctl.append(el('span', 'fine', 'Intensity'), sl, val); box.append(ctl);
  }
}

/** The worn list (top first, then the base hand) with reorder and remove, the category colour panel, and the preview. */
function renderWear() {
  const L = inv.loadout(), list = $('wearList');
  list.replaceChildren();
  const nameOf = id => entryOf(id)?.name || id;
  $('storeLoadout').textContent = 'Wearing: ' + [nameOf(L.base), ...L.stack.map(s => nameOf(s.id))].join(', ');
  for (let i = L.stack.length - 1; i >= 0; i--) {                       // top of the stack first
    const s = L.stack[i], e = entryOf(s.id);
    const li = el('li', ''); li.dataset.id = s.id;
    const nm = el('span', 'nm', nameOf(s.id)); nm.append(el('small', '', LAYER_LABELS[e?.layer] + ' · ' + (L.stack.length - i) + ' from the top'));
    li.append(nm);
    const up = el('button', '', '▲'); up.type = 'button'; up.dataset.act = 'up'; up.disabled = i === L.stack.length - 1; up.setAttribute('aria-label', 'Move ' + nameOf(s.id) + ' up (drawn later, on top)');
    up.onclick = () => { inv.move(s.id, +1); syncStyle(); };
    const down = el('button', '', '▼'); down.type = 'button'; down.dataset.act = 'down'; down.disabled = i === 0; down.setAttribute('aria-label', 'Move ' + nameOf(s.id) + ' down (drawn earlier, under)');
    down.onclick = () => { inv.move(s.id, -1); syncStyle(); };
    const rm = el('button', '', '✕'); rm.type = 'button'; rm.dataset.act = 'remove'; rm.setAttribute('aria-label', 'Take off ' + nameOf(s.id));
    rm.onclick = () => { inv.remove(s.id); syncStyle(); };
    li.append(up, down, rm);
    list.append(li);
  }
  const bl = el('li', 'base'); bl.dataset.id = L.base;
  const bn = el('span', 'nm', nameOf(L.base)); bn.append(el('small', '', 'Hand · always the bottom'));
  bl.append(bn);
  list.append(bl);
  renderCatColor();
  refreshPreview();
  updateTryOnButtons();
}

/** The big preview: the puppet with everything worn and its particle effects running (the same capped particle system the camera uses). */
function refreshPreview() {
  const load=currentScreen==='store'?storePreviewLoadout():handPreviewLoadout();
  const rec = resolveLoadout(load.base,load.stack,load.baseColor);
  if(storeAnim.rec?.skin.id!==rec.skin.id){storeAnim.hd=[];previewMotion.reset();}
  storeAnim.rec = rec;
  if (!storeAnim.ps) storeAnim.ps = new ParticleSystem();
  const puppet=currentScreen==='store'||effectiveStyle().mode.endsWith('puppet');
  storeAnim.ps.setEmitters(puppet?rec.emitters:[]);
  storeAnim.ps.setHandStyle(puppet?rec.skin.id:null);
  storeAnim.ps.setElement(puppet?(rec.skin.id==='sand'?'sand':rec.skin.id==='elemental'?gen.el:null):null);
  if (rec.skin.id !== 'comic') storeAnim.comic.clear();
  storeAnim.ps.setFit(rec.skin.fit);
  storeAnim.ps.setSand(puppet?rec.skin.sand:null);
  startStoreAnim();
}
/** The still preview has no real hand to shake, so a sand hand is jolted for a moment every few seconds to show its collapse (decoration only). */
function demoJolt(rec, now) {
  if(rec.skin.id==='elemental'){const t=now/1000;return {x:Math.sin(t*2.1)*22,y:Math.sin(t*3.2)*9};}
  if (!rec.skin.sand && !rec.skin.extend?.physics && rec.skin.id !== 'comic') return null;
  const phase = (now / 1000) % 6;
  return phase > 1.2 ? null : { x: Math.sin(now / 26) * 26, y: 0 };
}
function stopPreviewAnimation(){storeAnim.epoch++;if(storeAnim.raf)globalThis.cancelAnimationFrame?.(storeAnim.raf);storeAnim.raf=0;storeAnim.last=0;}
function startStoreAnim(){
  if(!storeAnim.rec||typeof globalThis.requestAnimationFrame!=='function'||storeAnim.raf||tryOn.on||!wearVisible())return;
  const epoch=++storeAnim.epoch;storeAnim.last=0;
  const paint=now=>{
    const fit=inProfileCust()&&effectiveStyle().mode==='puppet',large=currentScreen==='store'||fit;
    const c=$(large?'storePreview':'viewPreview'),ctx=c.getContext('2d');if(!ctx)return;
    const mode=currentScreen==='store'?'puppet':effectiveStyle().mode,rec=storeAnim.rec,pose=previewMotion.sample(now,fx.reducedMotion?.());
    const dt=storeAnim.last?Math.min(.1,(now-storeAnim.last)/1000):0;storeAnim.last=now;
    const jolt=fx.reducedMotion?.()||!mode.endsWith('puppet')?null:demoJolt(rec,now),hands=previewHandPx(c.width,c.height,rec.skin,rec.layers,pose.lms,mode,pose.fitLms);
    const points=jolt?hands.map(lm=>lm.map(p=>({x:p.x+jolt.x,y:p.y+jolt.y}))):hands;
    try{
      ctx.save();try{ctx.setTransform?.(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';ctx.fillStyle='#0f172a';ctx.fillRect(0,0,c.width,c.height);
       if(mode.endsWith('puppet'))storeAnim.ps.update(dt,points);else storeAnim.ps.clear();if(rec.skin.id==='comic'&&mode.endsWith('puppet'))storeAnim.comic.update(points,pose.count,dt,c.width,c.height);
       const options={...rec,ps:storeAnim.ps,backs:pose.backs,live:true,noBg:true,previewLms:pose.lms,previewFitLms:pose.fitLms,alphas:storeAnim.ps.bodyAlphas(),partAlphas:storeAnim.ps.partAlphas(),hd:storeAnim.hd,comic:storeAnim.comic,dt,jolt};
       if(large){storeAnim.ps.drawBackdrop(ctx);drawPuppetPicture(ctx,c.width,c.height,pose.lms,[],1,rec.skin,false,options);}
       else drawViewPreview(ctx,c.width,c.height,mode,rec.skin,options,style.skel||SKELETON_COLOR,style.skelStyle||undefined);
       storeAnim.ps.draw(ctx);
      }finally{ctx.restore();}
    }catch{renderViewPreview(mode);}
  };
  const frame=now=>{if(epoch!==storeAnim.epoch)return;storeAnim.raf=0;if(!wearVisible()||tryOn.on)return;if(!storeAnim.last||now-storeAnim.last>=33)paint(now);storeAnim.raf=requestAnimationFrame(frame);};
  if(fx.reducedMotion?.()){paint(0);return;}
  storeAnim.raf=requestAnimationFrame(frame);
}

/** A colour is being dragged: update what shows the colour, but do not rebuild the lists (that would close the picker). */
let liveTimer = 0;
function liveColor() {
  takeLoadout();
  refreshPreview(); applyOverlay();
  clearTimeout(liveTimer);
  liveTimer = setTimeout(() => {
    if (!$('store').hidden) renderStoreGrid();
    if (inProfileCust() && profileView.layer !== 'base') fillGrid($('profileGrid'), filterCatalog(catalog(), { layer: profileView.layer }).filter(e => inv.owns(e.id)));
    renderViewPreview(effectiveStyle().mode);
  }, 250);
}

// ---- live try-on: the camera on MY hand, wearing everything (Store and Profile). Local only: nothing is sent anywhere.
async function startTryOn() {
  if (tryOn.on || tryOn.busy) return false;
  const msg = t => { $('wearMsg').textContent = t; };
  if (SIM) { msg('The simulator has no camera: the preview above shows your puppet.'); return false; }
  const my = ++tryOn.token;
  const stale = () => my !== tryOn.token || !wearVisible();
  tryOn.busy = true;
  if(me&&matchKind!=='computer'){ready[me]=false;send({t:'ready',ready:false});renderLobby();}
  updateTryOnButtons();
  if(camPreparation)await camPreparation;
  if(stale()){tryOn.busy=false;updateTryOnButtons();return false;}
  msg('');
  try {
    cam = cam || new HandCam($('video'), $('overlayCanvas'));
    hookCamera();
    try { await cam.load(); } catch (e) { msg('Could not load the hand model (' + (e.message || e) + '). Check your internet connection, then try again.'); return false; }
    if (stale()) return false;
    if(me&&matchKind!=='computer'){ready[me]=false;send({t:'ready',ready:false});renderLobby();}
    const err = await cam.startCamera();
    if (err === 'cancelled' || stale()) { if (err !== 'cancelled') { cam.release(); } return false; }
    if (err) { msg(err); return false; }
    stopPreviewAnimation();tryOn.on = true;redrawThumbnails();
    cam.onError = e => msg('Hand tracking error: ' + e);
    cam.onLost = () => { stopTryOn(); msg('The camera stopped. Check the browser camera permission, then tap the camera button to try again.'); };
    applyOverlay();                                                    // tryOn.on: the puppet with everything worn, over the live picture
    const box = $('camBox');
    if (previewScreen()) $('liveBox').append(box); else { $('wearBox').append(box); $('storePreview').hidden = true; }     // Profile: the top window; Store: the Wearing card
    box.hidden = false;
    layoutPreview();
    camIndicator(true);
    let frames = 0;
    cam.onFrame = () => { frames++; };
    cam.run();
    msg('Camera on: hold up your hand.');
    setTimeout(() => { if (!frames && tryOn.on && my === tryOn.token) msg('The camera is on but the hand model produced no frames. Tap Stop camera and try again; if it repeats, reload the page.'); }, 6000);
    return true;
  } catch (e) {
    msg('Could not start the camera (' + (e?.message || e) + ').');
    return false;
  } finally { tryOn.busy = false; if (!tryOn.on) { try { cam?.release?.(); } catch { /* ignore */ } camIndicator(false); } updateTryOnButtons(); }
}
/** Camera off, preview back. Safe to call any time (also from show() when the screen is left). */
function stopTryOn() {
  tryOn.token++;                                                       // cancels a start that is still pending
  const was = tryOn.on || tryOn.busy;
  tryOn.on = false;
  if (was && cam && !SIM) { cam.release(); cam.onFrame = null; }
  if (was) camIndicator(false);
  const box = $('camBox');
  box.hidden = true; if (box.parentElement !== document.body) document.body.append(box);
  $('storePreview').hidden = false;
  if (was) { hookCamera();redrawThumbnails();renderViewPreview(effectiveStyle().mode);layoutPreview(); applyOverlay(); $('wearMsg').textContent = ''; updateTryOnButtons(); if (wearVisible()) startStoreAnim(); }
}
function updateTryOnButtons() {
  $('wearCamOff').hidden = !(tryOn.on || tryOn.busy);
  $('tryNow').hidden = !cust.on;
  const label=tryOn.busy?'Starting camera…':tryOn.on?'Stop camera':'Try on with camera';
  const text=tryOn.busy?'Starting…':tryOn.on?'■ Stop camera':'📷 Try on';
  for(const id of ['tryNow','tryBtn','storeSnap']){
    const button=$(id);
    button.title=label;
    button.setAttribute('aria-label',label);
    button.textContent=text;
  }
  $('tryNow').disabled=tryOn.busy||camBusy;
  $('tryBtn').disabled=tryOn.busy||camBusy;
  $('tryNow').setAttribute('aria-pressed',String(tryOn.on));
  $('storeSnap').disabled = tryOn.busy;
  if(currentScreen==='lobby')renderLobby();
}

function renderStats() {
  $('practiceStats').textContent='Against computer: '+practiceStats.wins+' wins · '+practiceStats.losses+' losses.';
  const m = stats.matches, fav = f => (f ? f.n + '  (' + f.times + '×)' : '-');
  $('stMatches').textContent = String(m); $('stWins').textContent = String(stats.wins); $('stLosses').textContent = String(stats.losses);
  $('stRate').textContent = m ? Math.round(100 * stats.wins / m) + '%' : '-';
  $('stFavShown').textContent = fav(stats.favouriteShown); $('stFavGuess').textContent = fav(stats.favouriteGuess);
}
$('statsBtn').onclick = () => { renderStats(); show('stats'); void social.openLeaderboard(); };
$('statsBack').onclick = () => show('menu');
$('statsReset').onclick = () => { if (typeof globalThis.confirm !== 'function' || globalThis.confirm('Reset all your stats?')) { stats.reset();practiceStats.reset(); renderStats(); } };
$('storePreview').onclick = () => {if(previewMotion.consumeClick())return; if ((storePreviewId||inv.baseId) === 'painting') { rerollPainting(); liveColor(); } };
$('storeBtn').onclick = () => { show('store'); renderStore(); };
$('profileStore').onclick = () => { show('store'); renderStore(); };
$('storeBack').onclick = () => show('menu');
$('storeDevTools').hidden=!DEVELOPMENT_TOOLS;
$('storeReset').onclick=()=>{
  if(!DEVELOPMENT_TOOLS)return;
  if(typeof globalThis.confirm==='function'&&!globalThis.confirm('Reset local Store unlocks? Earned items will be locked again and removed from your equipped look. Saved looks, profile and match stats stay saved.'))return;
  stopTryOn();inv.resetUnlocks();
 for(const pack of fighterPacks)store.set('ff-'+pack.id,'0');
 refreshFighterControls();storePreviewId=null;storePreviewColor=null;storeView.category='all';storeView.layer='all';storeView.reset=true;previewMotion.reset();syncStyle();renderStore();storeMsg('Store unlocks reset on this device.');
};
$('storeCustomise').onclick = () => { show('profile'); buildStyleCard(); renderProfile(); enterCust(); };
$('storeSnap').onclick = async () => { if(tryOn.on)stopTryOn();else return startTryOn(); };
$('wearCamOff').onclick = () => stopTryOn();
$('storeClear').onclick = () => { inv.clear(); syncStyle(); };

// ---------------------------------------------------------------------------------------------
// Game
// ---------------------------------------------------------------------------------------------
function adoptTrackedMatch(id){
  if(!service.enabled||!MATCH_ID.test(id||''))return;const room=link,currentGame=game;
  void service.request('/matches/'+id).then(async result=>{
    if(link!==room||game!==currentGame)return;const record=result.match;
    if(record.guest!==service.user?.id||!['pending','active'].includes(record.state))return;
    if(record.state==='pending')await service.request('/matches/'+id+'/accept','POST',{accept:true});
    if(link!==room||game!==currentGame)return;serverMatchId=id;friendOpponentId=record.host;serverMatchUsed=!!game;saveSession();if(inGame)saveLiveCheckpoint();else renderLobby();
  }).catch(()=>{});
}
function startGame() {
  setGen({ sd: newSeed() });                          // a new painting for every match: my seed, sent with each picture, so the opponent draws the same one
  serverMatchUsed=true;saveSession();
  token++;
  inGame = true;
  $('matchRecordStatus').hidden=true;$('matchRecordStatus').textContent='';
  game = newGame(settings);
  if(matchKind==='computer')computer?.start();
  round = null;
  fightLog = [];scoreRounds=[];liveCheckpoint=null;saveLiveCheckpoint(); streak = { side: null, n: 0 };
  setScene();
  for (const side of ['host', 'guest']) {
    const f = fighterEl(side);
    f.innerHTML = fighterSVG(side,side===me?fighterLook:opponentFighter);
    f.className = 'fighter idle';
  }
  $('topName').textContent = labelOf(other(me));
  $('botName').textContent = labelOf(me);
  renderHp('host'); renderHp('guest');
  for (const side of ['host', 'guest']) {contentEl(side).replaceChildren();$(panelOf(side)+'HandBadge').hidden=true;}
  $('roundLabel').textContent = 'ROUND 1';
  $('roleLabel').textContent = '';
  $('timerNum').textContent = settings.seconds;
  $('gameMenu').hidden=true;show('game');
  showBanner('GET READY', '', 2100);
  later(2500,()=>{if(me==='host')nextRound();else send({t:'advance',n:1});});
}

function renderHp(side, flashFrom = null) {
  const box = hpEl(side);
  box.replaceChildren();
  for (let i = 0; i < settings.hits; i++) {
    const seg = el('i', i >= game.health[side] ? 'lost' : '');
    if (flashFrom !== null && i >= game.health[side] && i < flashFrom) seg.classList.add('flash');
    box.append(seg);
  }
}

function nextRound() {
  if (!inGame || game.over) return;
  const n = game.round + 1;
  send({ t: 'round', n });
  beginRound(n);
}

const ROUND_INTRO_MS = 4100;
function beginRound(n) {
  token++;                                              // cancels anything left over from the previous round
  game.round = n;
  if(matchKind==='computer')computer?.begin(n,settings);
  const pointer = pointerFor(n);
  round = { n, pointer, endsAt:Date.now()+ROUND_INTRO_MS+settings.seconds*1000, phase: 'intro', reveal: null, guessMsg: null, resolved: false };
  $('roundLabel').textContent = 'ROUND ' + n;
  const pointing = pointer === me;
  $('mid').className = pointing ? 'point' : 'guess';
  $('roleLabel').replaceChildren(el('b', '', turnMessage(pointing)), el('small', '', (pointing ? 'hold up fingers; they guess' : 'guess how many they hold') + (shrinkNotice(settings, n) ? ' · ' + shrinkNotice(settings, n).toLowerCase() : '')));
  $('timerNum').textContent = settings.seconds;
  $('timerWrap').classList.remove('urgent');
  $('timerBar').firstElementChild.style.transform = 'scaleX(1)';
  for (const side of ['host', 'guest']) { contentEl(side).replaceChildren(); fighterEl(side).className = 'fighter idle'; $(panelOf(side)+'HandBadge').hidden=true; }
  releaseCamera();
  if(n===1&&!SIM&&!document.hidden&&cam)round.cameraPrep=prepareRoundCamera(cam);
  fx.wipe();
  const reduction=shrinkNotice(settings,n);
  showBanner(reduction || 'ROUND ' + n, reduction ? 'ROUND ' + n : '', 2000);   // a lower finger ceiling is announced here and stays in the middle bar
  later(2100, () => { showBanner(turnMessage(pointer === me), pointer === me ? 'Hold up your fingers! They will guess the number.' : 'Show your guess with your fingers!', 2000); sfx.roundStart(); });
  later(ROUND_INTRO_MS, startGuessPhase);
}

function prepareRoundCamera(target){
  const caption=setupCameraUI();
  hookCamera();
  const pending=Promise.resolve().then(()=>target.startCamera())
    .catch(error=>error.message||'Camera could not start');
  return {caption,pending};
}

async function startGuessPhase() {
  if(!round||round.phase!=='intro'||link?.grace)return;
  const t=token,target=cam;round.phase='guess';send({t:'phase',n:round.n});
  contentEl(other(me)).replaceChildren(el('div','thinking','✋ ???'));
  runTimer(settings.seconds);
  if(round.phase!=='guess')return;
  if(document.hidden){endGuessPhase(true);return;}
  if(SIM){setupCameraUI();return;}
  const {caption,pending}=round.cameraPrep||prepareRoundCamera(target);
  const err=await pending;
  if(t!==token||round?.phase!=='guess'||target!==cam)return;
  $('camBox').classList.remove('camera-starting');
  camIndicator(!err);
  $('flipBtn').disabled=!!err;
  $('camCaption').textContent=err||caption;
  if(!err)target.run();
}

/** A red "camera on" badge that is visible exactly while the camera is running. */
function camIndicator(on) { $('camLive').hidden = !on; }

let roundTick=null;
function runTimer(seconds){
  const t=token,end=round.endsAt;let lastWhole=seconds+1,id;
  const tick=()=>{
    if(t!==token||!round||round.phase!=='guess'){clearInterval(id);if(roundTick===tick)roundTick=null;return;}
    const left=Math.max(0,end-Date.now()),whole=Math.ceil(left/1000);
    $('timerNum').textContent=whole;$('timerBar').firstElementChild.style.transform='scaleX('+Math.min(1,left/(seconds*1000)).toFixed(3)+')';
    $('timerWrap').classList.toggle('urgent',whole<=2&&left>0);
    if(whole!==lastWhole){lastWhole=whole;if(whole<=3&&whole>0)sfx.tick();}
    if(left<=0){clearInterval(id);if(roundTick===tick)roundTick=null;endGuessPhase();}
  };
  roundTick=tick;id=setInterval(tick,100);id?.unref?.();tick();
}

// ---- both roles: your camera (or the simulator) fills the bottom panel. The pointer's fingers are the answer,
//      the guesser's fingers are the guess.
function setupCameraUI() {
  const pointing = round.pointer === me;
  const lim = curMin() ? ' (show 1 or 2 fingers)' : curMax() < 10 ? ' (max ' + curMax() + ')' : '';
  const caption = (pointing ? 'POINT: hold up your fingers' : 'GUESS: show the number with your fingers') + lim;
  const box = contentEl(me);
  if (SIM) {
    const wrap = el('div', 'sim');
    wrap.append(el('div', 'hint', caption));
    const btn = (label, onClick) => { const b = el('button', '', label); b.type = 'button'; b.onclick = onClick; return b; };
    const refresh = () => {
      for (const b of wrap.querySelectorAll('[data-count]')) b.classList.toggle('sel', Number(b.dataset.count) === cam.sim.count);
      for (const b of wrap.querySelectorAll('[data-g]')) b.classList.toggle('sel', (b.dataset.g || null) === cam.sim.gesture);
      wrap.querySelector('[data-nohand]').classList.toggle('sel', cam.sim.noHand);
    };
    for (let c = curMin(); c <= curMax(); c++) { const b = btn(String(c), () => { cam.set({ count: c }); refresh(); }); b.dataset.count = c; wrap.append(b); }
    if (pointing) for (const g of ['', 'middle', 'sideways']) { const b = btn(g || 'no gesture', () => { cam.set({ gesture: g || null }); refresh(); }); b.dataset.g = g; wrap.append(b); }
    const nh = btn('hide hand', () => { cam.set({ noHand: !cam.sim.noHand }); refresh(); }); nh.dataset.nohand = '1'; wrap.append(nh);
    box.replaceChildren(wrap);
    refresh();
    return;
  }
  const camBox = $('camBox');
  box.replaceChildren(camBox);
  camBox.hidden = false;
  camBox.classList.add('camera-starting');
  $('camCaption').textContent = caption;
  $('camCaption').className = pointing ? 'point' : 'guess';
  $('liveCount').textContent = '–';
  $('liveGesture').textContent = '';
  $('flipBtn').disabled = true;
  if (debugWanted) { cam.debug = true; debugPanel().show(true); }
  cam.onFrame = s => {
    dbg?.update(s);
    $('liveCount').textContent = s.count<curMin()?'Show 1 or 2':Math.min(s.count,curMax());
    $('liveGesture').textContent = s.gesture && !hideRude ? GESTURE_NAMES[s.gesture] : '';
  };
  return caption;
}

/** Front/back camera. Errors are written on the camera box itself (the lobby status line is not on screen during a match). */
$('flipBtn').onclick = async () => {
  if (!cam || SIM) return;
  const target=cam, currentToken=token;
  const active=()=>cam===target&&token===currentToken&&round?.phase==='guess';
  const b = $('flipBtn'); b.disabled = true;
  const cap = $('camCaption'), old = cap.textContent;
  try {
    const e = await target.flip();
    if (e&&active()) {
      cap.textContent = e;
      setTimeout(() => { if (active()&&cap.textContent === e) cap.textContent = old; }, 3500);
    }
  } catch (e) {
    if(active())cap.textContent = 'Could not switch camera (' + (e.message || e) + ')';
  } finally {
    if(active()){b.disabled = false; camIndicator(target.cameraOn);}
  }
};

// ---------------------------------------------------------------------------------------------
// In-match camera safety and diagnostics
// ---------------------------------------------------------------------------------------------
loadTuning();                                   // thresholds the player adjusted earlier (saved on this phone)
let dbg = null;                                 // the debug panel, built on first use
const debugPanel = () => (dbg = dbg || createDebugPanel(document.body));

/** If the camera stops by itself (permission taken away, another app, unplugged) the badge must go out and the player is told. */
function hookCamera() {
  if (!cam || SIM) return;
  applyOverlay();
  cam.onError = e => {                              // the tracking loop threw: say so on the screen instead of freezing silently
    $('camCaption').textContent = 'Hand tracking error: ' + e;
  };
  cam.onLost = () => {
    camIndicator(false);
    if (round?.phase === 'guess') {
      $('camCaption').textContent = 'Camera stopped. Check camera permission.';
      showBanner('CAMERA STOPPED', 'Check camera permission.', 2500);
      $('flipBtn').disabled = true;
    } else $('camBox').hidden = true;
    dbg?.show(false);
  };
}

let debugWanted = false;                        // the player's choice for in-match debugging; the panel is re-shown each round
$('dbgBtn').onclick = () => {
  if (!cam || SIM) return;
  debugWanted = !debugWanted;
  debugPanel().show(debugWanted);
  cam.debug = debugWanted;
};

function releaseCamera() {
  if (!cam || SIM) return;
  cam.release();
  cam.onFrame = null;
  cam.debug = false;
  dbg?.show(false);
  camIndicator(false);
  const camBox = $('camBox');
  camBox.classList.remove('camera-starting');
  camBox.hidden = true;
  if (camBox.parentElement !== document.body) document.body.append(camBox);
}

// ---- the timer ran out
function endGuessPhase(forceNoHand=false) {
  if (!round || round.phase !== 'guess') return;
  round.phase = 'waiting';
  let snap=cam?.snap(effectiveStyle())||{count:0,noHand:true,gesture:null,view:'puppet',skin:style.skin,hands:statesFromCount(0),photo:''};
  if(forceNoHand)snap={...snap,count:0,noHand:true,gesture:null,photo:'',view:'puppet',hands:statesFromCount(0),lm:null,dz:undefined,nv:undefined,pd:undefined,nf:undefined};
  if(!snap.noHand&&snap.count<curMin())snap={...snap,noHand:true,count:0};         // both phones snap at 0, in the style I chose (puppet/skeleton only in random matches)
  releaseCamera();
  if (round.pointer === me) {
    round.reveal = { count: snap.count, gesture: snap.gesture, noHand: snap.noHand, ...pictureOf(snap) };
    contentEl(me).replaceChildren(el('div', 'hint', 'Snap! Waiting for their guess…'));
    send({ t: 'reveal', n: round.n, ...round.reveal });
  } else {
    // the guess is the number of fingers you held up (a closed fist is 0); no hand at all = no guess
    round.guessMsg = { guess: snap.noHand ? null : snap.count, gesture: snap.gesture, ...pictureOf(snap) };
    contentEl(me).replaceChildren(el('div', 'hint', snap.noHand ? 'Time! No hand seen, so no guess.' : 'Locked in: ' + snap.count));
    send({ t: 'guess', n: round.n, ...round.guessMsg });
  }
  if(matchKind==='computer'){const reply=computer?.message();if(reply)onMessage(reply);}
  later(9000,()=>{if(round&&!round.resolved)showBanner('WAITING','Your opponent has not answered yet.',2500);});
  later(matchKind==='private'?300000:60000,()=>{if(round&&!round.resolved){if(continueAfterDrop('round-timeout'))return;send({t:'bye'});onLinkClosed('round-timeout');}});
  tryResolve();
}

/** A finished match, counted once: a win or a loss for me. */
function endOfMatch(won) {
  if (!game || game.statsDone) return;
  game.statsDone = true;
  matchStats().recordMatch(won);
  if(matchKind!=='computer'&&serverMatchId&&game.over&&game.winner){
    const id=serverMatchId,currentGame=game,st=$('matchRecordStatus');st.hidden=false;st.textContent='Saving match result…';
    void submitMatchResult(service,id,settings,scoreRounds,{skipIdle:skipPrivateIdle}).then(async result=>{
      if(game!==currentGame||serverMatchId!==id)return;
      st.textContent=result?.confirmed?'Result saved':'Waiting for opponent confirmation';
      if(!result?.confirmed){await sleep(1800);const saved=await service.request('/matches/'+id);if(game===currentGame&&serverMatchId===id&&saved.match?.state==='done')st.textContent='Result saved';}
    }).catch(()=>{if(game===currentGame&&serverMatchId===id)st.textContent='This result could not be saved online';});
  }

}

/** The finger limit for the round on screen (the host's setting, lower later in the match when "fewer fingers" is on). */
const curMax = () => effectiveMax(settings, round?.n || 1);
const curMin = () => effectiveMin(settings, round?.n || 1);

function tryResolve() {
  if (!round || round.resolved || !round.reveal || !round.guessMsg) return;
  round.resolved = true;
  round.phase = 'result';
  const { pointer } = round;
  // Cap the numbers for scoring while keeping the captured pose and its gesture.
  const max = curMax();
  let reveal = round.reveal.count > max ? { ...round.reveal, count: max } : round.reveal;
  let guessMsg = round.guessMsg.guess !== null && round.guessMsg.guess > max ? { ...round.guessMsg, guess: max } : round.guessMsg;
  if(reveal.count<curMin())reveal={...reveal,noHand:true};
  if(guessMsg.guess!==null&&guessMsg.guess<curMin())guessMsg={...guessMsg,guess:null};
  const result = resolveRound({ pointer, count: reveal.count, guess: guessMsg.guess, noHand: reveal.noHand });
  if (pointer === me) { if (!reveal.noHand) matchStats().recordShown(reveal.count); }          // what I held up
  else if (guessMsg.guess !== null) matchStats().recordGuess(guessMsg.guess);                  // what I guessed
  fightLog.push({ n: round.n, pointer, reveal, guessMsg, reason: result.reason });
  scoreRounds[round.n-1]=[reveal.noHand?null:reveal.count,guessMsg.guess];
  saveLiveCheckpoint();
  const before = { ...game.health };
  game = applyResult(game, result);
  // anti-grief: both phones see the same two messages, so both reach the same verdict
  const away = { host: false, guest: false };
  away[pointer] = !!reveal.noHand;
  away[other(pointer)] = guessMsg.guess === null;
  const verdict = trackIdle(idle, away);
  idle = verdict.idle;
  if (verdict.forfeit && !game.over && !skipPrivateIdle) game = { ...game, over: true, winner: other(verdict.forfeit), forfeit: verdict.forfeit };
  if (verdict.warn.includes(me)) later(2200, () => showBanner('NO HAND SEEN', skipPrivateIdle?'Move your hand into the camera view.':'Show your hand next round or you forfeit the match.', 2200, 'crit'));
  showReveal(pointer, reveal, guessMsg, result);
  playResult(result, reveal, before);
}

/**
 * The picture of a hand for the reveal. Real photos are shown in private matches or local computer practice (and only if I allow it);
 * everything else, and every fallback, is DRAWN here from the finger data, so a stranger can't push an image at me.
 */
function buildPicture(msg) {
  const photoView = !isSafeView(msg.view);
  if (photoView && msg.photo && allowPhotos() && (matchKind === 'computer' || showPhotos)) {
    const img = el('img');
    img.alt = 'Hand';
    img.src = msg.photo;
    return img;
  }
  const c = document.createElement('canvas');
  c.width = 240; c.height = 180;
  drawFromMessage(c.getContext('2d'), 240, 180, msg);
  return c;
}

// The same filter applies to both players in the reveal and the results history.
const hideGesturePicture = msg => hideRude && looksRude(msg);

function showMatchHand(side,msg,missing){
  const badge=$(panelOf(side)+'HandBadge');
  badge.hidden=missing||hideGesturePicture(msg);
  if(!badge.hidden){
    const hands=msg.hands?.length?msg.hands:statesFromCount(msg.count??msg.guess);
    drawFromMessage(badge.getContext('2d'),96,72,{...msg,hands,view:'puppet'});
  }
}

function showReveal(pointer, reveal, guessMsg, result) {
  showMatchHand(pointer,reveal,reveal.noHand);
  showMatchHand(other(pointer),guessMsg,guessMsg.guess===null);
  // the pointer's side: picture, number
  const card = el('div', 'reveal');
  if (!reveal.noHand && !hideGesturePicture(reveal)) card.append(buildPicture(reveal));
  const big = el('div', 'big', reveal.noHand ? '?' : String(reveal.count));
  big.append(el('small', '', reveal.noHand ? 'no hand seen' : 'fingers'));
  card.append(big);
  if (RUDE_GESTURES.includes(reveal.gesture) && !hideRude) card.append(el('span', 'badge', GESTURE_NAMES[reveal.gesture]));   // shown, never scored
  contentEl(pointer).replaceChildren(card);
  // the guesser's side: their fingers, the guess, and whether it was right
  const g = el('div', 'reveal');
  if (guessMsg.guess !== null && !hideGesturePicture(guessMsg)) g.append(buildPicture(guessMsg));
  const gb = el('div', 'big', guessMsg.guess === null ? '–' : String(guessMsg.guess));
  gb.append(el('small', '', guessMsg.guess === null ? 'no guess' : 'guess'));
  g.append(gb, el('span', result.reason === 'correct' ? 'badge ok' : 'badge no', result.reason === 'correct' ? 'CORRECT' : 'WRONG'));
  if (RUDE_GESTURES.includes(guessMsg.gesture) && !hideRude) g.append(el('span', 'badge', GESTURE_NAMES[guessMsg.gesture]));
  contentEl(other(pointer)).replaceChildren(g);
}

// ---------------------------------------------------------------------------------------------
// Fight animation
// ---------------------------------------------------------------------------------------------
function centerOf(side) {
  const r = fighterEl(side).getBoundingClientRect();
  const g = $('game').getBoundingClientRect();
  return { x: r.left + r.width / 2 - g.left, y: r.top + r.height / 2 - g.top };
}

function spark(side, strong, damage) {
  const p = centerOf(side);
  const s = el('div', 'spark' + (strong ? ' crit' : ''));
  s.style.left = p.x + 'px'; s.style.top = p.y + 'px';
  $('fx').append(s);
  setTimeout(() => s.remove(), 700);
  const d = el('div', 'dmg' + (strong ? ' crit' : ''), '-' + damage);
  d.style.left = p.x + 'px'; d.style.top = p.y + 'px';
  $('fx').append(d);
  setTimeout(() => d.remove(), 1200);
}

function playResult(result, reveal, before) {
  const text = describe(result, round.pointer, me);
  if (!result.target) {
    streak = { side: null, n: 0 };
    // a wrong guess is a BLOCK (the pointer defended); no hand / no guess is a plain miss
    if(result.reason==='miss'){
      const defender=round.pointer;
      later(500,()=>{fighterEl(other(defender)).classList.add('punch');sfx.whoosh();});
      later(735,()=>{
        fighterEl(defender).classList.add('block');sfx.block();
        const p=centerOf(defender);fx.burst(p.x,p.y,{color:'#93c5fd',power:.5});
        showBanner('BLOCKED',text,2000);
      });
    }else{
      sfx.miss();
      later(500,()=>showBanner('MISS',text,2000));
    }
    return finishRound(2800);
  }
  const target = result.target, attacker = other(target);
  later(500, () => { fighterEl(attacker).classList.add('punch'); sfx.whoosh(); });
  later(735, () => {
    fighterEl(target).classList.add('hit');
    // strength: 1 for a normal hit, more when it takes the last hit point, and a little more along a streak
    streak = streak.side === attacker ? { side: attacker, n: streak.n + 1 } : { side: attacker, n: 1 };
    const lethal = game.health[target] === 0;
    const strength = lethal ? 2 : 1 + Math.min(0.6, (streak.n - 1) * 0.25);
    const p = centerOf(target);
    spark(target, lethal, result.damage);
    fx.burst(p.x, p.y, { color: lethal ? '#f43f5e' : '#fde047', power: strength });
    fx.shake(strength); fx.flash(strength);
    sfx.hit(strength);
    if (navigator.vibrate) navigator.vibrate(lethal ? [60, 40, 90] : 50);
    renderHp(target, before[target]);
    if (streak.n >= 2) { fx.combo(streak.n, centerOf(attacker).x, centerOf(attacker).y); }
    showBanner('HIT!', text, HIT_MS, 'good');
  });
  later(1700, () => { for (const s of ['host', 'guest']) fighterEl(s).classList.remove('punch', 'hit', 'taunt', 'crit-fx'); });
  finishRound(2600 + (HIT_MS - 1300));      // the pause before the next round grows with the longer HIT! banner
}

function finishRound(ms) {
  later(Math.max(0, ms - 500), () => sfx.roundEnd());
  if (game.over) { later(ms, knockout); return; }
  later(ms+1500,()=>{if(me==='host')nextRound();else send({t:'advance',n:game.round+1});});
}

/** The final screen: every round as a column, player 1's hand above and player 2's below. A correct guess is tinted green. */
function renderCollage() {
  const box = $('collage');
  box.replaceChildren();
  box.hidden = fightLog.length === 0;
  if (!fightLog.length) return;
  const grid = el('div', 'cg');
  const lab = el('div', 'cg-lab');
  lab.append(el('div', 'cg-n', ''), el('div', 'cg-name', names.host + (me === 'host' ? ' (you)' : '')), el('div', 'cg-name', names.guest + (me === 'guest' ? ' (you)' : '')));
  grid.append(lab);
  const tile = (msg, isPointer, h) => {
    const none = isPointer ? msg.noHand : msg.guess === null;
    const correct = !isPointer && h.reason === 'correct';
    const t = el('div', 'cg-tile' + (correct ? ' ok' : ''));
    if (none) t.append(el('div', 'cg-none', 'No hand'));
    else if (hideGesturePicture(msg)) t.append(el('div', 'cg-none', 'Gesture hidden'));
    else t.append(buildPicture(msg));
    const value = isPointer ? (msg.noHand ? '?' : msg.count) : (msg.guess === null ? '–' : msg.guess);
    t.append(el('div', 'cg-cap', (isPointer ? 'showed ' : 'guessed ') + value));
    if (correct) t.append(el('div', 'cg-ok', 'GUESSED IT!'));
    return t;
  };
  for (const h of fightLog) {
    const col = el('div', 'cg-col');
    col.append(el('div', 'cg-n', 'Round ' + h.n));
    const hostPoints = h.pointer === 'host';
    col.append(tile(hostPoints ? h.reveal : h.guessMsg, hostPoints, h), tile(hostPoints ? h.guessMsg : h.reveal, !hostPoints, h));
    grid.append(col);
  }
  box.append(grid);
}

function knockout() {
  const loser = other(game.winner), winner = game.winner;
  endOfMatch(winner === me);
  fighterEl(loser).classList.remove('idle'); fighterEl(loser).classList.add('ko');
  fighterEl(winner).classList.remove('idle'); fighterEl(winner).classList.add('win');
  sfx.ko();
  { const p = centerOf(loser); fx.burst(p.x, p.y, { color: '#f43f5e', power: 2 }); fx.shake(2.2); fx.flash(2); }
  showBanner('K.O.', '', 3200, 'crit');
  later(3600, () => {
    inGame = false;
    const won = winner === me;
    $('overTitle').textContent = won ? 'YOU WIN!' : 'YOU LOSE';
    $('overText').textContent = game.forfeit ? names[game.forfeit] + ' showed no hand for ' + IDLE_ROUNDS + ' rounds in a row, so ' + names[winner] + ' wins by forfeit.' : names[winner] + ' wins ' + (game.health[winner]) + ' hit' + (game.health[winner] === 1 ? '' : 's') + ' to ' + game.health[loser] + '.';
    clearSession();                                    // the match is over: nothing to rejoin
    if (game.forfeit) {                                // anti-grief forfeit: no result screen, the match is simply over
      const why = names[game.forfeit] + ' showed no hand for ' + IDLE_ROUNDS + ' rounds in a row, so ' + names[winner] + ' wins by forfeit.';
      if (matchKind === 'random') {                    // strangers: nothing is held, back to the menu to find someone else
        resetAll();
        show('menu');
        menuMsg(why + ' Find another opponent when you are ready.', won ? false : true);
        return;
      }
      if (['private','computer'].includes(matchKind) && link && !(me === 'guest' && opponentGone)) {   // friends: both go back to the lobby, the room is kept
        backToLobby(why + ' The host can start another fight.', !opponentGone, !opponentGone);
        return;
      }
    }
    if (matchKind === 'random') {                      // strangers: the connection ends with the match, no rematch
      try { link?.close(); } catch { /* ignore */ }
      link = null;
      $('againBtn').hidden = true; $('settingsBtn').hidden = true;
      $('overMsg').textContent = 'Random matches end here. Find another opponent from the menu.';
    } else {
      $('againBtn').hidden = false; $('settingsBtn').hidden = false;
      $('settingsBtn').disabled = me === 'guest' && opponentGone;
      $('againBtn').disabled = me !== 'host';
      $('againBtn').textContent = me === 'host' ? (opponentGone ? 'Open the room again' : 'Play again') : 'Waiting for host…';
      $('overMsg').textContent = opponentGone ? 'Your opponent has left.' : '';
    }
    renderCollage();
    show('over');
    if (won) { sfx.win(); fx.confetti(); } else { sfx.lose(); fx.rain(); }
  });
}

/** After a fight: back to the lobby WITH the opponent still connected, to change arena / hands / sound before the next one. */
$('settingsBtn').onclick = () => {
  if (!['private','computer'].includes(matchKind) || !link || (inGame && game && !game.over)) return;
  if (me === 'host' && opponentGone) { backToLobby(''); return; }
  if (!link.open) {
    if(me==='host'&&matchKind==='private'){link.freeSeat();backToLobby('Your room is still open. Invite a player to join.');}
    else $('overMsg').textContent='The connection is reconnecting. Try again in a moment.';
    return;
  }
  stopTryOn();
  send({ t: 'lobby' });
  backToLobby('Back in the lobby: change anything you like, then press ready.', true, true);
};

$('againBtn').onclick = () => {
  if (me === 'host' && opponentGone && matchKind === 'private' && link) { backToLobby(''); return; }     // the guest left: reopen the room
  if(matchKind!=='computer'){if(me==='host'&&link?.open){send({t:'lobby'});backToLobby('Press Ready when you want to play again.',true,false);}return;}
  if (me !== 'host' || !link?.open||editingMatch||!ready.host||!ready.guest) return;
  send({ t: 'start', settings });
  startGame();
};

// ---------------------------------------------------------------------------------------------
// Reset
// ---------------------------------------------------------------------------------------------
function resetAll() {
  opponentFighter={};pendingFighter={};skipPrivateIdle=false;
  peerContactCard=null;myContactCard=null;matchFriends.clear();friendInvites.reset();
  serverMatchId=null;friendOpponentId=null;serverMatchUsed=false;serverStartBusy=false;
  $('matchRecordStatus').hidden=true;$('matchRecordStatus').textContent='';
  clearInterval(privateRelayTimer);privateRelayTimer=null;
  deadlines.clear();roundTick=null;
  const oldQueue=queueSearch;queueSearch=null;if(oldQueue)queueCleanup=Promise.all([queueCleanup,oldQueue.cancel()]).then(()=>{});
  token++;
  inGame = false;
  round = null;
  game = null;
  fightLog = [];scoreRounds=[]; streak = { side: null, n: 0 };
  fx.clearFx();
  releaseCamera();
  if (link) { link.closed = true; try { link.close(); } catch { /* ignore */ } }
  link = null;
  me = null;
  names = { host: '', guest: '' }; flags = { host: '', guest: '' };
  ready = { host: false, guest: false };
  settings = freshSettings();
  if (cam && !SIM) { try { cam.stream?.getTracks().forEach(t => t.stop()); } catch { /* ignore */ } }
  cam = null;camPreparation=null; camReady = false; camBusy = false; camAutoFailed = false;readyRequest=null;
  computer?.clear();computer=null;editingMatch=false;customiseReturn='menu';
  $('overStyleSlot').hidden=true;
  privateDraft=false;turnBasedDraft=false;createModeRequest++;
  $('createPrivateStatus').textContent='';
  randomFallback=null;
  matchKind = null; roomCodeRaw = ''; pendingGuest = null; autoStarted = false;
  clearTimeout(helloTimer);
  guestToken = null; opponentGone = false; netBadge(''); camIndicator(false);
  matchWaiter = null; hostWaiter = null;
  if (searching) { searchId++; setSearching(false); }
  $('camStatus').textContent = '';
  $('banner').replaceChildren();
  setBackground(fav.bg);
}

setBackground(fav.bg);
show('menu');
updateRejoin();
// A reload (or the browser killing the tab) must not end a private match: pick the session up again by itself.
const resumeSavedRoom=()=>{if(loadSession()&&!SIM&&!link&&!searching&&!joinPromptState&&!sharedRoom&&!sharedFriend&&!sharedTurn&&!notificationLink&&currentScreen==='menu')void $('rejoinBtn').onclick();};
if(isNative())globalThis.addEventListener?.('ff-native-resume-room',resumeSavedRoom,{once:true});
else setTimeout(resumeSavedRoom,0);
// keep the saved session fresh for as long as a private match lasts, so it only expires after the page has really been gone
setInterval(() => { if (link && me && matchKind === 'private' && !game?.over) saveSession(); }, 20000)?.unref?.();

// Installable app + offline start (needs HTTPS, so not on the plain-http dev server)
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator && location.protocol === 'https:') {
  // Updates: the new worker takes over by itself (skipWaiting + clients.claim). Reload once when that happens: straight away
  // on the menu, but never in the middle of a match, where a small banner asks instead.
  const hadWorker = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadWorker || reloading) return;
    if (!$('menu').hidden) { reloading = true; location.reload(); return; }
    const b = document.createElement('button');
    b.className = 'btn small'; b.type = 'button'; b.textContent = 'Update available: tap to refresh';
    b.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:60';
    b.onclick = () => { reloading = true; location.reload(); };
    document.body.append(b);
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }).catch(() => { /* not fatal */ });
}

// The camera must never stay on in the background: leave the page (home button, app switch, screen off) and it goes dark.
const camOff = () => {
  if(inGame&&round?.phase==='guess')endGuessPhase();
  if(round?.phase==='intro')round.cameraPrep=null;
  if(tryOn.on)stopTryOn();
  releaseCamera();
};
document.addEventListener?.('visibilitychange', () => { if (document.hidden) camOff(); else {deadlines.flush();roundTick?.();link?.nudge?.();redrawThumbnails();renderViewPreview(effectiveStyle().mode);} });
globalThis.addEventListener?.('pagehide', ()=>{saveSession();camOff();});
bindPageFocus(document, globalThis);                          // sound stops with the page (hidden tab, another app in front, window blurred) and resumes when it is visible AND focused
globalThis.addEventListener?.('online', () => link?.nudge?.());       // wifi / 4G came back: re-open the match link now, not at the next timer

if (missingIds.length) setTimeout(() => showFatal('This page is out of date (missing: ' + [...new Set(missingIds)].join(', ') + '). Reload it, or clear this site\'s data in the browser settings.'), 0);

bindStickyScroll($('stickyTop'),$('profile'));
bindStickyScroll($('storeSticky'),$('store'));

for(const id of ['storePreview','viewPreview'])bindPreviewDrag($(id),previewMotion,{enabled:()=>!tryOn.on&&wearVisible(),repaint:()=>startStoreAnim()});
$('viewPreview').onclick=()=>{if(previewMotion.consumeClick())return;if(inv.baseId==='painting'){rerollPainting();liveColor();}};
