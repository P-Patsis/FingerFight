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

// Diagnostics contain fixed cue names, graph state and gain only.
const audioEvents=[];
let diagnosticAudioDisabled=false,nativeFocus=false,effectsDuckUntil=0,voiceDuckUntil=0;
function audioTrace(channel,cue,event){
  audioEvents.push({at:Date.now(),channel,cue,event,context:ctx?.state||'uninitialised',
    gain:Math.round((channel==='effects'?sfxBus:channel==='announcer'?voiceBus:channel==='music'?musicBus:master)?.gain.value*1000)||0});
  if(audioEvents.length>160)audioEvents.shift();
}
export const audioDiagnostics=()=>audioEvents.slice();
function allowed(channel,cue){
  const disabled=muted||volume===0||(channel!=='music'&&(background||practicePaused))||
    (channel==='music'?(musicMuted||!levels.music):channel==='effects'?(effectsMuted||!levels.effects):voice==='off'||!levels.announcer);
  if(disabled){audioTrace(channel,cue,'suppressed');return false;}
  if(!ctx||channel!=='music'&&ctx.state!=='running'){
    audioTrace(channel,cue,'context-not-running');return false;
  }
  return true;
}
function updateDucking(){
  if(!musicBus||!ctx)return;
  const now=ctx.currentTime,until=Math.max(effectsDuckUntil,voiceDuckUntil);
  const gain=musicBus.gain,base=musicMuted?0:musicLevel();
  gain.cancelScheduledValues?.(now);
  gain.setValueAtTime(Math.min(gain.value,base),now);
  if(until>now&&base){
    gain.linearRampToValueAtTime(base*.42,now+.022);
    gain.setValueAtTime(base*.42,Math.max(now+.022,until));
  }
  gain.linearRampToValueAtTime(base,Math.max(now,until)+.17);
}
function duckMusic(seconds=.30,voiceCue=false){
  if(!musicBus||musicMuted||!ctx||ctx.state!=='running')return;
  const until=ctx.currentTime+seconds;
  if(voiceCue)voiceDuckUntil=until;
  else effectsDuckUntil=Math.max(effectsDuckUntil,until);
  updateDucking();
}
function musicLevel(){return (lightningMix?.44:.26)*levels.music*(practicePaused?.45:1);}
function audioTask(action, pending) {
  pending?.then?.(()=>audioTrace('engine',action,'resolved'),()=>audioTrace('engine',action,'failed'));
}

export const VOICES=Object.freeze({off:'Off',female:'Energetic Female',dragon:'Dragon',happy:'Mr. Happy'});
export const VOICE_RECORDINGS=Object.freeze({
  female:{fight:'Female-Fight',knockout:'Female-KO','round-1':'Female-Round-One',
    ...Object.fromEntries([2,3,4,5,6].map(n=>['round-'+n,'round_'+n])),final:'final_round',perfect:'perfect',defeat:'game_over'},
  dragon:{fight:'dragon-Fight',knockout:'dragon-Knockout','round-1':'dragon-First-Round',
    'round-2':'Second-Round','round-3':'Third-Round',victory:'Victor'},
  happy:{fight:'mr-happy-Fight','round-1':'Round-1','round-2':'Round-2','round-3':'Round-3',
    lightning:'mr-happy-Bonus-Round',victory:'mr-happy-Victory',defeat:'Defeat',final:'Final-Round'},
});
export const VOICE_CALLS=[...new Set(Object.values(VOICE_RECORDINGS).flatMap(Object.keys))];
export const ANNOUNCER_ASSETS=Object.entries(VOICE_RECORDINGS).flatMap(([style,files])=>
  Object.values(files).map(file=>'assets/audio/announcer/'+style+'/'+file+'.wav'));
export const EXTRA_AUDIO=['assets/audio/lightning.ogg',...ANNOUNCER_ASSETS];
const levels=Object.fromEntries(Object.entries({music:1,effects:1,announcer:.82}).map(([key,value])=>{
  const saved=load('ff-mix-'+key);
  return [key,saved===null?value:clamp01(Number(saved))];
}));
let voice=Object.hasOwn(VOICES,load('ff-voice'))?load('ff-voice'):'dragon';
let voiceSource=null,voiceOwner=null,voiceWake=0,practicePaused=false;
const voiceQueue=[],voiceLoads=new Map();
const voiceCache=new Map();
const playing=new Set();
let effectScope;
export function createEffectScope(){
  const owned=new Set();
  return {
    play(cue){
      const previous=effectScope;
      effectScope=owned;
      try{cue();}finally{effectScope=previous;}
    },
    stop(){
      for(const node of owned){try{node.stop();}catch{/* ended */}}
      owned.clear();
    },
  };
}
function stopEffects(){
  for(const node of playing){try{node.stop();}catch{/* ended */}}
  playing.clear();
}
function applyMix(){
  if(sfxBus)sfxBus.gain.value=effectsMuted||practicePaused?0:levels.effects;
  if(musicBus){
    if(Math.max(effectsDuckUntil,voiceDuckUntil)>ctx.currentTime)updateDucking();
    else{musicBus.gain.cancelScheduledValues?.(ctx.currentTime);musicBus.gain.value=musicMuted?0:musicLevel();}
  }
  if(voiceBus)voiceBus.gain.value=practicePaused?0:levels.announcer;
}
function loadVoice(key,context){
  if(voiceCache.has(key))return Promise.resolve(voiceCache.get(key));
  if(!voiceLoads.has(key)){
    const loading=(async()=>{
      const response=await fetch(new URL('../assets/audio/announcer/'+key+'.wav',import.meta.url).href,{signal:AbortSignal.timeout(4000)});
      if(!response.ok)throw Error('Recording unavailable');
      const buffer=await context.decodeAudioData(await response.arrayBuffer());
      if(voiceCache.size>=16)voiceCache.delete(voiceCache.keys().next().value);
      voiceCache.set(key,buffer);
      return buffer;
    })().finally(()=>voiceLoads.delete(key));
    voiceLoads.set(key,loading);
  }
  return voiceLoads.get(key);
}
function liveVoice(entry){
  return entry.deadline>Date.now()&&(!entry.current||entry.current());
}
function finishVoice(source){
  if(voiceSource===source){
    voiceSource=null;voiceOwner=null;voiceDuckUntil=0;updateDucking();
    pumpVoice();
  }
  try{source.disconnect();}catch{/* already detached */}
}
function pumpVoice(){
  clearTimeout(voiceWake);voiceWake=0;
  while(voiceQueue.length){
    const entry=voiceQueue[0];
    if(!liveVoice(entry)||entry.context!==ctx||!allowed('announcer',entry.call)){
      voiceQueue.shift();entry.finish(false);audioTrace('announcer',entry.call,'expired');continue;
    }
    if(voiceSource)return;
    if(!entry.buffer){
      voiceWake=setTimeout(pumpVoice,Math.max(0,entry.deadline-Date.now()));
      voiceWake?.unref?.();
      return;
    }
    voiceQueue.shift();
    try{
      const source=ctx.createBufferSource();
      source.buffer=entry.buffer;source.connect(voiceBus);
      voiceSource=source;voiceOwner=entry.owner;
      source.onended=()=>{if(voiceSource===source)audioTrace('announcer',entry.call,'ended');finishVoice(source);};
      source.start();duckMusic(entry.buffer.duration,true);
      audioTrace('announcer',entry.call,'scheduled-on-bus');entry.finish(true);
      return;
    }catch{
      if(voiceSource){const source=voiceSource;voiceSource=null;voiceOwner=null;try{source.stop();source.disconnect();}catch{/* unavailable */}}
      entry.finish(false);audioTrace('announcer',entry.call,'failed');
    }
  }
}
export const announcer={
  get style(){return voice;},
  setStyle(value,persist=true){if(Object.hasOwn(VOICES,value)&&value!==voice){this.stop();voice=value;if(persist)save('ff-voice',voice);}},
  stop(){
    clearTimeout(voiceWake);voiceWake=0;
    for(const entry of voiceQueue.splice(0))entry.finish(false);
    const source=voiceSource;voiceSource=null;voiceOwner=null;
    if(source){try{source.stop();source.disconnect();}catch{/* already ended */}}
    if(voiceDuckUntil){voiceDuckUntil=0;updateDucking();}
  },
  preload(calls){
    if(!ctx||voice==='off')return;
    for(const call of calls){
      const file=VOICE_RECORDINGS[voice]?.[call];
      if(file)void loadVoice(voice+'/'+file,ctx).catch(()=>{});
    }
  },
  cancelOwner(owner){
    for(let i=voiceQueue.length-1;i>=0;i--){
      if(voiceQueue[i].owner===owner)voiceQueue.splice(i,1)[0].finish(false);
    }
    if(voiceSource&&voiceOwner===owner){
      const source=voiceSource;voiceSource=null;voiceOwner=null;
      try{source.stop();source.disconnect();}catch{/* already ended */}
      voiceDuckUntil=0;updateDucking();
    }
    pumpVoice();
  },
  play(call,{ttl=1400,current,owner}={}){
    const file=VOICE_RECORDINGS[voice]?.[call];
    if(!file||!allowed('announcer',call))return Promise.resolve(false);
    for(let i=voiceQueue.length-1;i>=0;i--){
      if(!liveVoice(voiceQueue[i])){voiceQueue[i].finish(false);voiceQueue.splice(i,1);}
    }
    if(voiceQueue.length>=6){
      audioTrace('announcer',call,'queue-full');return Promise.resolve(false);
    }
    return new Promise(finish=>{
      audioTrace('announcer',call,'requested');
      const key=voice+'/'+file;
      const entry={call,finish,owner,context:ctx,deadline:Date.now()+ttl,current,buffer:voiceCache.get(key)};
      voiceQueue.push(entry);audioTrace('announcer',call,'queued');
      if(!entry.buffer)void loadVoice(key,entry.context).then(buffer=>{
        if(!voiceQueue.includes(entry))return;
        entry.buffer=buffer;audioTrace('announcer',call,'decoded');pumpVoice();
      },()=>{
        const index=voiceQueue.indexOf(entry);
        if(index<0)return;
        voiceQueue.splice(index,1);entry.finish(false);
        audioTrace('announcer',call,'asset-failed');pumpVoice();
      });
      pumpVoice();
    });
  },
};

function applyVolume() {
  if (master) master.gain.value = muted ? 0 : volume * (.55+.45*volume);     // squared: the slider feels even to the ear
}

export const animationEffects = {
  getContext: () => ctx,
  getDestination: () => sfxBus,
  isEnabled: () => allowed('effects', 'animation-cue'),
};

const announcementBuffers=new Map();
const announcementFamilies=['steel','volt','slash'];
function loadAnnouncementEffect(style,tone,context){
  const key=announcementFamilies[style]+'-'+tone;
  let entry=announcementBuffers.get(key);
  if(entry?.context===context)return entry;
  if(announcementBuffers.size>=18)announcementBuffers.delete(announcementBuffers.keys().next().value);
  entry={context,pending:fetch(new URL('../assets/audio/announcements/'+key+'.ogg',import.meta.url).href,{signal:AbortSignal.timeout(4000)})
    .then(response=>{if(!response.ok)throw Error('Announcement effect unavailable');return response.arrayBuffer();})
    .then(bytes=>context.decodeAudioData(bytes))};
  announcementBuffers.set(key,entry);
  entry.pending.then(buffer=>{entry.buffer=buffer;},()=>{
    if(announcementBuffers.get(key)===entry)announcementBuffers.delete(key);
  });
  return entry;
}

export function preloadAnnouncementEffects(style,tones){
  if(ctx)for(const tone of new Set(tones))loadAnnouncementEffect(style,tone,ctx);
}

export function createGameAnnouncementAudio(){
  let current;
  function stop(){
    if(!current)return;
    const cue=current;current=null;
    announcer.cancelOwner(cue);
    if(cue.source){try{cue.source.stop();}catch{/* already ended */}}
  }
  return {stop,start(cue){
    stop();
    const owner={};current=owner;
    const started=performance.now();
    if(cue.voiceCall&&cue.voice&&cue.offsetMs<240){
      void announcer.play(cue.voiceCall,{owner,ttl:Math.min(500,Math.max(80,cue.totalMs-cue.offsetMs-240)),current:()=>current===owner});
    }
    if(cue.offsetMs>=650||!allowed('effects','announcement-'+cue.id))return;
    const context=ctx;
    const play=buffer=>{
      if(current!==owner||context!==ctx||!allowed('effects','announcement-'+cue.id))return;
      const offset=(cue.offsetMs+(performance.now()-started)*cue.speed)/1000;
      if(offset>=buffer.duration||performance.now()-started>180)return;
      const source=context.createBufferSource(),gain=context.createGain();
      source.buffer=buffer;source.playbackRate.value=cue.speed;gain.gain.value=.68;
      source.connect(gain);gain.connect(sfxBus);
      owner.source=source;playing.add(source);
      source.onended=()=>{playing.delete(source);source.disconnect();gain.disconnect();};
      source.start(0,offset);audioTrace('effects','announcement-'+cue.id,'scheduled-on-bus');
    };
    const entry=loadAnnouncementEffect(cue.style,cue.tone,context);
    if(entry.buffer)play(entry.buffer);else void entry.pending.then(play).catch(()=>{});
  }};
}

export const sfx = {
  disableForDiagnostics(){diagnosticAudioDisabled=true;},
  resources(){return {audioContexts:Number(!!ctx&&ctx.state!=='closed')};},
  get muted() { return muted; },
  get effectsMuted() { return effectsMuted; },
  setEffectsMuted(value,persist=true) {
    effectsMuted=!!value;
    if(persist)save('ff-effects-muted',effectsMuted?'1':'0');
    applyMix();
  },
  get volume() { return volume; },
  level(key){return levels[key];},
  setLevel(key,value,persist=true){if(Object.hasOwn(levels,key)){levels[key]=clamp01(value);if(persist)save('ff-mix-'+key,String(levels[key]));applyMix();if(key==='announcer'&&!levels[key])announcer.stop();}},
  stopMatch(){announcer.stop();stopEffects();},
  setPracticePaused(value){practicePaused=!!value;if(value)this.stopMatch();applyMix();},
  setMuted(m,persist=true) { muted = !!m; if(persist)save('ff-muted', muted ? '1' : '0'); applyVolume(); if (muted) {this.stopMatch();music.pauseSoon();} else music.resume(); },
  setVolume(v) { volume = clamp01(v); save('ff-vol', String(volume)); applyVolume(); if(!volume)announcer.stop(); },
  unlock(interaction=false) {
    if(diagnosticAudioDisabled)return;
    if(interaction&&!nativeFocus&&!globalThis.document?.hidden)background=false;
    try {
      if(ctx?.state==='closed'){music.pauseSoon();ctx=null;noiseBuf=null;}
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
        audioTrace('engine','create','connected');
        ctx.onstatechange=()=>audioTrace('engine','state','changed');
        music.onUnlocked();
      }
      if (ctx.state !== 'running' && !background && !nativeFocus) audioTask('resume',ctx.resume());
      if (background && ctx.state === 'running') audioTask('suspend',ctx.suspend());
    } catch { audioTrace('engine','context','failed'); }
  },
  /** The page went to the background (hidden tab, app switched away, window blurred) or came back. Suspending the audio context pauses EVERYTHING
   *  at once, music position included; mute and volume are untouched, so coming back restores exactly what was playing. */
  setBackground(on) {
    background = !!on||nativeFocus;
    audioTrace('engine',background?'background':'foreground','requested');
    if(background)this.stopMatch();
    try {
      if (!ctx) return;
      if (background) { if (ctx.state === 'running') audioTask('suspend',ctx.suspend()); }
      else if (ctx.state !== 'running' && !nativeFocus) audioTask('resume',ctx.resume());
    } catch { audioTrace('engine','context','failed'); }
  },
  setNativeBackground(value){nativeFocus=!!value;this.setBackground(nativeFocus||!!globalThis.document?.hidden);},
  get background() { return background; },
  get ready() { return !!ctx && !muted; },

  /** One oscillator blip. Each note disconnects itself when it ends, so nothing piles up. */
  tone(freq, dur = 0.12, type = 'square', vol = 0.12, slideTo = null, delay = 0, musical = false) {
    const channel=musical?'music':'effects';
    if(!allowed(channel,'tone'))return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(musical?musicBus:sfxBus); o.start(t); o.stop(t + dur + 0.02);
    const scope=musical?null:effectScope;
    playing.add(o);scope?.add(o);audioTrace(channel,'tone','scheduled-on-bus');
    o.onended = () => { playing.delete(o);scope?.delete(o);try { o.disconnect(); g.disconnect(); } catch { /* already gone */ } };
  },
  /** A burst of filtered noise (impacts, whooshes). */
  noise(dur = 0.12, vol = 0.15, freq = 1200, q = 0.8, type = 'bandpass', sweepTo = null, delay = 0) {
    if(!allowed('effects','noise'))return;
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
    const scope=effectScope;
    playing.add(s);scope?.add(s);audioTrace('effects','noise','scheduled-on-bus');
    s.onended = () => { playing.delete(s);scope?.delete(s);try { s.disconnect(); f.disconnect(); g.disconnect(); } catch { /* already gone */ } };
  },

  // ---- the effects the game uses
  ui() { this.tone(660, 0.05, 'square', 0.07); this.tone(990, 0.06, 'square', 0.05, null, 0.04); },       // menu / button tap
  tick(seconds=4) {duckMusic(.15);this.tone(seconds<=3?920+(3-seconds)*185:650,.095,'triangle',seconds<=3?.29:.22);this.noise(.055,.12,2400); },
  timeUp(){this.tone(840,.15,'triangle',.20,300);},                                                          // countdown
  fight() { this.tone(220, 0.25, 'sawtooth', 0.12, 660); },                                                  // round start
  roundStart() { this.tone(330, 0.12, 'square', 0.09); this.tone(494, 0.12, 'square', 0.09, null, 0.12); this.tone(660, 0.2, 'square', 0.1, null, 0.24); },
  roundEnd() { this.tone(660, 0.12, 'triangle', 0.09); this.tone(440, 0.22, 'triangle', 0.09, 330, 0.12); },
  whoosh() { this.noise(.22,.24,500,.7,'bandpass',4500); },                                            // the punch flying in
  hit(strength = 1, kind='punch') {                                                                                        // a landed punch
    duckMusic(.34);
    const s = Math.min(2, Math.max(0.6, strength));
    const variants=kind==='kick'?[[195,1300,.12],[166,1580,.17],[225,1850,.11],[142,1150,.20]]:
      kind==='slam'?[[97,640,.27]]:[[153,900,.12],[130,710,.16],[171,1050,.10],[142,1210,.13]];
    const [pitch,cutoff,decay]=variants[Math.floor(Math.random()*variants.length)];
    this.noise(decay,.26*s,cutoff,.6,'lowpass',120);
    this.tone(pitch,.2,'square',.20*s,50);
    this.tone(90, 0.25, 'sawtooth', 0.1 * s, 40, 0.02);
  },
  confirm(hit){this.tone(hit?550:390,.085,'triangle',.12,hit?825:515);},
  stormWarning(){
    duckMusic(.6);this.tone(108,.55,'sawtooth',.20,480);
    this.noise(.28,.17,760,1,'bandpass',3900,.15);
  },
  stormTick(seconds){
    this.tick(seconds);this.noise(.07,.11,4200,2,'bandpass',6500);
  },
  stormReveal(){
    duckMusic(.4);this.tone(139,.27,'triangle',.25,58);
    this.noise(.11,.19,3200,1.2);
  },
  stormStrike(gesture,final){
    if(gesture==='rock'){this.noise(final?.45:.23,.26,420,.65,'lowpass',65);return;}
    if(gesture==='scissors'){this.noise(.13,final?.29:.17,5500,2,'bandpass',960);return;}
    if(gesture==='paper'){this.noise(.11,.22,710,.8,'bandpass',3000);if(!final)this.hit(.65);return;}
    this.block();
  },
  block() {duckMusic(.25); this.noise(0.07, 0.12, 2400, 4, 'bandpass'); this.tone(520, 0.1, 'square', 0.06, 380); this.tone(780, 0.08, 'triangle', 0.05, null, 0.03); },
  miss() { this.tone(300, 0.25, 'triangle', 0.08, 120); },
  ko() {duckMusic(.65); this.tone(400, 0.9, 'sawtooth', 0.15, 40); this.noise(0.6, 0.12, 600, 0.5, 'lowpass', 60); },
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
const TRACK_DB=[-8,-3.4,-1.5,1,0,-.4,-.6,0,-.4,-.3,-.7,-1,-.2,0];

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
      const r = await fetch(new URL('../'+url,import.meta.url).href);
      if (r.ok) {buf = await ctx.decodeAudioData(await r.arrayBuffer());audioTrace('music',index,'decoded');}
      else {failedAt.set(index, Date.now());audioTrace('music',index,'asset-failed');}
    }
  } catch { buf = null; failedAt.set(index, Date.now());audioTrace('music',index,'decode-failed'); }        // offline, the service worker was swapping, a bad decode: try again later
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
    if(desired!==null)audioTrace('music',desired,!levels.music||musicMuted?'suppressed':'requested');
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
    src.start();audioTrace('music',desired,'scheduled-on-bus');
    stopTrack(current, FADE_S);
    current = { index: desired, src, gain };
  },
  get muted(){return musicMuted;},
  setMuted(value,persist=true){
    musicMuted=!!value;
    if(persist)save('ff-music-muted',musicMuted?'1':'0');
    applyMix();
  },
  setLightning(active) {
    if(lightningMix===!!active)return;
    lightningMix=!!active;applyMix();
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
  const away = () => sfx.setBackground(!!doc?.hidden || (!globalThis.Capacitor?.isNativePlatform?.()&&doc?.hasFocus?.()===false));
  doc?.addEventListener?.('visibilitychange', away);
  win?.addEventListener?.('blur', () => {if(!globalThis.Capacitor?.isNativePlatform?.())sfx.setBackground(true);});
  win?.addEventListener?.('focus', away);
  win?.addEventListener?.('pagehide', () => sfx.setBackground(true));
  win?.addEventListener?.('pageshow', away);
}
