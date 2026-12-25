import {CLOAK_SKINS} from './cloak.js';
import {selectTrackedRpsHand} from './lightning-round.js';
import {clearTrackingProfile,trackingProfile} from './tracking-compat.js';
import {labState,saveLab,uploadLab} from './performance-report.js';
import {map as arcadeCalls, styles as arcadeStyles} from './announcements/registry.mjs';
import {announcementTiming, roundAnnouncementPlan, rpsCalls, guessAnnouncement, signatureAnnouncement, LIGHTNING_TITLE_MS, FINAL_STRIKE_INTRO_MS, KNOCKOUT_TITLE_MS, OUTCOME_TITLE_MS} from './announcements/gameplay.mjs';
import {playCombatCue} from './animations/paired/combat-audio.mjs';
import {createEffectScope} from './audio.js';
import {createSparringBudget,createSparringSequence,mountSparring,sparringCatalogue,sparringStances,fingerGuessCatalogue,mountFingerGuess,selectFingerGuessAnimation} from './paired-combat.js';
import {COMBAT_ANIMATION_VERSION, REVEAL_MS, combatSeed, createCombatAttackPicker, combatAttackFamily, createCombatFinisherPicker, approvedCombatAnimation, createCombatAudio, playCombatAnimation} from './combat-animation.js';
import {fingerDebug} from './gestures.js';
import { chooseCpuPresentation, cpuReaction } from './cpu-presentation.js';
import { COMBO_MS as FINAL_COMBO_MS, FINISH_MS, FINISHERS, comboSequence, validCombo, comboObservationReason, stableComboFrame, chooseFinisher, animateFinisher } from './final-combo.js';
import {validCommitDigest,roundNonce,lockedValue,peerCommitDigest} from './peer-commit.js';
import {MatchPrivacy} from './match-privacy.js';
import {ResultsReplay} from './results-replay.js';
import {QuickEmotes} from './quick-emotes.js';
import {RPS, CHANT_MS, SHOOT_MS, EXPLAIN_MS, WARNING_MS, standaloneRpsBeat, readRps, confirmRpsChange, acceptInput, RPS_SETTLE_MS, lightningBefore, resolveRps, rpsDigest, rpsHand, rpsPose} from './lightning-round.js';
import { TERRAIN, stageSurface, terrainImage, groundedFall } from './arena-terrain.js';
import {trainRoofs,trainJump} from './title-train.js';
import { arenaThumbnail, panoramaHTML } from './arena-art.js';
import { arenaTrack, arenaFrameTheme, playableArena, PLAYABLE_ARENAS } from './arena-catalog.js';
import {MatchFriends} from './match-friends.js';
import {FriendInvites} from './friend-invites.js';
import { API_URL, ACCOUNTS_ENABLED, STAGING } from './service-config.js';
import { bindStickyScroll, revealStickyControl } from './panel-scroll.js';
import { initialFavourites } from './preferences.js';
import { DeadlineQueue, CAMERA_READY_TIMEOUT_MS, synchronizedStart } from './round-clock.js';
import { PreviewMotion, bindPreviewDrag } from './preview-motion.js';
import { DEVELOPMENT_TOOLS } from './dev-tools.js';
import { Service } from './service.js';
import { Matchmaker, matchmakingFailure } from './matchmaking.js';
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
import { sfx, music, announcer, VOICES, audioDiagnostics, animationEffects, createGameAnnouncementAudio, preloadAnnouncementEffects, bindPageFocus, TRACK_NAMES } from './audio.js';
import * as fx from './fx.js';
import { Link, RECONNECT_GRACE_MS, newCode, cleanCode, formatCode, privateId, randomId, CODE_LEN, newToken, validToken } from './net.js';
import { HandCam, SimCam } from './hands.js';
import { createWakeLock } from './wake.js';
import { drawFromMessage, drawPuppetPicture, drawViewPreview, drawSkeletonPicture, statesFromCount, previewHandPx, SKELETON_COLOR } from './avatars.js';
import { setMotionStrength } from './dynamics.js';
import { statesToLandmarks } from './puppet.js';
import { skinIds, getSkin, skinIdOf, loadUserSkins, isUserSkin } from './skins.js';
import { loadCatalog, catalog, filterCatalog, entryOf, resolveLoadout, stackToWire, gen, genWire, setGen, rerollPainting } from './cosmetics.js';
import { cleanGc, GC_MIN, GC_MAX, newSeed } from './generated.js';
import { CATEGORIES, CATEGORY_LABELS, LAYERS, LAYER_LABELS, MAX_STACK, PROFILE_LAYERS, SKELETON_STYLES, cleanSkelStyle, INTENSITY_MIN, INTENSITY_MAX, INTENSITY_DEFAULT, cleanColor } from './layers.js';
import { Inventory } from './inventory.js';
import { Stats } from './stats.js';
import { Looks, sameGetup, MAX_LOOKS } from './looks.js';
import { hsvToHex, hexToHsv, drawSV, svAt } from './colorpick.js';
import { unlockItem, unlockLabel, unlockProviderName } from './unlock.js';
import { ParticleSystem } from './particles.js';
import {
  NAME_MAX, DEFAULTS, normalizeSettings as normalizeRules, newGame, pointerFor, other, resolveRound, applyResult,
  sanitizeName, validGuessMsg, validReveal, validPhoto, normalizeView, viewOf, safeViewOf, isSafeView, RANDOM_SLOTS, RUDE_GESTURES, effectiveMax, effectiveMin, liveRoundSeconds, standaloneRpsSeconds, withoutLivePacing, autoCameraWanted, HIT_MS, newIdle, trackIdle, IDLE_ROUNDS, LEGACY_IDLE_ROUNDS,
} from './logic.js';
import { cleanName, uniqueName, flagEmoji, countryCode, countryFromText, isObscene } from './names.js';
import { FIGHTER_CHOICES, FIGHTER_SHAPES, FIGHTER_HEAD_SIZES, FIGHTER_BODY_SIZES, FIGHTER_PRESETS, cleanFighterLook, fighterColors, fighterSVG, backgroundHTML, BACKGROUNDS, GESTURE_NAMES } from './fighters.js';
import { isRudeMessage as looksRude, loadTuning } from './gestures.js';
import { createDebugPanel } from './debug.js';
import { hasRelay } from './ice.js';
import {submitMatchResult,MATCH_ID,mergeScoreRounds} from './match-results.js';
import {InviteNotifications} from './notifications.js';
import {completeNativeSignIn,cancelNativeSignIn,isNative} from './native-auth.js';

const startupModuleMs=performance.now();
let firstMenuReadyMs;
const missingIds = [];
let runtimeTrace;
/** A missing element must not stop the whole script (every handler after it would stay dead); it is reported on screen instead. */
const $ = id => document.getElementById(id) || (missingIds.push(id), document.createElement('div'));

/** Anything that goes wrong in the page is written on screen (in whichever message line is visible), so a silent failure can be reported. */
function showFatal(e) {
  const text = String(e?.message || e || 'unknown error');
  if (/ResizeObserver|^Script error/i.test(text)) return;
  console.warn('[FingerFight] runtime failure', e?.name||'Error', e?.stack);
  runtimeTrace?.('runtime-failure',e);
  for (const id of ['camStatus', 'lobbyMsg', 'menuMsg']) { const m=$(id);m.textContent='Something went wrong. Check match diagnostics for details.';m.classList.add('err'); }
}
globalThis.addEventListener?.('error', ev => showFatal(ev.error || ev.message));
globalThis.addEventListener?.('unhandledrejection', ev => showFatal(ev.reason));
const perfQuery=new URLSearchParams(location.search);
const performanceDebug=(STAGING||DEVELOPMENT_TOOLS)&&perfQuery.get('dev')==='1';
const labGameplay=STAGING&&perfQuery.get('lab')==='1'&&labState().gamePending===true;
const focusedGameplay=labGameplay&&perfQuery.get('gameplay')==='1';
const cameraXChoice=STAGING&&globalThis.Capacitor?.Plugins?.CameraXTracking;
const trackingMode=STAGING?({worker:'accelerated'}[perfQuery.get('inference')]??perfQuery.get('inference')??'auto'):'auto';
const inferenceWidth=perfQuery.has('width')?Number(perfQuery.get('width')):undefined;
const normalizeSettings=value=>{
  const rules=normalizeRules(value);
  return {...rules,maxFingers:Math.min(5,rules.maxFingers)};
};
const minimalRuntime=performanceDebug&&perfQuery.get('minimal')==='1';
const poseComparison=performanceDebug&&perfQuery.get('camera')==='compare';
const SIM = DEVELOPMENT_TOOLS && new URLSearchParams(location.search).has('sim');   // ?sim=1: no camera, set the hand by tapping (for testing)
const PROTOCOL = 2;
let peerNormalCommit=false,peerPairedCombat=false,peerPairedVariety=false,peerArcadeIntro=false,peerArcadeRecovery=false,peerIntroSpacing=false,practicePresentationSeed=0,presentationMatchTicket=null;
let peerLightningWindow=3000;
let finalCombo=null, previousFinisher=null, signatureCleanup=null, pendingComboStart=null;
let peerExpandedLightning=false;
const chooseCombatAttack=createCombatAttackPicker(),chooseCombatFinisher=createCombatFinisherPicker();
let peerCombatAnimations=false, activeCombatAnimation=null;
const combatCapability = STAGING ? {combatAnimations: COMBAT_ANIMATION_VERSION, expandedLightning: 1, pairedCombat: 1, pairedVariety: 1, arcadeIntro: 1, arcadeRecovery: 1, introSpacing: 1} : {};
const liveAttackFamily=()=>combatAttackFamily(settings.gameMode==='rps',matchKind==='computer'||(combatCapability.expandedLightning===1&&peerExpandedLightning));
const useCombatAnimations = () => STAGING && (matchKind==='computer' || peerCombatAnimations);
let peerStandaloneRps=false, peerFinalCombo=false, peerRpsStrike=false, peerRpsPacing=false;
let peerLightning=false, lightningPlayed=false, lightningScored=false;

// ---------------------------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------------------------
let link = null;
let me = null;                          // 'host' | 'guest'
let names = { host: '', guest: '' };
let flags = { host: '', guest: '' };       // optional 2-letter country codes the players chose to show (never derived from an IP address)
let pendingFlag = '', peerCameraClock=false,peerInputAck=false,peerIdleFive=false;
let profile = null;                     // set below: name lives in the input, the rest here (see "Profile")
let settings = { ...DEFAULTS };                   // replaced by freshSettings() once the profile is read
let ready = { host: false, guest: false };   // camera + hand model ready on that phone
let cam = null, camReady = false, matchCamera, closeGesturePractice;
function getMatchCamera(){
  return matchCamera ??= SIM ? new SimCam() : new HandCam($('video'), $('overlayCanvas'));
}
let camBusy = false, camAutoFailed = false, readyRequest = null;
let game = null;                        // see logic.js newGame()
let round = null;                       // the round in progress
let streak = { side: null, n: 0 };      // consecutive landed hits by one side (combo pulse)
let scoreRounds=[], skipPrivateIdle=false;
let lastMatchMax=null;
let fightLog = [];                       // every resolved round of this game, for the final collage
let inGame = false;
const wake = createWakeLock();                 // screen stays on while the game screen is showing
let idle = newIdle();                          // consecutive rounds each player showed no hand (anti-grief)
let token = 0;                          // bumped to cancel pending timeouts from an old round or game

let socialController=null;
let privateRelayTimer=null;
let serverMatchId=null,friendOpponentId=null,serverMatchUsed=false,serverStartBusy=false;
let computer=null,editingMatch=false,camPreparation=null,storePreviewId=null,storePreviewColor=null;
let matchKind = null;                   // 'private' (friends, long code) | 'random' (strangers: puppet/skeleton only)
let roomCodeRaw = '';                   // the private match code, without dashes
let pendingGuest = null;                // private match: a guest waiting for the host to accept
let hideRude = store_get('ff-rude') !== '0';   // default ON: never show a rude gesture, only the number (my own choice, on my phone)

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
let lobbyPanel=null,lobbyMusicPreview=null,panelTrigger=null,handEditorActive=false;
let muteOpponentEmotes=store.get('ff-mute-emotes')==='1';
let emoteLink, emoteGuest;

function emoteContext(){
  const space=currentScreen;
  if(!me||!['lobby','game','over'].includes(space)||turnBasedDraft)return null;
  const localOnly=matchKind==='computer'||space==='over'&&!link?.open;
  const seated=!!(names.host&&names.guest&&link?.roomId);
  const remote=!localOnly&&seated&&link.open?other(me):null;
  return {
    space,side:me,remote,room:localOnly?'local-reactions':link?.roomId,
    canSend:localOnly||!!remote,
    presentationAllowed:()=>!appInBackground()&&!lobbyPanel&&!handEditorActive,
    anchor:side=>space==='lobby'?$(side+'PlayerRow'):
      $((side===me?'local':'remote')+(space==='game'?'Match':'Result')+'Emote'),
    rig:side=>space==='lobby'?$(side+'LobbyArt'):space==='game'?fighterEl(side):
      $((side===me?'local':'remote')+'ResultArt'),
  };
}

function emoteFighter(side) {
  const look=side===me?fighterLook:opponentFighter;
  return fighterSVG(side,look,{effects:false,grounded:true});
}

const quickEmotes=new QuickEmotes({
  doc:document,context:emoteContext,fighter:emoteFighter,muted:()=>muteOpponentEmotes,trace:matchTrace,
  hand:()=>{
    const selected=effectiveStyle();
    return {skin:skinIdOf(selected.skin),lay:stackToWire(selected.stack),bc:cleanColor(selected.baseColor),...genWire(selected.skin)};
  },
  send:event=>link?.send(event),
});

function refreshEmoteControls(){
  const context=emoteContext();
  if(emoteLink!==link||emoteGuest!==names.guest){
    quickEmotes.reset();
    emoteLink=link;emoteGuest=names.guest;
  }
  const connected=!!context?.canSend;
  const practice=matchKind==='computer';
  for(const side of ['host','guest']){
    const show=side===me&&connected;
    $(side+'LobbyEmote').hidden=!show;
    const art=$(side+'LobbyArt');
    art.classList.toggle('emote-tappable',show);
    art.onclick=show?()=>quickEmotes.toggle($(side+'LobbyEmote')):null;
  }
  $('gameEmote').hidden=!connected;
  $('fighterEmote').hidden=!connected;
  $('muteEmotes').parentElement?.classList.toggle('emote-inapplicable',practice);
  $('localResultEmote').setAttribute('aria-disabled',String(!connected));
}

for(const id of ['hostLobbyEmote','guestLobbyEmote','gameEmote','fighterEmote','localResultEmote'])quickEmotes.bind($(id));
$('muteEmotes').checked=muteOpponentEmotes;
$('muteEmotes').onchange=()=>{
  muteOpponentEmotes=$('muteEmotes').checked;
  store.set('ff-mute-emotes',muteOpponentEmotes?'1':'0');
  if(muteOpponentEmotes&&me)quickEmotes.remove(other(me));
};

const lobbyPanels={
  rules:['rulesOverlay','openRules','closeRules'],
  fighter:['fighterOverlay','openFighter','closeFighter'],
  arena:['lobbyArena','openArena','closeArena'],
  music:['lobbyMusic','openMusic','closeMusic'],
  setup:['setupOptions','profileAppSettings','setupOptionsDone'],
  invite:['friendInvitePicker','inviteFriendsBtn','friendInviteClose'],
};
function placeJoinPrompt(){
  const panel=currentScreen==='lobby' && (handEditorActive?$('handEditorBody'):
    lobbyPanel?$(lobbyPanels[lobbyPanel][0]).querySelector('.lobby-panel-body'):null);
  const prompt=$('joinPrompt');
  if(panel&&pendingGuest){if(prompt.parentElement!==panel)panel.prepend?.(prompt);}
  else if(prompt.parentElement!==$('lobbyJoinSlot'))$('lobbyJoinSlot').append(prompt);
}
function openLobbyPanel(name,trigger){
  if(tryOn.inline)stopTryOn();
  if(lobbyPanel||handEditorActive||!(currentScreen==='lobby'||currentScreen==='profile'&&['fighter','arena','music','setup'].includes(name)||currentScreen==='over'&&name==='fighter'))return;
  quickEmotes.clear();
  lobbyPanel=name;
  const [id,opener,close]=lobbyPanels[name];
  panelTrigger=trigger||opener;
  $(id).hidden=false;
  $(currentScreen==='lobby'?'lobbyMain':currentScreen).inert=true;
  const body=$(id).querySelector('.lobby-panel-body');
  if(body)body.scrollTop=0;
  const profile=currentScreen==='profile';
  if(name==='arena'){
    renderMenuArenaPreference();
    for(const id of ['randomArena','bgPicker'])$(id).hidden=profile;
    for(const id of ['randomFavArena','favBgPicker'])$(id).hidden=!profile;
  }
  if(name==='music'){
    $('matchArenaMusic').setAttribute('aria-pressed',String(profile?fav.music<0:settings.musicMode==='arena'));
    for(const id of ['musicPreviewNote','musicPicker'])$(id).hidden=profile;
    $('favSongPicker').hidden=!profile;
  }
  if(name==='fighter'){
    $('fighterSlotLobby').append($('fighterOptions'));
    $('fighterOptions').open=true;
    renderFighterEditor();
  }
  const loading=name==='invite'?friendInvites.open():undefined;
  if(currentScreen==='lobby')renderLobby();
  $(close).focus?.();
  return loading;
}
function closeLobbyPanel(refresh=true){
  if(!lobbyPanel)return;
  const name=lobbyPanel;
  const [id]=lobbyPanels[name],opener=panelTrigger;
  lobbyPanel=null;panelTrigger=null;
  $(id).hidden=true;
  $(currentScreen==='lobby'?'lobbyMain':currentScreen).inert=false;
  if(name==='invite')friendInvites.close();
  if(name==='music'){lobbyMusicPreview=null;if(['lobby','profile'].includes(currentScreen))playArenaMusic(arenaTrack(menuArena));}
  if(name==='fighter'){
    $('fighterOptions').open=false;
    if(currentScreen==='profile')$('fighterSlotProfile').append($('fighterOptions'));
  }
  placeJoinPrompt();
  if(!refresh)return;
  if(currentScreen==='lobby')renderLobby();
  $(opener).focus?.();
}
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
  if(currentScreen==='asyncMatch'&&asyncFromGames){$('asyncMatchBack').onclick();return;}
  if(currentScreen==='game'&&!$('gameMenu').hidden&&!$('playerReport').open){setGameMenu(false);navPush();return;}
  if($('playerReport').open){closePlayerReport();navPush();return;}
  if(quickEmotes.close(true)){navPush();return;}
  if(handEditorActive){navPush();closeHandEditor();return;}
  if(lobbyPanel){navPush();closeLobbyPanel();return;}
  if (currentScreen === 'lobby' || currentScreen === 'game' || currentScreen === 'over') {
    if (askLeave(currentScreen)) leave(); else navPush();   // "stay": put the entry back, the room and the connection are untouched
  }
  else show('menu');
});

function show(id) {
  const changed=id!==currentScreen;
  if(changed){
    cancelArcade();
    closeRandomModePicker();
    sfx.stopMatch();
    setGameMenu(false);
    closePlayerReport();
    quickEmotes.clear();
    if(handEditorActive)closeHandEditor(false);
    if(lobbyPanel)closeLobbyPanel(false);
  }
  if(currentScreen==='profile'&&id!=='profile'){closeGesturePractice?.();finishInstallSetup();}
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
  if(changed&&(id==='menu'||id==='activeGames'))queueMicrotask(()=>void refreshAsyncMatches());
  refreshEmoteControls();
  if(id==='game')alignMatchScenery();
  if(changed){if(id==='over')resultsReplay.enter();else resultsReplay.exit();}
  if(id!=='menu'){if(joinPromptState)closeJoinPanel();menuMsg('');}
  if (['profile','store','lobby','over'].includes(id)) previewMotion.reset();
  wake.want(id === 'game');
  // the style and sound cards are shared by the Profile screen and the lobby: the same controls, so nothing is duplicated or out of step
  $('custOnly').hidden = !['profile','lobby'].includes(id);                // customise / try-on lives in the Profile only (the lobby shares the opponent-view part)
  if (id === 'store') { $('wearSlotStore').append($('wearCard')); layoutWear('store'); }
  if (id === 'profile') { $('fighterSlotProfile').append($('fighterOptions'));$('styleSlotProfile').append($('styleCard')); $('appSlotProfile').append($('appCard')); layoutWear('profile'); renderProfileItems(); }
  else if (id === 'lobby') { $('fighterSlotLobby').append($('fighterOptions'));$('fighterOptions').open=lobbyPanel==='fighter';if(!handEditorActive)$('styleSlot').append($('styleCard')); $('appSlot').append($('appCard'));$('appCard').append($('privacyControls'));layoutWear('profile');renderProfileItems(); }
  else if(id==='over'&&!$('overStyleSlot').hidden){$('overStyleSlot').append($('styleCard'));layoutWear('profile');}
  if (id === 'menu') {if(changed)rotateMenuArena();paintMenuFighters();void recoverContinuation();updateRejoin();void refreshMenuInvites();}
  if (id === 'game' || id === 'over') { if (currentMusic >= 0) playArenaMusic(currentMusic); }   // a match: the arena's loop (lazy, silent if the file is missing)
  else if(id==='lobby'){setScene();playArenaMusic(arenaTrack(menuArena));}
  else {appScene();if(id==='profile')setBackground(fav.bg<0?menuArena:fav.bg);}
  if (id === 'profile') {
    renderFav();

  }
  if(id==='lobby'){renderViewPreview(style.mode);if(changed)prepareArcadeRenderer();}
  if(changed&&['lobby','profile','store','inventory'].includes(id))void prepareCosmeticCatalogue();
  navSync(id);
  if(id==='menu')firstMenuReadyMs??=performance.now();
}

let currentBg = -1, currentMusic = -1;
/** The scenery only; the music is its own choice (setMusic). */
function setBackground(index) {
  const i=playableArena(index);
  if (i === currentBg) return;
  if(minimalRuntime){
    currentBg=i;
    $('scenery').replaceChildren();
    $('titleScenery').replaceChildren();
    return;
  }
  currentBg = i;
  $('stage').className = 'bg-' + i;
  $('scenery').innerHTML = backgroundHTML(i);
  $('titleScenery').dataset.arena=i;
  $('titleScenery').innerHTML = panoramaHTML(i,{scroll:true});
}

// ---- favourite background + song (Profile): the menus wear the background and play the song; a new room starts with both (the host can still change them in the lobby)
const fav=initialFavourites(store_get,BACKGROUNDS.length,TRACK_NAMES.length,
  Math.random,PLAYABLE_ARENAS);
const savedArena=store_get('ff-favbg')??store_get('ff-bg');
fav.bg=savedArena===null||savedArena==='-1'?-1:playableArena(fav.bg);
let menuArena=Number(store_get('ff-last-menu-arena')??-1);
let pinnedMenuArena=Number(store_get('ff-pinned-menu-arena')??-1);
if(!PLAYABLE_ARENAS.includes(pinnedMenuArena))pinnedMenuArena=-1;
function renderMenuArenaPreference(){
  const button=$('pinMenuArena');
  button.textContent=pinnedMenuArena<0?'Off':'On';
  button.setAttribute('aria-checked',String(pinnedMenuArena>=0));
  button.classList.toggle('on',pinnedMenuArena>=0);
  button.disabled=currentScreen==='lobby'&&(me!=='host'||matchKind==='random');
}
function pinMenuArena(arena){
  pinnedMenuArena=arena;
  store.set('ff-pinned-menu-arena',String(arena));
  renderMenuArenaPreference();
}
$('pinMenuArena').onclick=()=>{
  if($('pinMenuArena').disabled)return;
  pinMenuArena(pinnedMenuArena>=0?-1:currentScreen==='profile'?(fav.bg<0?currentBg:fav.bg):settings.background);
};
function rotateMenuArena(){
  menuArena=pinnedMenuArena>=0?pinnedMenuArena:pickDifferent(PLAYABLE_ARENAS,menuArena);
  store.set('ff-last-menu-arena',String(menuArena));
}
rotateMenuArena();
if(fav.music>=0)fav.music=arenaTrack(fav.music);
if(store_get('ff-favsong')!==String(fav.music))store.set('ff-favsong',String(fav.music));
/** The scene outside a match (menu, Profile, Store, Stats...): the favourite background, and the favourite song if there is one. */
function appScene() {
  setBackground(menuArena);
  playArenaMusic(arenaTrack(menuArena));
}
/** Picking in the Profile takes effect at once (live preview) and is remembered on this phone. */
function setFav(change) {
  if ('bg' in change) { fav.bg = change.bg===-1?-1:playableArena(change.bg); store.set('ff-favbg', String(fav.bg)); }
  if ('music' in change) { fav.music = Number.isInteger(change.music) && change.music >= 0 && change.music < TRACK_NAMES.length ? arenaTrack(change.music) : -1; store.set('ff-favsong', String(fav.music)); }
  if('bg' in change&&fav.bg>=0&&pinnedMenuArena>=0)pinMenuArena(fav.bg);
  if('bg' in change){setBackground(fav.bg<0?menuArena:fav.bg);if(fav.music<0)playArenaMusic(arenaTrack(currentBg));}
  if('music' in change){sfx.unlock();playArenaMusic(fav.music<0?arenaTrack(fav.bg<0?menuArena:fav.bg):fav.music);}
  // An explicit Profile change also updates previously saved match defaults.
  const defaults=matchDefaults();
  for(const mode of ['finger','rps']){
    const saved=defaults[mode]?.settings;
    if(!saved)continue;
    if('bg' in change){if(fav.bg<0)delete saved.background;else saved.background=fav.bg;}
    if('music' in change){saved.musicMode=fav.music<0?'arena':'specific';if(fav.music<0)delete saved.music;else saved.music=fav.music;}
  }
  if(defaults.finger||defaults.rps)store.set(MATCH_DEFAULT_KEY,JSON.stringify(defaults));
  renderFav();
}
function renderFav() {
  const bgBox = $('favBgPicker'), songBox = $('favSongPicker');
  $('profileArenaMini').innerHTML=arenaThumbnail(fav.bg<0?menuArena:fav.bg);
  $('profileArenaLabel').textContent=BACKGROUNDS[fav.bg]||'Random';
  $('profileMusicLabel').textContent=TRACK_NAMES[fav.music]||'Match arena';
  const scroll=bgBox.scrollTop, trackScroll=songBox.scrollTop;
  bgBox.replaceChildren(); songBox.replaceChildren();
  $('randomFavArena').setAttribute('aria-pressed',String(fav.bg===-1));
  PLAYABLE_ARENAS.forEach(i => {
    const name=BACKGROUNDS[i];
    const b=arenaPreviewButton(name,i);
    b.classList.toggle('sel',i===fav.bg);
    b.onclick=()=>setFav({bg:i});
    bgBox.append(b);
  });

  PLAYABLE_ARENAS.forEach(i=>{
    const name=TRACK_NAMES[i];
    const s = el('button', 'song' + (i === fav.music ? ' sel' : ''), name); s.type = 'button'; s.dataset.value = String(i); s.onclick = () => setFav({ music: i });
    songBox.append(s);
  });
  bgBox.scrollTop=scroll;songBox.scrollTop=trackScroll;
}
$('randomFavArena').onclick=()=>{
  setFav({bg:-1});
  setBackground(pickDifferent(PLAYABLE_ARENAS,currentBg));
  if(fav.music<0)playArenaMusic(arenaTrack(currentBg));
};
function playArenaMusic(index){
  if(minimalRuntime)return;
  try{
    const result=index===null?music.stop():music.setArena(index);
    Promise.resolve(result).catch(error=>matchTrace('audio-failure',error));
  }catch(error){matchTrace('audio-failure',error);}
}
function setMusic(i) {
  currentMusic = i;
  if(currentScreen==='game'||currentScreen==='over')playArenaMusic(i);
}
/** Shows the match's background and plays its music: two separate settings. */
function setScene() { setBackground(settings.background); setMusic(settings.music); }

const deadlines=new DeadlineQueue();
function later(ms,fn){const t=token;deadlines.after(ms,fn,()=>t===token);}

let arcadeController, arcadeRunStyle, arcadePreview, createAnnouncements, arcadeRendererRequest;
function prepareArcadeRenderer(){
  if(minimalRuntime||!STAGING||createAnnouncements)return;
  arcadeRendererRequest??=import('./announcements/controller.mjs').then(module=>{
    createAnnouncements=module.createAnnouncements;
  }).catch(()=>{arcadeRendererRequest=null;});
}
const arcadeEnabled=()=> !minimalRuntime&&STAGING&&typeof Element!=='undefined'&&typeof Element.prototype.animate==='function';
const sharedArcadeIntro=()=> STAGING&&(matchKind==='computer'||peerArcadeIntro);
const sharedArcadeRecovery=()=>STAGING&&(matchKind==='computer'||peerArcadeRecovery);
const arcadePreference=$('announcementStyle');
const cleanArcadeStyle=value=>arcadeStyles.some(style=>style.id===value)?value:'steel';
try{arcadePreference.value=cleanArcadeStyle(localStorage.getItem('ff-arcade-style'));}catch{}
arcadePreference.onchange=()=>{try{localStorage.setItem('ff-arcade-style',arcadePreference.value);}catch{}};
function cancelArcade(){arcadeController?.cancel();}
const arcadeStyle=()=>arcadePreview?.style??arcadeRunStyle??cleanArcadeStyle(arcadePreference.value);
function matchArcade(){
  const layer=$('combatAnnouncements');
  arcadeController??=createAnnouncements(layer,{audio:createGameAnnouncementAudio(),onError:error=>matchTrace('announcement-audio',error)});
  return arcadeController;
}
function playArcade(id, ms, options={}){
  const call=arcadeCalls[id];
  if(!arcadeEnabled()||!createAnnouncements||!call||ms<50||appInBackground())return false;
  const layer=$('combatAnnouncements');
  layer.classList.toggle('phone', matchMedia('(max-width: 699px) and (orientation: portrait)').matches);
  try{
    const handle=matchArcade().start(id,{
      durations:announcementTiming(id,ms),style:arcadeStyle(),
      effectQuality:arcadePreview?.quality??'low',reducedMotion:arcadePreview?.reduced??(perfModes.has('titles')||fx.reducedMotion()),
      voiceStyle:arcadePreview?.voice===false?'off':announcer.style,
      ...options,autoplay:false,
    });
    $('banner').replaceChildren();
    if(options.offset)handle.seek(options.offset);
    handle.resume();
    matchTrace('announcement',null,{id,label:options.label??call.text,ms,offset:options.offset??0});
    return true;
  }catch(error){matchTrace('announcement-render',error);return false;}
}
function preloadArcade(ids){
  if(!arcadeEnabled()||perfModes.has('audio'))return;
  const style=arcadeStyles.findIndex(entry=>entry.id===(arcadeRunStyle??cleanArcadeStyle(arcadePreference.value)));
  preloadAnnouncementEffects(style,ids.map(id=>arcadeCalls[id].tone));
  announcer.preload(ids.map(id=>arcadeCalls[id].voice).filter(Boolean));
}
function showCombatCue(id, label, ms, fallbackClass='', options={}){
  if(!playArcade(id,ms,options))showBanner(label,'',ms,fallbackClass,arcadeCalls[id]?.voice);
}
function showSignatureCue(id,label,ms){
  const call=signatureAnnouncement(id,label);
  if(!playArcade(call,ms,{label:label.toUpperCase(),lines:null}))
    showBanner(label,settings.gameMode==='rps'?'SIGNATURE ATTACK':'LIGHTNING COMBO',ms,'lightning-move');
}
function plannedIntroduction(n,role){
  const plan=roundAnnouncementPlan(n,role,sharedArcadeRecovery(),matchKind==='computer'||peerIntroSpacing);
  preloadArcade([...plan.map(cue=>cue.id),...(role?['hit','blocked']:[])]);
  prepareArcade(plan);
  return plan;
}
function prepareArcade(cues){
  if(!arcadeEnabled()||!createAnnouncements)return;
  try{for(const cue of cues)matchArcade().prepare(cue.id,{...cue,style:arcadeStyle()});}
  catch(error){matchTrace('announcement-preparation',error);}
}
function prepareArcadeRhythm(){
  prepareArcade(rpsCalls.map(id=>({id})));
}
const introductionLength=plan=>(plan??[]).reduce((total,cue)=>total+cue.ms+(cue.gap??0),0);

function showBanner(big, small = '', ms = 900, cls = '', voiceCue) {
  if(minimalRuntime)return;
  const b = $('banner');
  b.className = 'arena-announcement '+cls;
  b.dataset.motion=cls.includes('cue')?'beat':cls.includes('move')?'sweep':cls.includes('warning')?'alarm':
    /FIGHT!|HIT|ATTACK|BLOCKED|FINISHING BLOW|FINAL STRIKE|VICTORY|DEFEAT|DRAW|LIGHTNING ROUND/i.test(big)?'impact':'rise';
  b.style.setProperty?.('--announce-ms',ms+'ms');
  b.replaceChildren();
  const e = document.createElement('b'); e.textContent = big; b.append(e);
  if (small) { const s = document.createElement('small'); s.textContent = small; b.append(s); }
  const stamp=b.firstElementChild,context=token;
  if(voiceCue)void announcer.play(voiceCue,{ttl:ms,current:()=>token===context&&b.firstElementChild===stamp});
  later(ms,()=>{if(b.firstElementChild===stamp)b.replaceChildren();});
}

const panelOf = side => (side === me ? 'bottom' : 'top');
const fighterEl = side => $(panelOf(side) + 'Fighter');
const hpEl = side => $(panelOf(side) === 'top' ? 'topHp' : 'botHp');
const contentEl = side => $(panelOf(side) + 'Content');
const send = obj => {try{link?.send(obj);}catch(error){matchTrace('transport-send-failure',error);}};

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
const MATCH_DEFAULT_KEY='ff-match-defaults';
function matchDefaults(){
  try{return JSON.parse(store_get(MATCH_DEFAULT_KEY))||{};}catch{return {};}
}
function baseMatchSettings(){
  const arena=fav.bg<0?pickDifferent(PLAYABLE_ARENAS):fav.bg;
  return normalizeSettings({...DEFAULTS,...(!SIM?{quickRounds:true,adaptiveTimer:true}:{}),background:arena,music:fav.music>=0?fav.music:arenaTrack(arena),musicMode:fav.music>=0?'specific':'arena'});
}
function freshSettings(mode=matchDefaults().mode){
  const key=mode==='rps'?'rps':'finger';
  const saved=matchDefaults()[key]?.settings;
  return normalizeSettings({...baseMatchSettings(),...saved,...(saved?.musicMode==='random'?{music:pickDifferent(PLAYABLE_ARENAS)}:{}),gameMode:key,
    ...(key==='rps'?{adaptiveTimer:false,continueByTurn:false}:{})});
}
const invitationParams=new URLSearchParams((location.hash||'').slice(1));
const sharedRoom=invitationParams.get('room'), sharedTurn=invitationParams.get('turn');
const cleanTurnCode=value=>{const code=String(value||'').toUpperCase().replace(/[^A-Z0-9]/g,'');return /^T[A-HJ-NP-Z2-9]{16}$/.test(code)?code:null;};
$('codeInput').addEventListener('input', e => { e.target.value = formatCode(cleanTurnCode(e.target.value)||String(e.target.value).toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,CODE_LEN+1)); });
const renderSound = () => { $('muteBtn').textContent = sfx.muted ? 'Off' : 'On'; $('muteBtn').classList.toggle('on', !sfx.muted); };
$('muteBtn').onclick = () => { sfx.unlock(); sfx.setMuted(!sfx.muted); activeCombatAnimation?.refreshAudio(); renderSound(); };
function renderMusicPreference(){
  activeCombatAnimation?.refreshAudio();
  const button=$('musicMuteBtn');
  button.textContent=music.muted?'Off':'On';
  button.setAttribute('aria-checked',String(!music.muted));
  $('effectsMuteBtn').textContent=sfx.effectsMuted?'Off':'On';
  $('effectsMuteBtn').setAttribute('aria-checked',String(!sfx.effectsMuted));
}
$('musicMuteBtn').onclick=()=>{sfx.unlock();music.setMuted(!music.muted);renderMusicPreference();};
$('effectsMuteBtn').onclick=()=>{sfx.unlock();sfx.setEffectsMuted(!sfx.effectsMuted);renderMusicPreference();};
renderMusicPreference();
$('volSlider').value = String(Math.round(sfx.volume * 100));
$('volSlider').oninput = e => { sfx.unlock(); sfx.setVolume(Number(e.target.value) / 100); if (sfx.muted && Number(e.target.value) > 0) { sfx.setMuted(false); renderSound(); } };
$('volSlider').onchange = () => {activeCombatAnimation?.refreshAudio();sfx.ui();};
for(const [key,id] of Object.entries({music:'mixMusic',effects:'mixEffects',announcer:'mixAnnouncer'})){
  $(id).value=String(Math.round(sfx.level(key)*100));
  $(id).oninput=event=>{sfx.unlock();sfx.setLevel(key,Number(event.target.value)/100);if(key==='music')$('selectorMusicVolume').value=event.target.value;};
}
$('selectorMusicVolume').value=$('mixMusic').value;
$('selectorMusicVolume').oninput=event=>{
  $('mixMusic').value=event.target.value;
  $('mixMusic').oninput(event);
};
for(const [key,name] of Object.entries(VOICES)){const option=el('option','',name);option.value=key;$('voiceStyle').append(option);}
$('voiceStyle').onchange=event=>{announcer.setStyle(event.target.value);preloadArcade(['round1','fight']);renderVoicePreference();};
function renderVoicePreference(){
  $('voiceStyle').value=announcer.style;
  $('voicePreview').disabled=announcer.style==='off';
}
$('voicePreview').onclick=()=>{sfx.unlock();void announcer.play('fight');};
renderVoicePreference();
renderSound();
// every button gets a small tap sound (capture phase, so it also covers buttons built later)
// A regular browser may still require the first interaction; it can be anywhere on the menu.
document.addEventListener?.('pointerdown', () => sfx.unlock(true), true);
document.addEventListener?.('keydown', () => sfx.unlock(true), true);
document.addEventListener?.('click', e => { if (e.target?.closest?.('button')) { sfx.unlock(true); sfx.ui(); } }, true);
fx.initFx($('matchStage'));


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
$('profileBtn').onclick = () => { editingMatch=false; if (!inGame) setGen({ sd: newSeed() }); buildStyleCard(); renderProfile(); show('profile'); };
$('profileBack').onclick = () => show('menu');
$('openSourceLicences').addEventListener('toggle', async () => {
  const details = $('openSourceLicences');
  const notices = $('licenceNoticeText');
  if (!details.open || notices.dataset.loaded) return;
  try {
    const response = await fetch(new URL('../THIRD_PARTY_NOTICES.txt', import.meta.url));
    if (!response.ok) throw new Error('Notices unavailable');
    notices.textContent = await response.text();
    notices.dataset.loaded = 'true';
  } catch {
    notices.textContent = 'Could not open the notices. Reopen this section to retry.';
  }
});
$('profileFighter').onclick=()=>openLobbyPanel('fighter','profileFighter');
$('profileArena').onclick=()=>openLobbyPanel('arena','profileArena');
$('profileMusic').onclick=()=>openLobbyPanel('music','profileMusic');
$('profileHand').onclick=openHandEditor;
$('openHand').onclick=openHandEditor;
async function openHandEditor(){
  const screen=currentScreen;
  if(!cosmeticCatalogueReady)await prepareCosmeticCatalogue();
  if(screen!==currentScreen)return;
  if(tryOn.inline)stopTryOn();
  quickEmotes.clear();
  if(inGame&&!game?.over||handEditorActive)return;
  stopTryOn();
  handEditorActive=true;
  editingMatch=currentScreen==='lobby'||currentScreen==='over';
  $(currentScreen==='lobby'?'lobbyMain':currentScreen).inert=true;
  $('handEditorBody').append($('styleCard'));
  $('handEditor').hidden=false;
  $('handEditorBody').scrollTop=0;
  $('custOnly').hidden=false;
  buildStyleCard();
  enterCust();
  $('handEditorDone').focus?.();
  if(currentScreen==='lobby')renderLobby();
}
function closeHandEditor(restore=true){
  if(!handEditorActive)return;
  stopTryOn();
  leaveCust();
  handEditorActive=false;
  editingMatch=false;
  $('handEditor').hidden=true;
  $(currentScreen==='profile'?'styleSlotProfile':'styleSlot').append($('styleCard'));
  $(currentScreen==='lobby'?'lobbyMain':currentScreen).inert=false;
  if(!restore)return;
  if(currentScreen==='store'){layoutWear('store');renderStore();}
  else renderStyle();
  if(currentScreen==='lobby')renderLobby();
  $(currentScreen==='lobby'?'openHand':currentScreen==='store'?'storeCustomise':currentScreen==='over'?'overCustomise':'profileHand').focus?.();
}
$('handEditorDone').onclick=closeHandEditor.bind(null,true);
$('overCustomise').onclick=openHandEditor;
$('overFighter').onclick=()=>openLobbyPanel('fighter','overFighter');
renderWho();
const service=new Service(API_URL);
let photoConsentRoom=null,photoConsent=false;
const readPhotoPreferences = () => {
  if(STAGING){
    const enabled=matchKind==='private'&&!!link&&photoConsentRoom===link&&photoConsent;
    return {share:enabled,receive:enabled,explained:enabled};
  }
  const account=service.user?.registered&&service.user.id;
  const key=account&&'ff-photo-preferences:'+account;
  try{return {...{share:false,receive:false,explained:false},...(key?JSON.parse(store.get(key)||'{}'):{})};}
  catch{return {share:false,receive:false,explained:false};}
};
const photoViews=new Set();
const privacy=new MatchPrivacy({
  request:(...args)=>{
    if(privacy.session?.account!==service.user?.id)throw new Error('Snapshot account changed');
    return service.request(...args);
  },
  send:packet=>send(packet),
  error:error=>matchTrace('snapshot-authorization-or-frame-failure',error),
  changed:()=>{
    for(const view of photoViews){
      if(view.node.isConnected===false){photoViews.delete(view);continue;}
      view.refresh();
    }
    $('snapshotStatus').textContent=privacy.allowed('allowShare')?'Sharing snapshots · click to stop':privacy.allowed('allowReceive')?'Receiving snapshots · click to stop':'';
    $('snapshotStatus').hidden=!$('snapshotStatus').textContent;
    $('resultsStopReceiving').hidden=STAGING;
    $('resultsStopSharing').textContent=STAGING?'Stop private reveal photos':'Stop sharing';
    $('resultSnapshotSettings').hidden=!privacy.allowed('allowShare')&&!privacy.allowed('allowReceive');
    applyOverlay();
  }
});
function preparePhotoSession(){
  if(matchKind!=='private'||!service.user?.registered||!serverMatchId||!inGame||!link?.open||appInBackground())return;
  if(privacy.session?.match===serverMatchId&&privacy.session.account===service.user.id)return;
  void privacy.open({kind:matchKind,match:serverMatchId,account:service.user.id,side:me},readPhotoPreferences());
}
function updatePhotoPreferences(key,value){
  const account=service.user?.registered&&service.user.id;
  if(!account)return false;
  if(STAGING){
    if(matchKind!=='private'||!link)return false;
    if(value&&!globalThis.confirm?.('Allow encrypted round reveal photos with your invited opponent if they also agree? Photos may show your face or surroundings.'))return false;
    photoConsentRoom=link;photoConsent=value;
    if(privacy.session?.account===account)privacy.update({share:value,receive:value});
    renderStyle();
    return true;
  }
  const prefs=readPhotoPreferences();
  if(key==='share'&&value&&!prefs.explained){
    if(!globalThis.confirm?.('Your friend may see snapshots from your camera, including your face and surroundings, during round reveals.'))return false;
    prefs.explained=true;
  }
  prefs[key]=value;
  store.set('ff-photo-preferences:'+account,JSON.stringify(prefs));
  if(privacy.session?.account===account)privacy.update({share:prefs.share,receive:prefs.receive});
  renderStyle();
  return true;
}
$('snapshotStatus').onclick=()=>{
  if(privacy.allowed('allowShare'))updatePhotoPreferences('share',false);
  else updatePhotoPreferences('receive',false);
};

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
    },room.match);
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
    else if(currentScreen==='activeGames'||currentScreen==='menu'||currentScreen==='social'&&$('savedTurns').open)void refreshAsyncMatches();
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
function syncIdentity(user){updateRejoin();queueMicrotask(()=>void refreshAsyncMatches());if(reportContext&&reportContext.actor!==user?.id)closePlayerReport();if(privacy.session&&privacy.session.account!==user?.id)privacy.close();if(!user?.name)return;$('nameInput').value=user.name;store.set('ff-name',user.name);renderWho();}
function refreshMatchFriends(){const name=me&&matchKind!=='computer'?names[other(me)]:null;matchFriends.set(name?{name,...(matchKind==='random'?{match:serverMatchId}:{room:roomCodeRaw,card:peerContactCard})}:null);$('inviteFriendsBtn').hidden=matchKind!=='private'||me!=='host'||!!names.guest||!!pendingGuest;}
function rememberFriendFighter(id){
  const owner=service.user?.id;
  if(!owner||!id||matchKind==='computer'||!me||!names[other(me)]||!Object.keys(opponentFighter).length)return;
  const key='ff-friend-fighters:'+owner,looks=readFriendFighters();
  delete looks[id];
  looks[id]=opponentFighter;
  store.set(key,JSON.stringify(Object.fromEntries(Object.entries(looks).slice(-200))));
}
function readFriendFighters(){
  try{return JSON.parse(store.get('ff-friend-fighters:'+service.user?.id))||{};}
  catch{return {};}
}
function socialFighter(id,look){
  const saved=id&&id===service.user?.id?fighterLook:look||readFriendFighters()[id];
  return saved?fighterSVG('host',saved,{effects:false}):'';
}
const matchFriends=new MatchFriends(service,{getName:()=>myName(),onChanged:()=>send({t:'friend-update'}),onResolved:result=>{
 rememberFriendFighter(result.other);
 if(matchKind==='private'&&serverMatchId&&friendOpponentId&&result.other!==friendOpponentId){const old=serverMatchId;serverMatchId=null;friendOpponentId=null;serverMatchUsed=false;void service.request('/matches/'+old+'/cancel','POST',{}).catch(()=>{});saveSession();}
}});
matchFriends.bind(['lobbyAddFriend','gameAddFriend','overAddFriend'].map($),['lobbyFriendMsg','gameFriendMsg','overFriendMsg'].map($));
async function sharePrivateContact(){
 if(matchKind!=='private'||!link||!names.host||!names.guest||!service.enabled)return;
 const room=link,code=roomCodeRaw;
 try{if(!service.user)await service.ensurePlayer(myName());if(link!==room||roomCodeRaw!==code)return;const owner=service.user?.id;if(!myContactCard||myContactCard.room!==code||myContactCard.owner!==owner||Date.now()-myContactCard.at>6*3600000){const r=await service.request('/contacts/card','POST',{room:code});if(link!==room||roomCodeRaw!==code)return;myContactCard={room:code,owner,at:Date.now(),card:r.card};}if(link===room&&roomCodeRaw===code)send({t:'contact',card:myContactCard.card});}catch{ /* Match creation/counting remain independent of social availability. */ }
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
 try{const tracked=await service.request('/matches','POST',{opponent:target,settings:withoutLivePacing(settings)});mid=tracked.id;if(link!==room||roomCodeRaw!==code)throw new Error('Room changed; try again');invitation=await service.request('/invites','POST',{target,code,match:mid});if(link!==room||roomCodeRaw!==code)throw new Error('Room changed; try again');serverMatchId=mid;friendOpponentId=target;serverMatchUsed=false;saveSession();const result={id:invitation.id,target,match:mid};friendInvites.remember(result);$('lobbyMsg').textContent='Invitation sent. Approve your friend when they join.';return result;}catch(e){if(invitation)void service.request('/invites/'+invitation.id,'DELETE').catch(()=>{});if(mid)void service.request('/matches/'+mid+'/cancel','POST',{}).catch(()=>{});if(link===room)$('lobbyMsg').textContent=e.message||'Could not send invitation';throw e;}
}
const friendInvites=new FriendInvites(service,{getName:()=>myName(),getRoom:()=>matchKind==='private'&&me==='host'&&!names.guest&&!pendingGuest?{code:roomCodeRaw}:null,send:target=>inviteFriend(target,true),onCancel:sent=>{if(serverMatchId===sent.match){serverMatchId=null;friendOpponentId=null;serverMatchUsed=false;saveSession();}}});
for(const [name,[,open,close]] of Object.entries(lobbyPanels)){
  $(open).onclick=()=>openLobbyPanel(name);
  $(close).onclick=()=>closeLobbyPanel();
}
document.addEventListener?.('keydown',event=>{
  if(event.key==='Escape'&&(handEditorActive||lobbyPanel)){
    event.preventDefault();
    if(handEditorActive)closeHandEditor();else closeLobbyPanel();
  }
});
let accountFromProfile=false;
const social=initSocial(service,{getName:()=>myName(),fighterArt:socialFighter,onIdentity:syncIdentity,onBack:()=>{cancelNativeSignIn();show(accountFromProfile?'profile':'menu');accountFromProfile=false;},invite:target=>inviteFriend(target),onJoinInvite:invite=>showJoinPanel({id:invite.id,name:invite.name}),leaderboards:true,notifications,onInvites:updateInviteBadges,inviteAsync:target=>startAsyncMatch(target),onPendingFriends:count=>{pendingFriends=count;renderInviteBadges(menuInvites);}});socialController=social;
globalThis.addEventListener?.('online',()=>{void notifications.sync().catch(()=>{});});
const refreshInviteDevice=()=>{if(notifications.state().pendingDisable||notifications.enabled)void notifications.sync().catch(()=>{});};
globalThis.addEventListener?.('ff-native-ready',refreshInviteDevice,{once:true});
if(!notifications.native||typeof globalThis.FF_ANDROID_PUSH_CONFIGURED==='boolean')refreshInviteDevice();
const accountsAvailable=ACCOUNTS_ENABLED&&service.enabled;
$('menuSocial').hidden=$('profileAccountSlot').hidden=!accountsAvailable;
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

  $('profileBtn').onclick();

};
function finishInstallSetup(){
  if(!setupProfile)return;
  setupProfile=false;
  $('profileTitle').textContent='PROFILE';
  $('profileBack').hidden=false;
  $('setupDone').hidden=true;

}
$('setupDone').onclick=()=>show('menu');
function openSetupOptions(section,trigger){
  const titles={Audio:'App settings',About:'About Finger Fight'};
  $('setupAudio').hidden=$('setupPrivacy').hidden=section!=='Audio';
  $('profileNotifySlot').hidden=section!=='Audio'||!accountsAvailable;
  $('setupAbout').hidden=section!=='About';
  $('profileNotifySlot').append($('pushPreferences'));
  $('setupOptionsTitle').textContent=titles[section];
  $('setupPrivacySlot').append($('privacyControls'));
  openLobbyPanel('setup',trigger);
}
$('profileAppSettings').onclick=()=>openSetupOptions('Audio','profileAppSettings');
$('profileAbout').onclick=()=>openSetupOptions('About','profileAbout');
$('profileAccount').hidden=!accountsAvailable;
$('profileAccount').onclick=()=>openSocial(false);
$('firstCamera').onclick=async()=>{
  try{
    const stream=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
    stream.getTracks().forEach(track=>track.stop());
    $('firstStatus').textContent='Camera allowed.';
  }catch{$('firstStatus').textContent='Camera permission is unavailable. Check Android app settings.';}
};
const inviteTimer=setInterval(()=>void refreshMenuInvites(),60000);
inviteTimer.unref?.();
document.addEventListener?.('visibilitychange',()=>void refreshMenuInvites());
globalThis.addEventListener?.('online',()=>void refreshMenuInvites());
globalThis.addEventListener?.('offline',()=>{
  if(searching&&queueSearch){resetAll();show('menu');menuMsg('Connection interrupted. You can still play against the CPU.');}
});
$('menuInviteReview').onclick=()=>menuInvites.length===1?showJoinPanel({id:menuInvites[0].id,name:menuInvites[0].name}):openSocial(true,true);
function openSocial(friends=true,revealInvites=false,pushFocus=null){
  accountFromProfile=!friends&&currentScreen==='profile';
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
    const parsed=new URL(raw),turn=cleanTurnCode(parsed.protocol===(STAGING?'fingerfight-stage:':'fingerfight:')&&parsed.host==='join'?parsed.searchParams.get('turn'):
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
    const room=url.protocol===(STAGING?'fingerfight-stage:':'fingerfight:')&&url.host==='join'?url.searchParams.get('room'):
      url.origin===API_URL&&url.pathname==='/join'?fragment.get('room'):null;
    return /^[A-HJ-NP-Z2-9]{16}$/.test(room||'')?room:null;
  }catch{return null;}
}
function friendFromURL(raw){
  try{
    const url=new URL(raw);
    const code=url.protocol===(STAGING?'fingerfight-stage:':'fingerfight:')&&url.host==='join'?url.searchParams.get('friend'):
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

let asyncSelection=null, asyncBusy=false, asyncFromGames=false, asyncListRequest=null;
$('activeGamesBtn').onclick=()=>show('activeGames');
$('activeGamesBack').onclick=()=>show('menu');
$('activeGamesRefresh').onclick=()=>void refreshAsyncMatches();
const asyncButton=(label,action)=>{
  const button=el('button','btn small',label);
  button.type='button';button.onclick=action;return button;
};
$('savedTurns').ontoggle=()=>{if($('savedTurns').open)void refreshAsyncMatches();};
$('asyncMatchBack').onclick=()=>{asyncSelection=null;if(asyncFromGames){show('activeGames');return;}$('savedTurns').open=true;void openSocial().then(refreshAsyncMatches);};
$('asyncRefresh').onclick=()=>asyncSelection&&openAsyncMatch(asyncSelection);
async function refreshAsyncMatches(){
  const lists=[$('asyncMatchList'),$('activeGamesList')], launcher=$('activeGamesBtn');
  const session=service.token;
  if(!session){lists.forEach(list=>list.replaceChildren());launcher.hidden=true;return;}
  if(asyncListRequest?.session===session)return asyncListRequest.task;
  const task=(async()=>{
    try{
      const {matches}=await service.request('/async-matches');
      if(service.token!==session)return;
      const unfinished=matches.filter(match=>['active','pending'].includes(match.state));
      launcher.hidden=!unfinished.length;
      launcher.textContent='Active Games · '+unfinished.length+' · '+unfinished.filter(match=>match.yourTurn).length+' your turn';
      for(const list of lists){
        const activeOnly=list.id==='activeGamesList';
        list.replaceChildren();
        const sorted=[...(activeOnly?unfinished:matches)].sort((a,b)=>Number(b.yourTurn)-Number(a.yourTurn)||b.lastActivity-a.lastActivity);
        if(!sorted.length)list.append(el('p','hint','No active games'));
        for(const match of sorted){
          const row=el('div','social-row async-row');
          row.classList.toggle('social-pending',!!match.yourTurn);
          const art=el('div','fighter-preset-art');art.innerHTML=socialFighter(match.opponentId)||fighterSVG('guest',{}, {effects:false});
          row.append(art,el('strong','',match.opponent),el('span','social-status',match.yourTurn?'YOUR TURN':match.state==='pending'||match.state==='active'?'WAITING FOR OPPONENT':match.state.toUpperCase()),
            el('span','hint',(match.gameMode==='rps'?'Rock Paper Scissors':'Finger Fight')+' · Round '+match.round+' · Health '+match.health.join(' / ')),
            el('small','hint',new Date(match.lastActivity*1000).toLocaleString()),
            asyncButton('Continue match',()=>openAsyncMatch(match.id)));
          list.append(row);
        }
      }
    }catch{if(service.token===session&&currentScreen==='activeGames')$('activeGamesList').replaceChildren(el('p','hint','Could not load games. Use Refresh to retry.'));}
  })();
  asyncListRequest={session,task};
  try{await task;}finally{if(asyncListRequest?.task===task)asyncListRequest=null;}
}
async function startAsyncMatch(opponent,matchSettings=freshSettings()){
  if(asyncBusy)return;
  asyncBusy=true;
  try{
    const {match}=await service.request('/async-matches','POST',{opponent,settings:withoutLivePacing(matchSettings)});
    if(privateDraft)resetAll();
    await openAsyncMatch(match.id);
  }finally{asyncBusy=false;}
}
async function openAsyncMatch(id){
  if(inGame||link||!service.token)return;
  if(currentScreen!=='asyncMatch')asyncFromGames=currentScreen==='activeGames';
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
let lastAsyncVoice;
function renderAsyncMatch(match){
  const voiceKey=match.id+':'+match.revision;
  if(lastAsyncVoice!==voiceKey){lastAsyncVoice=voiceKey;if(match.state==='done')void announcer.play(match.won?'victory':'defeat');else if(match.yourTurn&&match.phase!=='invite')void announcer.play('round-'+match.round);}
  const card=$('asyncMatchCard');
  const title=el('h3','card-h',match.opponent);
  const active=['active','pending'].includes(match.state);
  const note=match.state==='done'?(match.won?'You won!':'You lost.'):
    match.state==='expired'?'The seven-day turn deadline passed.':
    !active?'Match closed.':!match.yourTurn?'Waiting for '+match.opponent+'.':
    match.phase==='invite'?'Accept the invitation to play.':
    match.gameMode==='rps'?'Choose Rock, Paper or Scissors':match.phase==='point'?'Your turn to choose':'Your turn to guess';
  card.replaceChildren(title,el('p','',note));
  if(match.state!=='pending')card.append(el('p','hint','Round '+match.round+' · Your health '+match.health[0]+' · Opponent health '+match.health[1]));
  const results=match.history?.length?match.history:match.lastRound?[match.lastRound]:[];
  for(const result of results.slice(-20)){
    const summary=result.gameMode==='rps'?[result.values.host,result.values.guest,result.damage?result.move:'Draw'].join(' · '):
      'Shown '+result.answer+' · Guess '+result.guess;
    card.append(el('p','hint','Round '+result.round+' · '+summary));
  }
  if(active)card.append(el('p','hint','Deadline '+new Date(match.deadline*1000).toLocaleString()));
  const submit=async action=>{
    if(asyncBusy)return;
    asyncBusy=true;
    try{
      const result=await service.request('/async-matches/'+match.id,'POST',{revision:match.revision,...action});
      if(asyncSelection===match.id&&currentScreen==='asyncMatch'){ $('asyncStatus').textContent='';renderAsyncMatch(result.match); }
    }catch(error){$('asyncStatus').textContent=error.message||'Could not save your turn. Use Refresh before retrying.';}
    finally{asyncBusy=false;}
  };
  if(active)card.append(asyncButton(match.state==='pending'?'Abandon':'Concede',()=>{
    if(globalThis.confirm?.('End this turn-based match?'))void submit({concede:true});
  }));
  if(!match.yourTurn)return;
  const choices=el('div','row wrap');
  if(match.phase==='invite')choices.append(asyncButton('Accept',()=>submit({accept:true})),asyncButton('Decline',()=>submit({accept:false})));
  else if(match.gameMode==='rps'){
    for(const value of RPS)choices.append(asyncButton(value.toUpperCase(),()=>submit({value})));
  }else {
    card.append(el('p','turn-based-range','Tap a number from '+match.min+' to '+match.max+'.'));
    for(let value=match.min;value<=match.max;value++)choices.append(asyncButton(String(value),()=>submit({value})));
  }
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
    onSeatReplaced: () => { quickEmotes.reset(); names.guest = ''; ready.guest = false; pendingGuest = null; guestToken = null; netBadge(''); },
    onSeatFreed: reason => hostSeatFreed(reason),
    onTrace: (event,details)=>matchTrace(event,null,{wallMs:Math.round(performance.now()),...details}),
    onReconnecting: expires => {
      announcer.stop();
      cancelCombatAnimation();
      privacy.close();
      quickEmotes.clear();
      refreshEmoteControls();
      reconnectNotice(expires);
      if(inGame)cameraFrame('remote','reconnecting');
      matchTrace('transport-interrupted');
      if(inGame&&!game?.over){
        if(peerInputAck&&round&&['guess','waiting','result'].includes(round.phase))return;
        token++;
        if(round&&!round.resolved){round.phase='reconnecting';round.cameraPrep=null;}
        releaseCamera();
        setMatchPhase('reconnecting');
        $('roleLabel').replaceChildren(el('b','','RECONNECTING'),el('small','','The round is paused.'));
      }
    },
    onReconnected: () => onReconnected(),
    onStatus: t => { if (!quiet) menuMsg(t); },
  }, { relay: forceRelay || matchKind === 'random' && hideIp, iceServers });
}

/** Private rooms use the same server-issued relay fallback as the random queue. */
async function preparePrivateRelay(){
  if(!service.enabled||!serverMatchId)return [];
  try{
    await service.ensurePlayer(myName());
    return await service.prepareRelay(serverMatchId||undefined);
  }catch(error){
    matchTrace('private-direct-only',error);
    return [];
  }
}
function refreshPrivateRelay(room){
  clearInterval(privateRelayTimer);
  if(!service.enabled||!room?.iceServers)return;
  const timer=setInterval(async()=>{
    if(link!==room||room.closed||matchKind!=='private'){clearInterval(timer);return;}
    if(appInBackground()||!inGame||!serverMatchId)return;
    try{const servers=await service.prepareRelay(serverMatchId);if(link===room&&!room.closed)room.setRelayServers(servers);}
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
  computer=new Computer({skins:()=>skinIds()});
  link={open:true,send(){},close(){this.open=false;}};ready.guest=true;
  matchTrace('cpu-lobby-requested');
  enterLobby();
  await prepareCosmeticCatalogue();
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
  turnBasedDraft=accountsAvailable&&matchDefaults()[settings.gameMode==='rps'?'rps':'finger']?.turnBased===true;
  $('settingsCard').open=false;
  enterLobby(false);
  return turnBasedDraft?createTurnRoom():createLiveMatch(true);
};
function selectDuration(turnBased){
  if(turnBased===turnBasedDraft||me!=='host'||!privateDraft||!accountsAvailable||pendingGuest||names.guest||serverMatchId||asyncBusy)return;
  turnBasedDraft=turnBased;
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
}
$('turnDuration').onclick=()=>selectDuration(true);
for(const [id,gameMode] of [['fingerMode','finger'],['rpsMode','rps']])$(id).onclick=()=>{
  if(me!=='host'||matchKind==='random')return;
  settings=normalizeSettings({...settings,gameMode,...(gameMode==='rps'?{adaptiveTimer:false,continueByTurn:false}:{})});
  invalidateReady();send({t:'settings',settings});saveTurnRoomSettings();renderLobby();
};
$('selectLive').onclick=()=>selectDuration(false);
let turnRoomWrites=Promise.resolve();
async function createTurnRoom(){
  const request=++createModeRequest,status=$('createPrivateStatus'),code='T'+newCode();
  const current=()=>request===createModeRequest&&turnBasedDraft&&currentScreen==='lobby';
  status.textContent='';
  try{
    await service.ensurePlayer(myName());
    if(!current())return;
    const sentSettings=settings;
    await service.request('/async-matches/room','POST',{code,settings:withoutLivePacing(sentSettings)});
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
  turnRoomWrites=turnRoomWrites.catch(()=>{}).then(()=>service.request('/async-matches/room','POST',{code,settings:withoutLivePacing(snapshot)}));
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
async function measurePrivateJoin(room,code,timeout,mode){
  const started=performance.now();
  try{
    await room.join(privateId(code),timeout);
    matchTrace('join-connected',null,{mode,elapsedMs:Math.round(performance.now()-started)});

  }catch(error){
    matchTrace('join-failed',null,{mode,elapsedMs:Math.round(performance.now()-started),code:error.message});
    throw error;
  }
}

async function joinPrivate(rawCode,status=menuMsg,trackedMatch=null) {
  cancelNativeSignIn();
  sfx.unlock();
  const code = cleanCode(rawCode);
  if (code.length !== CODE_LEN) { status('A match code has ' + CODE_LEN + ' letters and digits. Paste the whole code.', true); return; }
  resetAll();
  matchKind = 'private';
  me = 'guest';
  names.guest = myName();
  if(MATCH_ID.test(trackedMatch||''))serverMatchId=trackedMatch;

  const attempt=token;let servers;
  try{servers=await preparePrivateRelay();}catch(e){if(attempt!==token)return;status(e.message||'Could not prepare multiplayer.',true);resetAll();return;}
  if(attempt!==token)return;
  link = makeLink(false,servers);
  try {
    link.setToken(newToken());
    try{await measurePrivateJoin(link,code,servers?.length?6500:15000,'automatic');}
    catch(e){
      if(attempt!==token||!servers?.length||!['timeout','webrtc'].includes(e.message))throw e;
      link.close();
      status('Connection timed out. Trying the relay…');
      link=makeLink(true,servers,true);
      link.setToken(newToken());
      await measurePrivateJoin(link,code,12000,'relay-only');
    }
  } catch (e) {
    if(attempt!==token)return;
    const why = {
      'no-room': 'There is no match with that code (or the host already left).',
      timeout: 'Could not connect to the room' + (servers?.length?' after trying the relay.':'.') + ' Ask the host to keep it open, then retry.',
      network: 'Could not reach the room service. Check your connection and try again.',
      'server-error': 'The room service did not respond. Try again shortly.',
      'socket-error': 'Could not reach the room service. Check your connection and try again.',
      'socket-closed': 'Lost connection to the room service. Try again.',
      webrtc: 'This browser could not set up the peer link (WebRTC).',
      'browser-incompatible': 'This browser does not support the peer link (WebRTC).',
    }[e.message];
    status(why || 'Could not connect to the room. Try again.', true);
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
  closeRandomModePicker();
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
async function findQueuedOpponent(mode) {
  resetAll();matchKind='random';const id=++searchId;setSearching(true);
  const active=()=>searching&&id===searchId;
  const finder=new Matchmaker(service);queueSearch=finder;
  let paired;
  menuMsg('Preparing multiplayer…');
  try {
    await queueCleanup;if(!active())return;
    await finder.start(myName(),{mode,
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
      needsRelay:()=>!appInBackground()&&inGame&&!game?.over,
      onStatus:t=>{if(queueSearch===finder){if(searching)menuMsg(t);else netBadge(t);}},
    });
    if(!active())return;
    hostWaiter=null;matchWaiter=null;setSearching(false);enterLobby();
  } catch(e) {
    if(id!==searchId)return;
    const failure=matchmakingFailure(e);
    matchTrace('matchmaking-failed',null,{...failure,matchmakingCode:failure.code});
    resetAll();menuMsg(failure.message,true);
  }
}

let randomMode=store_get('ff-random-game-mode')==='rps'?'rps':'finger';
function closeRandomModePicker(){
  $('randomModePicker').hidden=true;
  $('randomBtn').setAttribute('aria-expanded','false');
}
$('randomModeCancel').onclick=()=>{closeRandomModePicker();$('randomBtn').focus?.();};
for(const [id,mode] of [['randomFinger','finger'],['randomRps','rps']]){
  $(id).onclick=()=>{
    randomMode=mode;
    store.set('ff-random-game-mode',mode);
    closeRandomModePicker();
    return findQueuedOpponent(mode);
  };
}
$('randomBtn').onclick = async () => {
  cancelNativeSignIn();
  sfx.unlock();
  if(service.enabled){
    if(!$('randomModePicker').hidden){closeRandomModePicker();return;}
    $('randomModePicker').hidden=false;
    $('randomBtn').setAttribute('aria-expanded','true');
    for(const [id,mode] of [['randomFinger','finger'],['randomRps','rps']]){
      $(id).classList.toggle('sel',mode===randomMode);
      $(id).setAttribute('aria-pressed',String(mode===randomMode));
    }
    $(randomMode==='rps'?'randomRps':'randomFinger').focus?.();
    return;
  }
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
// Network photography stays off until verified friend identity and mutual consent are available.
const poseFields = new Set('photo view skin lay bc bd sk ss bk cb cos hands lm ar dz nv pd nf gc sd fi nl el fit'.split(' '));
const syntheticFields = (packet,extra)=>packet&&typeof packet==='object'&&!Array.isArray(packet)&&
  Object.keys(packet).every(key=>poseFields.has(key)||extra.includes(key));
const allowPhotos = () => matchKind === 'computer';
const privatePictureFallback = message => matchKind==='private'&&normalizeView(message.view)!==null
  ? {...message,photo:'',view:safeViewOf(message.view)} : message;
const pictureOf = m => {
  const picture = { ...genWire(m.skin,m),cb:m.cb, photo:allowPhotos()?m.photo:'', view:allowPhotos()?m.view:safeViewOf(m.view), skin:m.skin, lay:m.lay, bc:m.bc, sk:m.sk, ss:m.ss, bk:m.bk, cos:m.cos, hands:m.hands, lm:m.lm, ar:m.ar };
  for(const key of ['dz','nv','pd','nf'])if(m[key]!=null)picture[key]=m[key];
  return picture;
};

function traceSelectedTransport(room){
  const pc=room?.conn?.peerConnection;
  if(!pc?.getStats)return;
  void pc.getStats().then(report=>{
    if(link!==room||room.conn?.peerConnection!==pc)return;
    const entries=[...report.values()];
    const transport=entries.find(entry=>entry.selectedCandidatePairId);
    const pair=transport?report.get(transport.selectedCandidatePairId):
      entries.find(entry=>entry.type==='candidate-pair'&&entry.nominated&&entry.state==='succeeded');
    const local=report.get(pair?.localCandidateId)?.candidateType;
    const remote=report.get(pair?.remoteCandidateId)?.candidateType;
    matchTrace('selected-transport',null,{local,remote,mode:local==='relay'||remote==='relay'?'relay':local&&remote?'direct':'unknown'});
  }).catch(error=>matchTrace('transport-stats-unavailable',error));
}
function onLinkOpen() {
  matchTrace('channel-open');
  traceSelectedTransport(link);
  if (me === 'guest') send({ t: 'hello', v: PROTOCOL, kind: matchKind, cameraClock:1,inputAck:1,idleFive:true,standaloneRps:1,rpsPacing:1,...combatCapability,finalCombo:1,rpsStrike:1,lightning:2,lightningWindow:5000,normalCommit:1, skipIdle:true, name: names.guest, flag: myFlag(), ...(Object.keys(fighterLook).length?{fighter:fighterLook}:{}), token: link?.token || undefined, pair: link?.pairProof?.() });
  if (me === 'host') {                                     // a connection that never says hello must not hog the room
    clearTimeout(helloTimer);
    helloTimer = setTimeout(() => { if (me === 'host' && !names.guest && !pendingGuest) link?.dropGuest(); }, 8000);
  }
}

function onLinkClosed(reason) {
  cancelCombatAnimation();
  privacy.close();
  matchTrace('link-closed',null,{reason});
  if (!me || searching) return;
  if (game?.over) {
    if(finalCombo&&!finalCombo.finishing)endFinalCombo();                                  // the fight is decided: the other phone closing now is normal, keep the result screen
    opponentGone = true;
    $('againBtn').disabled = me !== 'host' || matchKind !== 'private';
    $('settingsBtn').disabled = me !== 'host' || matchKind !== 'private';
    if (matchKind === 'private') $('overMsg').textContent = 'Your opponent has left.';
    return;
  }
  const wasPlaying = inGame && game && !game.over;
  if(wasPlaying&&continueAfterDrop(reason))return;
  const randomFight = wasPlaying && matchKind === 'random';
  if(matchKind==='private'&&reason!=='left')saveSession();else clearSession();
  if(randomFight&&reason==='left'){forfeitWin();return;}       // a stranger who drops or quits the fight loses it
  resetAll();
  show('menu');
  menuMsg(reason==='round-timeout'?'The other player did not answer before the round deadline. Match ended.':randomFight ? 'Your connection was interrupted. No winner has been recorded.'
    : reason==='left' ? 'Your opponent left.' : reason==='timeout' ? 'Reconnection timed out. Return to the room to try again.'
      : wasPlaying ? 'The match ended after the connection was lost.' : 'Connection lost. Check your connection and try again.', true);
}

let continuingRoom=null;
async function recoverContinuation(){
  if(currentScreen!=='menu'||!service?.token||continuingRoom)return;
  const key='ff-turn-continuation:'+service.user.id;
  let pending;
  try{pending=JSON.parse(store.get(key)||'null');}catch{return;}
  const id=pending?.id;
  if(!MATCH_ID.test(id||''))return;
  continuingRoom=id;
  try{
    await service.request('/async-matches/'+id+'/checkpoint','POST',{settings:pending.settings,rounds:pending.rounds});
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
  if(lightningScored)return false;
  const rounds=Array.from(scoreRounds,pair=>pair&&[...pair]);
  if(rounds.length>500||rounds.some(pair=>!pair))return false;
  store.set('ff-turn-continuation:'+service.user.id,JSON.stringify({id:serverMatchId,settings:withoutLivePacing(settings),rounds}));
  clearSession();resetAll();show('menu');
  menuMsg('Saving the match for turn-based play…');
  return true;
}
globalThis.addEventListener?.('online',()=>void recoverContinuation());

/** Random match: the other player is gone mid-fight. I win; the connection is finished, nothing more is accepted. */
function forfeitWin() {
  game.over = true; game.winner = me; game.termination = 'disconnect';
  endOfMatch(true);
  token++;
  releaseCamera();
  round = null;
  inGame = false;
  try { link?.close(); } catch { /* ignore */ }
  link = null;
  renderCollage();
  $('overTitle').textContent = 'YOU WIN!';
  $('overText').textContent = names[other(me)] + ' disconnected, so you win by forfeit.';
  $('againBtn').hidden = true;
  $('overMsg').textContent = 'Random matches end here. Find another opponent from the menu.';
  $('overReport').hidden=!reportAvailable();
  show('over');
  sfx.win();
}

// ---- reconnecting and rejoining (private matches only)
const SESSION_KEY = 'ff-session';
const SESSION_MAX_AGE = 5 * 60 * 1000;     // long enough to reload the page or switch apps, short enough to never be stale
function withoutRoundPhoto(picture){
  if(!picture)return null;
  return {...picture,photo:''};
}

function resumableFight(){
  if(!inGame||!peerInputAck||!round||!game||(game.over&&(!round.resolved||!Object.values(game.health).includes(0)))||!['guess','waiting','result'].includes(round.phase))return null;
  const {n,pointer,phase,seconds,endsAt,ticket,resolved,nextAt,inputAcknowledged,inputWaitUntil,usedTransportGrace,rps}=round;
  return {at:Date.now(),health:{...game.health},idle:{...idle},scoreRounds,presentationMatchTicket,idleFive:peerIdleFive,peerLightning,peerStandaloneRps,peerRpsPacing,peerCombatAnimations,peerExpandedLightning,peerNormalCommit,peerPairedCombat,peerPairedVariety,peerArcadeIntro,peerArcadeRecovery,peerIntroSpacing,lightningPlayed,lightningScored,
    ...(game.over?{terminal:true,statsDone:!!game.statsDone}:{}),
    history:fightLog.slice(-60).map(({reveal,guessMsg,...entry})=>entry.lightning?
      {...entry,players:Object.fromEntries(['host','guest'].map(side=>[side,{value:entry.players[side].value,picture:withoutRoundPhoto(entry.players[side].picture)}]))}:
      {...entry,reveal:withoutRoundPhoto(reveal),guessMsg:withoutRoundPhoto(guessMsg)}),
    round:{n,pointer,phase,seconds,endsAt,ticket,resolved,nextAt,inputAcknowledged,inputWaitUntil,usedTransportGrace,synced:true,
      ...(rps?{rps:{...rps,frames:null,latestSample:null,settling:false,local:rps.local?{...rps.local,picture:withoutRoundPhoto(rps.local.picture)}:null,remote:rps.remote?{...rps.remote,picture:withoutRoundPhoto(rps.remote.picture)}:null,capture:rps.capture?{...rps.capture,picture:withoutRoundPhoto(rps.capture.picture)}:null}}:{}),
      normalSeal:round.normalSeal?{...round.normalSeal,pending:false,verifying:false,nextOpen:undefined}:undefined,lockedInput:withoutRoundPhoto(round.lockedInput),reveal:withoutRoundPhoto(round.reveal),guessMsg:withoutRoundPhoto(round.guessMsg)}};
}

function saveSession() {
  if (matchKind !== 'private' || !roomCodeRaw || turnBasedDraft || !me || (me === 'guest' && !link?.token)) return;
  store.set(SESSION_KEY, JSON.stringify({ owner:service.user?.id??null, role: me, code: roomCodeRaw, token: link?.token || null, names,serverMatchId,friendOpponentId,serverMatchUsed,skipPrivateIdle,settings,flags,opponentFighter,fighterLook,live:resumableFight(),t: Date.now() }));
}
function clearSession() { try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ } updateRejoin(); }
function loadSession() {
  try {
    const x = JSON.parse(store.get(SESSION_KEY) || 'null');
    if (!x || (Object.hasOwn(x,'owner')&&x.owner!==(service.user?.id??null)) || (x.role !== 'host' && x.role !== 'guest') || x.code?.length !== CODE_LEN || (x.token ? !validToken(x.token) : x.role !== 'host') || Date.now() - x.t > SESSION_MAX_AGE) return null;
    if(x.live&&x.settings?.gameMode!=='rps'&&normalizeRules(x.settings).maxFingers>5)return null;
    return { role: x.role, code: cleanCode(x.code), token: x.token || null, names: { host: sanitizeName(x.names?.host, 20), guest: sanitizeName(x.names?.guest, 20) },serverMatchId:MATCH_ID.test(x.serverMatchId||'')?x.serverMatchId:null,friendOpponentId:MATCH_ID.test(x.friendOpponentId||'')?x.friendOpponentId:null,serverMatchUsed:!!x.serverMatchUsed,skipPrivateIdle:x.skipPrivateIdle===true,settings:x.settings?normalizeSettings(x.settings):null,flags:x.flags,opponentFighter:x.opponentFighter,fighterLook:x.fighterLook,live:x.live };
  } catch { return null; }
}
function updateRejoin() {
  const x = loadSession();
  $('rejoinBtn').hidden = !x;
  if (x) $('rejoinBtn').textContent = 'Rejoin your last match (' + (x.role === 'host' ? x.names.guest || 'friend' : x.names.host || 'host') + ')';
}

let reconnectNoticeTimer=null;
function netBadge(text){
  if(reconnectNoticeTimer){clearInterval(reconnectNoticeTimer);reconnectNoticeTimer=null;}
  $('netBadge').textContent=text;
  $('netBadge').hidden=!text;
}
function reconnectNotice(expires){
  netBadge('');
  const update=()=>{
    const seconds=Math.max(0,Math.ceil((expires-Date.now())/1000));
    $('netBadge').textContent=seconds?'Connection interrupted · reconnecting ('+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0')+')':'Reconnection window expired';
    $('netBadge').hidden=false;
    if(!seconds){clearInterval(reconnectNoticeTimer);reconnectNoticeTimer=null;}
  };
  update();
  reconnectNoticeTimer=setInterval(update,1000);
  reconnectNoticeTimer.unref?.();
}

/** Private room, host side: the guest left or vanished. The room stays open with a free seat instead of being thrown away. */
function hostSeatFreed(reason) {
  peerContactCard=null;matchFriends.clear();
  if (me !== 'host' || matchKind !== 'private' || !link) return;
  if(inGame&&!game?.over&&continueAfterDrop(reason))return;
  const who = names.guest || 'Your opponent';
  names.guest = ''; ready = { host: false, guest: false }; pendingGuest = null; guestToken = null; netBadge('');
  opponentFighter={};pendingFighter={};skipPrivateIdle=false;peerCameraClock=false;peerInputAck=false;peerIdleFive=false;peerLightning=false;peerStandaloneRps=false;peerRpsPacing=false;peerCombatAnimations=false;peerExpandedLightning=false;peerFinalCombo=false;peerRpsStrike=false;peerNormalCommit=false;peerPairedCombat=false;peerPairedVariety=false;peerArcadeIntro=false;peerArcadeRecovery=false;peerIntroSpacing=false;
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
  clearCpuReaction();
  if(practicePaused){deadlines.clear();practicePaused=false;sfx.setPracticePaused(false);$('game').classList.remove('practice-paused');}
  privacy.close();photoViews.clear();
  clearLightningUi();
  token++;
  releaseCamera();
  editingMatch=false;
  round = null; inGame = false; game = null; autoStarted = false; opponentGone = false;
  fightLog = [];scoreRounds=[]; streak = { side: null, n: 0 };
  idle = newIdle();
  if (!keepGuest) { names.guest = ''; pendingGuest = null; guestToken = null; }
  if (!keepReady || matchKind!=='computer') ready = { host: matchKind==='computer'&&camReady, guest:matchKind==='computer' };      // keepReady: both cameras are already enabled, so nobody could ready up again
  fx.clearFx(); $('banner').replaceChildren(); netBadge('');
  setScene();
  show('lobby');
  matchTrace('lobby-entered');
  renderLobby();
  $('lobbyMsg').textContent = msg || '';
  saveSession();
}

function onReconnected() {
  preparePhotoSession();
  refreshEmoteControls();
  if(rejoinInFlight&&!inGame)return;
  netBadge('');
  matchTrace('transport-restored');
  traceSelectedTransport(link);
  if(inGame&&!round?.resolved)cameraFrame('remote','hidden');
  if(peerInputAck&&round&&['intro','armed'].includes(round.phase))return;
  if(peerInputAck&&round&&['guess','waiting','result'].includes(round.phase)){
    sendPeerCheckpoint();
    resendLockedInput(round);
    advanceAfterLock(round);
    startRoundSparring();
    return;
  }
  send({t:'camera-capability',cameraClock:1,inputAck:1,idleFive:true,standaloneRps:1,rpsPacing:1,...combatCapability,finalCombo:1,rpsStrike:1,lightning:2,lightningWindow:5000,normalCommit:1});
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

function sendPeerCheckpoint(){
  if(!peerNormalCommit||!round?.resolved||!game)return;
  send({t:'peer-checkpoint',n:round.n,ticket:round.ticket,host:game.health.host,guest:game.health.guest});
}
function receivePeerCheckpoint(m){
  if(!peerNormalCommit||!round?.resolved||!game||m.n!==round.n||
    ![m.host,m.guest].every(n=>Number.isInteger(n)&&n>=0&&n<=settings.hits))return;
  if(m.ticket===round.ticket&&m.host===game.health.host&&m.guest===game.health.guest)return;
  matchTrace('peer-checkpoint-conflict');
  if(game.over){
    $('matchRecordStatus').hidden=false;
    $('matchRecordStatus').textContent='Peer checkpoints disagreed. The online result is unconfirmed.';
  }else backToLobby('The match checkpoints disagreed. The fight was interrupted without a winner.',matchKind==='private');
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
function restorePrivateFight(snapshot){
  if(!snapshot?.round||Date.now()-snapshot.at>RECONNECT_GRACE_MS)return false;
  const saved=snapshot.round;
  const {n,ticket,seconds,endsAt}=saved;
  const expectedRpsSeconds=snapshot.peerRpsPacing===true?standaloneRpsSeconds(settings,n):settings.seconds;
  const validClock=saved.rps?(settings.gameMode==='rps'?seconds===expectedRpsSeconds:[7.4,9.4].includes(seconds)):
    Number.isInteger(seconds)&&seconds>=3&&seconds<=20;
  const terminal=saved.resolved&&snapshot.terminal&&['host','guest'].filter(side=>snapshot.health?.[side]===0).length===1;
  if(!Number.isInteger(n)||n<1||n>500||!Number.isFinite(endsAt)||typeof ticket!=='string'||ticket.length>48||
    !validClock||!['guess','waiting','result'].includes(saved.phase)||
    !['host','guest'].every(side=>Number.isInteger(snapshot.health?.[side])&&snapshot.health[side]>=(terminal?0:1)&&snapshot.health[side]<=settings.hits))return false;
  peerInputAck=true;peerCameraClock=true;peerIdleFive=snapshot.idleFive===true;peerLightning=snapshot.peerLightning===true;peerStandaloneRps=snapshot.peerStandaloneRps===true;peerRpsPacing=snapshot.peerRpsPacing===true;peerCombatAnimations=snapshot.peerCombatAnimations===true;peerExpandedLightning=snapshot.peerExpandedLightning===true;peerNormalCommit=snapshot.peerNormalCommit===true;peerPairedCombat=snapshot.peerPairedCombat===true;peerPairedVariety=peerPairedCombat&&snapshot.peerPairedVariety===true;peerArcadeIntro=snapshot.peerArcadeIntro===true;peerArcadeRecovery=snapshot.peerArcadeRecovery===true;peerIntroSpacing=snapshot.peerIntroSpacing===true;
  startGame(snapshot);
  return true;
}

async function rejoinPrivateRoom(){
  cancelNativeSignIn();
  sfx.unlock();
  const x = loadSession();
  if (!x) { updateRejoin(); return; }
  resetAll();
  matchKind = 'private'; me = x.role; names = { ...x.names }; roomCodeRaw = x.code;serverMatchId=x.serverMatchId;friendOpponentId=x.friendOpponentId;serverMatchUsed=x.serverMatchUsed;skipPrivateIdle=x.skipPrivateIdle;if(x.settings)settings=x.settings;
  flags={host:countryCode(x.flags?.host),guest:countryCode(x.flags?.guest)};
  opponentFighter=cleanFighterLook(x.opponentFighter);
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
    matchTrace('rejoin-failed',null,{code:e.message});
    menuMsg(x.role === 'guest'
      ? e.message==='no-room'?'Could not rejoin. Ask the host to reopen the room.':'Could not rejoin. Check your connection and try again.'
      : 'Could not reopen the room. Check your connection and try rejoining again.', true);
    resetAll();updateRejoin();
    return;
  }
  if(attempt!==token)return;
  $('roomCode').textContent = formatCode(x.code);
  refreshPrivateRelay(link);
  const restored=restorePrivateFight(x.live);
  if(restored){
    sendPeerCheckpoint();
    send({t:'fight-restored',n:round.n,ticket:round.ticket});
    resendLockedInput(round);
    if(link.grace)reconnectNotice(link.reconnectUntil);
    else netBadge('Match restored');
    saveSession();
    return;
  }
  enterLobby();
  if (x.role === 'guest') { void sharePrivateContact(); send({ t: 'rejoined',cameraClock:1,inputAck:1,idleFive:true,standaloneRps:1,rpsPacing:1,...combatCapability,finalCombo:1,rpsStrike:1,lightning:2,lightningWindow:5000,normalCommit:1 }); send({t:'fighter-look',fighter:fighterLook}); send({ t: 'ready', ready: ready.guest }); }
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
  send({ t: 'welcome', v: PROTOCOL, kind: matchKind, cameraClock:1,inputAck:1,idleFive:true,standaloneRps:1,rpsPacing:1,...combatCapability,finalCombo:1,rpsStrike:1,lightning:2,lightningWindow:5000,normalCommit:1, skipIdle:skipPrivateIdle, name: names.host, yourName: name, flag: myFlag(), ...(Object.keys(fighterLook).length?{fighter:fighterLook}:{}), settings, ready: ready.host, pair: link?.pairProof?.() });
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
    case 'final-combo':receiveFinalCombo(m);break;
    case 'snapshot-hello':case 'snapshot-refresh':case 'snapshot-photo':
      if(matchKind==='private'&&link?.open&&privacy.session?.account===service.user?.id)void privacy.receive(m);
      break;
    case 'quick-emote':
      quickEmotes.receive(m);
      break;
    case 'fighter-look':
      if(me&&names.host&&names.guest&&!inGame){opponentFighter=cleanFighterLook(m.fighter);rememberFriendFighter(matchFriends.state?.other||friendOpponentId);if(currentScreen==='lobby')renderLobbyFighters();}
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
    case 'peer-checkpoint':
      receivePeerCheckpoint(m);
      break;
    case 'fight-restored':
      if(peerInputAck&&round&&m.n===round.n&&m.ticket===round.ticket){
        netBadge('');
        matchTrace('peer-restored');
        resendLockedInput(round);
        advanceAfterLock(round);
      }
      break;
    case 'rejoined':
      peerCameraClock=m.cameraClock===1;peerInputAck=m.inputAck===1;peerIdleFive=m.idleFive===true;peerLightning=m.lightning===2;peerStandaloneRps=m.standaloneRps===1;peerRpsPacing=m.rpsPacing===1;peerCombatAnimations=m.combatAnimations===COMBAT_ANIMATION_VERSION;peerExpandedLightning=peerCombatAnimations&&m.expandedLightning===1;peerFinalCombo=m.finalCombo===1;peerRpsStrike=m.rpsStrike===1;peerLightningWindow=m.lightningWindow===5000?5000:3000;peerNormalCommit=m.normalCommit===1;peerPairedCombat=m.pairedCombat===1;peerPairedVariety=peerPairedCombat&&m.pairedVariety===1;peerArcadeIntro=m.arcadeIntro===1;peerArcadeRecovery=m.arcadeRecovery===1;peerIntroSpacing=m.introSpacing===1;
      send({t:'camera-capability',cameraClock:1,inputAck:1,idleFive:true,standaloneRps:1,rpsPacing:1,...combatCapability,finalCombo:1,rpsStrike:1,lightning:2,lightningWindow:5000,normalCommit:1});
      send({t:'fighter-look',fighter:fighterLook});
      void sharePrivateContact();                                // host: the guest reloaded their page, so their side of any fight is gone
      if (me === 'host' && inGame && !game?.over) { send({ t: 'abort' }); backToLobby('The fight was cancelled because ' + (names.guest || 'your opponent') + ' reloaded their page. Press ready to start again.', true); }
      break;
    case 'abort':                                   // guest: the host reloaded (or cancelled): back to the lobby, seats kept
      if (me === 'guest' && (inGame || !$('over').hidden)) backToLobby('The live match could not be restored. You are back in the room.', true);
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
      peerCameraClock=m.cameraClock===1;peerInputAck=m.inputAck===1;peerIdleFive=m.idleFive===true;peerLightning=m.lightning===2;peerStandaloneRps=m.standaloneRps===1;peerRpsPacing=m.rpsPacing===1;peerCombatAnimations=m.combatAnimations===COMBAT_ANIMATION_VERSION;peerExpandedLightning=peerCombatAnimations&&m.expandedLightning===1;peerFinalCombo=m.finalCombo===1;peerRpsStrike=m.rpsStrike===1;peerLightningWindow=m.lightningWindow===5000?5000:3000;peerNormalCommit=m.normalCommit===1;peerPairedCombat=m.pairedCombat===1;peerPairedVariety=peerPairedCombat&&m.pairedVariety===1;peerArcadeIntro=m.arcadeIntro===1;peerArcadeRecovery=m.arcadeRecovery===1;peerIntroSpacing=m.introSpacing===1;
      pendingFlag = m.flag;
      pendingFighter=cleanFighterLook(m.fighter);
      if (matchKind === 'private') { pendingGuest = cleanName(m.name); renderLobby(); $('joinPrompt').scrollIntoView?.({block:'nearest'}); }
      else acceptGuest(cleanName(m.name));
      break;
    case 'welcome':                                 // guest: accepted; here are the host's details
      if (me !== 'guest' || m.kind !== matchKind) break;
      skipPrivateIdle=matchKind==='private'&&m.skipIdle===true;
      peerCameraClock=m.cameraClock===1;peerInputAck=m.inputAck===1;peerIdleFive=m.idleFive===true;peerLightning=m.lightning===2;peerStandaloneRps=m.standaloneRps===1;peerRpsPacing=m.rpsPacing===1;peerCombatAnimations=m.combatAnimations===COMBAT_ANIMATION_VERSION;peerExpandedLightning=peerCombatAnimations&&m.expandedLightning===1;peerFinalCombo=m.finalCombo===1;peerRpsStrike=m.rpsStrike===1;peerLightningWindow=m.lightningWindow===5000?5000:3000;peerNormalCommit=m.normalCommit===1;peerPairedCombat=m.pairedCombat===1;peerPairedVariety=peerPairedCombat&&m.pairedVariety===1;peerArcadeIntro=m.arcadeIntro===1;peerArcadeRecovery=m.arcadeRecovery===1;peerIntroSpacing=m.introSpacing===1;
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
    case 'settings': {
      if (me !== 'guest' || !names.host || inGame || matchKind==='random') break;
      const next=normalizeSettings(m.settings);
      if(JSON.stringify(next)===JSON.stringify(settings))break;
      invalidateReady();
      settings=next;
      renderLobby();
      break;
    }
    case 'ready':
      if (!names.host || !names.guest) break;
      ready[other(me)] = m.ready === true;
      renderLobby();
      break;
    case 'start':
      if (me !== 'guest' || !names.host || editingMatch || !ready.guest || !camReady) break;
      if(m.settings?.gameMode==='rps'&&!peerStandaloneRps)break;
      if(!peerCameraClock&&!SIM){$('camStatus').textContent='Both players need the latest playtest build to start a live match.';break;}
      if(m.settings?.gameMode!=='rps'&&normalizeRules(m.settings).maxFingers>5){
        ready.guest=false;send({t:'ready',ready:false});
        $('camStatus').textContent='Ask the host to set Max fingers to five or fewer.';
        break;
      }
      settings = normalizeSettings(m.settings);
      if(m.fighter)opponentFighter=cleanFighterLook(m.fighter);
      startGame();
      if(matchKind==='private'&&m.matchId)adoptTrackedMatch(m.matchId);
      break;
    case 'sync':                                    // compatibility with older clients only
      if(peerNormalCommit)break;
      if (me !== 'guest' || !inGame || !game) break;
      applySync(m);
      break;
    case 'advance':
      if(me==='host'&&inGame&&game&&!game.over&&Number.isInteger(m.n)&&m.n===game.round+1&&(!round||round.resolved&&(!round.synced||Date.now()>=round.nextAt)))nextRound();
      break;
    case 'camera-capability':
      if(!inGame&&names.host&&names.guest){peerCameraClock=m.cameraClock===1;peerInputAck=m.inputAck===1;peerIdleFive=m.idleFive===true;peerLightning=m.lightning===2;peerStandaloneRps=m.standaloneRps===1;peerRpsPacing=m.rpsPacing===1;peerCombatAnimations=m.combatAnimations===COMBAT_ANIMATION_VERSION;peerExpandedLightning=peerCombatAnimations&&m.expandedLightning===1;peerFinalCombo=m.finalCombo===1;peerRpsStrike=m.rpsStrike===1;peerLightningWindow=m.lightningWindow===5000?5000:3000;peerNormalCommit=m.normalCommit===1;peerPairedCombat=m.pairedCombat===1;peerPairedVariety=peerPairedCombat&&m.pairedVariety===1;peerArcadeIntro=m.arcadeIntro===1;peerArcadeRecovery=m.arcadeRecovery===1;peerIntroSpacing=m.introSpacing===1;if(currentScreen==='lobby')renderLobby();}
      break;
    case 'camera-ready':
      if(me==='host'&&round?.synced&&round.phase==='intro'&&m.n===round.n&&m.ticket===round.ticket&&!round.peerReady){
        const arrived=Date.now();
        if(!synchronizedStart(round.sent,m.received,m.ready,arrived))break;
        round.peerReady={received:m.received,ready:m.ready,arrived};
        armCameraRound();
      }
      break;
    case 'camera-start':
      if(me==='guest'&&round?.synced&&round.localReady&&m.n===round.n&&m.ticket===round.ticket){
        if(round.phase==='armed'&&m.start===round.startsAt){
          send({t:'camera-armed',n:round.n,ticket:round.ticket});
          break;
        }
        if(round.phase!=='intro')break;
        const lead=m.start-Date.now();
        if(!Number.isFinite(m.start)||lead<0||lead>(round.arcadePlan?9500:5000)){abortCameraRound('Round synchronisation timed out. Press Ready to retry.');break;}
        send({t:'camera-armed',n:round.n,ticket:round.ticket});
        scheduleCameraRound(m.start);
      }
      break;
    case 'camera-armed':
      if(me==='host'&&round?.phase==='armed'&&m.n===round.n&&m.ticket===round.ticket)round.peerArmed=true;
      break;
    case 'camera-abort':
      if(round?.synced&&m.n===round.n&&m.ticket===round.ticket)abortCameraRound('Your opponent could not finish round preparation. Press Ready to retry.',false);
      break;
    case 'phase':
      if(inGame&&round&&!round.synced&&m.n===round.n&&round.phase==='intro')startGuessPhase();
      break;
    case 'forfeit':
      if(inGame&&game&&!game.over&&m.n===(round?.n||0))forfeitWin();
      break;
    case 'round': {
      if(me!=='guest'||!inGame||!Number.isInteger(m.n)||
        (usesCameraClock()&&(typeof m.ticket!=='string'||!m.ticket||m.ticket.length>48||!Number.isFinite(m.sent))))break;
      // A capable guest keeps its confirmed score and still holds the paused
      // round. The host restarts preparation for that round with a new ticket.
      const paused=peerNormalCommit&&round?.phase==='reconnecting';
      const retry=paused&&m.n===round.n&&m.ticket!==round.ticket&&Boolean(round.rps)===(m.lightning===true);
      if(paused?!retry:m.n!==game.round+1)break;
      if(m.lightning===true){
        const nextLightning=settings.gameMode==='rps'?(!round||round.resolved):
          !lightningPlayed&&!round?.rps&&m.n===lightningBefore(settings);
        if(!lightningAllowed()||(!retry&&!nextLightning))break;
        beginLightning(m.n,m);
      }else{
        if(settings.gameMode==='rps')break;
        beginRound(m.n,m);
      }
      if(retry)matchTrace('reconnect-round-restarted');
      break;
    }
    case 'rps-commit':
    case 'rps-reveal':
    case 'rps-skip':
      receiveLightning(m);
      break;
    case 'input-ack':
      if(peerInputAck&&round?.lockedInput&&m.n===round.n&&m.ticket===round.ticket&&
        (!usesNormalSeal(round)||round.normalSeal?.sentOpen)){
        round.inputAcknowledged=true;
        matchTrace('input-acknowledged');
        saveSession();
        advanceAfterLock(round);
      }
      break;
    case 'normal-commit':
      receiveNormalCommit(m);
      break;
    case 'normal-open':
      void receiveNormalOpen(m);
      break;
    case 'reveal':
    case 'guess':
      if(!usesNormalSeal(round))receiveRoundInput(m);

      break;
    default: break;
  }
}

// ---------------------------------------------------------------------------------------------
// Lobby
// ---------------------------------------------------------------------------------------------
function enterLobby(prepareCamera=true) {
  menuMsg('');
  $('lobbyMsg').textContent='';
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
  if (me !== 'host'||matchKind==='random') return;
  const next=normalizeSettings({...settings,...change});
  if(next.background===settings.background&&next.music===settings.music&&next.musicMode===settings.musicMode)return;
  settings=next;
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
  const pool=$('filterArena').getAttribute('aria-pressed')==='true'?PLAYABLE_ARENAS.filter(i=>arenaStars.includes(i)):[];
  const background=pickDifferent(pool.length?pool:PLAYABLE_ARENAS,settings.background);
  setArena({background});
};
$('matchArenaMusic').onclick=()=>{if(currentScreen==='profile'){setFav({music:-1});return;}setArena({musicMode:'arena'});sfx.unlock();playArenaMusic(settings.music);};
$('randomMatchMusic').onclick=()=>{if(currentScreen==='profile'){sfx.unlock();playArenaMusic(pickDifferent(PLAYABLE_ARENAS,fav.music));return;}setArena({musicMode:'random',music:pickDifferent(PLAYABLE_ARENAS,settings.music)});sfx.unlock();playArenaMusic(settings.music);};
function buildBgPicker() {
  const box = $('bgPicker'), tracks = $('musicPicker');
  for(const [kind,picker] of [['Arena',box],['Music',tracks]]){
    const button=$('filter'+kind);
    button.onclick=()=>{
      const enabled=button.getAttribute('aria-pressed')!=='true';
      button.setAttribute('aria-pressed',String(enabled));
      filterFavouriteTiles(kind,picker);
    };
  }
  box.replaceChildren(); tracks.replaceChildren();
  PLAYABLE_ARENAS.forEach(i => {
    const name=BACKGROUNDS[i];
    const b=arenaPreviewButton(name,i);
    b.onclick = () => {
      setArena({background:i});
      if(pinnedMenuArena>=0&&me==='host'&&matchKind!=='random')pinMenuArena(i);
    };
    box.append(wrapCatalogueFavourite('Arena',i,b));
  });
  PLAYABLE_ARENAS.forEach(i=>{
    const name=TRACK_NAMES[i];
    const m = el('button', '', name); m.type = 'button'; m.dataset.value = String(i);
    m.onclick=()=>{
      if(me==='host'&&matchKind!=='random'){setArena({music:i,musicMode:'specific'});sfx.unlock();playArenaMusic(i);return;}
      if(lobbyPanel==='music'&&currentScreen==='lobby'){
        lobbyMusicPreview=i;
        sfx.unlock();
        playArenaMusic(i);
        $('musicPreviewNote').textContent='Previewing '+name;
      }
    };
    tracks.append(wrapCatalogueFavourite('Music',i,m));
  });
}

// ---- what my opponent sees of my hand
// The whole matrix: friends (private) may get any of VIEWS; strangers (random) only the drawn ones. A photo choice is KEPT while a
// random match is on screen (only displayed as its drawn twin), so it is back for the next private match.
const usableRandomHand=id=>!isUserSkin(id);
function pickDifferent(choices,current){
  const other=choices.filter(choice=>choice!==current);
  const pool=other.length?other:choices;
  return pool[Math.floor(Math.random()*pool.length)];
}
function effectiveStyle(){
  if(matchKind==='private'||matchKind==='random')return {...style,mode:safeViewOf(style.mode)};
  return style;
}
function handPreviewLoadout(){
  const selected=effectiveStyle();
  return {base:selected.skin,stack:selected.stack,baseColor:selected.baseColor};
}
/** The camera view's overlay follows the choice (puppet views draw the puppet over my own camera picture). */
/** The STORE's try-on has no view choice: a photo view shows my live camera picture behind the puppet, any other view the puppet alone (the items are what is tried on).
 *  The Profile's top window shows the selected view itself (skeleton, puppet, with or without the live photo); its puppet fitting lives in the customise controls. Preview only, never sent. */
const tryOnView = () => (style.mode.startsWith('photo-') ? 'photo-puppet' : 'puppet');
const storePreviewVisible=()=>currentScreen==='store'&&!handEditorActive;
const previewScreen=()=>handEditorActive||['profile','lobby','over'].includes(currentScreen);
const inProfileCust = () => cust.on && previewScreen();
function storePreviewLoadout(){const load=storePreviewId?inv.loadoutWith(storePreviewId):inv.loadout();if(storePreviewId&&storePreviewColor){if(entryOf(storePreviewId)?.layer==='base')load.baseColor=storePreviewColor;else load.stack=load.stack.map(s=>({...s,color:storePreviewColor}));}return load;}
const applyOverlay=()=>{
  if((minimalRuntime||performanceDebug&&perfQuery.get('puppet')==='basic')&&inGame){
    cam?.setOverlay?.(effectiveStyle().mode.startsWith('photo-')?'photo-puppet':'puppet','cartoon',[]);
    return;
  }
  const conceal=matchKind==='computer'&&!tryOn.on&&!style.mode.startsWith('photo-');
  $('camBox').classList.toggle('local-puppet-only',conceal);
  if(cam)cam.hideLocalVideo=conceal;
  const load=storePreviewVisible()?storePreviewLoadout():handPreviewLoadout();cam?.setOverlay?.(tryOn.on?(previewScreen()?style.mode:tryOnView()):effectiveStyle().mode,load.base,load.stack,load.baseColor,style.skel,style.skelStyle,!conceal&&(!me||matchKind==='computer'||privacy.allowed('allowShare')));};   // a try-on shows the puppet alone on a dark background, or over my own live picture when Photo is on (preview only, never sent)

$('randomPuppet').onclick=()=>{
  if(favouriteHandsOnly){
    const pool=looks.list.filter(look=>look.star);
    if(pool.length){applyLook(pickDifferent(pool,pool.find(look=>sameGetup(look,currentGetup()))));return;}
  }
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
  $('photoBtn').onclick = () => updatePhotoPreferences('receive',!readPhotoPreferences().receive);
  $('photoShareBtn').onclick = () => updatePhotoPreferences('share',!readPhotoPreferences().share);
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
  const load=handPreviewLoadout(),rec=resolveLoadout(load.base,load.stack,load.baseColor);
  for(const id of ['viewPreview','lobbyHandMini','profileHandMini']){
    const canvas=$(id),ctx=canvas.getContext('2d');
    if(!ctx)continue;
    try {
      drawViewPreview(ctx,canvas.width,canvas.height,mode,rec.skin,{...rec,backs:[true]},style.skel||SKELETON_COLOR,style.skelStyle||undefined);
    } catch (error) {
      matchTrace('appearance-preview-fallback',error);
      try{drawViewPreview(ctx,canvas.width,canvas.height,mode,resolveLoadout('cartoon',[]).skin);}catch{
        drawSkeletonPicture(ctx,canvas.width,canvas.height,sampleLandmarks(),[],1,false);
      }
    }
  }
  $('viewPreviewLabel').textContent = 'Preview: ' + ({ skeleton: 'skeleton of your hand', puppet: 'your puppet', 'photo-skeleton': 'camera picture + skeleton', 'photo-puppet': 'camera picture + puppet' }[mode] || '');
}

for(const id of ['lobbyHandMini','profileHandMini','viewPreview']){
  $(id).addEventListener('contextrestored',()=>renderViewPreview(style.mode));
}

function renderStyle() {
  const random = matchKind === 'random';
  const networkRoom=random||matchKind==='private';
  const mode = style.mode;
  const prefs=readPhotoPreferences();
  const selected=style.mode.startsWith('photo-')?'photo-puppet':'puppet';
  $('profileHandMode').textContent=selected==='photo-puppet'?'Photo + puppet':'Puppet';
  $('lobbyHandView').setAttribute('aria-pressed',String(selected==='puppet'));
  $('lobbyHandPhoto').setAttribute('aria-pressed',String(selected==='photo-puppet'));
  const applied=looks.get(looks.appliedId), load=inv.loadout();
  $('lobbyHandName').textContent=applied&&sameGetup(applied,currentGetup())?applied.name:entryOf(load.base)?.name||load.base;
  $('lobbyHandComponents').textContent=load.stack.map(item=>entryOf(item.id)?.name).filter(Boolean).join(' · ');
  const starred=looks.list.some(look=>look.star&&sameGetup(look,currentGetup()));
  paintFavourite($('lobbyHandEdit'),starred);paintFavourite($('starHandPreview'),starred);
  for (const b of $('modePicker').children) {
    b.hidden = false;                 // strangers never even see a photo option
    b.classList.toggle('sel', b.dataset.mode === selected);
  }
  const photoSettings=!random&&matchKind!=='computer'&&!!service.user?.registered;
  $('photoRow').hidden=STAGING||!photoSettings;
  $('photoShareRow').hidden=!photoSettings||STAGING&&matchKind!=='private';
  $('photoShareLabel').textContent=STAGING?'Allow private round reveal photos':'Share my camera snapshots with friends';
  $('photoBtn').textContent=prefs.receive?'On':'Off';
  $('photoBtn').classList.toggle('on',prefs.receive);
  $('photoShareBtn').textContent=prefs.share?'On':'Off';
  $('photoShareBtn').classList.toggle('on',prefs.share);
  $('rudeBtn').textContent = hideRude ? 'On' : 'Off';
  $('rudeBtn').classList.toggle('on', hideRude);
  $('styleNote').textContent=random?'In random matches, no camera photo is stored or sent to your opponent. Only the selected puppet is shared.':'Snapshots are available during reveals only between signed-in, accepted friends when the sender shares and the recipient receives.';
  $('styleNote').hidden=!networkRoom;
  $('styleNote').classList.remove('err');
  renderViewPreview(mode);
  if(storeAnim.rec)refreshPreview();
  applyOverlay();
  layoutPreview();
}

// the skin files load in the background; the picker and the saved choice are checked against what actually loaded
let cosmeticCatalogue,cosmeticCatalogueReady=false;
function prepareCosmeticCatalogue(){
  return cosmeticCatalogue??=loadCatalog().then(()=>{
    loadUserSkins({getItem:store_get},id=>!!entryOf(id));inv.load();cosmeticCatalogueReady=true;syncStyle();
    if(currentScreen==='store')renderStore();
  }).catch(()=>{cosmeticCatalogue=null;});
}   // your own hands (ff-userhands) join the built-in ones in the picker

/** The equipment changed (Store, picker, or the catalogue just loaded): refresh what depends on it. */
function syncStyle() {
  takeLoadout();
  if ($('modePicker').children.length) renderStyle(); else applyOverlay();
  if (cust.on) { renderProfileItems(); renderLooks(); }           // the Profile's Hand cards / Skeleton styles follow the choice; the saved-look marker follows the getup
  if(storePreviewVisible())renderStore();
  if (!$('profile').hidden) renderProfileItems();
}

function renderLobbyFighters(){
  for(const side of ['host','guest']){
    const art=$(side+'LobbyArt');
    const joined=!!names[side];
    const look=side===me?fighterLook:opponentFighter;
    const key=joined?JSON.stringify(look):'empty';
    if(art.dataset.look!==key){
      art.classList.toggle('fighter-arrived',joined&&art.dataset.look==='empty');
      art.dataset.look=key;
      art.innerHTML=fighterSVG(side,joined?look:{},{effects:false});
      art.classList.toggle('lobby-empty-fighter',!joined);
    }
  }
  const tile=$('lobbyFighterMini'),key=JSON.stringify(fighterLook);
  if(tile.dataset.look!==key){
    tile.dataset.look=key;
    tile.innerHTML=fighterSVG('host',fighterLook,{effects:false});
  }
}

function renderLobby() {
  refreshEmoteControls();
  refreshMatchFriends();
  const random = matchKind === 'random';
  const canShare=matchKind==='private'&&me==='host'&&!!roomCodeRaw;
  $('privateBox').hidden=matchKind!=='private'||!roomCodeRaw;
  if(!$('privateBox').hidden)$('roomCode').textContent=formatCode(roomCodeRaw);
  $('lobbyTitle').hidden=!$('privateBox').hidden;
  $('lobbyTitle').textContent=random?'Random match':matchKind==='computer'?'Practice':'Fight lobby';
  $('shareBtn').hidden=!canShare;
  if(!canShare)$('inviteFriendsBtn').hidden=true;
  const week=privateDraft&&turnBasedDraft;
  const canEdit=me==='host'&&!random;
  $('turnDurationRow').hidden=false;
  const durationLocked=!canEdit||!privateDraft||!!(pendingGuest||names.guest||serverMatchId)||asyncBusy;
  $('selectLive').disabled=durationLocked;
  $('selectLive').setAttribute('aria-pressed',String(!week));
  $('privateStart').hidden=!privateDraft;
  $('turnDuration').setAttribute('aria-pressed',String(week));
  const rps=settings.gameMode==='rps';
  $('turnDuration').disabled=durationLocked;
  $('turnDuration').title=matchKind==='computer'?'CPU games are live only':!accountsAvailable?'Account service unavailable':'';
  $('maxFingersRow').hidden=$('progressiveRow').hidden=rps;
  $('gameModeRow').hidden=random;
  $('gameModeNote').hidden=matchKind!=='computer';
  $('gameModeNote').textContent=matchKind==='computer'?'CPU games are live only.':'';
  for(const [id,selected] of [['fingerMode',!rps],['rpsMode',rps]]){
    $(id).disabled=!canEdit;
    $(id).setAttribute('aria-pressed',String(selected));
  }
  $('secondsToGuess').hidden=week;
  const pacingSupported=matchKind==='computer'||!names[other(me)]||peerRpsPacing;
  $('rpsTimingRow').hidden=!rps||week;
  $('rpsTiming').disabled=!canEdit||!pacingSupported;
  $('rpsTiming').value=pacingSupported?(settings.rpsTiming||'a'):'fixed';
  $('rpsTimingNote').hidden=!rps||week||pacingSupported;
  $('adaptiveTimerRow').hidden=rps||week;
  $('adaptiveTimerBtn').disabled=!canEdit;
  $('adaptiveTimerBtn').textContent=settings.adaptiveTimer?'On':'Off';
  $('adaptiveTimerBtn').classList.toggle('on',!!settings.adaptiveTimer);
  $('timerModeLabel').textContent=rps&&pacingSupported&&settings.rpsTiming!=='fixed'?'seconds · fixed mode':settings.adaptiveTimer?'adaptive · 6 to 3 seconds':'seconds';
  $('playerActions').hidden=false;
  $('randomNote').hidden = !random;
  $('nameHost').textContent = labelOf('host') || '-';
  $('nameGuest').textContent = labelOf('guest') || 'Waiting for the other player…';
  renderLobbyFighters();
  for(const side of ['host','guest']){
    const card=$(side+'PlayerRow'),next=String(!!ready[side]);
    if(card.dataset.ready!==next){
      card.classList.toggle('ready-flare',next==='true'&&card.dataset.ready==='false');
      card.dataset.ready=next;
    }
  }
  $('dotHost').classList.toggle('on', !!ready.host);
  $('dotGuest').classList.toggle('on', !!ready.guest);
  $('stHost').textContent = names.host ? (week?'Host':ready.host?'Ready':'Not ready') : 'Waiting';
  $('stGuest').textContent = matchKind==='computer'?'Ready':names.guest ? (ready.guest?'Ready':'Not ready') : 'Open slot';
  $('valSeconds').textContent = settings.seconds;
  $('valHits').textContent = settings.hits;
  $('valMax').textContent = settings.maxFingers;
  $('continueTurnRow').hidden=rps||matchKind!=='private'||!serverMatchId||!skipPrivateIdle;
  $('continueTurnToggle').disabled=me!=='host';
  $('continueTurnToggle').textContent=settings.continueByTurn?'On':'Off';
  $('continueTurnToggle').classList.toggle('on',!!settings.continueByTurn);
  $('shrinkBtn').textContent = settings.shrink ? 'On' : 'Off';
  $('shrinkBtn').classList.toggle('on', !!settings.shrink);
  for(const [id,value] of [['bgPicker',settings.background],['musicPicker',settings.music]]){
    for(const item of $(id).children){
      const button=item.classList.contains('catalogue-choice')?item.firstElementChild:item;
      const selected=Number(button.dataset.value)===value;
      button.classList.toggle('sel',selected);
      button.setAttribute('aria-pressed',String(selected));
      button.disabled=id==='bgPicker'&&!canEdit;
    }
  }
  setScene();
  renderTileStars();
  filterFavouriteTiles('Arena',$('bgPicker'));filterFavouriteTiles('Music',$('musicPicker'));
  for(const kind of ['Arena','Music'])$('roll'+kind).disabled=!canEdit;
  $('rulesSummary').textContent=rps?['Rock Paper Scissors',week?'Turn-based':'Live',...(week?[]:[pacingSupported&&settings.rpsTiming!=='fixed'?'4s → '+standaloneRpsSeconds(settings,2)+'s':settings.seconds+'s']),settings.hits+' hits'].join(' · '):[week?'Turn-based':settings.adaptiveTimer?'Live · adaptive timer':`Live · ${settings.seconds}s`,`${settings.hits} ${settings.hits===1?'hit':'hits'}`,`${settings.maxFingers} fingers`,settings.shrink?'Progressive':'Fixed'].join(' · ');
  $('arenaPickSummary').textContent=BACKGROUNDS[settings.background];
  $('musicPickSummary').textContent=(settings.musicMode==='arena'?'Match arena · ':settings.musicMode==='random'?'Random · ':'')+TRACK_NAMES[settings.music];
  $('matchArenaMusic').disabled=$('randomMatchMusic').disabled=!canEdit;
  $('musicPreviewNote').hidden=canEdit;
  if(lobbyMusicPreview===null)$('musicPreviewNote').textContent='Tap a track to preview it.';
  $('handPickSummary').textContent='Customise';
  $('settingsCard').hidden=random&&lobbyPanel!=='rules';
  $('settingsCard').classList.toggle('locked', !canEdit);
  $('rulesReadOnly').hidden=canEdit;
  $('rulesReadOnly').textContent=random?'Rules are fixed for random matches.':'Rules set by the host.';
  for(const button of $('settingsCard').querySelectorAll('[data-step]'))button.disabled=!canEdit;
  $('shrinkBtn').disabled=!canEdit;
  $('lightningRow').hidden=rps||turnBasedDraft;
  $('saveMatchDefaults').disabled=$('resetMatchDefaults').disabled=!canEdit;
  $('finalComboRow').hidden=week;
  $('finalComboBtn').disabled=!canEdit;
  $('finalComboBtn').textContent=settings.finalCombo===false?'Off':'On';
  $('finalComboBtn').classList.toggle('on',settings.finalCombo!==false);
  $('finalComboBtn').setAttribute('aria-pressed',String(settings.finalCombo!==false));
  $('lightningBtn').disabled=!canEdit;
  $('lightningBtn').textContent=settings.lightning===false?'Off':'On';
  $('lightningBtn').classList.toggle('on',settings.lightning!==false);
  $('lightningBtn').setAttribute('aria-pressed',String(settings.lightning!==false));
  const mini=$('arenaMini');
  if(mini.dataset.arena!==String(settings.background)){
    mini.dataset.arena=settings.background;
    mini.className='arena-preview bg-'+settings.background;
    mini.innerHTML=arenaThumbnail(settings.background);
  }
  $('randomArena').disabled=!canEdit;
  $('joinPrompt').hidden=!pendingGuest;
  if(pendingGuest)$('joinText').textContent=pendingGuest+' wants to join your match.';
  placeJoinPrompt();
  const previewing=editingMatch||cust.on||tryOn.on||tryOn.busy;
  const canStart=!previewing&&me==='host'&&link?.open&&!!names.guest&&ready.host&&ready.guest;
  $('startBtn').hidden=previewing;
  $('startBtn').textContent=week?'Share match':readyRequest?'Setting up…':camAutoFailed?'Retry camera':
    matchKind==='computer'?'Start fight':ready[me]?'Cancel ready':'Ready to Fight';
  $('startBtn').disabled=previewing||!me||(week?!canShare:!link||!!readyRequest);
  if(!$('over').hidden)$('againBtn').disabled=matchKind==='computer'?!canStart:me!=='host'||!link?.open||editingMatch;
  const waiting='Waiting for the host to accept you…';
  const status=$('lobbyMsg');
  if(me==='guest'&&matchKind==='private'&&!names.host&&!status.textContent)status.textContent=waiting;
  else if(names.host&&status.textContent===waiting)status.textContent='';
  if(!canStart)autoStarted=false;
  if(matchKind!=='computer'&&canStart&&!autoStarted&&!inGame&&currentScreen==='lobby'){autoStarted=true;launchMatch();}

}

$('settingsCard').addEventListener('click', e => {
  if (me !== 'host'||matchKind==='random') return;
  const step = e.target.closest?.('[data-step]');
  if (!step) return;
  const [key, delta] = step.dataset.step.split(':');
  const next=normalizeSettings({...settings,[key]:settings[key]+Number(delta),...(key==='seconds'?{adaptiveTimer:false,...(settings.gameMode==='rps'?{rpsTiming:'fixed'}:{})}:{})});
  if(next[key]===settings[key]&&next.adaptiveTimer===settings.adaptiveTimer&&next.rpsTiming===settings.rpsTiming)return;
  settings=next;
  invalidateReady();send({ t: 'settings', settings });
  saveTurnRoomSettings();
  renderLobby();
});
$('rpsTiming').onchange=()=>{
  if(me!=='host'||matchKind==='random'||settings.gameMode!=='rps'||turnBasedDraft||
    matchKind!=='computer'&&names[other(me)]&&!peerRpsPacing)return;
  settings=normalizeSettings({...settings,rpsTiming:$('rpsTiming').value});
  invalidateReady();send({t:'settings',settings});renderLobby();
};
$('adaptiveTimerBtn').onclick=()=>{
  if(me!=='host'||matchKind==='random')return;
  settings=normalizeSettings({...settings,adaptiveTimer:!settings.adaptiveTimer});
  invalidateReady();send({t:'settings',settings});renderLobby();
};
$('continueTurnToggle').onclick=()=>{
  if(me!=='host'||!serverMatchId||!skipPrivateIdle)return;
  settings=normalizeSettings({...settings,continueByTurn:!settings.continueByTurn});
  invalidateReady();send({t:'settings',settings});renderLobby();
};
$('saveMatchDefaults').onclick=()=>{
  if(me!=='host'||matchKind==='random')return;
  const mode=settings.gameMode==='rps'?'rps':'finger', defaults=matchDefaults();
  defaults.mode=mode;defaults[mode]={settings:{...settings},turnBased:turnBasedDraft};
  store.set(MATCH_DEFAULT_KEY,JSON.stringify(defaults));
  $('matchDefaultsStatus').textContent='Saved for future matches.';
};
$('resetMatchDefaults').onclick=()=>{
  if(me!=='host'||matchKind==='random')return;
  store.set(MATCH_DEFAULT_KEY,'');
  settings=baseMatchSettings();
  invalidateReady();send({t:'settings',settings});
  if(turnBasedDraft)selectDuration(false);
  renderLobby();$('matchDefaultsStatus').textContent='Defaults restored.';
};
$('finalComboBtn').onclick=()=>{
  if(me!=='host'||matchKind==='random'||turnBasedDraft)return;
  settings=normalizeSettings({...settings,finalCombo:settings.finalCombo===false});
  invalidateReady();send({t:'settings',settings});renderLobby();
};
$('lightningBtn').onclick=()=>{
  if(me!=='host'||matchKind==='random'||turnBasedDraft)return;
  settings=normalizeSettings({...settings,lightning:settings.lightning===false});
  invalidateReady();send({t:'settings',settings});renderLobby();
};
$('shrinkBtn').onclick = () => { if (me === 'host'&&matchKind!=='random') { settings = normalizeSettings({ ...settings, shrink: !settings.shrink }); invalidateReady();send({ t: 'settings', settings }); saveTurnRoomSettings();renderLobby(); } };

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
$('gameStopSharing').onclick=()=>updatePhotoPreferences('share',false);
$('gameStopReceiving').onclick=()=>updatePhotoPreferences('receive',false);
$('resultsStopSharing').onclick=$('gameStopSharing').onclick;
$('resultsStopReceiving').onclick=$('gameStopReceiving').onclick;
const reportAvailable=()=>['private','random'].includes(matchKind)&&!!me&&!!names[other(me)]&&
  MATCH_ID.test(serverMatchId||'')&&!!service.user?.id;
let reportContext=null;
function resetPlayerReport(){
  reportContext=null;
  $('reportReason').selectedIndex=0;
  $('reportStatus').textContent='';
  $('reportSend').disabled=false;
  $('reportBlock').disabled=false;
}
function closePlayerReport(){
  const dialog=$('playerReport');
  if(dialog.open)dialog.close();
  resetPlayerReport();
}
function openPlayerReport(){
  const dialog=$('playerReport');
  if(!reportAvailable()||!['game','over'].includes(currentScreen)||dialog.open)return;
  resetPlayerReport();
  reportContext={id:serverMatchId,actor:service.user.id};
  quickEmotes.close();
  dialog.showModal();
}
function currentReport(context){
  return !!context&&reportContext===context&&$('playerReport').open&&reportAvailable()&&
    serverMatchId===context.id&&service.user.id===context.actor;
}
$('gameReport').onclick=openPlayerReport;
$('overReport').onclick=openPlayerReport;
$('reportClose').onclick=closePlayerReport;
$('playerReport').addEventListener('cancel',event=>{event.preventDefault();closePlayerReport();});
$('reportSend').onclick=async()=>{
  const context=reportContext,button=$('reportSend');
  if(!currentReport(context)||button.disabled)return;
  button.disabled=true;
  try{
    const result=await service.request('/reports','POST',{match:context.id,reason:$('reportReason').value});
    if(currentReport(context))$('reportStatus').textContent=result.status==='already-received'?'You already reported this match.':'Report sent for review.';
  }catch(error){if(currentReport(context))$('reportStatus').textContent=error.message;}
  finally{if(currentReport(context))button.disabled=false;}
};
$('reportBlock').onclick=async()=>{
  const context=reportContext,button=$('reportBlock');
  if(!currentReport(context)||button.disabled)return;
  button.disabled=true;
  try{
    const {match}=await service.request('/matches/'+context.id);
    if(!currentReport(context))return;
    const target=match.host===context.actor?match.guest:match.guest===context.actor?match.host:null;
    if(!target)throw new Error('There is no eligible player to block.');
    await service.request('/blocks','POST',{target});
    if(currentReport(context))$('reportStatus').textContent='Player blocked. Future matchmaking and invitations are restricted.';
  }catch(error){if(currentReport(context))$('reportStatus').textContent=error.message;}
  finally{if(currentReport(context))button.disabled=false;}
};
let practicePaused=false;
function setGameMenu(open){
  $('gameMenu').hidden=!open;
  $('gameMenuShade').hidden=!open;
  $('gameMenuBtn').setAttribute('aria-expanded',String(open));
}
function setPracticePaused(value){
  if(value===practicePaused||matchKind!=='computer'||!inGame)return;
  if(value){deadlines.pause();cancelArcade();}
  else{
    const elapsed=deadlines.resume();
    if(round)for(const key of ['startsAt','endsAt','nextAt','presentationUntil']){
      if(Number.isFinite(round[key]))round[key]+=elapsed;
    }
  }
  practicePaused=value;
  $('game').classList.toggle('practice-paused',value);
  $('practicePause').textContent=value?'Resume practice':'Pause practice';
  $('gameMenuHint').textContent=value?'Practice paused.':'The round timer keeps running.';
  sfx.setPracticePaused(value);
  if(!value){
    if(round?.phase==='intro'&&round.resumeCamera){delete round.resumeCamera;round.preparingCamera=null;startCameraPreparation();}
    if(round?.resumeCamera&&cam){
      delete round.resumeCamera;
      const active=round,target=cam;
      void prepareRoundCamera(target).then(error=>{
        if(round!==active||cam!==target||!inGame||appInBackground())return;
        active.cameraUnavailable=!!error;
        if(error){cameraFrame('local','unavailable');return;}
        $('camBox').classList.remove('camera-starting');
        camIndicator(true);cameraFrame('local','ready');target.run();
      });
    }
    roundTick?.();
  }
}
$('practicePause').onclick=()=>{setPracticePaused(!practicePaused);if(!practicePaused)setGameMenu(false);};
$('gameMenuShade').onclick=()=>setGameMenu(false);
$('gameMenuBtn').onclick=()=>{
  quickEmotes.close();
  $('gameReport').hidden=!reportAvailable();
  $('gamePhotoSettings').hidden=matchKind!=='private'||!service.user?.registered;
  $('gameStopReceiving').hidden=STAGING;
  $('gameStopSharing').textContent=STAGING?'Stop private reveal photos':'Stop sharing snapshots';
  $('gameReconnect').hidden=!link||link.closed;
  $('practicePause').hidden=matchKind!=='computer';
  setGameMenu($('gameMenu').hidden);
};
$('gameReconnect').onclick=()=>{
  if(!link||link.closed)return;
  setGameMenu(false);
  matchTrace('manual-reconnect-check');
  link.nudge();
};
$('gameResume').onclick=()=>{if(practicePaused)setPracticePaused(false);setGameMenu(false);};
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
  sfx.unlock();preloadArcade(['round1','fight']);if(camReady)return Promise.resolve();if(camPreparation)return camPreparation;
  camBusy=true;if(me)renderLobby();
  const pending=enableCameraNow().finally(()=>{if(camPreparation===pending){camBusy=false;camPreparation=null;if(me)renderLobby();updateTryOnButtons();}});
  camPreparation=pending;return pending;
}

async function enableCameraNow() {
  const failed = () => { camAutoFailed = true; };
  const status = t => { $('camStatus').textContent = t; };
  status('');
  const target=cam??=getMatchCamera();
  hookCamera();
  const release=target.releaseId;
  const current=()=>cam===target&&target.releaseId===release&&currentScreen==='lobby';
  const model=target.load().then(()=>true,()=>false);
  let err;
  try { err = await target.startCamera({playback:false}); }
  catch { err = 'Could not open the camera. Check camera access and try again.'; }
  // Lobby permission checks never keep the stream open during model loading.
  if(!current())return;
  if(!err)target.stopCamera();
  if(!err&&!await model){
    if(current()){status('Could not load the hand model. Retry camera to start.');failed();}
    return;
  }
  if(!current())return;
  if (err === 'cancelled') return;
  if (err) { status(err); failed(); return; }
  camReady = true;camAutoFailed=false;
  ready[me] = matchKind==='computer'&&!editingMatch;
  status('');
  send({ t: 'ready', ready: ready[me] });
  renderLobby();
}

async function launchMatch(){
  if(me!=='host'||editingMatch||cust.on||tryOn.on||tryOn.busy||!ready.host||!ready.guest||!link?.open)return;
  if(matchKind!=='computer'&&!peerCameraClock&&!SIM){$('camStatus').textContent='Both players need the latest playtest build to start a live match.';return;}
  if(settings.gameMode==='rps'&&matchKind!=='computer'&&!peerStandaloneRps){$('camStatus').textContent='Update both players to play Rock Paper Scissors.';return;}
  if(serverStartBusy)return;const attempt=token,room=link;
  if(matchKind==='private'&&matchFriends.state?.status==='accepted')friendOpponentId??=matchFriends.state.other;
  if(settings.gameMode!=='rps'&&matchKind==='private'&&friendOpponentId&&(serverMatchUsed||!serverMatchId)){
    const pendingStart={};serverStartBusy=pendingStart;
    try{const next=await service.request('/matches','POST',{opponent:friendOpponentId,settings:withoutLivePacing(settings)});if(token!==attempt||link!==room)return;serverMatchId=next.id;}
    catch{if(token!==attempt||link!==room)return;serverMatchId=null;}finally{if(serverStartBusy===pendingStart)serverStartBusy=false;}
    if(!ready.host||!ready.guest||editingMatch||cust.on||tryOn.on||tryOn.busy)return;
  }
  if(matchKind==='random'&&peerCameraClock&&settings.gameMode!=='rps')settings=normalizeSettings({...settings,quickRounds:true,adaptiveTimer:true});
  stopTryOn();send({t:'start',settings,fighter:fighterLook,...(serverMatchId?{matchId:serverMatchId}:{})});startGame();
}
$('startBtn').onclick=async()=>{
  if(turnBasedDraft)return $('shareBtn').onclick();
  sfx.unlock(true);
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
const profileView = { layer: 'base', reset: false };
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
  const cards=[...$('profileGrid').children];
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
let favouriteHandsOnly=false;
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
  const favourite=looks.list.some(look=>look.star&&sameGetup(look,now));
  for(const id of ['lobbyHandEdit','starHandPreview']){
    paintFavourite($(id),favourite);$(id).setAttribute('aria-label','Favourite current hand');
  }
  const filter=el('button','btn tiny ghost',favouriteHandsOnly?'All looks':'Favourites only');
  filter.onclick=()=>{favouriteHandsOnly=!favouriteHandsOnly;renderLooks();};
  row.append(filter);
  const hasStars=looks.list.some(look=>look.star);
  if(favouriteHandsOnly&&!hasStars)row.append(el('span','hint','No favourites · Showing all'));
  for (const l of looks.list) {
    if(favouriteHandsOnly&&hasStars&&!l.star)continue;
    const on = looks.appliedId === l.id && sameGetup(l, now);
    const box = el('div', 'look' + (on ? ' sel' : '') + (editingLook === l.id ? ' editing' : '')); box.dataset.id = l.id;
    const use = el('button', 'look-use', l.name); use.type = 'button'; use.dataset.act = 'apply'; use.setAttribute('aria-pressed', on ? 'true' : 'false');
    use.onclick = () => applyLook(l);
    const art=el('canvas','look-thumb');art.width=70;art.height=54;
    try{
      const rec=resolveLoadout(l.base,l.lay,l.bc);
      drawViewPreview(art.getContext('2d'),70,54,'puppet',rec.skin,{...rec,backs:[true]},l.sk||SKELETON_COLOR,l.ss);
    }catch{}
    use.prepend?.(art);
    const more = el('button', 'look-x', '✎'); more.type = 'button'; more.dataset.act = 'edit'; more.setAttribute('aria-label', 'Edit look ' + l.name); more.setAttribute('aria-expanded', editingLook === l.id ? 'true' : 'false');
    more.onclick = () => { editingLook = editingLook === l.id ? null : l.id; renderLooks(); };
    const star=el('button','look-x',l.star?'★':'☆');
    star.setAttribute('aria-label','Favourite '+l.name);star.onclick=()=>{looks.toggleStar(l.id);renderLooks();};
    box.append(use, more, star);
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
  for(const row of $('puppetPackList').children)for(const tile of row.children[1].children)tile.classList.toggle('previewing',tile.dataset.id===id);
}
function renderPuppetPacks(){
  const list=$('puppetPackList');
  list.replaceChildren();
  const available=catalog().filter(item=>!item.free);
  $('puppetPackStore').hidden=!available.length;
  const themes={human:'Street Gear',animal:'Wild Styles',scifi:'Future Tech',fantasy:'Enchanted Gear',premade:'Signature Puppets'};
  const sorted=CATEGORIES.flatMap(category=>available.filter(item=>item.category===category));
  const count=Math.ceil(sorted.length/6);
  const themeCounts=new Map();
  for(let index=0;index<count;index++){
    const items=sorted.slice(Math.floor(index*sorted.length/count),Math.floor((index+1)*sorted.length/count));
    const categories=new Set(items.map(item=>item.category));
    const theme=categories.size===1?themes[items[0].category]:'Mixed Gear';
    const number=(themeCounts.get(theme)||0)+1;
    themeCounts.set(theme,number);
    const title=number===1?theme:theme+' '+number;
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
      drawCard(canvas,item.layer==='base'?{base:item.id,stack:[]}:{base:'cartoon',stack:[{id:item.id}]});
      preview.classList.toggle('previewing',storePreviewId===item.id);
      preview.append(canvas,el('span','',item.name),el('small','',inv.owns(item.id)?'Owned':'Locked'));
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
    row.append(el('b','',title+' · '+items.filter(item=>inv.owns(item.id)).length+'/'+items.length+' owned'),previews,button);
    list.append(row);
  }
}

function renderStore(){
  renderFighterPacks();
  renderPuppetPacks();
  renderWear();
}

/** The Profile's customise list: one type at a time (Hand, Tattoo / scar, Nail polish, Ring, Glove, Effect) in a sideways-scrolling row, only what you own (the Store shows only items not yet owned). */
function renderProfileItems() {
  const lays = $('profileLayers');
  lays.replaceChildren();
  if(profileView.layer==='skeleton')profileView.layer='base';
  for(const l of PROFILE_LAYERS.filter(layer=>layer!=='skeleton'))chip(lays,l,LAYER_LABELS[l],profileView.layer,v=>{
    profileView.layer=v;profileView.reset=true;
  },renderProfileItems);
  const resetLook=el('button','hand-reset','Reset');
  resetLook.type='button';
  resetLook.setAttribute('aria-label','Reset the equipped hand look');
  resetLook.onclick=()=>{
    if(typeof globalThis.confirm==='function'&&!globalThis.confirm('Reset the equipped hand and size? Saved looks and owned items will stay.'))return;
    inv.applyGetup({base:'cartoon'});
    if(style.mode.endsWith('skeleton'))style.mode=style.mode.replace('skeleton','puppet');
    store.set('ff-mode',style.mode);
    setGen({fit:{...FIT_DEFAULT}});
    store.set('ff-fit',JSON.stringify(gen.fit));
    syncStyle();
  };
  lays.append(resetLook);
  const grid=$('profileGrid');
  const list=filterCatalog(catalog(),{layer:profileView.layer}).filter(e=>inv.owns(e.id)&&
    (matchKind!=='random'||e.layer!=='base'||usableRandomHand(e.id)));
  fillGrid(grid,list);
  if(profileView.layer==='base')grid.append(skeletonCard());
  const reset = profileView.reset; profileView.reset = false;
  renderWear();
  if (reset) resetCategoryItems(grid, $(handEditorActive?'handEditorBody':previewScreen()?currentScreen:'profile'), $('profileLayers'), $('stickyTop'));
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
$('custDone').onclick = () => { if(handEditorActive){closeHandEditor();return;} if (cust.on||tryOn.on||tryOn.busy) { leaveCust(); stopTryOn(); } };      // the small Done in the preview's corner: camera off
/** Opens the customise area WITHOUT the camera (the camera only starts through a Try-on button). */
function enterCust() {
  if (cust.on) return;
  cust.on = true;
  $('custArea').hidden = false;
  layoutWear('profile'); renderProfileItems(); layoutPreview();
}
$('custBtn').onclick=openHandEditor;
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
  fighterPreview.classList.remove('outcome-motion');
  fighterPreview.innerHTML=fighterSVG('host',look);
}
function saveFighterLook(look){
  fighterLook=cleanFighterLook(look);
  store.set('ff-fighter-look',JSON.stringify(fighterLook));
  if(link&&me)send({t:'fighter-look',fighter:fighterLook});
  paintFighterPreview();
  paintFighterMini();paintMenuFighters();
  if(currentScreen==='lobby')renderLobbyFighters();
  refreshFighterControls();renderTileStars();
}
function wrapCatalogueFavourite(kind,value,tile){
  const wrap=el('div','catalogue-choice');wrap.dataset.value=String(value);
  const star=el('button','favourite-icon');star.type='button';
  star.setAttribute('aria-label','Favourite '+(kind==='Arena'?BACKGROUNDS[value]:TRACK_NAMES[value]));
  star.onclick=()=>{
    const list=kind==='Arena'?arenaStars:musicStars,index=list.indexOf(value);
    if(index<0)list.push(value);else list.splice(index,1);
    store.set('ff-'+kind.toLowerCase()+'-stars',JSON.stringify(list));
    renderTileStars();filterFavouriteTiles(kind,wrap.parentElement);
  };
  wrap.append(tile,star);return wrap;
}
function filterFavouriteTiles(kind,picker){
  const list=kind==='Arena'?arenaStars:musicStars;
  const button=$('filter'+kind);
  const on=button.getAttribute('aria-pressed')==='true';
  button.textContent=on?(list.length?'Favourites only':'No favourites · Showing all'):'Show favourites';
  for(const tile of picker.children){
    const marked=list.includes(Number(tile.dataset.value));
    tile.hidden=on&&list.length>0&&!marked;
    if(tile.classList.contains('catalogue-choice')){
      const star=tile.children[1];paintFavourite(star,marked);
    }
  }
}
function readLocalList(key){
  try{const data=JSON.parse(store_get(key));return Array.isArray(data)?data:[];}catch{return [];}
}
let fighterFavouritesOnly=false;
const fighterPresets=readLocalList('ff-fighter-presets');
const arenaStars=readLocalList('ff-arena-stars');
const musicStars=readLocalList('ff-music-stars');
const fighterKey=look=>JSON.stringify(Object.fromEntries(Object.entries(cleanFighterLook(look)).sort()));
function renderFighterPresets(){
  const box=$('fighterPresets');
  if(!box)return;
  const save=el('button','btn small','Save current fighter');
  const persist=()=>{store.set('ff-fighter-presets',JSON.stringify(fighterPresets));renderFighterPresets();renderTileStars();};
  save.onclick=()=>{
    if(fighterPresets.length>=24)return;
    const name=prompt('Fighter name','Fighter '+(fighterPresets.length+1))?.trim();
    if(!name)return;
    fighterPresets.push({name:name.slice(0,32),look:cleanFighterLook(fighterLook)});persist();
  };
  const filter=el('button','btn small ghost',fighterFavouritesOnly?'Show all fighters':'Favourites only');
  filter.onclick=()=>{fighterFavouritesOnly=!fighterFavouritesOnly;renderFighterPresets();};
  box.replaceChildren(save,filter);
  const hasFavourites=fighterPresets.some(preset=>preset.star);
  if(fighterFavouritesOnly&&!hasFavourites)box.append(el('p','','No favourites · Showing all'));
  for(const [index,preset] of fighterPresets.entries()){
    if(fighterFavouritesOnly&&hasFavourites&&!preset.star)continue;
    const row=el('div','fighter-preset');
    const art=el('div','fighter-preset-art');art.innerHTML=fighterSVG('host',cleanFighterLook(preset.look),{effects:false});
    row.append(art,el('strong','',preset.name));
    for(const [label,action] of [
      ['Load',()=>saveFighterLook(preset.look)],
      ['Rename',()=>{const name=prompt('Fighter name',preset.name)?.trim();if(name){preset.name=name.slice(0,32);persist();}}],
      [preset.star?'★':'☆',()=>{preset.star=!preset.star;persist();}],
      ['Delete',()=>{if(confirm('Delete this saved fighter?')){fighterPresets.splice(index,1);persist();}}],
    ]){
      const button=el('button','btn small ghost',label);button.type='button';button.onclick=action;row.append(button);
    }
    box.append(row);
  }
}
function paintFavourite(button,marked){
  button.classList.add('favourite-icon');
  button.setAttribute('aria-pressed',String(marked));
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2 3 6.4 7 1-5 5 1.2 7-6.2-3.4L5.8 21 7 14.4l-5-5 7-1Z" stroke="currentColor" stroke-width="1.8" fill="'+(marked?'currentColor':'none')+'"/></svg>';
}
function renderTileStars(){
  const fighter=fighterPresets.some(p=>p.star&&fighterKey(p.look)===fighterKey(fighterLook));
  for(const [id,marked] of [['starFighter',fighter],['starFighterPreview',fighter],
    ['starArena',arenaStars.includes(settings.background)],['starMusic',musicStars.includes(settings.music)]])paintFavourite($(id),marked);
}
$('starFighter').onclick=()=>{
  let preset=fighterPresets.find(p=>fighterKey(p.look)===fighterKey(fighterLook));
  if(!preset){
    if(fighterPresets.length>=24)return;
    preset={name:'Fighter '+(fighterPresets.length+1),look:cleanFighterLook(fighterLook)};
    fighterPresets.push(preset);
  }
  preset.star=!preset.star;
  store.set('ff-fighter-presets',JSON.stringify(fighterPresets));
  renderFighterPresets();renderTileStars();
};
for(const [kind,list,key] of [['Arena',arenaStars,'background'],['Music',musicStars,'music']]){
  $('star'+kind).onclick=()=>{
    const value=settings[key],index=list.indexOf(value);
    if(index<0)list.push(value);else list.splice(index,1);
    store.set('ff-'+kind.toLowerCase()+'-stars',JSON.stringify(list));renderTileStars();filterFavouriteTiles(kind,$(kind==='Arena'?'bgPicker':'musicPicker'));
  };
  $('roll'+kind).onclick=()=>{
    const pool=$('filter'+kind).getAttribute('aria-pressed')==='true'?PLAYABLE_ARENAS.filter(i=>list.includes(i)):[];
    const selection=pickDifferent(pool.length?pool:PLAYABLE_ARENAS,settings[key]);
    setArena(kind==='Arena'?{background:selection}:{music:selection,musicMode:'random'});
  };
}
$('rollFighter').onclick=()=>{
  const pool=fighterFavouritesOnly?fighterPresets.filter(preset=>preset.star):[];
  if(pool.length)saveFighterLook(pickDifferent(pool,pool.find(p=>fighterKey(p.look)===fighterKey(fighterLook))).look);
  else $('randomFighter').onclick();
};
$('lobbyHandRoll').onclick=()=>$('randomPuppet').onclick();
$('lobbyHandEdit').onclick=$('starHandPreview').onclick=()=>{
  const getup=currentGetup();
  const look=looks.list.find(item=>sameGetup(item,getup))||looks.add('',getup);
  if(look)looks.toggleStar(look.id);
  renderLooks();
};
$('starFighterPreview').onclick=()=>$('starFighter').onclick();
for(const [id,mode] of [['lobbyHandView','puppet'],['lobbyHandPhoto','photo-puppet']]){
  $(id).onclick=()=>Array.from($('modePicker').children).find(button=>button.dataset.mode===mode)?.onclick();
}
const diceIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8h.01m8 0h.01m-4 4h.01m-4 4h.01m8 0h.01" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>';
for(const id of ['rollFighter','rollArena','rollMusic','lobbyHandRoll','randomFighter','randomArena','randomFavArena'])$(id).innerHTML=diceIcon;
$('lobbyHandArt').onclick=openHandEditor;
$('lobbyHandTry').onclick=()=>{if(tryOn.on||tryOn.busy)stopTryOn();else void startTryOn(true);};


function paintFighterMini(){
  renderFighterPresets();
  $('profileFighterMini').innerHTML=$('fighterMini').innerHTML=fighterSVG('host',fighterLook,{effects:false});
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
function setFighterMoves(scene,ambient=false){
  const moves=menuMoves.slice();
  for(let i=0;i<3;i++){
    const [,right,left,leg,lift,lean]=moves.splice(Math.floor(Math.random()*moves.length),1)[0];
    for(const [key,value,unit] of [['arm',right,'deg'],['guard',left,'deg'],['leg',leg,'deg'],['lift',lift,'px'],['lean',lean,'deg']]){
      scene.style.setProperty?.('--'+key+'-'+i,(ambient&&key==='lift'?Math.max(0,value*.45):value)+unit);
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

const codeInput=$('codeInput'),menuViewport=globalThis.visualViewport;
let menuFullHeight=menuViewport?.height??globalThis.innerHeight;
function updateMenuKeyboard(){
  const height=menuViewport?.height??globalThis.innerHeight;
  const editing=document.activeElement===codeInput;
  const unzoomed=!menuViewport||Math.abs(menuViewport.scale-1)<.02;
  if(!editing&&unzoomed)menuFullHeight=height;
  const keyboard=editing&&unzoomed&&menuFullHeight-height>85;
  const menu=$('menu');
  const changed=menu.classList.contains('menu-keyboard')!==keyboard;
  menu.classList.toggle('menu-keyboard',keyboard);
  if(changed&&!keyboard&&currentScreen==='menu')paintMenuFighters();
}
menuViewport?.addEventListener('resize',updateMenuKeyboard);
globalThis.addEventListener?.('resize',updateMenuKeyboard);
codeInput.addEventListener('focus',updateMenuKeyboard);
codeInput.addEventListener('blur',updateMenuKeyboard);

function trainMenuSurface(scene){
  const image=$('titleScenery').querySelector('.painted-frame');
  if(!image?.naturalWidth)return null;
  const {left,bottom}=scene.getBoundingClientRect();
  const frame=image.getBoundingClientRect();
  const roofs=trainRoofs({left:frame.left-left,top:frame.top,width:frame.width,height:frame.height});
  return {
    surfaceAt:x=>({...trainJump(roofs,x),height:bottom-roofs.y}),
    onRoof:x=>roofs.spans.some(([first,last])=>x>=first&&x<=last),
    shareRoof:(a,b)=>roofs.spans.some(([first,last])=>a>=first&&b<=last),
    offset:frame.left-left,period:frame.width*2,
  };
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
  if(currentScreen!=='menu'||$('menu').classList.contains('menu-keyboard')||!matchMedia('(prefers-reduced-motion:no-preference)').matches){
    menuTime=0;
    return;
  }
  const dt=menuTime?Math.min(.05,(now-menuTime)/1000):0;
  menuTime=now;
  menuTravel+=dt;
  const scene=$('menuDuel');
  const width=scene.clientWidth;
  if(width){
    const surface=TERRAIN[menuArena];
    if(surface)scene.style.setProperty('--scroll-ground',-(menuTravel*surface.speed%surface.width)+'px');
    if(menuArena===4)driftInSpace(now,dt,width,scene.clientHeight);
    else moveGroundFighters(now,dt,width);
  }
  menuFrame=requestAnimationFrame(animateMenu);
}
function moveGroundFighters(now,dt,width){
  const scene=$('menuDuel');
  const home=width*.23;
  groundFight??={player:home,foe:menuArena===5?width*.79:width+66,contact:0};
  const position=groundFight;
  const reach=Math.min(menuArena===2?52:66,width*.17);
  const train=menuArena===5?trainMenuSurface(scene):null;
  if(menuArena===5&&!train)return;
  const terrain=TERRAIN[menuArena];
  const surfaceAt=train?.surfaceAt??(x=>terrain?stageSurface(terrain,x+menuTravel*terrain.speed):{height:0,lift:0,airborne:false});
  const oldPlayer=position.player,oldFoe=position.foe;
  if(!position.contact){
    const limit=train?width*.5-reach/2:home+14;
    if(position.player<limit)position.player=Math.min(limit,position.player+dt*(train?112:12));
    position.foe=Math.max(position.player+reach,position.foe-dt*126);
    if(position.foe-position.player<=reach+.01){
      const player=surfaceAt(position.player),foe=surfaceAt(position.foe);
      if(!player.airborne&&!foe.airborne&&Math.abs(player.height-foe.height)<=20&&
         (!train||train.shareRoof(position.player,position.foe))){
        position.contact=now;
        scene.classList.add('ground-fight');
      }
    }
  }else if(train&&position.trainOffset!==undefined&&now-position.contact<COMBO_MS*.78){
    // An exchange moves with its wagon. The mirrored panorama repeats every
    // two panels, so its seam is the same position in world coordinates.
    let drift=train.offset-position.trainOffset;
    drift-=Math.round(drift/train.period)*train.period;
    position.player+=drift;position.foe+=drift;
  }
  if(train)position.trainOffset=train.offset;
  const fight=position.contact?now-position.contact:0;
  const knocked=Math.max(0,(fight-COMBO_MS*.78)/1000);
  const returning=Math.max(0,Math.min(1,(fight-COMBO_MS*.78)/560));
  const playerX=train?position.player:position.player+(home-position.player)*returning;
  const foeX=position.foe-knocked*112;
  const playerSurface=surfaceAt(playerX),foeSurface=surfaceAt(foeX);
  const deck=train?0:rideHeight[menuArena]||0;
  scene.classList.toggle('ground-walk',!train&&FOOT_ARENAS.has(menuArena)&&!fight&&!playerSurface.airborne);
  scene.classList.toggle('terrain-jump',!train&&playerSurface.airborne);
  const player=$('menuFighter'),foe=$('menuFoe');
  const y=surface=>-surface.height-surface.lift-deck;
  player.style.setProperty('--actor-x',playerX+'px');
  player.style.setProperty('--actor-y',y(playerSurface)+'px');
  foe.style.setProperty('--actor-x',foeX+'px');
  if(train&&knocked&&!train.onRoof(foeX))position.fellAt??=now;
  const fall=position.fellAt===undefined?0:Math.min(140,((now-position.fellAt)/1000)**2*240);
  foe.style.setProperty('--actor-y',(knocked?-foeSurface.height-deck+(foeSurface.drop||0)+fall:y(foeSurface))+'px');
  poseKnockout(foe,position,knocked);
  scene.style.setProperty('--ground-hit-x',(position.player+reach*.57)+'px');
  if(train){
    scene.style.setProperty('--train-impact-y',playerSurface.height+'px');
    player.classList.toggle('wagon-jump',playerSurface.airborne);
    foe.classList.toggle('wagon-jump',!knocked&&foeSurface.airborne);
    player.classList.toggle('wagon-run',!fight&&!playerSurface.airborne&&playerX!==oldPlayer);
    foe.classList.toggle('wagon-run',!fight&&!foeSurface.airborne&&foeX!==oldFoe);
    player.style.setProperty('--train-facing',1);
    foe.style.setProperty('--train-facing',-1);
  }
  if(knocked&&foeX < -85){
    // The survivor stays on its wagon and walks to meet the next challenger.
    groundFight=train?{player:position.player,foe:width+66,contact:0}:null;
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
  const roster=arenaFoes[menuArena].filter(id=>id!==menuFoePreset);
  menuFoePreset=roster.length?roster[Math.floor(Math.random()*roster.length)]:arenaFoes[menuArena][0];
  const foe=$('menuFoe');
  foe.classList.toggle('ufo',menuFoePreset==='ufo');
  foe.classList.remove('deck-ko');
  $('menuFoeArt').innerHTML=fighterSVG('guest',FIGHTER_PRESETS[menuFoePreset==='ufo'?'alien':menuFoePreset],{effects:false,grounded:menuArena!==4});
  const scene=$('menuDuel');
  setFighterMoves(scene);
  menuFoeFingers=pickDifferent([1,2,3,4,5],menuFoeFingers);
  const skins=['robot','neon','paw','gauntlet','cartoon'];
  paintMenuHand('menuFoeHand',getSkin(skins[Math.floor(Math.random()*skins.length)]),menuFoeFingers);
  paintMenuHand('menuPlayerHand',getSkin(store_get('ff-puppet')||'cartoon'),1+Math.floor(Math.random()*5));
}
function paintMenuFighters(){
  if(minimalRuntime)return;
  const scene=$('menuDuel');
  if(currentScreen==='menu'&&!$('menu').classList.contains('menu-keyboard')&&!menuFrame&&globalThis.requestAnimationFrame&&globalThis.matchMedia?.('(prefers-reduced-motion:no-preference)').matches){
    groundFight=null;
    spaceContact=0;
    scene.classList.remove('ground-fight','space-fight','space-hit');
    menuFrame=requestAnimationFrame(animateMenu);
  }
  const player=$('menuFighterArt');
  const art=fighterSVG('host',fighterLook,{effects:false,grounded:menuArena!==4});
  if(player.innerHTML!==art)player.innerHTML=art;
  if(currentScreen==='menu'&&(scene.dataset.arena!==String(menuArena)||!$('menuFoeArt').innerHTML)){
    scene.dataset.arena=menuArena;
    if(menuArena!==4)scene.style.setProperty?.('--ride-height',(rideHeight[menuArena]||0)+'px');
    const terrain=TERRAIN[menuArena];
    scene.classList.toggle('menu-terrain',!!terrain);
    if(terrain){
      scene.style.setProperty?.('--rest-floor',(stageSurface(terrain,0).height+(rideHeight[menuArena]||0))+'px');
      const ground=scene.querySelector('.menu-ground');
      ground?.style.setProperty('--terrain-image',`url("${terrainImage(terrain)}")`);
      ground?.style.setProperty('--terrain-height',terrain.height+'px');
      ground?.style.setProperty('--terrain-art-height',(terrain.height+(terrain.bleed||0))+'px');
      ground?.style.setProperty('--terrain-max-bleed',(terrain.bleed||0)+'px');
      ground?.style.setProperty('--terrain-width',terrain.width+'px');
    }
    nextMenuOpponent();
  }
}
$('menuFighter').onclick=()=>{
  $('profileBtn').onclick();
  openLobbyPanel('fighter','profileFighter');
  $('profile').scrollTop=0;
};
paintFighterMini();
const defaultFighterChoice={
  victory:'champion',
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
  return {...preset,...colours,victory:fighterLook.victory,shape:fighterLook.shape||preset.shape,headSize:fighterLook.headSize,bodySize:fighterLook.bodySize};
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
      const svg=fighterSVG('host',look,{effects:false,part:category,grounded:category==='victory'});
      if(svg!==artwork){artwork=svg;icon.innerHTML=svg;}
    };
    option.onclick=()=>{
      if(presets&&!fighterPresetAvailable(id))return;
      saveFighterLook(fighterOptionLook(category,id));
      if(category==='victory')playFighterOutcome(fighterPreview,'victory',id);
    };
    if(category==='victory'){icon.dataset.victory=id;icon.classList.add('victory-thumb');}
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
    ['Victory Animations','victory',body=>fighterRail(body,'victory','Victory animations')],
    ['Costumes','outfit',body=>{
      for(const [part,label] of [['top','Top'],['trim','Trim'],['bottom','Bottom'],['shoes','Shoes']])fighterColour(body,part,label);
      fighterRail(body,'outfit','Costumes');
    }],
  ].map(([label,key,render])=>{
    const button=el('button','btn small ghost',label),panel=el('div','fighter-section fighter-section-content');
    const paths={
      outfits:'M4 3h16v18H4z M8 7h8 M8 11h8 M8 15h5',
      skin:'M12 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M5 22v-4a7 7 0 0 1 14 0v4',
      headStyle:'M5 10a7 7 0 0 1 14 0v4a7 7 0 0 1-14 0z M8 11h1 M15 11h1 M10 16h4',
      topStyle:'m8 3-6 4 3 5 3-2v11h8V10l3 2 3-5-6-4c0 4-8 4-8 0Z',
      bottomStyle:'M6 3h12l2 18h-6l-2-11-2 11H4z',
      accessories:'M2 9h20 M4 9v5a4 4 0 0 0 8 0v-3h0v3a4 4 0 0 0 8 0V9',
      victory:'M7 3h10v6a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4 M17 5h4v3a4 4 0 0 1-4 4 M12 14v6 M8 21h8',
      outfit:'M12 2 3 6v5c0 5 4 8 9 11 5-3 9-6 9-11V6z M8 11l3 3 5-5',
    };
    button.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="'+paths[key]+'"/></svg><span>'+label+'</span>';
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

};

/** The Skeleton category's colour: the colour of the selected skeleton style's lines (plain #rrggbb, `sk`), remembered on this phone. */
function skeletonColorRow(box) {
  const set = c => { style.skel = cleanColor(c); store.set('ff-skel', style.skel || ''); };
  colorRow(box, 'skeleton', style.skel || SKELETON_COLOR, c => { set(c); renderStyle(); renderProfileItems(); }, c => { set(c); renderViewPreview(style.mode); applyOverlay(); });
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
  const layer=inProfileCust()?(profileView.layer==='base'&&style.mode.endsWith('skeleton')?'skeleton':profileView.layer):entryOf(storePreviewId)?.layer||'all';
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
  const previewing=storePreviewVisible()&&!!storePreviewId;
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
  const load=storePreviewVisible()?storePreviewLoadout():handPreviewLoadout();
  const rec = resolveLoadout(load.base,load.stack,load.baseColor);
  if(storeAnim.rec?.skin.id!==rec.skin.id){storeAnim.hd=[];previewMotion.reset();}
  storeAnim.rec = rec;
  if (!storeAnim.ps) storeAnim.ps = new ParticleSystem();
  const puppet=storePreviewVisible()||effectiveStyle().mode.endsWith('puppet');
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
    const fit=inProfileCust()&&effectiveStyle().mode==='puppet',large=storePreviewVisible()||fit;
    const c=$(large?'storePreview':'viewPreview'),ctx=c.getContext('2d');if(!ctx)return;
    const mode=storePreviewVisible()?'puppet':effectiveStyle().mode,rec=storeAnim.rec,pose=previewMotion.sample(now,fx.reducedMotion?.());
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
    if (!$('store').hidden) renderPuppetPacks();
    if (inProfileCust() && profileView.layer !== 'base') fillGrid($('profileGrid'), filterCatalog(catalog(), { layer: profileView.layer }).filter(e => inv.owns(e.id)));
    renderViewPreview(style.mode);
  }, 250);
}

// ---- live try-on: the camera on MY hand, wearing everything (Store and Profile). Local only: nothing is sent anywhere.
async function startTryOn(inline=false) {
  if (tryOn.on || tryOn.busy) return false;
  const msg = t => { $(inline?'lobbyHandStatus':'wearMsg').textContent = t; };
  if (SIM) { msg('The simulator has no camera: the preview above shows your puppet.'); return false; }
  const my = ++tryOn.token;
  const stale = () => my !== tryOn.token || !wearVisible();
  tryOn.inline=inline;tryOn.busy = true;
  if(!inline&&me&&matchKind!=='computer'){ready[me]=false;send({t:'ready',ready:false});renderLobby();}
  updateTryOnButtons();
  if(camPreparation)await camPreparation;
  if(stale()){tryOn.busy=false;updateTryOnButtons();return false;}
  msg('');
  try {
    cam = cam || new HandCam($('video'), $('overlayCanvas'));
    hookCamera();
    try { await cam.load(); } catch (e) { msg('Could not load the hand model (' + (e.message || e) + '). Check your internet connection, then try again.'); return false; }
    if (stale()) return false;
    if(!inline&&me&&matchKind!=='computer'){ready[me]=false;send({t:'ready',ready:false});renderLobby();}
    const err = await cam.startCamera();
    if (err === 'cancelled' || stale()) { if (err !== 'cancelled') { cam.release(); } return false; }
    if (err) { msg(err); return false; }
    stopPreviewAnimation();tryOn.on = true;redrawThumbnails();
    cam.onError = () => msg('Hand preview was interrupted.');
    cam.onFailure = () => {
      stopTryOn();
      msg('Hand tracking stopped. Retry camera to restore the preview.');
      if(inline)$('lobbyHandTry').textContent='Retry camera';
    };
    cam.onLost=cam.onFailure;
    applyOverlay();                                                    // tryOn.on: the puppet with everything worn, over the live picture
    const box = $('camBox');
    $('cameraRetry').hidden=true;
    if(inline){$('camCaption').textContent='Camera active';$('lobbyHandLive').append(box);$('lobbyHandLive').hidden=false;$('lobbyHandArt').hidden=true;$('flipBtn').disabled=false;}
    else if (previewScreen()) $('liveBox').append(box); else { $('wearBox').append(box); $('storePreview').hidden = true; }     // Profile: the top window; Store: the Wearing card
    box.hidden = false;
    layoutPreview();
    camIndicator(!inline);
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
  tryOn.inline=false;
  $('lobbyHandLive').hidden=true;$('lobbyHandArt').hidden=false;$('lobbyHandStatus').textContent='';
  if (was && cam && !SIM) { cam.release(); cam.onFrame = null; }
  if (was) camIndicator(false);
  const box = $('camBox');
  box.hidden = true; if (box.parentElement !== document.body) document.body.append(box);
  $('storePreview').hidden = false;
  if (was) { hookCamera();redrawThumbnails();renderViewPreview(style.mode);layoutPreview(); applyOverlay(); $('wearMsg').textContent = ''; updateTryOnButtons(); if (wearVisible()) startStoreAnim(); }
}
function updateTryOnButtons() {
  $('lobbyHandTry').textContent=tryOn.inline&&(tryOn.on||tryOn.busy)?'Close preview':'Try on';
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
  $('practiceStats').textContent=practiceStats.matches+' matches · '+practiceStats.wins+' wins · '+practiceStats.losses+' losses';
  const m = stats.matches, fav = f => (f ? f.n + '  (' + f.times + '×)' : '-');
  $('stMatches').textContent = String(m); $('stWins').textContent = String(stats.wins); $('stLosses').textContent = String(stats.losses);
  const rate=m?Math.round(100*stats.wins/m):0;
  $('stRate').textContent=m?rate+'%':'-';
  $('statsRateGraphic').style.setProperty?.('--wins',rate+'%');
  $('stFavShown').textContent = fav(stats.favouriteShown); $('stFavGuess').textContent = fav(stats.favouriteGuess);
}
$('statsBtn').onclick = () => { renderStats(); show('stats'); void social.openLeaderboard(); };
$('statsBack').onclick = () => show('menu');
$('statsReset').onclick = () => { if (globalThis.confirm?.('Reset your multiplayer and computer stats?')) { stats.reset();practiceStats.reset(); renderStats(); } };
$('storePreview').onclick = () => {if(previewMotion.consumeClick())return; if ((storePreviewId||inv.baseId) === 'painting') { rerollPainting(); liveColor(); } };
$('storeBtn').onclick = () => { show('store'); renderStore(); };
$('profileStore').onclick = () => { show('store'); renderStore(); };
$('storeBack').onclick = () => show('menu');
const showStoreDev=DEVELOPMENT_TOOLS&&new URLSearchParams(location.search).get('dev')==='1';
$('storeDevTools').hidden=!showStoreDev;
$('storeReset').onclick=()=>{
  if(!showStoreDev)return;
  if(typeof globalThis.confirm==='function'&&!globalThis.confirm('Reset local Store unlocks? Earned items will be locked again and removed from your equipped look. Saved looks, profile and match stats stay saved.'))return;
  stopTryOn();inv.resetUnlocks();
 for(const pack of fighterPacks)store.set('ff-'+pack.id,'0');
 refreshFighterControls();storePreviewId=null;storePreviewColor=null;previewMotion.reset();syncStyle();renderStore();storeMsg('Store unlocks reset on this device.');
};
$('storeCustomise').onclick=openHandEditor;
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
    if(link!==room||game!==currentGame)return;serverMatchId=id;friendOpponentId=record.host;serverMatchUsed=!!game;preparePhotoSession();saveSession();if(!inGame)renderLobby();
  }).catch(()=>{});
}
let cpuPresentation;
let cpuReactionTimer;
function clearCpuReaction(){
  clearTimeout(cpuReactionTimer);
  const badge=$('cpuReaction');
  badge.hidden=true;
  badge.textContent='';
}
function showCpuReaction(event){
  clearCpuReaction();
  if(matchKind!=='computer'||!cpuPresentation||!inGame||practicePaused||appInBackground())return;
  const text=cpuReaction(cpuPresentation.personality,event);
  if(!text)return;
  const badge=$('cpuReaction');
  badge.textContent=text;
  badge.hidden=false;
  cpuReactionTimer=setTimeout(clearCpuReaction,1050);
}
function reactToCpuOutcome(result){
  if(result.target)showCpuReaction(result.target===me?'attack':'hit');
  else if(result.reason==='miss'||result.move==='Clash')showCpuReaction('draw');
}

function startGame(restored=null) {
  nativeValidation=matchKind==='computer'&&cam?.cameraX?{
    backend:'CameraX',delegate:cam.cameraXMode,mode:settings.gameMode,rounds:{},errors:[],readiness:[],
    genuine:0,withHand:0,recognized:{},committed:{},latencies:[],analyzerLatencies:[],stageTiming:{},obsolete:0,
  }:null;
  arcadeRunStyle=cleanArcadeStyle(arcadePreference.value);
  prepareArcadeRenderer();
  preloadArcade(['round1','fight']);
  if(matchKind==='computer')practicePresentationSeed=newSeed();
  presentationMatchTicket=restored?.presentationMatchTicket??null;
  delete $('game').dataset.terminalView;
  closePlayerReport();
  if(!minimalRuntime&&lightningAllowed()&&settings.gameMode!=='rps')music.preloadLightning();
  for(const {art} of Object.values(resultCast))playFighterOutcome(art,null);
  setGen({ sd: newSeed() });                          // a new painting for every match: my seed, sent with each picture, so the opponent draws the same one
  serverMatchUsed=true;if(!restored)saveSession();
  token++;
  inGame = true;
  practiceRoundPending=false;
  $('matchRecordStatus').hidden=true;$('matchRecordStatus').textContent='';
  game = newGame(settings);
  if(restored){
    game={...game,round:restored.round.n-(restored.round.rps&&!(settings.gameMode==='rps'&&restored.round.resolved)?1:0),health:restored.health};
    if(restored.terminal&&restored.round.resolved){
      game.over=true;
      game.winner=restored.health.host===0?'guest':'host';
      game.statsDone=!!restored.statsDone;
    }
    idle=restored.idle||newIdle();
  }
  clearCpuReaction();
  if(matchKind==='computer'){
    computer?.start();
    cpuPresentation=chooseCpuPresentation(cpuPresentation?.preset);
    opponentFighter=cpuPresentation.look;
    $('topName').title='Computer · '+cpuPresentation.personality;
  }else $('topName').title='';
  round = null;
  lightningPlayed=!!restored?.lightningPlayed;lightningScored=!!restored?.lightningScored;
  lastMatchMax=restored?.round.rps?effectiveMax(settings,game.round):null;
  fightLog = Array.isArray(restored?.history)?restored.history.filter(entry=>entry&&Number.isInteger(entry.n)&&entry.n>0&&entry.n<=restored.round.n&&(entry.lightning&&entry.players?.host&&entry.players?.guest||entry.pointer===pointerFor(entry.n)&&validReveal(entry.reveal)&&validGuessMsg(entry.guessMsg))):[];scoreRounds=restored?.scoreRounds||[];streak = { side: null, n: 0 };
  setScene();
  for (const side of ['host', 'guest']) {
    const f = fighterEl(side);
    try{f.innerHTML=fighterSVG(side,side===me?fighterLook:opponentFighter,{grounded:true,effects:!minimalRuntime});}
    catch(error){matchTrace('fighter-render-failure',error);f.innerHTML=fighterSVG(side,{},{grounded:true,effects:false});}
    f.className = 'fighter idle';
  }
  $('topName').textContent = labelOf(other(me));
  $('botName').textContent = labelOf(me);
  renderHp('host'); renderHp('guest');
  for (const side of ['host', 'guest']) contentEl(side).replaceChildren();
  $('roundLabel').textContent = 'ROUND 1';
  setCombatRoles(settings.gameMode==='rps'?null:'host');
  $('roleLabel').replaceChildren();
  $('opponentContext').replaceChildren();
  $('fingerRangeLabel').textContent='';
  $('fingerPips').replaceChildren();
  $('timerNum').textContent = settings.seconds;
  setGameMenu(false);
  $('matchCameraSlot').append($('camLive'));
  setBackground(settings.background);
  composeMatchArena(settings.background);
  setMatchPhase('ready');
  show('game');
  startRenderDiagnostics();
  preparePhotoSession();
  matchTrace(restored?'match-restoring':'match-started',null,{fighter:fighterLook.outfit,opponentFighter:opponentFighter.outfit,skin:style.skin});
  if(restored){
    round={...restored.round,pointer:pointerFor(restored.round.n)};
    setCombatRoles(round.rps?null:round.pointer);
    if(round.rps){restoreLightning();return;}
    cam??=getMatchCamera();
    $('roundLabel').textContent='ROUND '+round.n;
    $('topContent').replaceChildren(el('div','hidden-hand','Opponent’s hand is hidden'));
    matchTrace('local-checkpoint-restored');
    if(round.resolved){
      setMatchPhase('result');
      if(round.reveal&&round.guessMsg)try{showReveal(round.pointer,round.reveal,round.guessMsg);}catch(error){matchTrace('restore-render-failure',error);}
      finishRound(Math.max(0,(round.nextAt||Date.now())-Date.now()));
    }else if(round.lockedInput){
      setMatchPhase('locked');
      cameraFrame('local','locked');
      $('roleLabel').replaceChildren(el('b','','INPUT LOCKED'),el('small','','Restoring the reveal…'));
      watchLockedInput(round);
      watchRoundCompletion(round);
      showRevealWait(round);
      tryResolve();
    }else{
      round.phase='guess';
      round.openedAt=performance.now();
      round.recoveredWithoutCamera=true;
      setMatchPhase('tracking');
      $('roleLabel').replaceChildren(el('b','','MATCH RESTORED'),el('small','','Camera was interrupted. This round will expire normally.'));
      runTimer(round.seconds);
    }
    return;
  }
  if(!sharedArcadeRecovery())showBanner('GET READY', '', usesCameraClock()?800:2100);
  later(usesCameraClock()?300:2500,()=>{if(me==='host')nextRound();else if(!usesCameraClock())send({t:'advance',n:1});});
}

// Normalized horizontal focus and standing height in each original arena painting.
const matchFraming = {
  0:[.50,.79], 1:[.50,.80], 2:[.22,.66], 3:[.55,.85],
  4:[.50,.77], 5:[.52,.625], 6:[.51,.86], 7:[.52,.74],
  8:[.50,.79], 9:[.50,.84], 10:[.50,.83,'raft'], 12:[.51,.85],
  13:[.51,.665],
};
const MATCH_SOLE_INSET=8;
function composeMatchArena(index){
  const stage=$('matchStage'),[, ,platform]=matchFraming[playableArena(index)];
  stage.dataset.platform=platform||'';
  $('game').dataset.arena=playableArena(index);
  $('game').dataset.frameTheme=arenaFrameTheme(index);
  const paint=$('scenery').querySelector('.painted-frame');
  if(paint&&!paint.complete)paint.addEventListener('load',alignMatchScenery,{once:true});
}
function alignCombatTitles(){
  const screen=$('game'),stage=$('matchStage'),layer=$('combatAnnouncements');
  const hud=stage.querySelector('.match-hud'),opponent=$('topContent');
  if(!hud||screen.hidden)return;
  const field=screen.getBoundingClientRect(),area=stage.getBoundingClientRect();
  if(!field.width||!area.width)return;
  const portrait=globalThis.matchMedia?.('(max-width: 699px) and (orientation: portrait)').matches;
  const preview=document.body.classList.contains('animation-studio-arena');
  const height=Math.min(212,Math.max(124,area.height*(preview ? 0.5 : 0.55)));
  const hudTop=hud.getBoundingClientRect().top;
  const bottom=preview?area.top+area.height*.65:Math.max(field.top+height+34,hudTop-8);
  const top=portrait&&!preview
    ?Math.min(bottom-height,Math.max(field.top+34,opponent.getBoundingClientRect().bottom+8))
    :bottom-height;
  for(const [key,value] of Object.entries({top:top-field.top,left:area.left-field.left,width:area.width,height})){
    const next=Math.round(value)+'px';
    if(layer.style.getPropertyValue('--title-'+key)!==next)layer.style.setProperty('--title-'+key,next);
  }
}
function alignMatchScenery(){
  if(currentScreen!=='game')return;
  alignCombatTitles();
  const scenery=$('scenery'),paint=scenery.querySelector('.painted-frame');
  if(!paint?.naturalWidth||!paint.naturalHeight)return;
  const rect=scenery.getBoundingClientRect();
  if(!rect.width||!rect.height)return;
  const [focus,surface]=matchFraming[playableArena(settings.background)];
  const floor=$('matchStage').getBoundingClientRect().bottom-rect.top-MATCH_SOLE_INSET;
  const scale=Math.max(rect.width/paint.naturalWidth,floor/(surface*paint.naturalHeight),
    (rect.height-floor)/((1-surface)*paint.naturalHeight));
  const height=paint.naturalHeight*scale,width=paint.naturalWidth*scale;
  for(const [key,value] of [['width',width],['height',height],['left',(rect.width-width)*focus],['top',floor-surface*height]]){
    scenery.style.setProperty('--fight-art-'+key,value+'px');
  }
}
if(typeof ResizeObserver==='function'){
  const matchResize=new ResizeObserver(alignMatchScenery);
  matchResize.observe($('matchStage'));
  matchResize.observe($('scenery'));
  matchResize.observe($('topContent'));
}

function cameraFrame(side,state){
  const id=side==='local'?'bottomContent':'topContent';
  const frame=$(id);
  if(frame.dataset.frameState!==state)frame.dataset.frameState=state;
}

function setMatchPhase(phase){
  if(['result','paused','reconnecting'].includes(phase))cancelCombatAnimation();
  if(['intro','paused','reconnecting'].includes(phase))cancelArcade();
  const mid=$('mid');
  mid.dataset.phase=phase;
  if(phase==='intro'||phase==='reconnecting'||phase==='paused')$('rpsCallout').replaceChildren();
  if(phase==='intro'){
    cameraFrame('local','initialising');cameraFrame('remote','hidden');
  }
  if(phase==='result'){cameraFrame('local','reveal');cameraFrame('remote','reveal');}
  if(['reconnecting','paused'].includes(phase))cameraFrame('local','reconnecting');
  $('handWarning').hidden=true;
  $('handWarning').replaceChildren();
  $('timerWrap').classList.toggle('standalone-rps-clock',Boolean(round?.rps&&(settings.gameMode==='rps'||round.rps.deadlineChant)));
  const choosing=phase==='tracking';
  $('matchStage').classList.toggle('sparring',choosing);
  $('roleDemo').hidden=phase!=='intro'||round.n>2||!!round.arcadePlan;
  if(phase!=='intro')$('cameraPrepLine').hidden=true;
  $('liveReadout').hidden=true;
  if(phase!=='intro')$('rangeChange').hidden=true;
  if(phase==='result'){
    $('banner').replaceChildren();
    $('roleLabel').replaceChildren();
  }
}

function showHandWarning(text){
  const notice=$('handWarning');
  notice.hidden=!text;
  if(notice.textContent!==text)notice.textContent=text;
}

function paintCameraReadout(readout, main, secondary, value, detail, kind){
  readout.hidden=false;
  const state=kind==='status'?'missing':'found';
  if(readout.dataset.state!==state)readout.dataset.state=state;
  if(readout.dataset.kind!==kind)readout.dataset.kind=kind;
  if(main.textContent!==value)main.textContent=value;
  if(secondary.textContent!==detail)secondary.textContent=detail;
}

function showCameraObservation(value,detail='',kind='status'){
  paintCameraReadout($('liveReadout'),$('liveCount'),$('liveCountLabel'),value,detail,kind);
}

function showTrackedObservation(value,has,accepted,kind){
  if(round?.cameraUnavailable||round?.cameraRecovering)return;
  const valid=value!=null;
  const current=valid?String(value).toUpperCase():has?'Gesture unclear':'Show your hand';
  const detail=accepted!=null?'Selected: '+String(accepted).toUpperCase():valid?'Detected':'';
  if(round?.phase==='guess'){
    if($('camCaption').textContent)$('camCaption').textContent='';
    if($('handWarning').textContent)showHandWarning('');
    cameraFrame('local',valid?'detected':'live');
  }
  showCameraObservation(current,detail,valid?kind:'status');
}

function showDetectedHand(has,count,accepted){
  const value=has&&Number.isInteger(count)&&count>=curMin()&&count<=10?count:null;
  showTrackedObservation(value,has,accepted,'count');
}

function showLockedInput(value){
  if(!SIM)contentEl(me).append(el('span','locked-input-status',value==null?'No input':String(value).toUpperCase()+' · Locked'));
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

const usesCameraClock=()=>peerCameraClock||matchKind==='computer'&&!SIM;
function nextRound() {
  if(round&&!round.resolved)return;
  if(!inGame||game.over||peerInputAck&&(link?.grace||round?.lockedInput&&!round.inputAcknowledged))return;
  if(matchKind==='computer'&&usesCameraClock()&&appInBackground()){practiceRoundPending=true;return;}
  const n=game.round+1;
  const lightning=lightningAllowed()&&(settings.gameMode==='rps'||!lightningPlayed&&n===lightningBefore(settings));
  const message={t:'round',n,...(lightning?{lightning:true,window:matchKind==='computer'?SHOOT_MS:peerLightningWindow}:{}),...(usesCameraClock()||lightning?{ticket:Date.now().toString(36)+'-'+token,sent:Date.now()}:{})};
  if(lightning&&useCombatAnimations()&&matchKind!=='computer'){
    const family=liveAttackFamily();
    const recent=fightLog.slice(-60);
    message.attacks=Object.fromEntries(RPS.map(gesture=>{
      const previous=recent.findLast(entry=>entry.lightning&&entry.result.gesture===gesture)?.presentation?.id;
      return [gesture,chooseCombatAttack.reserve(gesture,family,previous)?.id];
    }));
  }
  send(message);
  if(lightning)beginLightning(n,message);else beginRound(n,message);
}

const LEGACY_INTRO_MS=4100;
const RANGE_NOTICE_MS=2200;
let practiceRoundPending=false, nativeBackground=false;
const appInBackground=()=>document.hidden||nativeBackground;
function beginRound(n,clock={}){
  if(n===1||!presentationMatchTicket)presentationMatchTicket=clock.ticket??null;
  token++;
  announcer.stop();
  clearLightningUi();
  game.round=n;
  if(matchKind==='computer'){computer?.begin(n,settings);showCpuReaction('think');}
  const pointer=pointerFor(n),synced=usesCameraClock();
  const seconds=synced?liveRoundSeconds(settings,n):settings.seconds;
  round={n,pointer,seconds,synced,ticket:clock.ticket,sent:clock.sent,received:Date.now(),
    endsAt:synced?null:Date.now()+LEGACY_INTRO_MS+seconds*1000,
    phase:'intro',reveal:null,guessMsg:null,resolved:false};
  $('roundLabel').textContent = 'ROUND ' + n;
  setCombatRoles(pointer);
  const pointing = pointer === me;
  $('localContext').className='match-context '+(pointing?'point':'guess');
  const min=curMin(),max=curMax();
  $('roleLabel').replaceChildren(
    el('b','',pointing?'CHOOSE TO DEFEND':'GUESS TO HIT'));
  if(n<=2)$('roleLabel').append(el('span','','Show it with your fingers.'));
  $('opponentContext').replaceChildren(el('b','',pointing?'OPPONENT GUESSING':'OPPONENT CHOOSING'));
  $('fingerRangeLabel').textContent=min+'–'+max+' fingers';
  const pips=$('fingerPips');
  pips.replaceChildren();
  const previous=lastMatchMax??effectiveMax(settings,Math.max(1,n-1));
  lastMatchMax=max;
  for(let value=1;value<=Math.max(5,settings.maxFingers);value++){
    pips.append(el('i',value>max?(value<=previous?'unavailable new-limit':'unavailable'):''));
  }
  setMatchPhase('intro');
  if(n<=2){
    for(const [id,count] of [['demoClosed',min],['demoOpen',Math.min(2,max)]]){
      const canvas=$(id);
      const context=canvas.getContext('2d');
      if(context)drawFromMessage(context,80,60,{view:'puppet',skin:'cartoon',hands:statesFromCount(count),count});
    }
  }
  $('timerNum').textContent = round.seconds;
  $('timerWrap').classList.remove('urgent');
  $('timerBar').firstElementChild.style.transform = 'scaleX(1)';
  for (const side of ['host', 'guest']) { contentEl(side).replaceChildren(); fighterEl(side).className = 'fighter idle'; }
  contentEl(other(me)).replaceChildren(el('div','hidden-hand','Opponent’s hand is hidden'));
  for(const [index,id] of ['bottomFighter','topFighter'].entries()){
    const fighter=$(id);
    setFighterMoves(fighter,true);
    fighter.style.setProperty?.('--spar-time',(3.2+index*.67+Math.random()*.6)+'s');
    fighter.style.setProperty?.('--spar-delay',(-index*1.2)+'s');
  }
  fx.wipe();
  const teaching=n===1?1850:1150;
  if(synced&&sharedArcadeIntro()){round.arcadePlan=plannedIntroduction(n,pointing?'show':'guess');$('roleDemo').hidden=true;}
  else{
    showBanner('ROUND '+n,'',620,'round-start','round-'+n);
    later(620,()=>{
      const instruction=pointing?'Choose your fingers. Pick a number they won’t guess.':'Guess their fingers. Match their number to land a hit.';
      showBanner(pointing?'SHOW YOUR FINGERS!':'GUESS THE FINGERS!',n===1?instruction:'',teaching-620,'round-objective '+(pointing?'defend':'attack'));
      if(pointing)sfx.tone(310,.16,'triangle',.18,465);else sfx.whoosh();
    });
  }
  if(previous>max){
    $('rangeChangeNumbers').textContent=previous+' → '+max;
    $('rangeChange').hidden=false;
    sfx.whoosh();
    later(RANGE_NOTICE_MS,()=>{$('rangeChange').hidden=true;});
  }else $('rangeChange').hidden=true;
  if(synced){
    // Let the existing role/reduced-range graphics play while the hardware starts.
    round.presentationUntil=Date.now()+(round.arcadePlan?0:Math.max(teaching,previous>max?RANGE_NOTICE_MS:0));
    matchTrace('round-introduction',null,{remainingMs:round.presentationUntil-Date.now()});
    startCameraPreparation();
  }else{
    releaseCamera();
    if(n===1&&!SIM&&!document.hidden&&cam)round.cameraPrep=prepareRoundCamera(cam);
    later(LEGACY_INTRO_MS-380,()=>roundFightCue(380));
    later(2100,()=>sfx.roundStart());
    later(LEGACY_INTRO_MS,startGuessPhase);
  }
}

function lightningAllowed(){
  return (settings.gameMode==='rps'||settings.lightning!==false)&&(matchKind==='computer'?(settings.gameMode==='rps'||!SIM||new URLSearchParams(location.search).has('lightning-test')):peerLightning&&peerInputAck&&peerCameraClock);
}

function clearLightningUi(){
  cancelArcade();
  $('rpsCallout').replaceChildren();
  cancelCombatAnimation();
  const stage=$('matchStage');
  if(stage.classList.contains('lightning-stage')){
    try{music.setLightning(false);}catch(error){matchTrace('lightning-music-failure',error);}
  }
  stage.classList.remove('lightning-stage','rps-impact','rps-hitstop');
  delete $('game').dataset.lightning;
  delete $('matchStage').dataset.rps;
  delete $('matchStage').dataset.rpsCue;
  $('roleLabel').classList.remove('rps-locked');
  for(const side of ['topContent','bottomContent'])$(side).classList.remove('rps-winner');
  $('fingerRange').hidden=false;
}

function lightningInstructions(){
  const bonus=settings.gameMode!=='rps';
  clearLightningUi();
  setCombatRoles(null);

  $('roundLabel').textContent=bonus?'LIGHTNING ROUND':'ROUND '+round.n;
  if(bonus){
    $('matchStage').classList.add('lightning-stage');
    $('matchStage').dataset.rpsCue='chant';
    $('game').dataset.lightning='true';
  }
  $('fingerRange').hidden=true;
  $('localContext').className='match-context';
  $('roleLabel').replaceChildren(el('b','',bonus?'WAIT FOR SHOOT':'SHOW YOUR GESTURE'),el('span'));
  $('opponentContext').replaceChildren(el('b','','SEALED'));
  contentEl(other(me)).replaceChildren(el('div','hidden-hand','Gesture hidden'));
  $('rangeChange').hidden=true;
}

function beginLightning(n,message){
  if(n===1||!presentationMatchTicket)presentationMatchTicket=message.ticket??null;
  token++;
  announcer.stop();
  const windowMs=settings.gameMode==='rps'?(matchKind==='computer'||peerRpsPacing?standaloneRpsSeconds(settings,n):settings.seconds)*1000:matchKind==='computer'||message.window===5000?SHOOT_MS:3000;
  const arcadeLightning=settings.gameMode!=='rps'&&sharedArcadeIntro();
  const warning=arcadeLightning?350:650;
  const deadlineChant=settings.gameMode!=='rps'&&sharedArcadeRecovery();
  round={n,pointer:pointerFor(n),seconds:windowMs/1000+(settings.gameMode==='rps'?0:(EXPLAIN_MS+CHANT_MS)/1000),synced:true,ticket:message.ticket,sent:message.sent,received:Date.now(),
    phase:'intro',presentationUntil:Date.now()+(settings.gameMode==='rps'?0:arcadeLightning?warning+LIGHTNING_TITLE_MS:WARNING_MS),rps:{deadlineChant}};
  if(useCombatAnimations()){
    const family=liveAttackFamily();
    round.rps.attacks=Object.fromEntries(RPS.flatMap(gesture=>{
      const entry=approvedCombatAnimation(message.attacks?.[gesture],family);
      return entry?.gesture===gesture?[[gesture,entry.id]]:[];
    }));
  }
  if(matchKind==='computer'){
    showCpuReaction('think');
    const value=computer.lightning();
    round.rps.cpu={value,picture:lightningPuppet(value,computer?.skin||'cartoon')};
  }
  for(const side of ['host','guest']){
    fighterEl(side).className='fighter idle';
    contentEl(side).replaceChildren();
  }
  setMatchPhase('intro');
  $('roleDemo').hidden=true;
  lightningInstructions();
  if(settings.gameMode==='rps'&&sharedArcadeIntro())round.arcadePlan=plannedIntroduction(n,null);
  prepareArcadeRhythm();
  preloadArcade([...rpsCalls,...(arcadeLightning?['lightning']:[])]);
  startCameraPreparation();
  if(settings.gameMode==='rps'){
    if(!round.arcadePlan)showBanner('ROUND '+n,n===1?'Show Rock, Paper or Scissors':'',850,'round-start','round-'+n);
    return;
  }
  showBanner('WARNING','STORM INCOMING',warning,'lightning-warning');
  try{sfx.stormWarning();}catch(error){matchTrace('lightning-warning-audio',error);}
  later(warning,()=>{
    if(arcadeLightning&&playArcade('lightning',LIGHTNING_TITLE_MS))return;
    showBanner('LIGHTNING ROUND','ROCK PAPER SCISSORS',1350,'lightning-title','lightning');
    try{sfx.noise(.65,.36,540,.7,'lowpass',82);sfx.noise(.28,.23,3400,1.8);sfx.tone(125,.45,'triangle',.27,48);}
    catch(error){matchTrace('lightning-thunder',error);}
  });
  try{music.setLightning(true);sfx.tone(126,.65,'triangle',.17,335);}
  catch(error){matchTrace('lightning-intro-audio',error);}
}

function skipLightning(active){
  if(round!==active||active.resolved||!['intro','armed','guess'].includes(active.phase)||active.rps.local)return;
  active.resolved=true;
  active.phase='result';
  lightningPlayed=true;
  if(settings.gameMode==='rps'){if(me==='host')send({t:'rps-skip',n:active.n,ticket:active.ticket});backToLobby('Camera unavailable for Rock Paper Scissors.',true);return;}
  releaseCamera();
  setMatchPhase('result');
  clearLightningUi();
  if(me==='host'){
    send({t:'rps-skip',n:active.n,ticket:active.ticket});
    later(700,nextRound);
  }
  showBanner('LIGHTNING SKIPPED','Camera unavailable',700);
}

const lightningWindow=active=>Math.round(active.seconds*1000)-(settings.gameMode==='rps'?0:EXPLAIN_MS+CHANT_MS);
function lightningCue(active,left){
  if(minimalRuntime||active.rps.local)return;
  const elapsed=active.seconds*1000-left;
  const explanation=EXPLAIN_MS+(active.rps.deadlineChant?CHANT_MS:0);
  const index=elapsed<explanation?-1:Math.min(3,Math.floor((elapsed-EXPLAIN_MS)/(CHANT_MS/3)));
  if(active.rps.cue===index)return;
  active.rps.cue=index;
  $('matchStage').dataset.rpsCue=index===3?'shoot':index<0?'explain':'chant';
  if(index<0){
    showBanner('ROCK PAPER SCISSORS',active.rps.deadlineChant?'Choose during the calls. Your gesture locks at SHOOT.':'Show your gesture when SHOOT appears',explanation,'lightning-explain');
    const cards=el('div','rps-poses');
    for(const value of RPS){
      const tile=el('div','rps-pose');
      const canvas=el('canvas');
      canvas.width=96;canvas.height=92;
      const selected=effectiveStyle();
      const hand={...lightningPuppet(value,selected.skin),lay:stackToWire(selected.stack),bc:cleanColor(selected.baseColor),...genWire(selected.skin)};
      try{drawFromMessage(canvas.getContext('2d'),96,92,hand,false,{noBg:true});}
      catch(error){matchTrace('lightning-reference-render',error);}
      tile.append(canvas,el('span','',value.toUpperCase()));
      cards.append(tile);
    }
    $('banner').append(cards);
    return;
  }
  const cue=['ROCK!','PAPER!','SCISSORS!','SHOOT!'][index];
  $('roleLabel').firstElementChild.textContent=index===3?'SHOOT':'WAIT FOR SHOOT';
  if(playArcade(rpsCalls[index],index===3?650:CHANT_MS/3))return;
  showBanner(cue,'',index===3?420:800,index===3?'lightning-cue shoot-call':'lightning-cue');
  try{
    sfx.tone(305+index*130,.16,'triangle',.20,index===3?920:null);
    if(index===3)sfx.noise(.20,.18,1800,1.5);
  }catch(error){matchTrace('lightning-cue-audio',error);}
}

function lightningPuppet(value,skin){
  return {view:'puppet',skin,hands:value?[rpsHand(value)]:[],lm:value?[rpsPose(value)]:null,ar:1.333,photo:''};
}

function selectSyntheticLightning(value){
  if(!round?.rps||practicePaused||round.phase!=='guess')return;
  if(SIM&&Date.now()>=round.endsAt-lightningWindow(round)&&Date.now()<round.endsAt)round.rps.simChoice=value;
  trackLightning({synthetic:value,capturedAt:Date.now()});
}

function trackLightning(sample){
  const active=round;
  if(practicePaused||active.phase!=='guess'||active.rps.local||!Number.isFinite(active.endsAt))return;
  const end=active.endsAt,start=end-lightningWindow(active),at=sampleRoundTime(active,sample);
  if(Date.now()<start||at<start)return;
  const rps=active.rps;
  if(at<(rps.lastObservedAt??-Infinity)){recordRecognition(sample,null,'out-of-order',active.acceptedInput?.value,active.acceptedInput?.at,end,'rps');return;}
  rps.lastObservedAt=at;
  const stats=rps.metrics??={frames:0,hands:0,recognized:0,rejected:0,maxLatencyMs:0,totalLatencyMs:0,reasons:{}};
  const readStart=sample.pipeline?performance.now():0;
  const read=sample.synthetic?{value:sample.synthetic,confidence:1}:readRps(selectTrackedRpsHand(sample,rps),cam.aspect??(cam.video?.videoWidth/cam.video?.videoHeight||1));
  if(sample.pipeline)sample.pipeline.rpsClassifiedMono=performance.now();
  const latency=Math.max(0,Date.now()-at);
  stats.frames++;
  if(sample.has||sample.synthetic)stats.hands++;
  stats.maxLatencyMs=Math.max(stats.maxLatencyMs,latency);
  stats.totalLatencyMs+=latency;
  stats.confidence=read.confidence;
  const reason=at>=end?'after-deadline':read.reason;
  if(reason){
    stats.rejected++;stats.reasons[reason]=(stats.reasons[reason]||0)+1;
  }else if(read.value)stats.recognized++;
  const filterStart=sample.pipeline?performance.now():0;
  const confirmed=confirmRpsChange(active.acceptedInput?.value,rps.pendingRead,read,at);
  if(at<end)rps.pendingRead=confirmed.pending;
  active.acceptedInput=acceptRoundInput(active,confirmed.value,sample,start);
  if(sample.pipeline)Object.assign(sample.pipeline,{
    rpsClassificationMs:sample.pipeline.rpsClassifiedMono-readStart,
    filterStartMono:filterStart,acceptedMono:performance.now(),
    rawGesture:read.value??null,stabilisedGesture:confirmed.value??null,acceptedGesture:active.acceptedInput?.value??null,
    rejected:reason??(confirmed.value?null:'confirming-change')});
  const selected=active.acceptedInput?.value;
  const detected=read.value;
  recordRecognition(sample,read,reason||(confirmed.value?'accepted':'confirming-change'),selected,active.acceptedInput?.at,active.endsAt,'rps',null,confirmed.value);
  if(at>=end)return;
  if(!SIM)showTrackedObservation(detected,sample.has,selected,'gesture');
}

function lockLightning(active){
  if(active.rps.local||round!==active)return;
  const event=active.rps;
  const chosen=SIM&&event.simChoice?{value:event.simChoice}:active.acceptedInput;
  active.phase='waiting';
  const selected=effectiveStyle();
  let picture=chosen?{...lightningPuppet(chosen.value,selected.skin),
    lay:stackToWire(selected.stack),bc:cleanColor(selected.baseColor),...genWire(selected.skin)}:null;
  if(chosen&&chosen.sample&&!chosen.sample.synthetic){
    try{picture=pictureOf(chosen.localPicture||snapshotWithPolicy({sample:chosen.sample,withNumbers:false,pairedFrame:chosen.pairedFrame}))||picture;}
    catch(error){matchTrace('lightning-capture-failure',error);}
  }
  active.acceptedInput=null;
  if(event.metrics){
    const {reasons,totalLatencyMs,...metrics}=event.metrics;
    matchTrace('lightning-recognition-summary',null,{...metrics,value:chosen?.value??'none',
      elapsedMs:totalLatencyMs/Math.max(1,metrics.frames),...reasons});
  }
  active.rps.local={value:chosen?.value??null,picture,salt:crypto.randomUUID()};
  recordNativeCommit(chosen?.value);
  if(chosen)try{sfx.tone(740,.17,'triangle',.23,1080);}catch(error){matchTrace('lightning-lock-audio',error);}
  setMatchPhase('locked');
  $('roleLabel').replaceChildren(el('b','',active.rps.local.value?.toUpperCase()||'NO GESTURE'),el('small','',active.rps.local.value?'LOCKED':'NO INPUT'));
  cameraFrame('local',active.rps.local.value?'locked':'missed');
  matchTrace('lightning-gesture-submitted',null,{value:active.rps.local.value,remainingMs:Math.max(0,active.endsAt-Date.now())});
  if(appInBackground())releaseCamera();else parkMatchCamera();
  try{contentEl(me).replaceChildren(lightningPicture(active.rps.local,true));showLockedInput(active.rps.local.value);}
  catch(error){matchTrace('lightning-lock-preview',error);}
  if(matchKind==='computer'){
    active.rps.remote=active.rps.cpu;
    resolveLightning(active);
    return;
  }
  watchRoundCompletion(active);
  watchLockedInput(active);
  showRevealWait(active);
  saveSession();
  pumpLightning(active);
}

function pumpLightning(active){
  const event=active.rps;
  if(round!==active||!event.local||active.inputAcknowledged)return;
  if(!event.digest&&!event.digestPending){
    event.digestPending=true;
    void rpsDigest(active.ticket,event.local).then(digest=>{
      event.digestPending=false;
      if(round!==active)return;
      event.digest=digest;
      pumpLightning(active);
    }).catch(error=>{event.digestPending=false;matchTrace('lightning-commit-failure',error);});
    return;
  }
  if(!event.digest)return;
  send({t:'rps-commit',n:active.n,ticket:active.ticket,digest:event.digest});
  if(event.remoteDigest){
    active.lockedInput={t:'rps-reveal',n:active.n,ticket:active.ticket,value:event.local.value,salt:event.local.salt,picture:event.local.picture};
    send(active.lockedInput);
    saveSession();
  }
}

function receiveLightning(message){
  const active=round;
  if(!active?.rps||message.n!==active.n||message.ticket!==active.ticket)return;
  const event=active.rps;
  if(message.t==='rps-skip'){
    if(!Object.keys(message).every(key=>['t','n','ticket'].includes(key)))return;
    if(me==='guest')skipLightning(active);
    return;
  }
  if(message.t==='rps-commit'){
    if(!Object.keys(message).every(key=>['t','n','ticket','digest'].includes(key))||
      typeof message.digest!=='string'||!/^[a-f0-9]{64}$/.test(message.digest))return;
    if(!event.remoteDigest){
      event.remoteDigest=message.digest;
      cameraFrame('remote','sealed');
      $('opponentContext').replaceChildren(el('b','','LOCKED'));
      saveSession();
      pumpLightning(active);
    }
    return;
  }
  if(!Object.keys(message).every(key=>['t','n','ticket','value','salt','picture','at'].includes(key))||
    (message.at!=null&&!Number.isFinite(message.at)))return;
  if(!event.local||!event.remoteDigest||message.value!==null&&!RPS.includes(message.value)||
    typeof message.salt!=='string'||!/^[a-f0-9-]{36}$/.test(message.salt))return;
  if(event.remote){
    if(event.remote.value===message.value&&event.remote.salt===message.salt)send({t:'input-ack',n:active.n,ticket:active.ticket});
    return;
  }
  void rpsDigest(active.ticket,message).then(digest=>{
    if(round!==active||digest!==event.remoteDigest)return;
    const received=message.picture&&syntheticFields(message.picture,[])&&(matchKind!=='random'||message.picture.photo==='')&&privatePictureFallback({...message.picture,photo:validPhoto(message.picture.photo)?message.picture.photo:''});
    event.remote??={value:message.value,salt:message.salt,picture:message.value?
      (received&&validReveal({...received,count:0,noHand:false},allowPhotos())?pictureOf(received):lightningPuppet(message.value,'cartoon')):null};
    send({t:'input-ack',n:active.n,ticket:active.ticket});
    saveSession();
    pumpLightning(active);
    resolveLightning(active);
  }).catch(error=>matchTrace('lightning-reveal-failure',error));
}

function lightningPicture(player,own=false,ticket=round?.ticket){
  return player.value&&player.picture?buildPicture(player.picture,own,false,ticket):el('span','thinking','No gesture');
}

function renderLightningReveal(players){
  for(const side of ['host','guest']){
    const card=el('div','reveal');
    card.append(lightningPicture(players[side],side===me));
    contentEl(side).replaceChildren(card);
    matchContext(side).replaceChildren(el('strong','revealed-count',players[side].value?.toUpperCase()||'NO GESTURE'));
  }
}

function startRoundSparring(){
  const active=round;
  const eligible=()=>STAGING&&inGame&&round===active&&!!active&&!game?.over&&!practicePaused&&
    !appInBackground()&&!link?.grace&&!minimalRuntime&&!sparringTestDisabled&&(matchKind==='computer'||peerPairedCombat)&&
    active.phase==='guess'&&!active.settlingInput;
  if(activeCombatAnimation||!eligible()||typeof requestAnimationFrame!=='function'||fx.reducedMotion())return;
  const stage=$('matchStage');
  let mounted,raf=0,dirty=false,previous,lastPaint=-Infinity,staticPose=false,lastConstraint=false,stageWidth,stageHeight;
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(([entry])=>{
    const {width,height}=entry.contentRect;
    if(stageWidth!==undefined)dirty||=width!==stageWidth||height!==stageHeight;
    stageWidth=width;stageHeight=height;
  }):null;
  observer?.observe(stage);
  const owner={sparring:true,cancel(){cancelAnimationFrame(raf);observer?.disconnect();mounted?.cancel();},refreshAudio(){}};
  const sequence=createSparringSequence(combatSeed(active.ticket||String(active.n),'sparring-v9'));
  const budget=createSparringBudget();
  const mobileNative=!!cam?.cameraX;
  let nextPaint=0;
  const epoch=Math.max(active.sparringAfter??0,
    active.rps?active.endsAt-lightningWindow(active):active.startsAt??Date.now());
  activeCombatAnimation=owner;
  const tick=stamp=>{
    if(activeCombatAnimation!==owner)return;
    if(!eligible()){cancelCombatAnimation();return;}
    const interval=Math.max(mobileNative||performanceDebug&&perfQuery.get('presentation')==='30'?1000/30:0,
      budget.interval(stamp-(previous??stamp),0));
    const frameMs=stamp-(previous??stamp);
    previous=stamp;
    const now=Date.now(),constrained=interval===Infinity;
    if(constrained!==lastConstraint){
      lastConstraint=constrained;
      matchTrace(constrained?'sparring-static-sustained-load':'sparring-motion-restored',null,{
        frameMs,inferenceMs:cam?.timing?.detect,paintMs:active.lastSparringPaint,
      });
    }
    if(now>=epoch&&active.endsAt-now>350&&(constrained?!staticPose||dirty:(mobileNative?stamp>=nextPaint-.5&&stamp-lastPaint>=Math.max(0,interval-1000/60):stamp-lastPaint>=interval)||staticPose)){
      const started=performance.now();
      try{
        if(!mounted||dirty){
          mounted?.cancel();dirty=false;
          mounted=mountSparring(stage,$('bottomFighter'),$('topFighter'),{reduced:false,raster:mobileNative});
        }
        const {entry,reverse,variant,stance,previousStance,elapsed}=sequence(now-epoch);
        mounted.frame(entry,constrained?0:elapsed,reverse!==(me==='guest'),{variant,stance,previousStance});
        const cost=performance.now()-started;
        active.lastSparringPaint=cost;budget.paint(cost);recordSparringPaint(cost,constrained?'static':interval);
        nextPaint=Math.max(nextPaint+interval,stamp+interval/2);
        if(constrained)nextPaint=0;
        lastPaint=stamp;staticPose=constrained;
      }catch(error){cancelCombatAnimation();matchTrace('sparring-presentation',error);return;}
    }
    raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
}

function mountGuessPresentation(entry,initiator,{stance,variant,cues=true,onImpact=()=>{},origin,looks}={}){
  const stage=$('matchStage');
  const actors=[$('bottomFighter'),$('topFighter')];
  const sides=[me,other(me)];
  const hitHeads=sides.map(side=>{
    const template=document.createElement('template');
    template.innerHTML=fighterSVG(side,looks?.[side]??(side===me?fighterLook:opponentFighter),{grounded:true,effects:false,mood:'defeat'});
    return template.content.querySelector('.head');
  });
  const effects=createEffectScope();
  const reverse=initiator!==me;
  let mounted,firstImpact=false,rebuilding=false,offsets;
  const reduced=fx.reducedMotion();
  const mount=()=>mountFingerGuess(stage,...actors,{reduced,hitHeads,onCue:type=>{
    if(cues&&!rebuilding)effects.play(()=>playCombatCue(sfx,type));
  }});
  mounted=mount();
  let width=stage.clientWidth,height=stage.clientHeight;
  const contact=entry.beats[0][0];
  return {
    frame(elapsed){
      if(stage.clientWidth!==width||stage.clientHeight!==height){
        mounted.cancel();
        width=stage.clientWidth;height=stage.clientHeight;
        mounted=mount();rebuilding=true;offsets=null;
      }
      for(const actor of actors)actor.style.removeProperty('translate');
      mounted.frame(entry,elapsed,reverse,{stance,variant});
      rebuilding=false;
      if(origin&&!reduced&&elapsed<125){
        offsets??=actors.map((actor,i)=>{
          const midpoint=actor.querySelector('.torso').getBoundingClientRect();
          return [origin[i].x-midpoint.x,origin[i].y-midpoint.y];
        });
        const remaining=(1-elapsed/125)**2;
        actors.forEach((actor,i)=>{
          const [x,y]=offsets[i];
          actor.style.translate=`${x*remaining}px ${y*remaining}px`;
        });
      }
      if(!firstImpact&&elapsed>=contact){firstImpact=true;onImpact();}
    },
    cancel(){effects.stop();mounted.cancel();},
    refreshAudio(){if(sfx.muted||sfx.effectsMuted||appInBackground())effects.stop();},
  };
}

function playGuessPresentation(result,before,origin){
  if(!STAGING||(matchKind!=='computer'&&!peerPairedCombat)||typeof requestAnimationFrame!=='function')return false;
  const active=round;
  const identity=matchKind==='computer'?String(practicePresentationSeed):(peerPairedVariety&&presentationMatchTicket)||commitMatch()||active.ticket;
  const seed=combatSeed(identity,'guess:'+result.reason);
  const entry=selectFingerGuessAnimation(result.reason,seed,scoreRounds.slice(0,active.n-1));
  if(!entry||!inGame)return false;
  const history=fightLog.at(-1);
  if(history)history.presentation={selectedId:entry.id,id:null,name:result.target?'Hit':'Blocked'};
  const initiator=other(active.pointer);
  const stance=sparringStances[combatSeed(active.ticket,'sparring-v9')%sparringStances.length];
  let rig,raf=0,installed=false,impactShown=false;
  const owner={
    cancel(){
      cancelAnimationFrame(raf);rig?.cancel();
      if(installed&&!impactShown&&round===active&&inGame&&result.target)renderHp(result.target);
    },
    refreshAudio(){rig?.refreshAudio();},
  };
  const impact=()=>{
    impactShown=true;
    if(result.target){showFingerHit(result,before,false,guessAnnouncement(entry.id));return;}
    burstAt(active.pointer,{color:'#93c5fd',power:.38});
    showOutcomeFeedback(active.pointer,false);
    showCombatCue(guessAnnouncement(entry.id)??'blocked','BLOCKED',Math.max(500,entry.duration));
  };
  try{
    rig=mountGuessPresentation(entry,initiator,{
      stance,variant:combatSeed(active.ticket,entry.id)%2,onImpact:impact,origin,
    });
    rig.frame(0);
  }catch(error){owner.cancel();matchTrace('paired-result-mount',error);return false;}
  installed=true;activeCombatAnimation=owner;
  if(history)history.presentation={selectedId:entry.id,id:entry.id,name:entry.name};
  matchTrace('paired-result',null,{animation:entry.id});
  if(peerInputAck)saveSession();
  const start=performance.now();
  const tick=stamp=>{
    if(activeCombatAnimation!==owner)return;
    if(round!==active||active.phase!=='result'||!inGame){cancelCombatAnimation();return;}
    const elapsed=Math.min(entry.duration,Math.max(0,stamp-start));
    try{rig.frame(elapsed);}
    catch(error){
      cancelCombatAnimation();
      matchTrace('paired-result-frame',error);
      return;
    }
    if(elapsed>=entry.duration){cancelCombatAnimation();return;}
    raf=requestAnimationFrame(tick);
  };
  raf=requestAnimationFrame(tick);
  return true;
}

function cancelCombatAnimation(){
  const controller=activeCombatAnimation;
  activeCombatAnimation=null;
  controller?.cancel();
}

function startMountedCombat(entry,winner,options={}){
  cancelCombatAnimation();
  const stage=$('matchStage');
  const victor=fighterEl(winner), loser=fighterEl(other(winner));
  const originalClasses=[victor.className,loser.className];
  victor.className=loser.className='fighter';
  stage.dataset.approvedAnimation=entry.id;
  const restore=()=>{
    [victor.className,loser.className]=originalClasses;
    delete stage.dataset.approvedAnimation;
  };
  let moodHead=options.moodHead;
  try{
    if(entry.kind==='clumsy'&&!moodHead){
      const template=document.createElement('template');
      template.innerHTML=fighterSVG(winner,winner===me?fighterLook:opponentFighter,{effects:false,grounded:true,mood:'defeat'});
      moodHead=template.content.querySelector('.head')?.innerHTML;
    }
    sfx.unlock();
    const controller=playCombatAnimation(entry,{...options,stage,winner:victor,loser,
      moodHead,scene:$('scenery'),reduced:fx.reducedMotion(),onError:error=>{
        matchTrace('approved-animation-frame',error,{animation:entry.id});
        options.onError?.(error);
      },onComplete:event=>{
        restore();
        activeCombatAnimation=null;
        options.onComplete?.(event);
      }},animationEffects,options.preparedAudio);
    activeCombatAnimation=controller;
    return controller;
  }catch(error){
    restore();
    throw error;
  }
}

function resolveLightning(active){
  if(round!==active||active.resolved||!active.rps.remote||!active.rps.local)return;
  active.resolved=true;
  active.phase='result';
  lightningPlayed=true;
  const event=active.rps;
  const players={[me]:event.local,[other(me)]:event.remote};
  const result=resolveRps(players.host.value,players.guest.value);
  const before={...game.health};
  game=applyResult(game,result);
  if(game.over)matchTrace('winning-input-resolved-and-health-deducted');
  if(settings.gameMode==='rps')game.round=active.n;
  lightningScored||=result.damage>0;
  const family=liveAttackFamily();
  const attack=useCombatAnimations()&&result.winner?
    matchKind==='computer'?chooseCombatAttack(result.gesture,family):
      approvedCombatAnimation(event.attacks?.[result.gesture],family):null;
  if(attack&&matchKind!=='computer'&&me==='host')chooseCombatAttack.consume(result.gesture,family,attack.id);
  const seed=attack?combatSeed(active.ticket,attack.id):0;
  const preparedAudio=attack?createCombatAudio(attack,animationEffects):null;
  const entry={n:active.n,ticket:active.ticket,lightning:true,players,result,presentation:{selectedId:attack?.id??null,id:null,name:result.move}};
  fightLog.push(entry);
  void privacy.reveal(active.ticket);
  const legacyDelay=result.gesture==='paper'?4550:result.gesture==='rock'?3850:3400;
  finishRound(attack?Math.max(legacyDelay,REVEAL_MS+attack.duration+100):legacyDelay);
  saveSession();
  matchTrace('lightning-resolved',null,{winner:result.winner,damage:result.damage});
  try{
    setMatchPhase('result');
    renderLightningReveal(players);
    if(result.winner){
      cameraFrame(result.winner===me?'local':'remote','winner');
      matchContext(result.winner).append(el('small','outcome-good','WINNER'));
    }
    const losingValue=result.winner?players[other(result.winner)].value:null;
    const title=!result.winner?'DRAW!':losingValue?result.gesture.toUpperCase()+' BEATS '+losingValue.toUpperCase()+'!':result.gesture.toUpperCase()+' WINS!';
    if(!arcadeEnabled())showBanner(title,result.winner?(losingValue?(settings.gameMode==='rps'?'HIT':'LIGHTNING HIT'):'Opponent missed'): 'NO DAMAGE',1250,'lightning-reveal');
    try{sfx.stormReveal();}catch(error){matchTrace('lightning-reveal-audio',error);}
    if(preparedAudio)later(0,()=>{
      try{preparedAudio.prepare(attack.audioCues,attack.duration,seed);}
      catch(error){matchTrace('approved-attack-audio-preparation',error);}
    });
    later(REVEAL_MS,()=>{
      try{playLightning(result,before,attack,seed,preparedAudio,entry);}catch(error){
        matchTrace('lightning-combo-presentation',error);
        if(result.target)renderHp(result.target);
      }
    });
  }catch(error){matchTrace('lightning-outcome-presentation',error);}
}

function playLightning(result,before,attack=null,seed=0,preparedAudio,entry){
  reactToCpuOutcome(result);
  if(game?.over)matchTrace('decisive-attack-started');
  const stage=$('matchStage');
  const a=result.winner?fighterEl(result.winner):null;
  if(attack&&!appInBackground()){
    try{
      let hpShown=false;
      const showHit=()=>{
        if(!hpShown){hpShown=true;renderHp(result.target,before[result.target]);}
      };
      const impact=attack.audioCues.find(cue=>/impact|strike|slam|hit/i.test(cue.name))?.at??attack.duration*.6;
      const active=round;
      startMountedCombat(attack,result.winner,{seed,preparedAudio,
        onFrame:elapsed=>{if(elapsed>=impact)showHit();},onComplete:showHit,
        onError:()=>{if(round===active&&active?.phase==='result'&&inGame)playLightning(result,before,null,0,null,entry);}});
      if(entry){entry.presentation={selectedId:attack.id,id:attack.id,name:attack.name};saveSession();}
      showSignatureCue(attack.id,attack.name,Math.min(1950,attack.duration));
      return;
    }catch(error){matchTrace('approved-attack-presentation',error);}
  }
  if(entry&&result.winner){entry.presentation={selectedId:entry.presentation?.selectedId??null,id:null,name:result.move};saveSession();}
  stage.dataset.rps=result.gesture||'clash';
  const spacing=Math.abs(centerOf('host').x-centerOf('guest').x);
  stage.style.setProperty?.('--rps-travel',Math.max(12,spacing*(a?0.73:0.25))+'px');
  const impact=result.target?centerOf(result.target).x:stage.getBoundingClientRect().width/2;
  stage.style.setProperty?.('--rps-impact-x',impact+'px');
  for(const side of ['host','guest']){
    const fighter=fighterEl(side);
    fighter.className='fighter '+(!a?'rps-clash':a===fighter&&result.gesture==='scissors'?'rps-attack':'signature-ready');
    fighter.style.setProperty?.('--rps-toward',side===me?'1':'-1');
  }
  if(result.winner)showSignatureCue(null,result.move,1950);
  else showCombatCue('draw','DRAW',1280,'lightning-move');
  try{if(settings.gameMode!=='rps')music.lightningSting?.(result.gesture);}catch(error){matchTrace('lightning-sting',error);}
  if(result.target){
    try{
      signatureCleanup?.();
      signatureCleanup=animateFinisher(stage,fighterEl(result.target),result.move,{
        attacker:a,duration:result.gesture==='paper'?3200:result.gesture==='rock'?2500:2050,
        reduced:fx.reducedMotion(),impact:(pitch,heavy)=>{
          if(heavy)renderHp(result.target,before[result.target]);
          playFinisherBeat(pitch,heavy);
        }});
    }catch(error){renderHp(result.target,before[result.target]);matchTrace('signature-effect',error);}
  }
  const beats=a?[]:[520,860,1320];
  for(const time of beats)later(time,()=>{
    if(time===1320&&result.target)renderHp(result.target,before[result.target]);
    try{
      if(time===1320){
        stage.classList.add('rps-impact','rps-hitstop');
        later(65,()=>stage.classList.remove('rps-hitstop'));
        if(result.target)burstAt(result.target,{color:'#b5d9ff',power:.58});
        if(!fx.reducedMotion())fx.shake(.65);
        sfx.hit(1.4,result.gesture==='rock'?'slam':result.gesture==='paper'||result.gesture==='scissors'?'kick':'punch');
        sfx.stormStrike(result.gesture,true);
        if(result.target&&!fx.reducedMotion())burstAt(result.target,{color:result.gesture==='rock'?'#f5ac64':'#86dcff',power:.8});
      }else if(a){sfx.stormStrike(result.gesture,false);}else sfx.block();
    }catch(error){matchTrace('lightning-impact-presentation',error);}
  });
}

function lightningHistory(entry){
  const col=el('div','cg-col rps-history');
  col.dataset.frameTheme='electric';
  col.append(el('div','cg-n',settings.gameMode==='rps'?'ROUND '+entry.n:'LIGHTNING ROUND'));
  for(const side of ['host','guest']){
    const data=entry.players[side];
    const tile=el('div','cg-tile'+(entry.result.winner===side?' rps-medal':''));
    const label=el('div','cg-cap');
    label.append(el('strong','',data.value?.toUpperCase()||'NO GESTURE'));
    if(entry.result.winner===side)label.append(el('small','','WINNER'));
    tile.append(lightningPicture(data,side===me,entry.ticket),label);
    col.append(tile);
  }
  col.append(el('small','rps-result',entry.result.winner?
    (entry.presentation?.name??entry.result.move)+' · '+names[entry.result.winner]+' wins · 1 hit':'Clash · Draw · No damage'));
  return col;
}

function restoreLightning(){
  const active=round;
  active.rps.digestPending=false;
  cam??=getMatchCamera();
  lightningInstructions();
  if(active.resolved){
    setMatchPhase('result');
    const entry=fightLog.findLast(h=>h.lightning&&h.n===active.n);
    if(entry)try{renderLightningReveal(entry.players);}catch(error){matchTrace('lightning-restore-render',error);}
    finishRound(Math.max(0,(active.nextAt||Date.now())-Date.now()));
    if(!active.inputAcknowledged){watchLockedInput(active);watchRoundCompletion(active);}
  }else if(active.rps.local){
    setMatchPhase('locked');
    cameraFrame('local',active.rps.local.value?'locked':'missed');
    contentEl(me).replaceChildren(lightningPicture(active.rps.local,true));
    showLockedInput(active.rps.local.value);
    $('roleLabel').replaceChildren(el('small','','Restoring the reveal…'));
    watchRoundCompletion(active);
    watchLockedInput(active);
    showRevealWait(active);
    pumpLightning(active);
    resolveLightning(active);
  }else{
    active.phase='guess';
    setMatchPhase('tracking');
    $('roleLabel').replaceChildren(el('b','','CAMERA INTERRUPTED'),el('span','','The gesture window will finish normally.'));
    runTimer(active.seconds);
  }
}

function startCameraPreparation(){
  const active=round;
  if(!active||active.phase!=='intro'||active.preparingCamera)return;
  const preparation=active.preparingCamera={};
  later(CAMERA_READY_TIMEOUT_MS,()=>{
    if(round!==active||active.preparingCamera!==preparation||active.phase!=='intro')return;
    matchTrace('camera-preparation-timeout',null,{cameraReady:active.localReady===true});
    failCameraPreparation(active,active.localReady?'Waiting for the opponent timed out. Press Ready to retry.':'Camera readiness timed out. Retry camera to start.');
  });
  void prepareUsableCamera(cam,active);
}

function failCameraPreparation(active,message){
  if(round!==active)return;
  camAutoFailed=true;
  if(matchKind!=='computer'){abortCameraRound(message);return;}
  token++;
  cancelArcade();
  active.preparingCamera=null;
  active.localReady=false;
  active.phase='camera-retry';
  releaseCamera();
  $('camCaption').textContent=message;
  $('camBox').classList.remove('camera-starting');
  contentEl(me).replaceChildren($('camBox'));
  $('camBox').hidden=false;
  $('cameraRetry').hidden=false;
  $('cameraPrepLine').hidden=false;
  $('cameraPrepLine').textContent=message;
  cameraFrame('local','unavailable');
}

function abortCameraRound(message,notify=true){
  if(!inGame||!round?.synced||round.resolved)return;
  if(appInBackground()&&pausePracticeCamera()){releaseCamera();return;}
  if(round.rps){
    if(me==='host')skipLightning(round);
    else if(notify){
      round.rps.cameraFailed=true;
      releaseCamera();
      $('cameraPrepLine').textContent='Camera unavailable. Waiting for the room…';
      send({t:'camera-abort',n:round.n,ticket:round.ticket});
    }
    return;
  }
  if(notify)send({t:'camera-abort',n:round.n,ticket:round.ticket});
  backToLobby(message,true);
}

function cameraSampleUsable(target,sample){
  return !!(target?.running&&target.cameraOn&&(target.frameReady??(target.video.readyState>=2&&target.video.videoWidth>0&&target.video.videoHeight>0))&&Number.isFinite(sample?.inferenceEndedMono)&&
    sample.streamGeneration===target.gen&&Number.isFinite(sample.capturedMono)&&
    performance.now()-sample.capturedMono<=2500);
}

async function prepareUsableCamera(target,activeRound){
  const attempt=token;
  const active=()=>attempt===token&&round===activeRound&&round.phase==='intro'&&cam===target&&inGame&&!appInBackground()&&!activeRound.rps?.cameraFailed;
  const cameraStart=performance.now();
  const ready=()=>{
    if(!active()||activeRound.localReady||!SIM&&!cameraSampleUsable(target,activeRound.previewFrame))return;
    activeRound.localReady=true;
    const elapsedMs=Math.round(performance.now()-cameraStart);
    matchTrace('camera-detector-ready',null,{elapsedMs});
    console.info('[FingerFight] camera usable', {round:activeRound.n,ms:elapsedMs});
    if(me==='guest')send({t:'camera-ready',n:activeRound.n,ticket:activeRound.ticket,received:activeRound.received,ready:Date.now()});
    else armCameraRound();
  };
  const cameraUnavailable=()=>{
    if(!active()||activeRound.localReady)return;
    failCameraPreparation(activeRound,'Camera unavailable. Retry camera to start.');
  };
  $('cameraPrepLine').hidden=true;
  if(!active()||!target)return;
  if(SIM){setupCameraUI();ready();return;}
  try{
    setupCameraUI();
    hookCamera();
    const playback=target.cameraOn?(target.video.paused&&!target.cameraX?target.video.play?.():null):target.startCamera();
    const [error]=await Promise.all([playback,target.load()]);
    if(!active())return;
    if(error){matchTrace('camera-open-failure');cameraUnavailable();return;}
    const onFrame=target.onFrame;
    target.onFrame=sample=>{
      if(round!==activeRound||cam!==target)return;
      if(cameraSampleUsable(target,sample)){
        const {streamGeneration,capturedMono,inferenceEndedMono}=sample;
        activeRound.previewFrame={streamGeneration,capturedMono,inferenceEndedMono};
        if(active()&&!activeRound.localReady){
          matchTrace('camera-first-usable-sample',null,{elapsedMs:performance.now()-cameraStart});
          $('camBox').classList.remove('camera-starting');
          cameraFrame('local','ready');
          camIndicator(true);
          $('camCaption').textContent='';
          $('cameraPrepLine').hidden=false;
          $('cameraPrepLine').textContent=matchKind==='computer'?'Get ready…':'Waiting for both cameras…';
          ready();
        }
      }
      if(activeRound.phase==='guess')onFrame?.(sample);
    };
    target.run();
  }catch(error){
    if(active()){matchTrace('tracking-start-failure',error);cameraUnavailable();}
  }
}

function armCameraRound(){
  if(!round?.synced||round.phase!=='intro'||!round.localReady||me!=='host')return;
  const introLength=round.practiceRemaining===undefined?introductionLength(round.arcadePlan):0;
  if(matchKind==='computer'){
    scheduleCameraRound(Math.max(Date.now()+introLength,round.presentationUntil));
    return;
  }
  if(!round.peerReady)return;
  const {received,ready,arrived}=round.peerReady;
  const plan=synchronizedStart(round.sent,received,ready,arrived,Math.max(Date.now()+introLength,round.presentationUntil));
  if(!plan)return;
  const active=round;
  const message={t:'camera-start',n:active.n,ticket:active.ticket,start:plan.guestStart};
  scheduleCameraRound(plan.start);
  send(message);
  later(Math.floor((plan.start-Date.now())/3),()=>{
    if(round===active&&active.phase==='armed'&&!active.peerArmed)send(message);
  });
}

function roundFightCue(duration){
  showBanner('FIGHT!','',duration,'round-fight','fight');
}

function scheduleCameraRound(start){
  if(round?.phase!=='intro'||!round.localReady)return;
  const scheduled=round;
  round.phase='armed';
  round.preparingCamera=null;
  round.settlingInput=false;
  matchTrace('timer-armed');
  $('cameraPrepLine').textContent='Get ready…';
  round.acquisitionClock={offset:performance.now()-Date.now()};
  round.startsAt=start;
  const resuming=round.practiceRemaining!==undefined;
  round.endsAt=start+(round.practiceRemaining??round.seconds*1000);
  delete round.practiceRemaining;
  if(round.arcadePlan&&!resuming){
    const armed=round;
    const first=start-introductionLength(armed.arcadePlan);
    matchTrace('arcade-intro-scheduled',null,{introAt:first,startsAt:start,endsAt:armed.endsAt});
    let cueAt=first;
    for(const cue of armed.arcadePlan){
      const at=cueAt;cueAt+=cue.ms+(cue.gap??0);
      later(at-Date.now(),()=>{
        if(round!==armed||armed.phase!=='armed'||armed.playedIntro?.has(cue.id))return;
        const offset=Math.max(0,Date.now()-at);
        if(offset>=cue.ms)return;
        (armed.playedIntro??=new Set()).add(cue.id);
        if(!playArcade(cue.id,cue.ms,{...cue,offset}))showBanner(cue.label??arcadeCalls[cue.id].text,'',cue.ms-offset,'round-start',cue.silent?undefined:arcadeCalls[cue.id].voice);
      });
    }
  }
  const fightCue=!round.arcadePlan&&!round.rps&&!resuming;
  let cueShown=false;
  if(fightCue){
    const armed=round;
    later(Math.max(0,start-Date.now()-380),()=>{
      const remaining=start-Date.now();
      if(round===armed&&armed.phase==='armed'&&remaining>0){roundFightCue(remaining);cueShown=true;}
    });
  }
  later(Math.max(0,start-Date.now()),()=>{
    if(round!==scheduled||scheduled.phase!=='armed')return;
    if(me==='host'&&matchKind!=='computer'&&!round.peerArmed){
      abortCameraRound('Your opponent could not start the round. Press Ready to retry.');return;
    }
    if(!SIM&&!cameraSampleUsable(cam,round.previewFrame)){failCameraPreparation(scheduled,'Camera tracking was interrupted. Retry camera to start.');return;}
    if(appInBackground()){abortCameraRound('Camera paused when the app went into the background. Press Ready to retry.');return;}
    camAutoFailed=false;
    round.phase='guess';
    round.openedAt=performance.now();
    matchTrace('timer-start');
    saveSession();
    if(round.arcadePlan)cancelArcade();
    setMatchPhase('tracking');
    if(fightCue&&!cueShown){roundFightCue(320);round.sparringAfter=Date.now()+320;}
    $('cameraPrepLine').hidden=true;
    $('flipBtn').disabled=SIM||round.cameraUnavailable;
    $('liveReadout').dataset.state='';
    if(!SIM){
      $('camCaption').textContent='';
      if(round.rps)showCameraObservation('Show your hand');else showDetectedHand(false,0);
    }
    runTimer(round.seconds);
    if(!round.arcadePlan&&(!round.rps||settings.gameMode!=='rps'))try{sfx.roundStart();}catch(error){matchTrace('round-sound-failure',error);}
  });
}

function prepareRoundCamera(target){
  setupCameraUI();
  hookCamera();
  return Promise.resolve().then(()=>target.startCamera())
    .catch(error=>error.message||'Camera could not start');
}

async function startGuessPhase() {
  if(!round||round.phase!=='intro'||link?.grace)return;
  const t=token,target=cam;round.phase='guess';send({t:'phase',n:round.n});
  setMatchPhase('tracking');
  runTimer(settings.seconds);
  if(round.phase!=='guess')return;
  if(document.hidden){endGuessPhase(true);return;}
  if(SIM){setupCameraUI();return;}
  const err=await (round.cameraPrep||prepareRoundCamera(target));
  if(t!==token||round?.phase!=='guess'||target!==cam)return;
  $('camBox').classList.remove('camera-starting');
  camIndicator(!err);
  cameraFrame('local',err?'unavailable':'ready');
  $('flipBtn').disabled=!!err;
  $('camCaption').textContent=err||'';
  if(!err){showDetectedHand(false,0);target.run();}
}

/** A red "camera on" badge that is visible exactly while the camera is running. */
function camIndicator(on) { $('camLive').hidden = !on; }

const standaloneRpsWords=['Rock','Paper','Scissors','Shoot!'];
function presentStandaloneRps(index,left,windowMs){
  if(minimalRuntime)return;
  const ms=index===3?650:windowMs/3;
  const offset=index===3?0:Math.max(0,windowMs-left-index*ms);
  if(playArcade(rpsCalls[index],ms,{offset}))return;
  const callout=$('rpsCallout');
  const word=el('b','',standaloneRpsWords[index].toUpperCase());
  callout.replaceChildren(word);
  if(index===3)later(380,()=>{if(callout.firstElementChild===word)callout.replaceChildren();});
  // The approved voice sets do not have these four calls. Use existing
  // effects on the game mixer for every timer preset.
  sfx.tone(390+index*170,.09,'triangle',.18);
}

let roundTick=null;
function runTimer(seconds){
  startRoundSparring();
  startRenderDiagnostics();
  const t=token;let lastWhole=seconds+1,lastBeat=-1,id;
  const tick=()=>{
    if(t!==token||!round||round.phase!=='guess'){clearInterval(id);if(roundTick===tick)roundTick=null;return;}
    if(practicePaused)return;
    const left=Math.max(0,round.endsAt-Date.now()),windowMs=round.rps?lightningWindow(round):seconds*1000,displayLeft=Math.min(left,windowMs);
    const whole=Math.ceil(displayLeft/1000),remaining=Math.min(1,displayLeft/windowMs);
    const rhythmic=round.rps&&(settings.gameMode==='rps'||round.rps.deadlineChant);
    if(rhythmic&&left<=windowMs){
      const beat=standaloneRpsBeat(left,windowMs);
      if(beat!==lastBeat){
        lastBeat=beat;
        if(!left)endGuessPhase();
        $('matchStage').dataset.rpsCue=beat===3?'shoot':'chant';
        if(round.rps.deadlineChant&&beat===0&&$('roleLabel').firstElementChild)
          $('roleLabel').firstElementChild.textContent='SHOW YOUR GESTURE';
        try{presentStandaloneRps(beat,left,windowMs);}catch(error){matchTrace('countdown-sound-failure',error);}
      }
    }else if(round.rps)lightningCue(round,left);
    if(whole!==lastWhole)$('timerNum').textContent=whole;
    const progress=$('timerBar').firstElementChild;
    progress.style.transform='scaleX('+remaining.toFixed(3)+')';
    $('timerWrap').classList.toggle('urgent',whole<=2&&left>0);
    if(whole!==lastWhole){lastWhole=whole;if(!rhythmic&&whole>0&&(!round.rps||left<=windowMs))try{if(round.rps&&settings.gameMode!=='rps')sfx.stormTick(whole);else sfx.tick(whole);}catch(error){matchTrace('countdown-sound-failure',error);}}
    if(left<=0){clearInterval(id);if(roundTick===tick)roundTick=null;endGuessPhase();}
  };
  roundTick=tick;id=setInterval(tick,100);id?.unref?.();tick();
  if(round?.rps&&(settings.gameMode==='rps'||round.rps.deadlineChant)&&round.phase==='guess'){
    const ms=lightningWindow(round);
    for(const remaining of [ms,ms*2/3,ms/3,0])later(round.endsAt-Math.floor(remaining)-Date.now(),tick);
  }
}

// ---- both roles: your camera (or the simulator) fills the bottom panel. The pointer's fingers are the answer,
//      the guesser's fingers are the guess.
function setupCameraUI() {
  const pointing = round.pointer === me;
  const box = contentEl(me);
  if (SIM) {
    if(round.rps){
      const choices=el('div','sim');
      for(const value of RPS){
        const b=el('button','',value);
        b.dataset.rps=value;
        b.onclick=()=>selectSyntheticLightning(value);
        choices.append(b);
      }
      box.replaceChildren(choices);
      return;
    }
    const wrap = el('div', 'sim');
    const btn = (label, onClick) => { const b = el('button', '', label); b.type = 'button'; b.onclick = onClick; return b; };
    const refresh = () => {
      for (const b of wrap.querySelectorAll('[data-count]')) b.classList.toggle('sel', Number(b.dataset.count) === cam.sim.count);
      for (const b of wrap.querySelectorAll('[data-g]')) b.classList.toggle('sel', (b.dataset.g || null) === cam.sim.gesture);
      wrap.querySelector('[data-nohand]').classList.toggle('sel', cam.sim.noHand);
      readout.textContent=cam.sim.noHand?'No hand detected':cam.sim.count+' fingers detected';
    };
    for (let c = curMin(); c <= curMax(); c++) { const b = btn(String(c), () => { cam.set({ count: c }); refresh(); }); b.dataset.count = c; wrap.append(b); }
    if (pointing) for (const g of ['', 'middle', 'sideways']) { const b = btn(g || 'no gesture', () => { cam.set({ gesture: g || null }); refresh(); }); b.dataset.g = g; wrap.append(b); }
    const readout=el('p','sim-readout');
    const nh = btn('hide hand', () => { cam.set({ noHand: !cam.sim.noHand }); refresh(); }); nh.dataset.nohand = '1'; wrap.append(nh,readout);
    box.replaceChildren(wrap);
    refresh();
    return;
  }
  const camBox = $('camBox');
  box.replaceChildren(camBox);
  camBox.hidden = false;
  cam.setMatchPreview?.(true,STAGING);
  cam.skipOverlay=perfModes.has('puppet');
  const warm=cam.cameraOn&&(cam.frameReady??cam.video.readyState>=2);
  camBox.classList.toggle('camera-starting',!warm);
  cameraFrame('local',warm?'ready':'initialising');
  $('cameraRetry').hidden=true;
  $('camCaption').textContent = warm?'':'Camera starting…';
  $('camCaption').className = '';
  $('liveReadout').hidden=true;
  $('liveGesture').textContent = '';
  $('flipBtn').disabled = true;
  if (debugWanted) { cam.debug = true; debugPanel().show(true); }
  cam.onFrame = s => {
    if(practicePaused)return;
    dbg?.update(s);
    if(round?.rps){trackLightning(s);return;}
    if(round?.phase!=='guess')return;
    const count=normalCandidate(s,curMin(),curMax());
    round.acceptedInput=acceptRoundInput(round,count,s);
    if(s.pipeline)Object.assign(s.pipeline,{acceptedMono:performance.now(),rawCount:count,
      acceptedCount:round.acceptedInput?.value??null,rejected:count===null?'missing-or-outside-range':
      round.acceptedInput?.sample===s?null:'outside-window'});
    recordRecognition(s,null,count===null?'missing-or-outside-range':round.acceptedInput?.sample===s?'accepted':'outside-window',round.acceptedInput?.value,round.acceptedInput?.at,round.endsAt,'finger',null,count);
    const accepted=round.acceptedInput;
    if(sampleRoundTime(round,s)<round.endsAt)showDetectedHand(s.has,s.count,accepted?.value);
    $('liveGesture').textContent = s.gesture && !hideRude ? GESTURE_NAMES[s.gesture] : '';
  };
}

/** Front/back camera. Errors are written on the camera box itself (the lobby status line is not on screen during a match). */
$('flipBtn').onclick = async () => {
  if (!cam || SIM) return;
  const target=cam, currentToken=token, previewToken=tryOn.token;
  const inline=tryOn.on&&tryOn.inline;
  const active=()=>cam===target&&token===currentToken&&(inline?tryOn.on&&tryOn.token===previewToken:round?.phase==='guess');
  const b = $('flipBtn'); b.disabled = true;
  const cap = $('camCaption'), old = cap.textContent;
  try {
    const e = await target.flip();
    if(e&&active()&&inline&&!target.cameraOn){target.onFailure?.('camera-switch');return;}
    if(e&&active()&&round?.synced&&!target.cameraOn){if(peerInputAck)void recoverRoundCamera();else abortCameraRound('Camera could not be switched. Press Ready to retry.');return;}
    if (e&&active()) {
      cap.textContent = e;
      setTimeout(() => { if (active()&&cap.textContent === e) cap.textContent = old; }, 3500);
    }
  } catch (e) {
    if(active())cap.textContent = 'Could not switch camera (' + (e.message || e) + ')';
  } finally {
    if(active()){b.disabled = false; camIndicator(!inline&&target.cameraOn);}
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
  observeCamera(cam);
  cam.onError=()=>{ $('camCaption').textContent='The puppet preview switched to the fallback view.'; };
  cam.onFailure=()=>{
    if(round?.synced&&['intro','armed'].includes(round.phase)){
      const active=round;
      if(active.phase==='intro'&&!active.localReady&&!active.startupRetried){
        active.startupRetried=true;
        matchTrace('camera-startup-retry');
        void prepareUsableCamera(cam,active);return;
      }
      failCameraPreparation(active,'Hand tracking stopped. Retry camera to start.');return;
    }
    if(round?.phase!=='guess')return;
    setCameraInterrupted();
    void recoverRoundCamera();
  };
  cam.onLost = () => {
    camIndicator(false);
    if(round?.synced&&['intro','armed'].includes(round.phase)){
      failCameraPreparation(round,'Camera stopped. Check camera access and retry.');return;
    }
    if (round?.phase === 'guess') {
      setCameraInterrupted('Camera stopped. Check camera permission.');
      $('flipBtn').disabled = true;
    } else $('camBox').hidden = true;
    dbg?.show(false);
  };
}

function observeCamera(camera,source='match'){
  if(!camera.compatibilityProfile){
    camera.compatibilityProfile=trackingProfile({mode:cameraXChoice&&trackingMode.startsWith('camerax-')?'accelerated':trackingMode,width:inferenceWidth});
    camera.trackerOptions=camera.compatibilityProfile;
    camera.preferredDelegate=camera.compatibilityProfile.delegate;
  }
  if(focusedGameplay&&globalThis.Capacitor?.isPluginAvailable?.('NativeTracking')&&['GPU','CPU'].includes(perfQuery.get('native'))){
    camera.trackerOptions={...camera.trackerOptions,native:true,worker:true,width:320};
    camera.preferredDelegate=perfQuery.get('native');
  }
  const view=effectiveStyle();
  const webCameraEffect=view.mode.startsWith('photo-')&&CLOAK_SKINS.includes(view.skin);
  const nativeMode=cameraXChoice&&!camera.cameraXRecovery&&!webCameraEffect&&['camerax-gpu','camerax-cpu'].includes(trackingMode)&&
    (matchKind==='computer'||source==='practice')&&!tryOn.on;
  camera.configureCameraX(nativeMode?trackingMode.slice(8).toUpperCase():null,
    [320,480,640].includes(inferenceWidth)?inferenceWidth:640);
  configureCameraDiagnostics(camera,source);
  camera.capturePairedFrame=()=>inGame&&!labGameplay&&round?.phase==='guess'&&cam===camera&&
    (matchKind==='computer'&&style.mode.startsWith('photo-')||matchKind==='private'&&privacy.allowed('allowShare'));
  camera.observationScope=source==='match'?()=>round?.ticket??round:null;
  camera.onDiagnostic=details=>{
    matchTrace('camera-pipeline',null,details);
    if(details.exception)console.warn('[FingerFight tracker]',details);
  };
}
function setCameraInterrupted(message='Hand tracking interrupted.'){
  camIndicator(false);
  $('liveReadout').hidden=true;
  cameraFrame('local','unavailable');
  $('camCaption').textContent=message;
  $('cameraRetry').hidden=false;
  $('flipBtn').disabled=true;
}
$('cameraRetry').onclick=()=>{
  if(round?.phase!=='camera-retry'){void recoverRoundCamera(true);return;}
  round.phase='intro';
  round.startupRetried=false;
  round.presentationUntil=Date.now();
  startCameraPreparation();
};

async function recoverRoundCamera(manual=false){
  const active=round,target=cam;
  if(!active||!target||active.phase!=='guess'||active.cameraRecovering||
     active[manual?'cameraManualRetry':'cameraRecovered']||appInBackground())return;
  active[manual?'cameraManualRetry':'cameraRecovered']=true;
  active.cameraRecovering=true;
  const current=()=>round===active&&active.phase==='guess'&&cam===target&&!appInBackground();
  camIndicator(false);
  cameraFrame('local','reconnecting');
  $('cameraRetry').hidden=true;
  $('camCaption').textContent='Camera starting…';
  $('liveReadout').hidden=true;
  matchTrace('camera-recovering');
  const onFrame=target.onFrame;
  let timeout,restoredSample;
  try{
    target.pause();
    const recovery=(async()=>{
      if(target.pendingCpu)await target.pendingCpu;
      if(!current()||!active.cameraRecovering)return;
      await target.load();
      if(!current()||!active.cameraRecovering)return;
      const error=target.cameraOn?null:await target.startCamera();
      if(!current()||!active.cameraRecovering)return;
      if(error)throw Error('Camera unavailable');
      await new Promise(resolve=>{
        target.onFrame=sample=>{
          if(!current()||!active.cameraRecovering)return;
          target.onFrame=onFrame;
          restoredSample=sample;
          resolve();
        };
        target.run();
      });
    })();
    await Promise.race([recovery,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Camera recovery timed out')),4500);})]);
    if(!current())return;
    camIndicator(true);
    $('camCaption').textContent='';
    $('flipBtn').disabled=false;
    active.cameraRecovering=false;
    target.onFrame?.(restoredSample);
    matchTrace('camera-restored');
  }catch(error){
    matchTrace('camera-recovery-failed',error);
    if(current()){
      target.release();target.onFrame=onFrame;target.setMatchPreview?.(true,STAGING);applyOverlay();
      setCameraInterrupted(manual?'Camera unavailable. The next round will try again.':'Could not restore tracking. Retry camera.');
      $('cameraRetry').hidden=manual;
    }
  }finally{clearTimeout(timeout);active.cameraRecovering=false;}
}

const matchDebug=DEVELOPMENT_TOOLS&&new URLSearchParams(location.search).get('dev')==='1';
$('dbgBtn').hidden=!matchDebug;
let debugWanted = false;                        // the player's choice for in-match debugging; the panel is re-shown each round
$('dbgBtn').onclick = () => {
  if (!matchDebug || !cam || SIM) return;
  debugWanted = !debugWanted;
  debugPanel().show(debugWanted);
  cam.debug = debugWanted;
};

function parkMatchCamera(){
  if(!cam||SIM)return;
  cam.pause();
  cam.onFrame=null;
  camIndicator(false);
  dbg?.show(false);
  const box=$('camBox');
  box.hidden=true;
  document.body.append(box);
}

function releaseCamera() {
  if (!cam || SIM) return;
  if(cam.stream)matchTrace('camera-release');
  cam.release();
  cam.onFrame = null;
  cam.debug = false;
  dbg?.show(false);
  camIndicator(false);
  const camBox = $('camBox');
  camBox.classList.remove('camera-starting');
  $('liveReadout').hidden=true;
  $('camCaption').textContent='';
  camBox.hidden = true;
  if (camBox.parentElement !== document.body) document.body.append(camBox);
}

const perfModes=new Set(performanceDebug
  ? (perfQuery.get('isolate')??'').split(',').filter(mode=>['scenery','titles','puppet','sparring','hud','audio'].includes(mode)) : []);
for(const mode of perfModes)document.body.classList.add('perf-off-'+mode);
if(minimalRuntime){
  document.body.classList.add('perf-minimal');
  sfx.disableForDiagnostics();
}
if(perfModes.has('audio'))sfx.setMuted(true,false);
let sparringTestDisabled=minimalRuntime||perfModes.has('sparring')||perfQuery.get('sparring')==='off';
$('game').classList.toggle('sparring-test-off',sparringTestDisabled);
$('sparringTestOff').checked=sparringTestDisabled;
$('sparringTestOff').onchange=event=>{
  sparringTestDisabled=event.target.checked;
  $('game').classList.toggle('sparring-test-off',sparringTestDisabled);
  if(activeCombatAnimation?.sparring)cancelCombatAnimation();
  if(!sparringTestDisabled)startRoundSparring();
  matchTrace(sparringTestDisabled?'sparring-test-off':'sparring-test-on');
};
for(const mode of ['scenery','titles']){
  const control=$(mode+'TestOff');
  control.checked=perfModes.has(mode);
  control.onchange=()=>{
    if(control.checked)perfModes.add(mode);else perfModes.delete(mode);
    document.body.classList.toggle('perf-off-'+mode,control.checked);
    matchTrace(control.checked?'isolation-enabled':'isolation-disabled',null,{component:mode});
  };
}
const renderingTrace={frames:[],sparring:[],longTasks:[],heap:[],camera:[],resources:[],puppetVisual:[]};
let lastCameraTrace,lastCanvasSubmission;
function runtimeResources(){
  return {...HandCam.resources(),roundTimers:deadlines.jobs.size,diagnosticRaf:Number(!!renderDiagnosticFrame),
    menuRaf:Number(!!menuFrame),roundInterval:Number(!!roundTick),combatControllers:Number(!!activeCombatAnimation),
    ...sfx.resources()};
}
function runtimeDiagnostics(){
  const distributions={};
  const series={
    inferenceMs:renderingTrace.camera.map(f=>f.inferenceEndMono-f.inferenceStartMono),
    puppetMs:renderingTrace.camera.flatMap(f=>f.canvasSubmittedMono==null?[]:[f.canvasSubmittedMono-f.puppetStartMono]),
    cameraAgeAtDrawMs:renderingTrace.camera.map(f=>f.observationAgeAtDrawMs),
    frameIntervalMs:renderingTrace.frames.map(f=>f.ms),
  };
  for(const [key,values] of Object.entries(series)){
    const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
    if(sorted.length)distributions[key]={count:sorted.length,p50:sorted[Math.floor((sorted.length-1)*.5)],
      p95:sorted[Math.floor((sorted.length-1)*.95)],p99:sorted[Math.floor((sorted.length-1)*.99)]};
  }
  return {browser:navigator.userAgent,requestedDelegate:cam?.preferredDelegate??'GPU',
    actualDelegate:lastCameraTrace?.delegate??cam?.delegate??null,inferenceExecution:lastCameraTrace?.execution??null,
    trackingMode,model:cam?.trackerOptions?.model==='lite'?'MediaPipeHands Lite':'MediaPipe Tasks 0.10.14',
    workerFallback:cam?.workerFallback??null,distributions,
    minimal:minimalRuntime,comparison:poseComparison,resources:runtimeResources()};
}
function configureCameraDiagnostics(camera,source){
  if(!camera)return;
  if(performanceDebug){
    camera.interpolatePreview=!!camera.cameraX||trackingMode==='accelerated'&&perfQuery.get('interpolate')==='1';
    const recovery=perfQuery.get('recovery')==='1';
    camera.fitPreviewBacking=!!camera.cameraX||source==='match'&&recovery;
    camera.frameCounterDedup=recovery;
    if(recovery&&labGameplay&&!camera.onAcquisition){
      camera.acquisitionCounts={cameraFrames:0,busyFrames:0,frameGaps:0};
      let previous;
      camera.onAcquisition=({busy,presentedFrames})=>{
        const counts=camera.acquisitionCounts;
        if(round?.phase==='guess'){
          counts.cameraFrames++;
          counts.busyFrames+=Number(busy);
          if(Number.isFinite(previous)&&Number.isFinite(presentedFrames))
            counts.frameGaps+=Math.max(0,presentedFrames-previous-1);
        }
        previous=presentedFrames;
      };
    }
    if(recovery&&camera.trackerOptions?.worker&&!camera.trackerOptions.native)
      camera.trackerOptions={...camera.trackerOptions,warmup:true};
    camera.previewSize=source==='match'&&perfQuery.get('preview')==='320'?320:0;
    camera.longestInferenceEdge=perfQuery.get('edge')==='longest';
    camera.preferredDelegate=perfQuery.get('delegate')==='cpu'?'CPU':camera.preferredDelegate;
    camera.useAnimationFrame=perfQuery.get('scheduler')==='raf';
    camera.unsmoothedPreview=perfQuery.get('smoothing')==='off';
    camera.basicPreview=minimalRuntime||perfQuery.get('puppet')==='landmarks';
  }
  if(camera.cameraX){
    camera.fitPreviewBacking=true;camera.interpolatePreview=true;
    camera.onNativeObservation=(sample,packet,bridgeReceived,consumed)=>{
      if(!nativeValidation||source!=='match'||round?.phase!=='guess'||round.settlingInput)return;
      const log=nativeValidation, metrics=validationRound();
      const now=consumed;
      metrics.firstTracking??=now;metrics.lastTracking=now;metrics.tracked++;
      log.genuine++;log.withHand+=Number(sample.has);
      log.resolution=[packet.width,packet.height];log.rotation=packet.rotation;
      log.sensorRealtime=packet.sensorRealtime;
      log.clockCalibrationRttMs=camera.nativeClockRtt;
      log.obsolete=camera.nativeObsolete;
      const delivery=packet.bridgeMs+camera.nativeClockOffset;
      const stages={
        sensorToAnalyzer:packet.sensorRealtime?packet.analyzerMs-packet.sensorMs:null,
        analyzerToInference:packet.inferenceStartMs-packet.analyzerMs,
        inference:packet.inferenceEndMs-packet.inferenceStartMs,
        inferenceToPublish:packet.completedMs-packet.inferenceEndMs,
        publishToBridge:packet.bridgeMs-packet.completedMs,
        bridgeToJs:bridgeReceived-delivery,
        jsToConsumption:consumed-bridgeReceived,
      };
      for(const [stage,duration] of Object.entries(stages)){
        if(!Number.isFinite(duration))continue;
        const values=log.stageTiming[stage]??=[];
        if(values.length<1800)values.push(Math.max(0,duration));
      }
      const latency=now-sample.capturedMono;
      const values=packet.sensorRealtime?log.latencies:log.analyzerLatencies;
      if(values.length<1800)values.push(latency);
      const reading=round.rps?readRps(sample,camera.aspect).value:sample.has?sample.count:null;
      const name=String(reading??'unclassified');log.recognized[name]=(log.recognized[name]??0)+1;
    };
    camera.setMatchPreview(true,true);
  }
  camera.onVisualTiming=$('recognitionDiagnostics').checked
    ?entry=>boundedSample(renderingTrace.puppetVisual,entry):null;
  if(poseComparison||$('recognitionDiagnostics').checked){
    camera.onTiming=(entry,sample)=>{
      if(poseComparison){
        const started=performance.now();
        try{camera.paintComparison(sample);}catch(error){matchTrace('camera-comparison-failure',error);}
        entry.comparisonDrawMs=performance.now()-started;
      }
      lastCameraTrace={...entry,source,round:round?.n,phase:round?.phase};
      boundedSample(renderingTrace.camera,lastCameraTrace);
      if(entry.canvasSubmittedMono!=null)lastCanvasSubmission=entry.canvasSubmittedMono;
    };
  }else camera.onTiming=null;
}
let renderDiagnosticFrame=0,renderDiagnosticObserver=null;
function boundedSample(buffer,value){
  if(buffer.length===900)buffer.shift();
  buffer.push(value);
}
function recordSparringPaint(ms,interval){
  if(nativeValidation&&round?.phase==='guess'&&interval!=='static'){
    const metrics=validationRound(),now=performance.now();
    metrics.firstAnimation??=now;metrics.lastAnimation=now;metrics.animated++;
  }
  if(renderDiagnosticFrame)boundedSample(renderingTrace.sparring,{at:performance.now(),ms,interval,round:round?.n});
}
function stopRenderDiagnostics(){
  if(renderDiagnosticFrame)cancelAnimationFrame(renderDiagnosticFrame);
  renderDiagnosticFrame=0;
  renderDiagnosticObserver?.disconnect();renderDiagnosticObserver=null;
}
function startRenderDiagnostics(){
  if(renderDiagnosticFrame||!$('recognitionDiagnostics').checked||!inGame||
     currentScreen!=='game'||appInBackground()||typeof requestAnimationFrame!=='function')return;
  const memory=performance.memory?.usedJSHeapSize;
  if(Number.isFinite(memory))boundedSample(renderingTrace.heap,{round:round?.n,bytes:memory});
  let previous,lastPhase,lastRound;
  const tick=stamp=>{
    if(!inGame||currentScreen!=='game'||appInBackground()){stopRenderDiagnostics();return;}
    const phase=round?.phase??'match-entry',n=round?.n;
    if(previous!==undefined)
      boundedSample(renderingTrace.frames,{at:stamp,ms:stamp-previous,sparring:!!activeCombatAnimation?.sparring,round:n,phase,
        lastCanvasSubmissionMono:lastCanvasSubmission??null});
    if(phase!==lastPhase||n!==lastRound){
      const bytes=performance.memory?.usedJSHeapSize;
      if(Number.isFinite(bytes))boundedSample(renderingTrace.heap,{round:n,phase,bytes});
      boundedSample(renderingTrace.resources,{at:stamp,round:n,phase,...runtimeResources()});
      lastPhase=phase;lastRound=n;
    }
    previous=stamp;renderDiagnosticFrame=requestAnimationFrame(tick);
  };
  renderDiagnosticFrame=requestAnimationFrame(tick);
  if(globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){
    renderDiagnosticObserver=new PerformanceObserver(list=>{
      for(const task of list.getEntries()){
        if(inGame&&currentScreen==='game')boundedSample(renderingTrace.longTasks,{at:task.startTime,ms:task.duration,round:round?.n,phase:round?.phase});
      }
    });
    renderDiagnosticObserver.observe({type:'longtask'});
  }
}

const recognitionFrames=[];
let lastRecognitionPaint=-Infinity;
function recordRecognition(sample,reading,reason,accepted,acceptedAt,end,phase,step,stabilised,target){
  if(!$('recognitionDiagnostics').checked)return;
  const at=sample.capturedMono;
  const frame={phase,step,target,reason,trackerRunning:!!cam?.running,sparringRunning:!!activeCombatAnimation?.sparring,modelHands:sample.modelHands??null,usableHands:sample.hands?.length??null,previewRendered:sample.previewRendered??null,inferenceMs:sample.inferenceMs??null,puppetPaintMs:sample.puppetPaintMs??null,previewWorkMs:sample.previewWorkMs??null,cameraFps:sample.fps??null,rawCount:sample.has?sample.count:null,rawRps:reading?.value??null,
    stabilised:stabilised??null,accepted:accepted??null,acceptedAt:Number.isFinite(acceptedAt)?acceptedAt:null,
    captureMono:Number.isFinite(at)?at:null,inferenceMono:sample.inferenceEndedMono??null,processedMono:performance.now(),
    ageMs:Number.isFinite(at)?Math.round(performance.now()-at):null,
    captureRemainingMs:phase==='final-strike'?(Number.isFinite(at)?Math.round(end-at):null):round&&Number.isFinite(end)?Math.round(end-sampleRoundTime(round,sample)):null,
    remainingMs:Math.round(end-(phase==='final-strike'?performance.now():Date.now())),
    sparring:phase!=='final-strike'&&$('matchStage').dataset.approvedAnimation==='paired-combat'};
  recognitionFrames.push(frame);
  if(recognitionFrames.length>600)recognitionFrames.shift();
  const now=performance.now();
  if(!labGameplay&&now-lastRecognitionPaint>=125){
    lastRecognitionPaint=now;
    const shown=value=>value??'–';
    const fps=Number.isFinite(frame.cameraFps)?frame.cameraFps.toFixed(1):'–';
    const last=renderingTrace.frames.at(-1)?.ms;
    const timing=Number.isFinite(last)?last.toFixed(1)+' ms RAF':'–';
    const inference=Number.isFinite(frame.inferenceMs)?frame.inferenceMs.toFixed(1)+' ms inference':'–';
    $('recognitionReadout').textContent=[
      (sample.asynchronous?'Worker':'Main thread')+' · '+shown(cam?.delegate)+' · '+
        (cam?.trackerOptions?.model==='lite'?'Lite':'Tasks 0.10.14')+
        (cam?.workerFallback?' · Fallback: '+cam.workerFallback:''),
      phase+' · '+shown(round?.phase)+' · '+timing,
      fps+' camera FPS · '+inference,
      'Raw '+shown(frame.rawRps??frame.rawCount)+' · Stable '+shown(stabilised)+' · Accepted '+shown(accepted),
      reason+' · Tracker '+Number(frame.trackerRunning)+' · Sparring '+Number(frame.sparringRunning),
    ].join('\n');
  }
}
$('recognitionDiagnostics').onchange=event=>{
  $('recognitionReadout').hidden=!event.target.checked;
  $('sparringTestLabel').hidden=!event.target.checked;
  for(const mode of ['scenery','titles'])$(mode+'TestLabel').hidden=!event.target.checked||!(STAGING||DEVELOPMENT_TOOLS);
  stopRenderDiagnostics();
  configureCameraDiagnostics(cam,'match');
  if(event.target.checked){
    recognitionFrames.length=0;lastRecognitionPaint=-Infinity;lastCameraTrace=lastCanvasSubmission=undefined;
    for(const buffer of Object.values(renderingTrace))buffer.length=0;
    startRenderDiagnostics();
  }
};
if(performanceDebug&&(perfQuery.get('perf')==='1'||poseComparison||minimalRuntime)){
  $('recognitionDiagnostics').checked=true;
  // Defer until the camera and screen state have finished initializing.
  queueMicrotask(()=>$('recognitionDiagnostics').onchange({target:$('recognitionDiagnostics')}));
}

let nativeValidation=null;
const nativeValidationKey='ff-native-validation-v1';
function validationRound(){
  return nativeValidation.rounds[round.n]??={tracked:0,animated:0};
}
function recordNativeCommit(value){
  if(!nativeValidation)return;
  const label=String(value??'none');
  nativeValidation.committed[label]=(nativeValidation.committed[label]??0)+1;
}
function savedNativeValidation(){
  try{return JSON.parse(localStorage.getItem(nativeValidationKey))??[];}catch{return [];}
}
function archiveNativeValidation(){
  if(!nativeValidation)return;
  const {rounds,latencies,analyzerLatencies,stageTiming,...data}=nativeValidation;
  const groups=Object.values(rounds);
  const rate=(count,first,last)=>{
    let frames=0,ms=0;
    for(const row of groups){
      const span=row[last]-row[first];
      if(span>0){frames+=row[count]-1;ms+=span;}
    }
    return ms>0?Math.round(frames*10000/ms)/10:null;
  };
  const quantiles=values=>{
    const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
    const p=q=>sorted.length?Math.round(sorted[Math.floor((sorted.length-1)*q)]):null;
    return {count:sorted.length,p50:p(.5),p95:p(.95)};
  };
  const summary={...data,roundCount:groups.length,
    trackingFps:rate('tracked','firstTracking','lastTracking'),
    animationUpdatesFps:rate('animated','firstAnimation','lastAnimation'),
    stageMs:Object.fromEntries(Object.entries(stageTiming).map(([name,values])=>[name,quantiles(values)])),
    captureToConsumptionMs:quantiles(latencies),analyzerToConsumptionMs:quantiles(analyzerLatencies)};
  nativeValidation=null;
  const rows=[...savedNativeValidation(),summary].slice(-3);
  try{localStorage.setItem(nativeValidationKey,JSON.stringify(rows));return true;}catch{return false;}
}
for(const id of ['nativeGesturesChecked','nativeGesturesCorrect'])$(id).onchange=()=>{
  if($('nativeValidationLabels').hidden)return;
  const checked=Number($('nativeGesturesChecked').value),correct=Number($('nativeGesturesCorrect').value);
  const reports=savedNativeValidation(),last=reports.at(-1);
  if(!last)return;
  last.observedAccuracy=$('nativeGesturesCorrect').value!==''&&Number.isInteger(checked)&&Number.isInteger(correct)&&
    checked>0&&checked<=999&&correct>=0&&correct<=checked?{checked,correct,method:'player checked display against held gesture'}:null;
  try{localStorage.setItem(nativeValidationKey,JSON.stringify(reports));}catch{}
};
$('copyNativeValidation').onclick=async()=>{
  const output=JSON.stringify({version:'0.3.09',matchReports:savedNativeValidation()},null,2);
  const native=globalThis.Capacitor?.Plugins?.LabReport;
  try{
    if(native)await native.save({json:output,filename:'FingerFight-report.json'});
    else await navigator.clipboard.writeText(output);
  }catch(error){matchTrace('native-report-export',error);}
};

const MATCH_DIAGNOSTICS_LIMIT=180;
const matchDiagnostics=[];
const diagnosticFields={
  component:['scenery','titles'],
  operation:['session','cancel-stale','join','ready','poll','relay','ack','signalling','connect'],
  matchmakingCode:['empty_queue','rate_limited','queue_disabled','relay_disabled','relay_budget','relay_usage_unverified','relay_credential_capacity','relay_unavailable','stale_search','backend_capacity','unavailable'],
  value:['rock','paper','scissors','none'],
  stage:['vision-loaded','tracker-ready','first-frame','first-inference','acquire','playback','track-ended','gpu-fallback','worker-fallback','tracker-load','frame-stall','inference-stall','inference','tracker-stopped'],
  code:['no-room','timeout','network','server-error','socket-error','socket-closed','webrtc','browser-incompatible','taken','wasm-abort','NotAllowedError','NotReadableError','NotFoundError','AbortError','other','none'],
  delegate:['GPU','CPU','none'],
  local:['host','srflx','prflx','relay'],remote:['host','srflx','prflx','relay'],
  mode:['direct','relay','unknown'],side:['host','guest'],
  state:['new','checking','connected','completed','disconnected','failed','closed'],
  winner:['host','guest'],reason:['closed','error','silent','timeout','disconnected','left','round-timeout'],
};
function matchTrace(event,error,details){
  const entry={at:Date.now(),kind:matchKind,side:me,round:round?.n,phase:round?.phase,event};
  for(const key of ['frameMs','inferenceMs','paintMs','status','width','height','readyState','elapsedMs','wallMs','remainingMs','introAt','startsAt','endsAt','offset','ms','damage','frames','hands','recognized','rejected','maxLatencyMs','confidence','no-hand','multiple-hands','invalid-landmarks','degenerate-hand','ambiguous-fingers','after-deadline']){
    if(Number.isFinite(details?.[key]))entry[key]=key==='confidence'?Math.round(details[key]*100)/100:Math.round(details[key]);
  }
  if(event==='camera-pipeline'&&details?.exception){
    entry.exception=details.exception;entry.operation=details.operation;entry.message=details.message;
  }
  if(typeof details?.cameraReady==='boolean')entry.cameraReady=details.cameraReady;
  if(arcadeCalls[details?.id])entry.announcement=details.id;
  if(fingerGuessCatalogue.some(entry=>entry.id===details?.animation))entry.animation=details.animation;
  for(const [key,allowed] of Object.entries(diagnosticFields)){
    if(allowed.includes(details?.[key]))entry[key]=details[key];
  }
  if(nativeValidation){
    if(event==='camera-first-usable-sample'||event==='camera-pipeline'&&['tracker-ready','first-frame','first-inference','acquire','camerax-permission'].includes(details?.stage)){
      if(nativeValidation.readiness.length<40)
        nativeValidation.readiness.push({round:entry.round,stage:details?.stage??event,ms:details?.elapsedMs});
    }
    if(event==='camera-pipeline'&&details?.exception&&nativeValidation.errors.length<20)
      nativeValidation.errors.push({stage:details.stage,operation:details.operation,message:details.message});
  }
  if(error)entry.error=['AbortError','NotAllowedError','NotFoundError','NotReadableError','TypeError','NetworkError'].includes(error.name)?error.name:'Error';
  matchDiagnostics.push(entry);
  if(matchDiagnostics.length>MATCH_DIAGNOSTICS_LIMIT)matchDiagnostics.shift();
  if(error)console.warn('[FingerFight]',entry);
}
runtimeTrace=matchTrace;
for(const id of ['copyMatchDiagnostics','copyResultsDiagnostics','copyProfileDiagnostics']){
  $(id).onclick=async()=>{
    const report=JSON.stringify({application:'0.3.09-prototype',runtime:runtimeDiagnostics(),isolate:[...perfModes],protocol:PROTOCOL,staging:STAGING,events:matchDiagnostics,startup:{moduleMs:startupModuleMs,menuMs:firstMenuReadyMs,
      firstPaintMs:performance.getEntriesByName?.('first-contentful-paint')[0]?.startTime},
      recognition:recognitionFrames,rendering:renderingTrace,audio:audioDiagnostics()},null,2);
    try{
      await navigator.clipboard.writeText(report);
      $(id).textContent='Diagnostics copied';
    }catch{
      const anchor=el('a');
      const blob=URL.createObjectURL(new Blob([report],{type:'application/json'}));
      anchor.href=blob;anchor.download='finger-fight-diagnostics.json';anchor.click();
      setTimeout(()=>URL.revokeObjectURL(blob),30000);
    }
  };
}

const usesNormalSeal=active=>!!(peerNormalCommit&&peerInputAck&&active?.synced&&!active.rps&&matchKind!=='computer');
const commitMatch=()=>matchKind==='private'?roomCodeRaw:serverMatchId||link?.roomId;
const matchesSeal=(active,m)=>active&&m.n===active.n&&m.ticket===active.ticket;
const normalDigest=(active,side,packet,nonce)=>peerCommitDigest(commitMatch(),active.ticket,active.n,side,
  active.pointer===side?'pointer':'guesser',lockedValue(packet),nonce);

function receiveNormalCommit(m){
  const active=round;
  if(!usesNormalSeal(active)||!matchesSeal(active,m)||!validCommitDigest(m.digest)||
    !Object.keys(m).every(k=>['t','n','ticket','digest'].includes(k)))return;
  const seal=active.normalSeal??={};
  if(seal.remote){
    if(seal.remote!==m.digest)matchTrace('peer-commit-conflict');
    return;
  }
  seal.remote=m.digest;
  saveSession();
  pumpNormalSeal(active);
}

function pumpNormalSeal(active){
  if(round!==active||active.inputAcknowledged||!active.lockedInput)return;
  const seal=active.normalSeal??={};
  if(!seal.local){
    if(seal.pending)return;
    seal.nonce??=roundNonce();
    seal.pending=true;
    saveSession();
    void normalDigest(active,me,active.lockedInput,seal.nonce).then(digest=>{
      delete seal.pending;
      if(round!==active)return;
      seal.local=digest;
      saveSession();
      pumpNormalSeal(active);
    }).catch(error=>{delete seal.pending;matchTrace('peer-commit-failed',error);});
    return;
  }
  send({t:'normal-commit',n:active.n,ticket:active.ticket,digest:seal.local});
  if(seal.remote){
    seal.sentOpen=true;
    send({t:'normal-open',n:active.n,ticket:active.ticket,nonce:seal.nonce,input:active.lockedInput});
  }
}

async function receiveNormalOpen(m){
  const active=round;
  const seal=active?.normalSeal;
  if(!usesNormalSeal(active)||!matchesSeal(active,m)||!seal?.local||!seal.remote||!validCommitDigest(m.nonce)||
    !Object.keys(m).every(k=>['t','n','ticket','nonce','input'].includes(k))||!m.input||!matchesSeal(active,m.input))return;
  const pointing=active.pointer!==me, input=m.input;
  if(input.t!==(pointing?'reveal':'guess'))return;
  const value=lockedValue(input);
  if(value!==null&&(!Number.isInteger(value)||value<curMin()||value>curMax()))return;
  if(seal.verifying){seal.nextOpen=m;return;}
  seal.verifying=true;
  try{
    if(await normalDigest(active,other(me),input,m.nonce)===seal.remote&&round===active)receiveRoundInput(input);
  }catch(error){matchTrace('peer-reveal-failed',error);}
  finally{
    delete seal.verifying;
    const next=seal.nextOpen;delete seal.nextOpen;
    if(next&&round===active)void receiveNormalOpen(next);
  }
}

function receiveRoundInput(m){
  if(!round||round.rps||m.n!==round.n||peerInputAck&&m.ticket!==round.ticket)return;
  const reveal=m.t==='reveal';
  if(!syntheticFields(m,['t','n','ticket','count','noHand','guess','gesture'])||m.photo!==''&&matchKind==='random')return;
  m=privatePictureFallback(m);
  if(reveal?(round.pointer!==other(me)||!validReveal(m,allowPhotos())):(round.pointer!==me||!validGuessMsg(m,allowPhotos())))return;
  const field=reveal?'reveal':'guessMsg';
  round[field]??=reveal?{count:m.count,gesture:m.gesture,noHand:m.noHand,...pictureOf(m)}:{guess:m.guess,gesture:m.gesture,...pictureOf(m)};
  matchTrace('peer-input-received');
  if(peerInputAck)saveSession();
  if(peerInputAck)send({t:'input-ack',n:round.n,ticket:round.ticket});
  if(round.phase!=='result'){
    cameraFrame('remote','sealed');
    $('opponentContext').replaceChildren(el('b','','LOCKED'));
  }
  tryResolve();
}
function resendLockedInput(active){
  if(round!==active)return;
  if(active.rps){pumpLightning(active);return;}
  if(usesNormalSeal(active)){pumpNormalSeal(active);return;}
  if(!active.lockedInput||active.inputAcknowledged)return;
  send(active.lockedInput);
}
function advanceAfterLock(active){
  if(me==='host'&&round===active&&active.resolved&&active.nextAt&&Date.now()>=active.nextAt)nextRound();
}
function watchLockedInput(active){
  later(1000,()=>{
    if(round!==active||active.inputAcknowledged)return;
    resendLockedInput(active);
    watchLockedInput(active);
  });
}
function transmitLockedInput(type,payload){
  const message={t:type,n:round.n,...(peerInputAck?{ticket:round.ticket}:{}),...payload};
  if(peerInputAck){round.lockedInput=message;saveSession();watchLockedInput(round);}
  if(usesNormalSeal(round))pumpNormalSeal(round);else send(message);
  matchTrace('local-input-locked');
}
function snapshotWithPolicy(options){
  const selected=effectiveStyle();
  const share=privacy.allowed('allowShare')&&privacy.session?.account===service.user?.id;
  const snap=cam.snap(share?{...selected,mode:'photo-puppet'}:selected,options);
  if(share&&snap?.photo)privacy.capture(round?.ticket,snap.photo);
  return snap;
}
function normalCandidate(sample,min,max){
  return sample.has&&Number.isInteger(sample.count)&&sample.count>=min&&sample.count<=10?
    Math.min(sample.count,max):null;
}

function sampleRoundTime(active,sample){
  return Number.isFinite(sample.capturedMono)&&active.acquisitionClock?
    sample.capturedMono-active.acquisitionClock.offset:sample.capturedAt??Date.now();
}

function acceptRoundInput(active,value,sample,start=active.startsAt??active.endsAt-active.seconds*1000){
  if(!Number.isFinite(active.endsAt))return active.acceptedInput;
  const accept=(at,from,to)=>{
    const prior=active.acceptedInput,next=acceptInput(prior,value,sample,at,from,to);
    if(!prior&&next)matchTrace('first-accepted-input',null,{elapsedMs:performance.now()-(active.openedAt??sample.capturedMono)});
    if(next!==prior&&sample.pairedFrame)next.pairedFrame=sample.pairedFrame;
    if(next!==prior&&!sample.asynchronous&&matchKind==='computer'&&style.mode.startsWith('photo-')&&!SIM){
      if(prior?.value===value&&Number.isFinite(prior.pictureAt)&&at-prior.pictureAt<250){
        next.localPicture=prior.localPicture;next.pictureAt=prior.pictureAt;
      }else{
        next.pictureAt=at;
        try{next.localPicture=cam.snap(style,{sample,withNumbers:!active.rps});}
        catch(error){matchTrace('local-accepted-photo',error);}
      }
    }
    return next;
  };
  if(Number.isFinite(sample.capturedMono)){
    const clock=active.acquisitionClock??={offset:performance.now()-Date.now()};
    return accept(sample.capturedMono,start+clock.offset,active.endsAt+clock.offset);
  }
  return accept(sample.capturedAt??Date.now(),start,active.endsAt);
}

function snapshotRoundInput(forceNoHand){
  const missed={count:0,noHand:true,gesture:null,view:'puppet',skin:style.skin,hands:[],lm:null,ar:1.333,photo:''};
  if(!cam)return missed;
  const accepted=round.acceptedInput;
  if(!SIM&&!accepted)return missed;
  if(SIM&&forceNoHand)return missed;
  const fallback=accepted?{...missed,count:accepted.value,noHand:false,gesture:accepted.sample.gesture||null}:missed;
  try{
    const snap=accepted?.localPicture||snapshotWithPolicy(accepted?{sample:accepted.sample,pairedFrame:accepted.pairedFrame}:undefined);
    return accepted?{...(snap||fallback),count:accepted.value,noHand:false}:snap||missed;
  }catch(error){matchTrace('snapshot-failure',error);return fallback;}
}

function watchRoundCompletion(active){
  active.inputWaitUntil??=Date.now()+(usesNormalSeal(active)?20_000:RECONNECT_GRACE_MS);
  later(Math.max(0,active.inputWaitUntil-Date.now()),()=>{
    if(round!==active||active.resolved&&(!peerInputAck||active.inputAcknowledged))return;
    if(!active.usedTransportGrace&&link?.grace&&link.reconnectUntil>Date.now()){
      active.usedTransportGrace=true;
      active.inputWaitUntil=link.reconnectUntil;
      saveSession();
      watchRoundCompletion(active);
      return;
    }
    matchTrace('round-watchdog-expired');
    if(continueAfterDrop('round-timeout'))return;
    if(peerInputAck){backToLobby('The round could not be confirmed. The match ended without another score.',matchKind==='private');return;}
    send({t:'bye'});onLinkClosed('round-timeout');
  });
}

function showRevealWait(active){
  const update=()=>{
    if(practicePaused||round!==active||active.phase!=='waiting')return;
    const seconds=Math.max(0,Math.ceil((active.inputWaitUntil-Date.now())/1000));
    const status=$('roleLabel').querySelector('small');
    if(status){
      status.classList.add('waiting-for-opponent');
      status.textContent='Waiting for opponent · '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    }
    if(seconds)later(1000,update);
  };
  later(9000,update);
}

// ---- the timer ran out
function endGuessPhase(forceNoHand=false) {
  if (practicePaused || !round || round.phase !== 'guess') return;
  const closing=round;
  if(closing.settlingInput)return;
  closing.settlingInput=true;
  if(forceNoHand)closing.endsAt=Math.min(closing.endsAt,Date.now());
  if(!closing.rps||settings.gameMode!=='rps')try{sfx.timeUp();}catch(error){matchTrace('countdown-end-audio',error);}
  const commit=async()=>{
    if(round!==closing||closing.phase!=='guess')return;
    if(practicePaused){closing.settlingInput=false;return;}
    if(!forceNoHand&&cam?.cameraX&&matchKind==='computer'&&effectiveStyle().mode.startsWith('photo-')&&closing.acceptedInput?.sample?.has){
      const chosen=closing.acceptedInput;
      // Freeze the score input at the deadline. Only the optional local photo may arrive later.
      closing.phase='camera-photo';
      try{
        chosen.pairedFrame=await Promise.race([cam.captureNativePhoto(chosen.sample),new Promise(resolve=>setTimeout(()=>resolve(null),150))]);
      }catch(error){matchTrace('camerax-photo',error);}
      if(round!==closing||closing.phase!=='camera-photo')return;
      closing.phase='guess';
    }
    if(closing.rps)lockLightning(closing);
    else commitNormalInput(forceNoHand);
  };
  if(SIM||forceNoHand)commit();
  else later(RPS_SETTLE_MS,commit);
}

function commitNormalInput(forceNoHand){
  round.phase = 'waiting';
  const active=round;
  watchRoundCompletion(active);
  let snap=snapshotRoundInput(forceNoHand||round.recoveredWithoutCamera||round.cameraUnavailable);
  recordNativeCommit(snap.noHand?null:snap.count);
  if(usesNormalSeal(round)&&!snap.noHand)snap={...snap,count:Math.min(snap.count,curMax())};
  if(!snap.noHand&&snap.count<curMin())snap={...snap,noHand:true,count:0};         // both phones snap at 0, in the style I chose (puppet/skeleton only in random matches)
  try{if(round.synced&&!document.hidden&&!forceNoHand&&!round.cameraRecovering){
    if(!SIM){
      parkMatchCamera();
    }
  }else releaseCamera();
  }catch(error){matchTrace('camera-cleanup-failure',error);cam?.stopCamera?.();}
  if(round.synced)console.info('[FingerFight] input window closed',{round:round.n,scheduledMs:round.seconds*1000,elapsedMs:Math.round(performance.now()-round.openedAt),interrupted:forceNoHand});
  setMatchPhase('locked');
  $('timerWrap').classList.remove('urgent');
  $('timerNum').textContent='0';
  $('timerBar').firstElementChild.style.transform='scaleX(0)';
  $('roleLabel').replaceChildren(el('strong','revealed-count',snap.noHand?'–':String(Math.min(snap.count,curMax()))),el('small','',snap.noHand?'NO INPUT':'LOCKED'));
  cameraFrame('local',snap.noHand?'missed':'locked');
  if(!snap.noHand)try{sfx.tone(560,.13,'triangle',.12,810);}catch(error){matchTrace('input-lock-sound',error);}
  if (round.pointer === me) {
    round.reveal = { count: snap.count, gesture: snap.gesture, noHand: snap.noHand, ...pictureOf(snap) };
    transmitLockedInput('reveal',round.reveal);
  } else {
    // the guess is the number of fingers you held up (a closed fist is 0); no hand at all = no guess
    round.guessMsg = { guess: snap.noHand ? null : snap.count, gesture: snap.gesture, ...pictureOf(snap) };
    transmitLockedInput('guess',round.guessMsg);
  }
  if(round===active&&!active.resolved){
    try{
      const lockedPicture=el('div','reveal');
      lockedPicture.append(snap.noHand?el('span','thinking','No hand detected'):
        hideGesturePicture(snap)?el('span','thinking','Gesture hidden'):buildPicture(snap,true));
      contentEl(me).replaceChildren(lockedPicture);
      showLockedInput(snap.noHand?null:Math.min(snap.count,curMax()));
    }catch(error){matchTrace('locked-picture-failure',error);}
  }
  matchTrace(snap.photo?'input-photo-captured':snap.noHand?'input-no-hand':'input-puppet-available',null,{skin:snap.skin,view:snap.view});
  if(matchKind==='computer'){const reply=computer?.message();if(reply)onMessage(reply);}
  if(round===active)showRevealWait(active);
  tryResolve();
}

/** A finished match, counted once: a win or a loss for me. */
function endOfMatch(won) {
  if (!game || game.statsDone) return;
  game.statsDone = true;
  try{if(!labGameplay)matchStats().recordMatch(won,game.termination||'knockout');}
  catch(error){matchTrace('result-stats-write',error);}
  if(round?.synced)saveSession();
  matchTrace('match-ended-'+(game.termination||'knockout'),null,{winner:game.winner});
  if((lightningScored||settings.gameMode==='rps')&&serverMatchId){
    const status=$('matchRecordStatus');status.hidden=false;status.textContent='Lightning Round result saved on this device.';
  }
  if(settings.gameMode!=='rps'&&!lightningScored&&game.termination!=='disconnect'&&matchKind!=='computer'&&serverMatchId&&game.over&&game.winner){
    const id=serverMatchId,currentGame=game,st=$('matchRecordStatus');st.hidden=false;st.textContent='Saving match result…';
    matchTrace('result-submit');
    void submitMatchResult(service,id,settings,scoreRounds,{skipIdle:keepIdleGrace(),idleFive:peerIdleFive}).then(async result=>{
      if(game!==currentGame||serverMatchId!==id)return;
      matchTrace(result?.confirmed?'result-confirmed':'result-awaiting-confirmation');
      st.textContent=result?.confirmed?'Result saved':'Waiting for opponent confirmation';
      if(!result?.confirmed){await sleep(1800);const saved=await service.request('/matches/'+id);if(game===currentGame&&serverMatchId===id&&saved.match?.state==='done')st.textContent='Result saved';}
    }).catch(error=>{if(game===currentGame&&serverMatchId===id){matchTrace('result-save-failed',error);st.textContent='This result could not be saved online';}});
  }

}

/** The finger limit for the round on screen (the host's setting, lower later in the match when "fewer fingers" is on). */
const curMax = () => effectiveMax(settings, round?.n || 1);
const curMin = () => effectiveMin(settings, round?.n || 1);

const liveIdleLimit=()=>matchKind==='computer'||peerIdleFive?IDLE_ROUNDS:LEGACY_IDLE_ROUNDS;
const keepIdleGrace=()=>skipPrivateIdle&&(!peerInputAck||settings.continueByTurn===true);

function tryResolve() {
  if (!round || round.resolved || !round.reveal || !round.guessMsg) return;
  round.resolved = true;
  round.phase = 'result';
  const origin=$('matchStage').dataset.approvedAnimation==='paired-combat'?
    ['bottomFighter','topFighter'].map(id=>$(id).querySelector('.torso').getBoundingClientRect()):undefined;
  setMatchPhase('result');
  const { pointer } = round;
  // Cap the numbers for scoring while keeping the captured pose and its gesture.
  const max = curMax();
  let reveal = round.reveal.count > max ? { ...round.reveal, count: max } : round.reveal;
  let guessMsg = round.guessMsg.guess !== null && round.guessMsg.guess > max ? { ...round.guessMsg, guess: max } : round.guessMsg;
  if(reveal.count<curMin())reveal={...reveal,noHand:true};
  if(guessMsg.guess!==null&&guessMsg.guess<curMin())guessMsg={...guessMsg,guess:null};
  const result = resolveRound({ pointer, count: reveal.count, guess: guessMsg.guess, noHand: reveal.noHand });
  try{if(!labGameplay&&pointer===me){if(!reveal.noHand)matchStats().recordShown(reveal.count);}
  else if(!labGameplay&&guessMsg.guess!==null)matchStats().recordGuess(guessMsg.guess);}catch(error){matchTrace('stats-write-failure',error);}
  fightLog.push({ n: round.n, ticket:round.ticket, pointer, reveal, guessMsg, reason: result.reason });
  void privacy.reveal(round.ticket);
  scoreRounds[round.n-1]=[reveal.noHand?null:reveal.count,guessMsg.guess];
  const before = { ...game.health };
  game = applyResult(game, result);
  if(game.over)matchTrace('winning-input-resolved-and-health-deducted');
  // anti-grief: both phones see the same two messages, so both reach the same verdict
  const away = { host: false, guest: false };
  away[pointer] = !!reveal.noHand;
  away[other(pointer)] = guessMsg.guess === null;
  const verdict = trackIdle(idle, away, liveIdleLimit());
  idle = verdict.idle;
  if (verdict.forfeit && !game.over && !keepIdleGrace()) game = { ...game, over: true, winner: other(verdict.forfeit), forfeit: verdict.forfeit, termination: 'inactivity' };
  if(verdict.warn.includes(me))round.idleWarning=true;
  matchTrace('round-resolved');
  if(peerInputAck)saveSession();
  playResult(result, before, origin);
  try{showReveal(pointer, reveal, guessMsg);}catch(error){matchTrace('reveal-render-failure',error);}
}

/**
 * The picture of a hand for the reveal. Real photos are shown in private matches or local computer practice (and only if I allow it);
 * everything else, and every fallback, is DRAWN here from the finger data, so a stranger can't push an image at me.
 */
function buildPicture(msg, own = false, withNumbers=true,ticket=round?.ticket) {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 180;
  const count=msg.guess??msg.count;
  const pose=!msg.lm?.length&&!msg.hands?.length&&Number.isInteger(count)?{...msg,hands:statesFromCount(count)}:msg;
  try { drawFromMessage(c.getContext('2d'),240,180,pose,withNumbers,{arena:settings.background,noBg:pose.skin==='ghost'}); }
  catch(error){matchTrace('puppet-fallback-render-failure',error);return el('span','thinking','Hand preview unavailable');}
  const local=allowPhotos()&&!isSafeView(msg.view)&&validPhoto(msg.photo)?msg.photo:null;
  if(!local&&(matchKind!=='private'||!ticket))return c;
  const picture=el('div','round-picture');
  picture.append(c);
  let current=null,img=null;
  const refresh=()=>{
    const next=local||(privacy.session?.account===service.user?.id?privacy.photo(ticket,own):null);
    if(next===current)return;
    current=next;
    img?.removeAttribute?.('src');
    picture.replaceChildren(c);
    if(!next)return;
    const frame=img=el('img');
    frame.alt='Captured hand';
    frame.hidden=true;
    frame.onload=()=>{if(current===next&&img===frame){frame.hidden=false;picture.replaceChildren(frame);}};
    frame.onerror=()=>matchTrace('history-photo-decode-failure');
    picture.append(frame);
    frame.src=next;
  };
  if(!local)photoViews.add({node:picture,refresh});
  refresh();
  return picture;
}

// The same filter applies to both players in the reveal and the results history.
const hideGesturePicture = msg => hideRude && looksRude(msg);

function setCombatRoles(pointer){
  for(const side of ['host','guest']){
    const defending=side===pointer;
    const badge=$(side===me?'botCombatRole':'topCombatRole');
    badge.hidden=!pointer&&settings.gameMode==='rps';
    badge.dataset.role=pointer?(defending?'defend':'attack'):'lightning';
    const icon=pointer?(defending?'M12 2 21 6v6c0 5-5 9-9 10-4-1-9-5-9-10V6z':'M20 3v6L9 20l-4-4L16 5zm-9 14 3 3-2 2-3-3-4 4-2-2 4-4-3-3 2-2 3 3z'):'M13 1 4 13h7l-1 10 10-14h-7z';
    badge.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>';
    badge.append(el('span','',pointer?(defending?'DEFENDING':'ATTACKING'):'LIGHTNING'));
    const actor=fighterEl(side).parentElement;
    if(actor)actor.dataset.combatRole=badge.dataset.role;
  }
}
function matchContext(side){
  return side===me?$('roleLabel'):$('opponentContext');
}

function showReveal(pointer, reveal, guessMsg) {
  for(const side of ['host','guest']){
    const showing=side===pointer,msg=showing?reveal:guessMsg;
    const missing=showing?reveal.noHand:guessMsg.guess===null;
    const card=el('div','reveal');
    if(!missing&&!hideGesturePicture(msg))card.append(buildPicture(msg,side===me));
    else card.append(el('span','thinking',missing?'No hand':'Gesture hidden'));
    contentEl(side).replaceChildren(card);
    const context=matchContext(side);
    context.replaceChildren(el('strong','revealed-count',missing?'–':String(showing?reveal.count:guessMsg.guess)),
      el('small','',missing?'NO INPUT':showing?'CHOSEN':'GUESSED'));
    if(RUDE_GESTURES.includes(msg.gesture)&&!hideRude)context.append(el('span','',GESTURE_NAMES[msg.gesture]));

  }
}

function showOutcomeFeedback(pointer,hit){
  $(pointer===me?'botCombatRole':'topCombatRole').textContent=hit?'TOOK HIT':'BLOCKED';
  $(pointer===me?'topCombatRole':'botCombatRole').textContent=hit?'LANDED HIT':'GUESS MISSED';
  matchContext(other(pointer)).append(el('small',hit?'outcome-good':'outcome-miss',hit?'ATTACK':'GUESS MISSED'));
  matchContext(pointer).append(el('small',hit?'outcome-miss':'outcome-good',hit?'HIT':'BLOCKED'));
}

// ---------------------------------------------------------------------------------------------
// Fight animation
// ---------------------------------------------------------------------------------------------
function centerOf(side) {
  const r = fighterEl(side).getBoundingClientRect();
  const g = $('matchStage').getBoundingClientRect();
  return { x: r.left + r.width / 2 - g.left, y: r.top + r.height / 2 - g.top };
}

function burstAt(side,options){
  const p=centerOf(side),arena=$('matchStage').getBoundingClientRect();
  fx.burst(p.x+arena.left,p.y+arena.top,options);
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

function playResult(result, before, origin) {
  reactToCpuOutcome(result);
  if(game?.over&&result.target)matchTrace('decisive-attack-started');
  if (!result.target) {
    finishRound(round.synced?2100:2800);
    streak = { side: null, n: 0 };
    // a wrong guess is a BLOCK (the pointer defended); no hand / no guess is a plain miss
    if(result.reason==='miss'){
      if(playGuessPresentation(result,before,origin))return;
      const defender=round.pointer;
      later(500,()=>{fighterEl(other(defender)).classList.add('punch');sfx.whoosh();});
      later(735,()=>{
        fighterEl(defender).classList.add('block');sfx.block();
        later(200,()=>sfx.confirm(false));
        burstAt(defender,{color:'#93c5fd',power:.38});
        showOutcomeFeedback(defender,false);
        showCombatCue('blocked','BLOCKED',1280);
      });
    }else{
      sfx.miss();
      later(500,()=>{
        const local=me===(result.reason==='nohand'?round.pointer:other(round.pointer));
        const warning=round.idleWarning?(keepIdleGrace()?'Show your hand next round.':'Show your hand next round to stay in the match.'):
          result.reason==='nohand'?(local?'Your hand was out of view':'Opponent’s hand was out of view'):
          local?'Your guess wasn’t recorded':'Opponent’s guess wasn’t recorded';
        showHandWarning(warning);
      });
    }
    return;
  }
  finishRound(round.synced?2450:2600 + (HIT_MS - 1300));
  if(playGuessPresentation(result,before,origin))return;
  const target = result.target, attacker = other(target);
  later(500, () => { fighterEl(attacker).classList.add('punch'); sfx.whoosh(); });
  later(735, () => {
    fighterEl(target).classList.add('hit');
    showFingerHit(result,before,true);
  });
  later(1700, () => { for (const s of ['host', 'guest']) fighterEl(s).classList.remove('punch', 'hit', 'taunt', 'crit-fx'); });
}

function showFingerHit(result,before,legacyEffects,title){
  const target=result.target,attacker=other(target);
  streak = streak.side === attacker ? { side: attacker, n: streak.n + 1 } : { side: attacker, n: 1 };
  const lethal = game.health[target] === 0;
  const strength = lethal ? 2 : 1 + Math.min(0.6, (streak.n - 1) * 0.25);
  if(legacyEffects){
    spark(target, lethal, result.damage);
    burstAt(target,{color:lethal?'#f43f5e':'#fde047',power:strength*.6});
    sfx.hit(strength,lethal?'slam':'punch');
    if(!lethal)later(180,()=>sfx.confirm(true));
  }
  fx.shake(strength*.48);fx.flash(strength*.4);
  renderHp(target, before[target]);
  if (navigator.vibrate) navigator.vibrate(lethal ? [60, 40, 90] : 50);
  if (streak.n >= 2)fx.combo(streak.n, centerOf(attacker).x, centerOf(attacker).y);
  showOutcomeFeedback(round.pointer,true);
  if(title||arcadeEnabled())showCombatCue(title??'hit','HIT',HIT_MS,'good');
  else showBanner(lethal?'FINISHING BLOW':'HIT', '', HIT_MS, 'good','perfect');
  cameraFrame(attacker===me?'local':'remote','winner');
}

function finishRound(ms) {
  later(Math.max(0, ms - 500), () => sfx.roundEnd());
  if (game.over) { round.nextAt=Date.now()+ms;later(ms, afterWinningHit); return; }
  const pause=round.synced?ms:ms+1500;
  round.nextAt=Date.now()+pause;
  later(pause,()=>{if(me==='host')nextRound();else send({t:'advance',n:game.round+1});});
}

const resultCast=Object.fromEntries(['local','remote'].map(key=>[key,{
  anchor:$(key+'ResultEmote'),art:$(key+'ResultArt'),
}]));
const collageScroller=$('collage');
const resultsReplay=new ResultsReplay(collageScroller,$('replayProgress'),()=>fx.reducedMotion()||appInBackground());

function playFighterOutcome(rig,mood,move){
  rig.classList.remove('outcome-motion');
  delete rig.dataset.quickReaction;
  delete rig.dataset.victory;
  delete rig.dataset.defeat;
  delete rig.dataset.fighterMood;
  if(!mood)return;
  rig.dataset.fighterMood=mood;
  if(mood==='victory')rig.dataset.victory=move||'champion';
  else rig.dataset.defeat=move==='stomp'?'stomp':'slump';
  void rig.offsetWidth;
  rig.classList.add('outcome-motion');
}

function resultFighter(side){
  const local=side===me;
  const {anchor,art}=resultCast[local?'local':'remote'];
  const look=local?fighterLook:opponentFighter;
  const mood=game?.winner?(side===game.winner?'victory':'defeat'):null;
  const label=el('div','cg-name');
  label.append(anchor,el('span','',names[side]+(local?' (you)':'')));
  playFighterOutcome(art,null);
  art.innerHTML=fighterSVG(side,look,{effects:false,grounded:true,mood});
  return {label,art,mood,move:mood==='victory'?look.victory:game?.round%3===0?'stomp':'slump'};
}

/** The final screen: every round as a column, player 1's hand above and player 2's below. A correct guess is tinted green. */
function renderCollage() {
  const box = $('collage');
  const previous=box.scrollLeft;
  const outfit=el('span','result-custom-thumb');outfit.innerHTML=fighterSVG('host',fighterLook,{effects:false});
  const hand=el('canvas','result-custom-thumb');hand.width=48;hand.height=40;
  const load=handPreviewLoadout(), rec=resolveLoadout(load.base,load.stack,load.baseColor);
  try{drawViewPreview(hand.getContext('2d'),48,40,'puppet',rec.skin,rec);}catch{}
  $('overFighter').replaceChildren(outfit,el('span','','Customise fighter'));
  $('overCustomise').replaceChildren(hand,el('span','','Customise puppet'));
  box.hidden=false;
  const grid = el('div', 'cg');
  grid.dataset.frameTheme=arenaFrameTheme(settings.background);
  const lab = el('div', 'cg-lab');
  const fighters=['host','guest'].map(resultFighter);
  lab.append(el('div','cg-n'),...fighters.map(fighter=>fighter.label));
  grid.append(lab);
  const tile = (msg, isPointer, h) => {
    const none = isPointer ? msg.noHand : msg.guess === null;
    const correct = !isPointer && h.reason === 'correct';
    const t = el('div', 'cg-tile' + (correct ? ' ok' : ''));
    if (none) t.append(el('div', 'cg-none', 'No hand'));
    else if (hideGesturePicture(msg)) t.append(el('div', 'cg-none', 'Gesture hidden'));
    else t.append(buildPicture(msg, (isPointer?h.pointer:other(h.pointer))===me,true,h.ticket));
    const value = isPointer ? (msg.noHand ? '?' : msg.count) : (msg.guess === null ? '–' : msg.guess);
    t.append(el('div', 'cg-cap', (isPointer ? 'showed ' : 'guessed ') + value));
    if (correct) t.append(el('div', 'cg-ok', 'GUESSED IT!'));
    return t;
  };
  const cards=[];
  for (const [i,h] of fightLog.entries()) {
    const decisive=i===fightLog.length-1&&game?.winner&&!game.forfeit&&
      (!game.termination||game.termination==='knockout')&&game.health[other(game.winner)]===0;
    const roundLabel=h.lightning&&settings.gameMode!=='rps'?'Lightning Round':'Round '+h.n;
    let col;
    try{col=h.lightning?lightningHistory(h):el('div','cg-col');}
    catch(error){matchTrace('results-lightning-picture',error);col=el('div','cg-col rps-history');col.append(el('div','cg-n',roundLabel.toUpperCase()),el('div','cg-none','Preview unavailable'));}
    col.dataset.roundLabel=roundLabel;
    cards.push(col);
    if(decisive){
      col.classList.add('decisive');
      if(h.lightning)col.firstElementChild.textContent=settings.gameMode==='rps'?'ROUND '+h.n+' · FINISHING BLOW':'LIGHTNING · FINISHING BLOW';
    }
    if(h.lightning){if(decisive&&game.finalMove)col.append(el('div','cg-cap','FINAL STRIKE — '+game.finalMove.toUpperCase()));grid.append(col);continue;}
    col.append(el('div','cg-n',decisive?'FINISHING BLOW · '+roundLabel:roundLabel));
    const hostPoints = h.pointer === 'host';
    col.append(tile(hostPoints ? h.reveal : h.guessMsg, hostPoints, h), tile(hostPoints ? h.guessMsg : h.reveal, !hostPoints, h));
    if(h.presentation?.name)col.append(el('div','cg-cap',h.presentation.name));
    if(decisive&&game.finalMove)col.append(el('div','cg-cap','FINAL STRIKE — '+game.finalMove.toUpperCase()));
    grid.append(col);
  }
  if(!cards.length)grid.append(el('div','cg-empty','No completed rounds'));
  box.replaceChildren(grid);
  for(const {art,mood,move} of fighters)playFighterOutcome(art,mood,move);
  box.scrollLeft=previous||0;
  resultsReplay.load(cards);
}



function clearFinalCombo(){
  const active=finalCombo;finalCombo=null;pendingComboStart=null;
  delete $('game').dataset.finalStrike;
  if(!active)return;
  clearInterval(active.tick);
  clearTimeout(active.limit);clearTimeout(active.prepTimer);
  active.cleanup?.();
  active.box.remove();
}

function endFinalCombo(){
  matchTrace('final-strike-ended');
  clearFinalCombo();
  if(game?.over&&inGame)knockout();
}

function comboPacket(action,extra={}){
  if(matchKind!=='computer')send({t:'final-combo',action,ticket:round?.ticket,...extra});
}

function drawCombo(active){
  active.progress.value=active.state.step;
  active.poses.forEach((node,i)=>{
    node.classList.toggle('complete',i<active.state.step);
    node.classList.toggle('current',i===active.state.step);
    node.classList.toggle('concealed',i>active.state.step);
  });
}

function showTerminalCombat(view){
  $('game').dataset.terminalView=view;
  for(const side of ['host','guest']){
    contentEl(side).replaceChildren();
    delete contentEl(side).dataset.frameState;
  }
  for(const id of ['roleLabel','opponentContext','handWarning'])$(id).replaceChildren();
  $('cameraPrepLine').hidden=true;
  $('roleDemo').hidden=true;
}

function finishComboMove(move,animationId){
  const active=finalCombo;
  if(!active||active.finishing||!FINISHERS.includes(move))return;
  active.finishing=true;
  clearInterval(active.tick);clearTimeout(active.limit);
  releaseCamera();
  showTerminalCombat('cinematic');
  active.box.remove();
  const finisher=useCombatAnimations()?approvedCombatAnimation(animationId,'final-strike'):null;
  active.animationId=finisher?.id??null;
  const duration=finisher?.duration??FINISH_MS;
  game.finalPresentation={selectedId:finisher?.id??null,id:finisher?.id??null};
  game.finalMove=finisher?.name??move;matchTrace('final-strike-finisher-started');
  if(!playArcade('finalstrike',Math.min(1630,duration),{label:game.finalMove.toUpperCase(),lines:[game.finalMove.toUpperCase()]}))
    showBanner('FINAL STRIKE SUCCESS',game.finalMove,duration,'lightning-move');
  active.limit=setTimeout(endFinalCombo,duration+500);
  const complete=()=>{
    if(finalCombo!==active)return;
    matchTrace('final-strike-finisher-completed');endFinalCombo();
  };
  if(finisher){
    try{
      const controller=startMountedCombat(finisher,game.winner,{seed:combatSeed(round?.ticket||'',finisher.id),
        onComplete:event=>{if(event.status==='completed')complete();}});
      active.cleanup=()=>controller.cancel();
      return;
    }catch(error){
      game.finalPresentation.id=null;
      game.finalMove=move;
      if(!playArcade('finalstrike',Math.min(1630,FINISH_MS),{label:move.toUpperCase(),lines:[move.toUpperCase()]}))
        showBanner('FINAL STRIKE SUCCESS',move,FINISH_MS,'lightning-move');
      matchTrace('approved-finisher-presentation',error);
    }
  }
  try{
    active.cleanup=animateFinisher($('matchStage'),fighterEl(other(game.winner)),move,{
      reduced:fx.reducedMotion(),impact:(pitch,heavy)=>playFinisherBeat(pitch,heavy),complete});
  }catch(error){matchTrace('final-combo-effect',error);}
}

function playFinisherBeat(pitch,heavy){
  try{
    sfx.tone(pitch,heavy?.33:.14,heavy?'sawtooth':'triangle',.21,Math.max(28,pitch*.48));
    sfx.noise(heavy?.24:.08,heavy?.19:.09,Math.max(250,pitch*4),1.2);
    if(heavy&&!fx.reducedMotion())fx.shake(.65);
  }catch(error){matchTrace('finisher-audio',error);}
}

function openFinalCombo(values, spectator, rehearsal=null){
  const now=rehearsal||(()=>performance.now());
  const box=el('div','final-combo-box');
  const poses=el('div','combo-poses');
  const timer=el('span','','GET READY');
  const progress=el('progress');progress.max=3;progress.setAttribute('aria-label','Final Strike progress');
  const tiles=values.map(value=>{
    const tile=el('span',''),canvas=el('canvas');
    canvas.width=70;canvas.height=54;
    try{drawFromMessage(canvas.getContext('2d'),70,54,(typeof value==='string'?lightningPuppet(value,'cartoon'):{view:'puppet',skin:'cartoon',hands:statesFromCount(value),count:value}),false,{noBg:true});}catch{}
    tile.append(canvas,el('b','',String(value).toUpperCase()),el('i','','?'));poses.append(tile);return tile;
  });
  box.append(el('strong','','FINAL STRIKE!'),el('span','',spectator&&!rehearsal?'Opponent is preparing Final Strike':'Match the next hand pose'),poses,timer,progress);
  if(!spectator){
    const skip=el('button','btn tiny ghost','Skip');skip.onclick=()=>{comboPacket('end');endFinalCombo();};box.append(skip);
  }
  $('game').dataset.finalStrike='true';
  $('banner').replaceChildren();
  $('game').append(box);
  const active={box,poses:tiles,progress,state:{values,step:0,last:-Infinity,start:Infinity,end:Infinity},spectator};
  finalCombo=active;active.start=start;
  drawCombo(active);
  function start(firstAt=now()){
    if(finalCombo!==active||Number.isFinite(active.state.start))return;
    clearTimeout(active.limit);
    matchTrace('final-strike-started');
    active.state.start=firstAt;active.state.end=active.state.start+FINAL_COMBO_MS;
    active.tick=setInterval(()=>{
      timer.textContent=Math.max(0,(active.state.end-now())/1000).toFixed(1)+'s';
    },75);
    active.limit=setTimeout(()=>{if(!spectator)comboPacket('end');endFinalCombo();},FINAL_COMBO_MS+(spectator?650:80));
  }
  const arcadeIntro=arcadeEnabled();
  if(arcadeIntro)showCombatCue('finalstrike','FINAL STRIKE',FINAL_STRIKE_INTRO_MS,'strike-intro');
  if(spectator&&!rehearsal){active.limit=setTimeout(endFinalCombo,7000);return;}
  comboPacket('prepare',{values});
  matchTrace('final-strike-preparation');
  if(!arcadeIntro){
    showBanner('MATCH WON','',520,'crit');
    active.prepTimer=setTimeout(()=>{
      if(finalCombo!==active)return;
      showBanner('FINAL STRIKE','GET READY',1150,'strike-intro','final-strike');
      playFinisherBeat(440,true);
    },520);
  }
  if(rehearsal)return;
  const readyAt=performance.now()+(arcadeIntro?FINAL_STRIKE_INTRO_MS:1750);
  active.limit=setTimeout(()=>{comboPacket('end');endFinalCombo();},4000);
  if(SIM){endFinalCombo();return;}
  const target=cam;
  if(!target||appInBackground()){comboPacket('end');endFinalCombo();return;}
  const accept=sample=>{
    if(finalCombo!==active||active.finishing)return;
    $('camCaption').textContent='';
    if(!Number.isFinite(active.state.start)){
      if(!Number.isFinite(sample.capturedMono)||sample.capturedMono<readyAt){recordRecognition(sample,null,'preparation',null,null,readyAt,'final-strike',0,null);return;}
      start(sample.capturedMono);comboPacket('start',{values});
    }
    const reading=settings.gameMode==='rps'?readRps(sample,target.aspect??(target.video?.videoWidth/target.video?.videoHeight||1)):null;
    const count=reading?reading.value:sample.has&&sample.count<=5?normalCandidate(sample,1,5):null;
    showCameraObservation(count==null?(sample.has?'Gesture unclear':'Show your hand'):String(count).toUpperCase(),count==null?'':'Detected',count==null?'status':reading?'gesture':'count');
    const step=active.state.step;
    const reason=comboObservationReason(active.state,count,sample.capturedMono);
    const next=stableComboFrame(active.state,count,sample.capturedMono);
    recordRecognition(sample,reading,next.step>step?'confirmed':reason,next.step>step?count:active.state.values[step-1],next.last,active.state.end,'final-strike',step,count,active.state.values[step]);
    active.state=next;
    if(next.step===step)return;
    drawCombo(active);
    try{sfx.tone(450+next.step*160,.12,'triangle',.17);}catch{}
    comboPacket('step',{step:next.step});
    if(next.step===3)playCompletedFinalCombo();
  };
  void (async()=>{
    try{
      await target.load();
      if(finalCombo!==active)return;
      const error=target.cameraOn?null:await target.startCamera();
      if(finalCombo!==active)return;
      if(error)throw Error(error);
      contentEl(me).replaceChildren($('camBox'));
      $('camBox').hidden=false;
      $('camCaption').textContent='Camera starting…';
      $('cameraRetry').hidden=true;
      target.setMatchPreview?.(true);applyOverlay();
      target.onFailure=target.onLost=()=>{if(finalCombo===active){comboPacket('end');endFinalCombo();}};
      target.onFrame=accept;target.run();
    }catch(error){
      if(finalCombo===active){matchTrace('final-combo-camera',error);comboPacket('end');endFinalCombo();}
    }
  })();
}

function playCompletedFinalCombo(){
  const move=chooseFinisher(previousFinisher);previousFinisher=move;
  const finisher=useCombatAnimations()?chooseCombatFinisher():null;
  comboPacket('finish',{move,...(finisher?{animationId:finisher.id}:{})});
  finishComboMove(move,finisher?.id);
}

function receiveFinalCombo(message){
  if(!inGame||!game?.over||game.winner===me||!peerFinalCombo||settings.finalCombo===false||
      typeof round?.ticket!=='string'||message.ticket!==round.ticket||game.finalComboDone&& !finalCombo)return;
  if(['prepare','start'].includes(message.action)&&validCombo(message.values,settings.gameMode)){
    if(finalCombo?.state){if(message.action==='start')finalCombo.start();return;}
    if(!game.finalComboDone){pendingComboStart={values:message.values,started:message.action==='start'||pendingComboStart?.started};return;}
    clearFinalCombo();openFinalCombo(message.values,true);if(message.action==='start')finalCombo?.start();return;
  }
  const active=finalCombo;
  if(!active)return;
  if(message.action==='end'&&!active.finishing){endFinalCombo();return;}
  if(!active.spectator||!active.state)return;
  if(message.action==='step'&&Number.isInteger(message.step)&&message.step>active.state.step&&message.step<=3){
    active.state.step=message.step;drawCombo(active);
  }
  if(message.action==='finish'&&active.state.step===3)finishComboMove(message.move,message.animationId);
}

function afterWinningHit(){
  if(!inGame||!game?.over||game.finalComboDone)return;
  preloadArcade(['finalstrike','ko',game.winner===me?'win':'lose']);
  clearCpuReaction();
  game.finalComboDone=true;
  matchTrace('decisive-attack-completed');
  endOfMatch(game.winner===me);
  signatureCleanup?.();signatureCleanup=null;
  if(settings.finalCombo===false||SIM||matchKind==='computer'&&game.winner!==me||game.forfeit||game.termination||appInBackground()||
      matchKind!=='computer'&&(!peerFinalCombo||settings.gameMode==='rps'&&!peerRpsStrike||!link?.open||!round?.ticket)){knockout();return;}
  clearLightningUi();
  showTerminalCombat('challenge');
  for(const side of ['host','guest'])fighterEl(side).className='fighter idle';
  if(game.winner===me)openFinalCombo(comboSequence(Math.random,settings.gameMode),false);
  else if(pendingComboStart){const {values,started}=pendingComboStart;pendingComboStart=null;openFinalCombo(values,true);if(started)finalCombo.start();}
  else{
    const box=el('div','final-combo-box','Opponent is preparing a Final Strike…');
    $('game').append(box);finalCombo={box,limit:setTimeout(endFinalCombo,4850)};
  }
}

function knockout() {
  clearCpuReaction();
  matchTrace('knockout-presentation-started');
  clearFinalCombo();
  signatureCleanup?.();signatureCleanup=null;
  clearLightningUi();
  releaseCamera();
  showTerminalCombat('cinematic');
  const loser = other(game.winner), winner = game.winner;
  const arcadeTerminal=arcadeEnabled()&&!game.forfeit;
  const terminalMs=arcadeTerminal?KNOCKOUT_TITLE_MS+OUTCOME_TITLE_MS:2450;
  endOfMatch(winner === me);
  try{
    for(const side of [winner,loser]){
      const won=side===winner,rig=fighterEl(side),look=side===me?fighterLook:opponentFighter;
      rig.className='fighter finale';
      rig.innerHTML=fighterSVG(side,look,{effects:false,grounded:true,mood:won?'victory':'defeat'});
      playFighterOutcome(rig,won?'victory':'defeat',won?look.victory:game.round%3===0?'stomp':'slump');
    }
    if(arcadeTerminal){
      showCombatCue('ko','K.O.',KNOCKOUT_TITLE_MS,'crit knockout');
      later(KNOCKOUT_TITLE_MS,()=>showCombatCue(winner===me?'win':'lose',winner===me?'YOU WIN!':'YOU LOSE!',OUTCOME_TITLE_MS,'crit knockout'));
    }else showBanner(game.forfeit?'FORFEIT':winner===me?'VICTORY':'DEFEAT','',2450,'crit knockout',game.forfeit?undefined:'knockout');
    if((winner===me?fighterLook:opponentFighter).victory==='celebration')fx.confetti();
    if(!game.forfeit){if(!arcadeTerminal)sfx.ko();burstAt(loser,{color:'#f43f5e',power:1.15});fx.shake(1.4);fx.flash(.8);}
  }catch(error){matchTrace('finish-presentation',error);}
  later(terminalMs, () => {
    matchTrace('knockout-presentation-completed');
    inGame = false;
    const won = winner === me;
    const archivedNative=archiveNativeValidation();
    $('copyNativeValidation').hidden=!savedNativeValidation().length;
    $('nativeValidationLabels').hidden=!archivedNative;
    $('nativeGesturesChecked').value=$('nativeGesturesCorrect').value='';
    $('overTitle').textContent = won ? 'YOU WIN!' : 'YOU LOSE';
    const hits=(side)=>settings.hits-game.health[other(side)];
    $('overText').textContent = game.forfeit
      ? names[game.forfeit]+' showed no hand for '+liveIdleLimit()+' rounds in a row, so '+names[winner]+' wins by forfeit.'
      : names[winner]+' wins '+hits(winner)+' '+(hits(winner)===1?'hit':'hits')+' to '+hits(loser)+'.';
    clearSession();
    if (matchKind === 'random') {                      // scored results keep the channel for reactions; forfeits release the seat
      if(game.forfeit||game.termination==='disconnect'){
        try{link?.close();}catch(error){matchTrace('results-link-close',error);}
        link=null;
      }
      $('againBtn').hidden = true; $('settingsBtn').hidden = true;
      $('overMsg').textContent = 'Random matches end here. Find another opponent from the menu.';
    } else {
      $('againBtn').hidden = false; $('settingsBtn').hidden = false;
      $('settingsBtn').disabled = me === 'guest' && opponentGone;
      $('againBtn').disabled = me !== 'host';
      $('againBtn').textContent = me === 'host' ? (opponentGone ? 'Open the room again' : 'Play again') : 'Waiting for host…';
      $('overMsg').textContent = opponentGone ? 'Your opponent has left.' : '';
    }
    if(game.finalMove)$('overText').textContent+=' FINAL STRIKE — '+game.finalMove.toUpperCase();
    try{renderCollage();}catch(error){matchTrace('results-render-failure',error);$('collage').hidden=true;}
    $('overReport').hidden=!reportAvailable();
    show('over');matchTrace('results-displayed');
    if(!arcadeTerminal)void announcer.play(won?'victory':'defeat');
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
  clearCpuReaction();
  clearFinalCombo();
  signatureCleanup?.();signatureCleanup=null;
  closePlayerReport();
  practicePaused=false;sfx.setPracticePaused(false);$('game').classList.remove('practice-paused');
  privacy.close();photoViews.clear();
  quickEmotes.reset();
  clearLightningUi();
  opponentFighter={};pendingFighter={};skipPrivateIdle=false;peerCameraClock=false;peerInputAck=false;peerIdleFive=false;peerLightning=false;peerStandaloneRps=false;peerRpsPacing=false;peerCombatAnimations=false;peerExpandedLightning=false;peerFinalCombo=false;peerRpsStrike=false;peerNormalCommit=false;peerPairedCombat=false;peerPairedVariety=false;peerArcadeIntro=false;peerArcadeRecovery=false;peerIntroSpacing=false;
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
  computer?.clear();computer=null;editingMatch=false;
  $('overStyleSlot').hidden=true;
  privateDraft=false;turnBasedDraft=false;createModeRequest++;
  $('createPrivateStatus').textContent='';
  matchKind = null; roomCodeRaw = ''; pendingGuest = null; autoStarted = false;
  clearTimeout(helloTimer);
  guestToken = null; opponentGone = false; netBadge(''); camIndicator(false);
  matchWaiter = null; hostWaiter = null;
  if (searching) { searchId++; setSearching(false); }
  $('camStatus').textContent = '';
  $('banner').replaceChildren();
  setBackground(menuArena);
}

setBackground(menuArena);
show('menu');
if(isNative()&&!document.hidden)sfx.unlock();
updateRejoin();
// A reload (or the browser killing the tab) must not end a private match: pick the session up again by itself.
const resumeSavedRoom=()=>{if(!labGameplay&&loadSession()&&!SIM&&!link&&!searching&&!joinPromptState&&!sharedRoom&&!sharedFriend&&!sharedTurn&&!notificationLink&&currentScreen==='menu')void $('rejoinBtn').onclick();};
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
function pausePracticeCamera(){
  if(!inGame||matchKind!=='computer'||!round?.synced||!['intro','armed','guess'].includes(round.phase))return false;
  if(round.phase==='guess')round.practiceRemaining=Math.max(0,round.endsAt-Date.now());
  else if(round.phase==='armed')round.practiceRemaining=round.endsAt-round.startsAt;
  token++;
  roundTick?.();
  round.phase='practice-paused';
  round.preparingCamera=null;
  setMatchPhase('paused');
  $('cameraPrepLine').hidden=false;
  $('cameraPrepLine').textContent='Practice paused';
  matchTrace('practice-paused');
  return true;
}

$('gesturePractice').onclick=async()=>{
  if(closeGesturePractice||inGame)return;
  const dialog=el('dialog','gesture-practice');
  const video=el('video','');video.muted=true;video.playsInline=true;
  const overlay=el('canvas','');
  const preview=el('div','gesture-practice-preview');preview.append(video,overlay);
  const practiceReadout=el('div','practice-camera-status'),practiceValue=el('strong',''),practiceDetail=el('small','');
  practiceReadout.append(practiceValue,practiceDetail);preview.append(practiceReadout);
  const practiceObservation=(value,detail='',kind='status')=>paintCameraReadout(practiceReadout,practiceValue,practiceDetail,value,detail,kind);
  practiceObservation('Camera starting…');
  const status=el('p','','Camera starting…'),result=el('p','');
  const modes=el('select','');
  for(const [value,label] of [['count','Finger counting'],['rps','Rock Paper Scissors']]){
    const option=el('option','',label);option.value=value;modes.append(option);
  }
  modes.setAttribute('aria-label','Practice mode');
  const start=el('button','btn','Start five-second test'),close=el('button','btn ghost','Done');
  const flip=el('button','btn ghost','Switch camera'),retry=el('button','btn','Retry');
  const selection=el('strong','practice-selection','—');
  const details=el('details','practice-diagnostics');
  const trace=el('pre','');
  const copy=el('button','btn ghost','Copy gesture diagnostics');
  const record=el('button','btn ghost','Record landmarks for 3 seconds');
  const exportText=el('textarea','');exportText.hidden=true;exportText.readOnly=true;
  details.append(el('summary','','Gesture diagnostics'),trace,record,copy,exportText);
  let diagnostic=null,recordUntil=0,recorded=[],pendingRead;
  record.onclick=()=>{recorded=[];recordUntil=performance.now()+3000;record.textContent='Recording locally…';};
  copy.onclick=async()=>{
    const json=JSON.stringify({current:diagnostic,recorded,runtime:runtimeDiagnostics(),
      camera:renderingTrace.camera.filter(frame=>frame.source==='practice'),events:matchDiagnostics},null,2);
    try{await navigator.clipboard.writeText(json);}
    catch{exportText.hidden=false;exportText.value=json;exportText.select();}
  };
  const controls=el('div','practice-controls');
  controls.append(start,flip,retry,close);
  start.disabled=flip.disabled=true;
  retry.hidden=true;
  status.setAttribute('role','status');
  dialog.append(el('h2','','Gesture practice'),modes,preview,selection,status,result,controls,details);
  document.body.append(dialog);
  dialog.showModal();
  const camera=new HandCam(video,overlay);
  const selected=effectiveStyle();
  const practiceView=cameraXChoice&&trackingMode.startsWith('camerax-')?selected.mode:'photo-puppet';
  camera.setOverlay(practiceView,perfQuery.get('puppet')==='basic'&&performanceDebug?'cartoon':selected.skin,performanceDebug&&perfQuery.get('puppet')==='basic'?[]:selected.stack,selected.baseColor,style.skel,style.skelStyle);
  let accepted=null,deadline=Infinity,opened=performance.now(),timer,watchdog,attempt=0,ready=false;
  const label=value=>value==null?'None':String(value).toUpperCase();
  const reset=()=>{
    clearInterval(timer);opened=performance.now();accepted=null;deadline=Infinity;
    result.textContent='';selection.textContent='—';pendingRead=null;
  };
  function invalidate(){
    attempt++;clearTimeout(watchdog);ready=false;start.disabled=flip.disabled=true;reset();
  }
  function fail(message){
    invalidate();camera.release();practiceObservation('Camera unavailable');status.textContent=message;retry.hidden=false;
  }
  closeGesturePractice=()=>{
    invalidate();dialog.remove();closeGesturePractice=null;
    void camera.dispose().catch(error=>matchTrace('practice-camera-dispose',error));
  };
  close.onclick=closeGesturePractice;
  dialog.oncancel=event=>{event.preventDefault();closeGesturePractice?.();};
  modes.onchange=reset;
  start.onclick=()=>{
    if(!ready)return;
    reset();deadline=opened+5000;result.textContent='5 seconds';
    timer=setInterval(()=>{
      const remaining=deadline-performance.now();
      if(remaining<=-RPS_SETTLE_MS){
        clearInterval(timer);result.textContent='Committed: '+label(accepted?.value);
      }else result.textContent=Math.max(0,Math.ceil(remaining/1000))+' seconds';
    },50);
  };
  camera.onFrame=sample=>{
    let stabilised=null;
    if(!dialog.isConnected||!camera.cameraOn)return;
    if(!ready){
      clearTimeout(watchdog);ready=true;start.disabled=flip.disabled=false;
    }
    const aspect=camera.aspect;
    const reading=readRps(sample,aspect);
    const candidate=modes.value==='rps'?reading:{value:normalCandidate(sample,0,5)};
    const now=performance.now();
    if(now<=deadline+RPS_SETTLE_MS&&sample.capturedMono<deadline){
      const confirmed=modes.value==='rps'?confirmRpsChange(accepted?.value,pendingRead,reading,sample.capturedMono):candidate;
      pendingRead=confirmed.pending;
      stabilised=confirmed.value;
      accepted=acceptInput(accepted,confirmed.value,sample,sample.capturedMono,opened,deadline);
    }
    diagnostic={fingers:Object.fromEntries(['thumb','index','middle','ring','pinky'].map(key=>[key,
      reading.fingers?reading.fingers[key]?'extended':'folded':'uncertain'])),
      count:sample.has?sample.count:null,scores:reading.scores??{rock:0,paper:0,scissors:0},
      candidate:candidate.value,accepted:accepted?.value??null,committed:result.textContent.startsWith('Committed:')?result.textContent.slice(11):null,
      processingMs:Math.round(now-sample.capturedMono)};
    if(recordUntil>now&&recorded.length<90)recorded.push({...diagnostic,at:sample.capturedMono,hands:sample.hands,worlds:sample.worlds});
    if(recordUntil&&now>=recordUntil){recordUntil=0;record.textContent='Record landmarks for 3 seconds';}
    if(details.open)trace.textContent=JSON.stringify(diagnostic,null,2);
    if(sample.pipeline)Object.assign(sample.pipeline,{acceptedMono:performance.now(),
      rawGesture:reading.value??null,stabilisedGesture:stabilised??null,acceptedGesture:accepted?.value??null,
      rejected:candidate.value==null?reading.reason??'confirming-change':null});
    const detected=candidate.value;
    const detail=accepted&&accepted.value!==detected?'Selected: '+label(accepted.value):detected!=null?'Detected':'';
    practiceObservation(detected==null?(sample.has?'Gesture unclear':'Show your hand'):label(detected),detail,
      detected==null?'status':modes.value==='rps'?'gesture':'count');
    selection.textContent=accepted?'Selected · '+label(accepted.value):'Show your hand';
    status.textContent=(sample.has?'Hand tracked':'No hand tracked')+' · Candidate: '+label(candidate.value)+
      ' · Confidence: '+(candidate.confidence==null?'—':Math.round(candidate.confidence*100)+'%')+
      ' · Processing: '+Math.round(now-sample.capturedMono)+' ms';
  };
  camera.onError=message=>{
    if(/tracking stopped/i.test(message))fail(message);
    else status.textContent='Tracking retry · '+message;
  };
  observeCamera(camera,'practice');
  camera.onFailure=()=>fail('Hand tracking stopped. Retry to resume recognition.');
  camera.onLost=()=>fail('Camera stopped. Retry to resume recognition.');
  async function openCamera(switching=false){
    if(camera.cameraXRecovery)observeCamera(camera,'practice');
    invalidate();
    practiceObservation('Camera starting…');
    const id=attempt;
    const active=()=>dialog.isConnected&&id===attempt;
    retry.hidden=true;
    try{
      if(!switching){
        status.textContent='Loading hand tracking model…';
        watchdog=setTimeout(()=>{if(active())fail('Hand tracking model timed out.');},20000);
        await camera.load();
        if(!active())return;
      }
      status.textContent=switching?'Switching camera…':'Opening camera…';
      clearTimeout(watchdog);
      watchdog=setTimeout(()=>{if(active())fail('Camera did not produce a usable tracking frame.');},20000);
      if(switching)camera.pause();
      const error=await (switching?camera.flip():camera.startCamera());
      if(!active())return;
      if(error&&!camera.cameraOn){fail(error);return;}
      status.textContent=error||'Waiting for first tracking frame…';
      camera.run();
    }catch(error){if(active())fail(error?.message||String(error));}
  }
  flip.onclick=()=>openCamera(true);
  retry.onclick=()=>openCamera();
  await openCamera();
};

const camOff = () => {
  cancelArcade();
  cancelCombatAnimation();
  clearCpuReaction();
  if(finalCombo){if(game?.winner===me)comboPacket('end');endFinalCombo();}
  closeGesturePractice?.();
  privacy.close();
  if(searching&&queueSearch){resetAll();show('menu');menuMsg('Search paused while the app is in the background.');}
  quickEmotes.clear();
  if(currentScreen==='over')resultsReplay.cancel();
  if(practicePaused){
    if(round&&['intro','guess','armed'].includes(round.phase))round.resumeCamera=true;
  }else if(!pausePracticeCamera()){
    if(inGame&&round?.phase==='guess')endGuessPhase(!!round.synced);
    if(inGame&&round?.synced&&['intro','armed'].includes(round.phase))abortCameraRound('Camera paused when the app went into the background. Press Ready to retry.');
  }
  if(round?.phase==='intro')round.cameraPrep=null;
  if(tryOn.on||tryOn.busy)stopTryOn();
  releaseCamera();
};

function resumeMatchView(){
  if(appInBackground())return;
  if(['menu','activeGames'].includes(currentScreen))void refreshAsyncMatches();
  else if(currentScreen==='asyncMatch'&&asyncSelection)void openAsyncMatch(asyncSelection);
  preparePhotoSession();
  if(inGame&&round?.phase==='practice-paused'){
    round.phase='intro';
    round.localReady=false;
    round.presentationUntil=Date.now();
    setMatchPhase('intro');
    startCameraPreparation();
    matchTrace('practice-resumed');
  }else if(inGame&&practiceRoundPending){
    practiceRoundPending=false;
    nextRound();
  }
  deadlines.flush();
  startRenderDiagnostics();
  roundTick?.();
  link?.nudge?.();
  redrawThumbnails();
  renderViewPreview(style.mode);
}
document.addEventListener?.('visibilitychange',()=>{if(appInBackground())camOff();else resumeMatchView();});
globalThis.addEventListener?.('pagehide',()=>{saveSession();camOff();});
globalThis.addEventListener?.('pageshow',resumeMatchView);
globalThis.addEventListener?.('ff-native-background',()=>{
  nativeBackground=true;
  sfx.setNativeBackground(true);
  saveSession();
  camOff();
});
globalThis.addEventListener?.('ff-native-foreground',()=>{
  nativeBackground=false;
  sfx.setNativeBackground(false);
  sfx.unlock();
  resumeMatchView();
});
bindPageFocus(document, globalThis);                          // sound stops with the page (hidden tab, another app in front, window blurred) and resumes when it is visible AND focused
globalThis.addEventListener?.('online', () => link?.nudge?.());       // wifi / 4G came back: re-open the match link now, not at the next timer

if (missingIds.length) setTimeout(() => showFatal('This page is out of date (missing: ' + [...new Set(missingIds)].join(', ') + '). Reload it, or clear this site\'s data in the browser settings.'), 0);

bindStickyScroll($('stickyTop'),$('profile'));

for(const id of ['storePreview','viewPreview'])bindPreviewDrag($(id),previewMotion,{enabled:()=>!tryOn.on&&wearVisible(),repaint:()=>startStoreAnim()});
$('viewPreview').onclick=()=>{if(previewMotion.consumeClick())return;if(inv.baseId==='painting'){rerollPainting();liveColor();}};

let arcadePress;
function clearArcadePress(event){
  if(!arcadePress||(event?.pointerId!=null&&event.pointerId!==arcadePress.pointerId))return;
  arcadePress.button.classList.remove('is-pressed');
  arcadePress=null;
}
document.addEventListener?.('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary)return;
  clearArcadePress();
  const button=event.target.closest?.('.btn:not(:disabled,[aria-disabled="true"])');
  if(!button)return;
  arcadePress={button,pointerId:event.pointerId};
  button.classList.add('is-pressed');
});
for(const name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener?.(name,clearArcadePress,true);
globalThis.addEventListener?.('blur',()=>{if(!arcadePreview)cancelArcade();clearArcadePress();activeCombatAnimation?.refreshAudio();});
globalThis.addEventListener?.('focus',()=>activeCombatAnimation?.refreshAudio());

$('performanceLab').hidden=!STAGING;
$('trackingOptions').hidden=!STAGING;
if(cameraXChoice){
  $('trackingMode').querySelector('[value="accelerated"]').textContent='WebView GPU recovery';
  for(const [value,label] of [['camerax-gpu','CameraX GPU'],['camerax-cpu','CameraX CPU']])
    $('trackingMode').prepend(Object.assign(document.createElement('option'),{value,textContent:label}));
  if(trackingMode.startsWith('camerax-')){
    $('cameraXSizeOption').hidden=false;
    $('cameraXSize').value=[320,480,640].includes(inferenceWidth)?String(inferenceWidth):'640';
    $('cameraXSize').onchange=()=>{
      const url=new URL(location.href);
      url.searchParams.set('width',$('cameraXSize').value);
      location.assign(url.href);
    };
  }
  if(trackingMode.startsWith('camerax-'))void cameraXChoice.prepare({delegate:trackingMode.slice(8).toUpperCase()})
    .catch(error=>matchTrace('camerax-preload',error));
}
$('trackingMode').value=trackingMode;
$('trackingMode').onchange=()=>{
  const url=new URL(location.href);
  url.searchParams.set('dev','1');url.searchParams.set('perf','1');
  const selected=$('trackingMode').value;
  url.searchParams.set('inference',selected);
  if(cameraXChoice&&selected==='accelerated'){
    url.searchParams.set('recovery','1');url.searchParams.set('width','256');
    url.searchParams.set('edge','longest');url.searchParams.set('presentation','30');
  }else if(cameraXChoice&&selected.startsWith('camerax-')&&url.searchParams.get('recovery')==='1'){
    for(const key of ['recovery','width','edge','presentation'])url.searchParams.delete(key);
  }
  location.assign(url.href);
};
$('trackingReset').onclick=()=>{
  clearTrackingProfile();
  location.assign(location.pathname);
};
if(STAGING){
  clearTrackingProfile();
  const retryLab=()=>{const state=labState();if(state.finished&&state.token)void uploadLab(API_URL,state).catch(()=>{});};
  globalThis.addEventListener?.('online',retryLab);
  if(!labGameplay)retryLab();
}
if(labGameplay){
  const state=labState();
  const selectedCase=perfQuery.get('case');
  const gameCases=['GAME-RECOVERY','GAME-REF','GAME-REPEAT','GAME-256','GAME-192','GAME-30','GAME-NOPUP','GAME-STATIC','GAME-NATIVE-GPU','GAME-NATIVE-CPU','GAME-ORIGINAL'];
  const code=focusedGameplay&&gameCases.includes(selectedCase)?selectedCase:'GAME-F';
  const requested=code==='GAME-ORIGINAL'?'sync':code.startsWith('GAME-NATIVE-')?'native':'worker';
  const requestedDelegate=code==='GAME-NATIVE-CPU'?'CPU':'GPU';
  const median=(values,percentile=.5)=>{
    const items=values.filter(value=>Number.isFinite(value)&&value>=0).sort((a,b)=>a-b);
    return items[Math.floor((items.length-1)*percentile)];
  };
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const run=async mode=>{
    const started=performance.now();
    $('recognitionDiagnostics').checked=true;
    $('recognitionDiagnostics').onchange({target:$('recognitionDiagnostics')});
    matchDiagnostics.length=0;
    const audioStarted=Date.now();
    await $('computerBtn').onclick();
    settings=normalizeSettings({...settings,gameMode:mode});
    void $('startBtn').onclick();
    const deadline=performance.now()+(focusedGameplay?21000:35000);
    while(performance.now()<deadline&&currentScreen!=='over'&&!document.hidden)await wait(500);
    const frames=renderingTrace.frames.map(frame=>frame.ms);
    const samples=renderingTrace.camera,first=samples[0],last=samples.at(-1);
    const span=last?.selectedMono-first?.selectedMono;
    const active=samples.filter(frame=>frame.phase==='guess');
    const acquisitionIntervals=active.slice(1).flatMap((frame,index)=>{
      const previous=active[index],dt=frame.selectedMono-previous.selectedMono;
      return frame.round===previous.round&&dt>0?[dt]:[];
    });
    const delegate=last?.delegate??cam?.delegate??null,execution=last?.execution??null;
    const timings=matchDiagnostics.filter(event=>event.event==='camera-pipeline');
    const metrics={
      fps:span>0?(samples.length-1)*1000/span:undefined,
      activeFps:acquisitionIntervals.length?acquisitionIntervals.length*1000/acquisitionIntervals.reduce((sum,ms)=>sum+ms,0):undefined,
      activeInferenceP50:median(active.map(frame=>frame.inferenceMs)),
      activeInferenceP95:median(active.map(frame=>frame.inferenceMs),.95),
      selectionAgeP95:median(active.map(frame=>frame.deliveryMono-frame.selectedMono),.95),
      bitmapP95:median(active.map(frame=>frame.bitmapMs),.95),
      workerRoundTripP95:median(active.map(frame=>frame.roundTripMs),.95),
      inferenceP50:median(samples.map(frame=>frame.inferenceMs)),
      inferenceP95:median(samples.map(frame=>frame.inferenceMs),.95),
      inferenceP99:median(samples.map(frame=>frame.inferenceMs),.99),
      ageP95:median(samples.map(frame=>frame.observationAgeAtDrawMs),.95),
      rafP50:median(frames),rafP95:median(frames,.95),rafP99:median(frames,.99),
      stalls50:frames.filter(ms=>ms>50).length,stalls100:frames.filter(ms=>ms>100).length,
      stalls250:frames.filter(ms=>ms>250).length,stalls500:frames.filter(ms=>ms>500).length,
      ...cam?.acquisitionCounts,
      warmupMs:timings.find(entry=>entry.stage==='worker-warmup')?.elapsedMs,
      cameraMs:timings.find(entry=>entry.stage==='acquire')?.elapsedMs,
      modelMs:timings.find(entry=>entry.stage==='tracker-ready')?.elapsedMs,
      firstInferenceMs:timings.find(entry=>entry.stage==='first-inference')?.elapsedMs,
      longTasks:renderingTrace.longTasks.length,
      longTaskMs:renderingTrace.longTasks.reduce((sum,task)=>sum+task.ms,0),
      puppetP95:median(samples.map(f=>f.canvasSubmittedMono==null?null:f.canvasSubmittedMono-f.puppetStartMono),.95),
      sparringP95:median(renderingTrace.sparring.map(frame=>frame.ms),.95),
      rounds:round?.n??0,accepted:recognitionFrames.filter(frame=>frame.acceptedAt!==null).length,
      menuMs:firstMenuReadyMs,firstPaintMs:performance.getEntriesByName?.('first-contentful-paint')[0]?.startTime,
      announcements:matchDiagnostics.filter(event=>event.event==='announcement').length,
      announcementP95:median(matchDiagnostics.filter(event=>event.event==='announcement').map(event=>event.offset),.95),
      audioEvents:audioDiagnostics().filter(event=>event.at>=audioStarted).length,
      results:Number(currentScreen==='over'),gameplayMs:performance.now()-started,frames:frames.length,
    };
    const tracker=cam;
    resetAll();
    tracker?.invalidateTracker?.();
    Object.assign(metrics,HandCam.resources());
    delete metrics.inferenceLoops;delete metrics.canvasLoops;
    state.report.runs.push({code,requested,actual:execution,delegate:requestedDelegate,actualDelegate:delegate,
      status:!samples.length?'failed':execution!==requested||delegate!==requestedDelegate?'fallback':'ok',
      metrics:Object.fromEntries(Object.entries(metrics).filter(([,value])=>Number.isFinite(value)&&value>=0))});
    saveLab(state);
  };
  setTimeout(async()=>{
    try{
      await run(focusedGameplay?'rps':'finger');
    }catch(error){
      console.warn('[FingerFight gameplay comparison]',error?.name);
      cam?.invalidateTracker?.();
      state.report.runs.push({code,requested,actual:null,delegate:requestedDelegate,actualDelegate:null,
        status:'failed',metrics:{}});
    }finally{
      const continueComparison=focusedGameplay&&!document.hidden;
      state.gamePending=continueComparison;state.finished=!continueComparison;saveLab(state);
      location.replace('tracking-preview/index.html'+(continueComparison?'?resume=1':''));
    }
  },1000);
}
