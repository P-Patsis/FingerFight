import { ARENA_AUDIO, BACKGROUNDS } from './arena-catalog.js';
// Sound for Finger Fight.
//  - sfx:   arcade-style effects SYNTHESISED here with the Web Audio API (no sound files).
//  - music: one looping track per arena from assets/audio/, fetched lazily (never blocks the first paint), crossfaded when the
//           arena changes. A missing or undecodable file is silently skipped: the game just has no music for that arena.
//  - mute and volume are remembered in localStorage. Android starts audio on launch. A browser can require an interaction.
//
// Graph:  osc/noise -> sfxBus --\
//                                master -> destination
//         music source -> musicFade -> musicBus --/

let ctx = null, master = null, sfxBus = null, musicBus = null, voiceBus = null;
let muted = load('ff-muted') === '1';
let musicMuted = load('ff-music-muted') === '1';
let effectsMuted = load('ff-effects-muted') === '1';
let lightningMix=false;
let volume = clamp01(load('ff-vol') === null ? 0.45 : Number(load('ff-vol')));
let noiseBuf = null;
let background = false;        // the page is hidden or not focused: all audio (music, loops, effects) is paused

function load(k) { try { return localStorage.getItem(k); } catch { return null; } }
function save(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } }
function clamp01(v) { return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.45; }

function audioTask(action, pending) {
  pending?.catch?.(error => console.warn('[FingerFight] audio '+action, error?.name || 'Error'));
}

export const VOICES=Object.freeze({off:'Off',classic:'Arcade Classic',thunder:'Thunder',dojo:'Dojo Master',cyber:'Cyber',champion:'Arena Champion'});
export const VOICE_CALLS=[...Array.from({length:12},(_,i)=>'round-'+(i+1)),'fight','attack','defend','lightning','rock','paper','scissors','shoot','perfect','knockout','victory','defeat','draw','final','offensive'];
export const EXTRA_AUDIO=['assets/audio/lightning.ogg',...Object.keys(VOICES).filter(voice=>voice!=='off').flatMap(voice=>VOICE_CALLS.map(call=>'assets/audio/announcer/'+voice+'/'+call+'.ogg'))];
const levels=Object.fromEntries(Object.entries({music:1,effects:1,announcer:.82}).map(([key,value])=>{
  const saved=load('ff-mix-'+key);
  return [key,saved===null?value:clamp01(Number(saved))];
}));
let voice=Object.hasOwn(VOICES,load('ff-voice'))?load('ff-voice'):'classic';
let voiceSource=null,voiceSerial=0,practicePaused=false;
const voiceCache=new Map();
const playing=new Set();
function stopEffects(){
  for(const node of playing){try{node.stop();}catch{/* ended */}}
  playing.clear();
}
function applyMix(){
  if(sfxBus)sfxBus.gain.value=effectsMuted||practicePaused?0:levels.effects;
  if(musicBus)musicBus.gain.value=musicMuted?0:.35*levels.music*(practicePaused?.45:1);
  if(voiceBus)voiceBus.gain.value=practicePaused?0:levels.announcer;
}
export const announcer={
  get style(){return voice;},
  setStyle(value){if(Object.hasOwn(VOICES,value)){this.stop();voice=value;save('ff-voice',voice);}},
  stop(){voiceSerial++;try{voiceSource?.stop();}catch{/* already ended */}voiceSource=null;},
  async play(call){
    if(!ctx||muted||background||practicePaused||voice==='off'||!levels.announcer||!VOICE_CALLS.includes(call))return;
    this.stop();
    const version=voiceSerial,key=voice+'/'+call;
    try{
      let buf=voiceCache.get(key);
      if(!buf){
        const response=await fetch('assets/audio/announcer/'+key+'.ogg');
        if(!response.ok)return;
        buf=await ctx.decodeAudioData(await response.arrayBuffer());
        if(voiceCache.size>=16)voiceCache.delete(voiceCache.keys().next().value);
        voiceCache.set(key,buf);
      }
      if(version!==voiceSerial||background||muted||practicePaused)return;
      const source=ctx.createBufferSource();
      source.buffer=buf;source.connect(voiceBus);
      voiceSource=source;
      source.onended=()=>{if(voiceSource===source)voiceSource=null;source.disconnect();};
      source.start();
    }catch(error){console.warn('[FingerFight] announcer',error?.name||'Error');}
  },
};

function applyVolume() {
  if (master) master.gain.value = muted ? 0 : volume * volume;     // squared: the slider feels even to the ear
}

export const sfx = {
  get muted() { return muted; },
  get effectsMuted() { return effectsMuted; },
  setEffectsMuted(value) {
    effectsMuted=!!value;
    save('ff-effects-muted',effectsMuted?'1':'0');
    applyMix();
  },
  get volume() { return volume; },
  level(key){return levels[key];},
  setLevel(key,value){if(Object.hasOwn(levels,key)){levels[key]=clamp01(value);save('ff-mix-'+key,String(levels[key]));applyMix();}},
  stopMatch(){announcer.stop();stopEffects();},
  setPracticePaused(value){practicePaused=!!value;if(value)this.stopMatch();applyMix();},
  setMuted(m) { muted = !!m; save('ff-muted', muted ? '1' : '0'); applyVolume(); if (muted) {this.stopMatch();music.pauseSoon();} else music.resume(); },
  setVolume(v) { volume = clamp01(v); save('ff-vol', String(volume)); applyVolume(); },
  unlock() {
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain(); sfxBus = ctx.createGain(); musicBus = ctx.createGain(); voiceBus=ctx.createGain();
        applyMix();
        sfxBus.connect(master);musicBus.connect(master);voiceBus.connect(master);
        const limit=ctx.createDynamicsCompressor?.();
        if(limit){
          limit.threshold.value=-10;limit.knee.value=10;limit.ratio.value=12;
          limit.attack.value=.003;limit.release.value=.18;
          master.connect(limit);limit.connect(ctx.destination);
        }else master.connect(ctx.destination);
        applyVolume();
        music.onUnlocked();
      }
      if (ctx.state === 'suspended' && !background) audioTask('resume',ctx.resume());
      if (background && ctx.state === 'running') audioTask('suspend',ctx.suspend());
    } catch { /* no audio */ }
  },
  /** The page went to the background (hidden tab, app switched away, window blurred) or came back. Suspending the audio context pauses EVERYTHING
   *  at once, music position included; mute and volume are untouched, so coming back restores exactly what was playing. */
  setBackground(on) {
    background = !!on;
    if(background)this.stopMatch();
    try {
      if (!ctx) return;
      if (background) { if (ctx.state === 'running') audioTask('suspend',ctx.suspend()); }
      else if (ctx.state === 'suspended') audioTask('resume',ctx.resume());
    } catch { /* no audio */ }
  },
  get background() { return background; },
  get ready() { return !!ctx && !muted; },

  /** One oscillator blip. Each note disconnects itself when it ends, so nothing piles up. */
  tone(freq, dur = 0.12, type = 'square', vol = 0.12, slideTo = null, delay = 0, musical = false) {
    if (muted || !ctx || background || practicePaused || (musical?musicMuted:effectsMuted)) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(musical?musicBus:sfxBus); o.start(t); o.stop(t + dur + 0.02);
    playing.add(o);
    o.onended = () => { playing.delete(o);try { o.disconnect(); g.disconnect(); } catch { /* already gone */ } };
  },
  /** A burst of filtered noise (impacts, whooshes). */
  noise(dur = 0.12, vol = 0.15, freq = 1200, q = 0.8, type = 'bandpass', sweepTo = null, delay = 0) {
    if (muted || effectsMuted || !ctx || background || practicePaused) return;
    if (!noiseBuf) {
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(Math.max(20, sweepTo), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(sfxBus); s.start(t); s.stop(t + dur + 0.02);
    playing.add(s);
    s.onended = () => { playing.delete(s);try { s.disconnect(); f.disconnect(); g.disconnect(); } catch { /* already gone */ } };
  },

  // ---- the effects the game uses
  ui() { this.tone(660, 0.05, 'square', 0.07); this.tone(990, 0.06, 'square', 0.05, null, 0.04); },       // menu / button tap
  tick(seconds=4) {this.tone(seconds<=3?920+(3-seconds)*185:540,.055,'triangle',seconds<=3?.16:.08);if(seconds===1)this.noise(.09,.065,2400); },
  timeUp(){this.tone(840,.15,'triangle',.20,300);},                                                          // countdown
  fight() { this.tone(220, 0.25, 'sawtooth', 0.12, 660); },                                                  // round start
  roundStart() { this.tone(330, 0.12, 'square', 0.09); this.tone(494, 0.12, 'square', 0.09, null, 0.12); this.tone(660, 0.2, 'square', 0.1, null, 0.24); },
  roundEnd() { this.tone(660, 0.12, 'triangle', 0.09); this.tone(440, 0.22, 'triangle', 0.09, 330, 0.12); },
  whoosh() { this.noise(0.2, 0.1, 400, 0.7, 'bandpass', 3000); },                                            // the punch flying in
  hit(strength = 1, kind='punch') {                                                                                        // a landed punch
    const s = Math.min(2, Math.max(0.6, strength));
    const pitch=(kind==='kick'?200:kind==='slam'?98:153)+Math.random()*22;
    this.noise(kind==='slam'?.24:.12,0.16*s,kind==='kick'?1450:900,.6,'lowpass',120);
    this.tone(pitch,.2,'square',.12*s,50);
    this.tone(90, 0.25, 'sawtooth', 0.1 * s, 40, 0.02);
  },
  block() { this.noise(0.07, 0.12, 2400, 4, 'bandpass'); this.tone(520, 0.1, 'square', 0.06, 380); this.tone(780, 0.08, 'triangle', 0.05, null, 0.03); },
  miss() { this.tone(300, 0.25, 'triangle', 0.08, 120); },
  ko() { this.tone(400, 0.9, 'sawtooth', 0.15, 40); this.noise(0.6, 0.12, 600, 0.5, 'lowpass', 60); },
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, 'square', 0.1, null, i * 0.14)); this.tone(1047, 0.5, 'triangle', 0.08, null, 0.6); },
  lose() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.1, f * 0.9, i * 0.22)); },
};

// ---------------------------------------------------------------------------------------------------------------
// Music
// ---------------------------------------------------------------------------------------------------------------

/** One file per arena (index = the arena number in fighters.js BACKGROUNDS). A null/missing file means "no music there". */
export const TRACKS = ARENA_AUDIO.map(file=>'assets/audio/'+file+'.ogg');
export const TRACK_NAMES = BACKGROUNDS;
const FADE_S = .65;
const LIGHTNING='lightning';
const TRACK_DB=[-5,-3.4,-1.5,1,0,-.4,-.6,0,-.4,-.3,-.7,-1,-.2,0];

const cache = new Map();         // index -> decoded AudioBuffer, or null for an unknown track (network/decode failures retry)
let wantIndex = null;            // the arena whose music we should be playing
let current = null;              // { index, src, gain }
let loading = 0;                 // token: a late download for an old arena must not start

const failedAt = new Map();      // index -> when a download/decode last failed: tried again after RETRY_MS (one network hiccup must not silence an arena all session)
const RETRY_MS = 15000;

async function fetchBuffer(index) {
  if (cache.has(index)) return cache.get(index);
  if (Date.now() - (failedAt.get(index) || 0) < RETRY_MS) return null;
  let buf = null, missing = false;
  try {
    const url = index===LIGHTNING?'assets/audio/lightning.ogg':TRACKS[index];
    if (!url) missing = true;
    else {
      const r = await fetch(url);
      if (r.ok) buf = await ctx.decodeAudioData(await r.arrayBuffer());
      else failedAt.set(index, Date.now());
    }
  } catch { buf = null; failedAt.set(index, Date.now()); }        // offline, the service worker was swapping, a bad decode: try again later
  // keep only the buffers we may need again soon (a decoded track is a lot of memory)
  for (const k of [...cache.keys()]) if (k !== index && k !== wantIndex && k !== current?.index && cache.get(k)) cache.delete(k);
  if (buf || missing) cache.set(index, buf);
  return buf;
}

function stopTrack(t, fade) {
  if (!t) return;
  const now = ctx.currentTime;
  try {
    t.gain.gain.cancelScheduledValues(now);
    t.gain.gain.setValueAtTime(t.gain.gain.value, now);
    t.gain.gain.linearRampToValueAtTime(0, now + fade);
    t.src.stop(now + fade + 0.05);
  } catch { /* already stopped */ }
  t.src.onended = () => { try { t.src.disconnect(); t.gain.disconnect(); } catch { /* gone */ } };
}

export const music = {
  /** Play the loop for arena [index], crossfading from whatever is playing. Safe to call any time, any number of times. */
  async setArena(index) {
    wantIndex = Number.isInteger(index) ? index : null;
    if (!ctx || muted) return;                      // before the first tap (onUnlocked picks it up) or while muted (resume picks it up)
    const desired=lightningMix?LIGHTNING:wantIndex;
    if (current && current.index === desired) { loading++; return; }
    const my = ++loading;
    if (desired === null) { stopTrack(current, FADE_S); current = null; return; }
    const buf = await fetchBuffer(desired);
    if (my !== loading || muted) return;            // the player moved on while it downloaded
    if (!buf) { stopTrack(current, FADE_S); current = null; return; }
    const src = ctx.createBufferSource(), gain = ctx.createGain();
    src.buffer = buf; src.loop = true;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(10**((TRACK_DB[desired]??0)/20), ctx.currentTime + FADE_S);
    src.connect(gain).connect(musicBus);
    src.start();
    stopTrack(current, FADE_S);
    current = { index: desired, src, gain };
  },
  get muted(){return musicMuted;},
  setMuted(value){
    musicMuted=!!value;
    save('ff-music-muted',musicMuted?'1':'0');
    applyMix();
  },
  setLightning(active) {
    if(lightningMix===!!active)return;
    lightningMix=!!active;
    audioTask('lightning mix',this.setArena(wantIndex));
  },
  preloadLightning(){if(ctx)void fetchBuffer(LIGHTNING);},
  lightningSting(gesture){
    const notes=gesture==='rock'?[98,130,196]:gesture==='paper'?[196,247,294,392]:
      gesture==='scissors'?[147,220,330]:[131,139,196];
    for(const [i,note] of notes.entries())sfx.tone(note,.30,'triangle',.24,null,.12*i,true);
  },
  stop() { wantIndex = null; loading++; if (ctx) { stopTrack(current, 0.5); current = null; } },
  onUnlocked() { this.resume(); },
  pauseSoon() { if (ctx && current) { stopTrack(current, 0.3); current = null; loading++; } },
  resume() { if (wantIndex !== null||lightningMix) audioTask('track',this.setArena(wantIndex)); },
};

/**
 * Pauses all sound while the page is not the foreground one: hidden (tab switch, home button, screen off), blurred (another window or app in front)
 * or being put away (pagehide); resumes on visible + focused. [doc] and [win] are the document and window (injectable for tests).
 */
export function bindPageFocus(doc, win) {
  const away = () => sfx.setBackground(!!doc?.hidden || doc?.hasFocus?.() === false);
  doc?.addEventListener?.('visibilitychange', away);
  win?.addEventListener?.('blur', () => sfx.setBackground(true));
  win?.addEventListener?.('focus', away);
  win?.addEventListener?.('pagehide', () => sfx.setBackground(true));
  win?.addEventListener?.('pageshow', away);
}
