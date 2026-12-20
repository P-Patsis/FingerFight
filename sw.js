// Finger Fight service worker: lets the game install as an app and start without a network.
//  - this site's files: network first (so an update arrives at once), the cached copy when offline
//  - the hand-tracking library and model (big, versioned URLs): cache first, so they download only once
// Match traffic is WebRTC, which a service worker never sees.
const VERSION = 'ff-0306-gameplay';
const HEAVY_CACHE = 'ff-heavy';           // the 17 MB hand model lives in its own cache, so a site update never makes it download again
const SHELL = [
  'assets/audio/announcements/slash-block.ogg',
  'assets/audio/announcements/slash-draw.ogg',
  'assets/audio/announcements/slash-fight.ogg',
  'assets/audio/announcements/slash-final.ogg',
  'assets/audio/announcements/slash-hit.ogg',
  'assets/audio/announcements/slash-instruction.ogg',
  'assets/audio/announcements/slash-ko.ogg',
  'assets/audio/announcements/slash-light.ogg',
  'assets/audio/announcements/slash-lose.ogg',
  'assets/audio/announcements/slash-paper.ogg',
  'assets/audio/announcements/slash-rock.ogg',
  'assets/audio/announcements/slash-round.ogg',
  'assets/audio/announcements/slash-scissors.ogg',
  'assets/audio/announcements/slash-signature.ogg',
  'assets/audio/announcements/slash-win.ogg',
  'assets/audio/announcements/steel-block.ogg',
  'assets/audio/announcements/steel-draw.ogg',
  'assets/audio/announcements/steel-fight.ogg',
  'assets/audio/announcements/steel-final.ogg',
  'assets/audio/announcements/steel-hit.ogg',
  'assets/audio/announcements/steel-instruction.ogg',
  'assets/audio/announcements/steel-ko.ogg',
  'assets/audio/announcements/steel-light.ogg',
  'assets/audio/announcements/steel-lose.ogg',
  'assets/audio/announcements/steel-paper.ogg',
  'assets/audio/announcements/steel-rock.ogg',
  'assets/audio/announcements/steel-round.ogg',
  'assets/audio/announcements/steel-scissors.ogg',
  'assets/audio/announcements/steel-signature.ogg',
  'assets/audio/announcements/steel-win.ogg',
  'assets/audio/announcements/volt-block.ogg',
  'assets/audio/announcements/volt-draw.ogg',
  'assets/audio/announcements/volt-fight.ogg',
  'assets/audio/announcements/volt-final.ogg',
  'assets/audio/announcements/volt-hit.ogg',
  'assets/audio/announcements/volt-instruction.ogg',
  'assets/audio/announcements/volt-ko.ogg',
  'assets/audio/announcements/volt-light.ogg',
  'assets/audio/announcements/volt-lose.ogg',
  'assets/audio/announcements/volt-paper.ogg',
  'assets/audio/announcements/volt-rock.ogg',
  'assets/audio/announcements/volt-round.ogg',
  'assets/audio/announcements/volt-scissors.ogg',
  'assets/audio/announcements/volt-signature.ogg',
  'assets/audio/announcements/volt-win.ogg',
  'js/announcements/announcements.css',
  'js/announcements/artwork.mjs',
  'js/announcements/audio-adapter.mjs',
  'js/announcements/controller.mjs',
  'js/announcements/gameplay.mjs',
  'js/announcements/glyphs.mjs',
  'js/announcements/index.mjs',
  'js/announcements/registry.mjs',
  'js/announcements/sound.mjs',

  'js/combat-animation.js',
  'js/animations/registry.mjs',
  'js/animations/rps/src/animation-overlays.css',
  'js/animations/rps/src/audio-cues.mjs',
  'js/animations/rps/src/audio-generators.mjs',
  'js/animations/rps/src/catalogue.mjs',
  'js/animations/rps/src/cue-player.mjs',
  'js/animations/rps/src/cumulative-cuts.mjs',
  'js/animations/rps/src/haircut-head.mjs',
  'js/animations/rps/src/ogg-bank.mjs',
  'js/animations/rps/src/paper-fold.mjs',
  'js/animations/rps/src/playback.mjs',
  'js/animations/rps/src/registry.mjs',
  'js/animations/rps/src/revision4-visuals.mjs',
  'js/animations/rps/src/revision5-visuals.mjs',
  'js/animations/rps/src/revision7-audio.mjs',
  'js/animations/rps/src/revision7-visuals.mjs',
  'js/animations/rps/src/stone-v1.mjs',
  'js/animations/signature-final-strike/src/audio-cues.mjs',
  'js/animations/signature-final-strike/src/audio-generators.mjs',
  'js/animations/signature-final-strike/src/base-audio-generators.mjs',
  'js/animations/signature-final-strike/src/catalogue.mjs',
  'js/animations/signature-final-strike/src/cue-player.mjs',
  'js/animations/signature-final-strike/src/finisher-visuals.mjs',
  'js/animations/signature-final-strike/src/mediapipe-ghost-adapter.mjs',
  'js/animations/signature-final-strike/src/ogg-bank.mjs',
  'js/animations/signature-final-strike/src/p04-r2-visuals.mjs',
  'js/animations/signature-final-strike/src/playback.mjs',
  'js/animations/signature-final-strike/src/polish-audio.mjs',
  'js/animations/signature-final-strike/src/registry.mjs',
  'js/animations/signature-final-strike/src/revision7-audio.mjs',
  'js/animations/signature-final-strike/src/signature-visuals.mjs',
  'js/animations/signature-final-strike/src/visual-primitives.mjs',
  'THIRD_PARTY_NOTICES.txt', 'assets/title.svg', 'assets/arenas/dojo.webp','assets/arenas/neon.webp','assets/arenas/rooftops.webp','assets/arenas/volcano.webp','assets/arenas/orbit.webp','assets/arenas/train.webp','assets/arenas/snow.webp','assets/arenas/desert.webp','assets/arenas/forest.webp','assets/arenas/toys.webp','assets/arenas/ocean.webp','assets/arenas/stairs.webp','assets/arenas/factory.webp','js/arena-art.js','js/arena-terrain.js','js/title-train.js','js/paired-combat.js','js/animations/paired/sparring-v9.mjs','js/animations/paired/finger-guess-combat.mjs','js/animations/paired/combat-audio.mjs','js/arena-catalog.js','js/match-friends.js','js/friend-invites.js','account.html','js/account-page.js','js/passkey.js','js/native-auth.js','js/notifications.js','js/match-results.js','js/special-skins.js', 'js/vanish-bg.js', 'js/vanish-engine.js', 'js/cloak.js', 'js/handfx.js', 'assets/skins/comic.json', 'assets/skins/elemental.json', 'assets/skins/chameleon.json', 'assets/skins/ghost.json', 'assets/items/knuckleclaws.json', './', 'index.html', 'css/style.css', 'vendor/peerjs.min.js', 'manifest.webmanifest', 'icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png',
  'js/main.js', 'js/quick-emotes.js', 'js/results-replay.js', 'js/preview-motion.js', 'js/dev-tools.js', 'js/round-clock.js', 'js/preferences.js', 'js/cpu-presentation.js', 'js/panel-scroll.js', 'js/logic.js', 'js/match-privacy.js', 'js/peer-commit.js', 'js/lightning-round.js','js/final-combo.js', 'js/net.js', 'js/relay-renewal.js', 'js/hands.js', 'js/hand-inference.js', 'js/tracking-compat.js', 'js/performance-report.js', 'js/hand-inference-worker.js', 'js/hand-pose.js', 'js/puppet-depth.js', 'js/hand-surfaces.js', 'js/avatars.js', 'js/fighters.js',
  'js/gestures.js', 'js/audio.js', 'js/fx.js', 'js/debug.js', 'js/ice.js', 'js/names.js',
  'js/wake.js', 'js/stats.js', 'js/looks.js', 'js/colorpick.js', 'js/generated.js', 'js/puppet.js', 'js/skins.js', 'js/layers.js', 'js/particles.js', 'js/element-motion.js', 'js/charge.js', 'js/element-body.js', 'js/fit.js', 'js/computer.js', 'js/service-config.js', 'js/service.js', 'js/matchmaking.js', 'js/social.js', 'js/cosmetics.js',
  'js/inventory.js', 'js/unlock.js', 'js/sand.js', 'js/dynamics.js', 'assets/skins/manifest.json', 'assets/skins/cartoon.json', 'assets/skins/robot.json', 'assets/skins/neon.json',
  'assets/skins/paw.json', 'assets/skins/dragon.json', 'assets/skins/gauntlet.json', 'assets/skins/goldhand.json', 'assets/items/manifest.json', 'assets/items/bubbles.json', 'assets/items/electric.json', 'assets/items/embers.json', 'assets/items/fingerless.json', 'assets/items/glow.json', 'assets/items/goldring.json', 'assets/items/knight.json', 'assets/items/leather.json', 'assets/items/nailpolish.json', 'assets/items/ruby.json', 'assets/items/runes.json', 'assets/items/scar.json', 'assets/items/silverring.json', 'assets/items/sparkles.json', 'assets/items/tribal.json', 'assets/items/whiteglove.json', 'assets/skins/lowpoly.json', 'assets/skins/frog.json', 'assets/skins/duck.json', 'assets/skins/toybrick.json', 'assets/skins/mechanical.json', 'assets/skins/cyberpunk.json', 'assets/skins/flaming.json', 'assets/skins/floppy.json', 'assets/skins/gridmesh.json', 'assets/skins/painting.json', 'assets/skins/bone.json', 'assets/skins/burnbone.json', 'assets/skins/sand.json', 'assets/skins/eyes.json', 'assets/skins/inksketch.json', 'assets/items/longnails.json', 'assets/items/claws.json', 'assets/items/scissors.json', 'assets/items/boxing.json', 'assets/items/rubber.json', 'assets/items/formal.json', 'assets/items/ornate.json', 'assets/items/longfingers.json', 'assets/items/longclaws.json', 'assets/skins/hook.json'];
const EXTRA_AUDIO=['assets/audio/lightning.ogg','assets/audio/announcer/dragon/Second-Round.wav','assets/audio/announcer/dragon/Third-Round.wav','assets/audio/announcer/dragon/Victor.wav','assets/audio/announcer/dragon/dragon-Fight.wav','assets/audio/announcer/dragon/dragon-First-Round.wav','assets/audio/announcer/dragon/dragon-Knockout.wav','assets/audio/announcer/female/Female-Fight.wav','assets/audio/announcer/female/Female-KO.wav','assets/audio/announcer/female/Female-Round-One.wav','assets/audio/announcer/female/final_round.wav','assets/audio/announcer/female/game_over.wav','assets/audio/announcer/female/perfect.wav','assets/audio/announcer/female/round_2.wav','assets/audio/announcer/female/round_3.wav','assets/audio/announcer/female/round_4.wav','assets/audio/announcer/female/round_5.wav','assets/audio/announcer/female/round_6.wav','assets/audio/announcer/happy/Defeat.wav','assets/audio/announcer/happy/Final-Round.wav','assets/audio/announcer/happy/Round-1.wav','assets/audio/announcer/happy/Round-2.wav','assets/audio/announcer/happy/Round-3.wav','assets/audio/announcer/happy/mr-happy-Bonus-Round.wav','assets/audio/announcer/happy/mr-happy-Fight.wav','assets/audio/announcer/happy/mr-happy-Victory.wav'];
const HEAVY = ['https://cdn.jsdelivr.net/npm/@mediapipe/', 'https://storage.googleapis.com/mediapipe-models/'];

self.addEventListener('install', e => {
  // 'reload' = fetch from the server, never the browser's HTTP cache, so the precache cannot capture a stale file
  e.waitUntil(caches.open(VERSION).then(c => Promise.all([...SHELL,...EXTRA_AUDIO].map(u => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION && k !== HEAVY_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = req.url;
  if (HEAVY.some(p => url.startsWith(p))) {
    e.respondWith(caches.open(HEAVY_CACHE).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  const requestUrl=new URL(url);
  if (requestUrl.origin !== self.location.origin) return;
  const appPath=requestUrl.pathname.slice(new URL(self.registration.scope).pathname.length);
  if (![...SHELL,...EXTRA_AUDIO].some(path=>path.replace(/^\.\//,'')===appPath) && !/^assets\/audio\/(?:[a-z-]+|announcer\/[a-z-]+\/[a-z0-9-]+)\.ogg$/.test(appPath)) return;
  if (url.includes('/assets/audio/')) {                       // music never changes under the same name: cache first, download once
    e.respondWith(caches.open(VERSION).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) c.put(req, res.clone());
      return res;
    }));
    return;
  }
  // 'no-cache' = ask the server whether the file changed, so the page, its scripts and its styles are never a mix of two releases
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(r => r || caches.match('index.html'))));
});

// A tap opens the relevant request without accepting it.
const inviteIdOK=id=>typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id);
self.addEventListener('push',event=>{
 event.waitUntil((async()=>{
  let data;try{data=event.data?.json();}catch{return;}
  const friend=data?.type==='friend-request',turn=data?.type==='match-turn',id=turn?data.matchId:friend?data.friendId:data?.inviteId;
  if((!friend&&!turn&&data?.type!=='friend-invite')||!inviteIdOK(id)||(data.expires&&Number(data.expires)*1000<=Date.now()))return;
  const name=typeof data.name==='string'?data.name.slice(0,24):'A friend';
  await self.registration.showNotification('Finger Fight',{body:turn?'Your turn against '+name:name+(friend?' sent you a friend request':' invited you to play'),icon:new URL('icons/icon-192.png','icons/icon-512.png','icons/maskable-512.png',self.registration.scope).href,tag:id,data:{type:data.type,inviteId:data.inviteId,friendId:data.friendId,matchId:data.matchId}});
 })());
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();const data=event.notification.data,friend=data?.type==='friend-request',turn=data?.type==='match-turn',id=turn?data.matchId:friend?data.friendId:data?.inviteId;if(!inviteIdOK(id))return;
 event.waitUntil((async()=>{
  const target=new URL('./',self.registration.scope);target.hash=(turn?'match-turn=':friend?'friend-request=':'invite=')+id;
  const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  const existing=windows.find(client=>{try{const url=new URL(client.url);return url.origin===target.origin&&url.pathname.startsWith(target.pathname)&&!url.pathname.endsWith('account.html');}catch{return false;}});
  if(existing){await existing.focus();existing.postMessage({...data,type:data.type});}else await self.clients.openWindow(target.href);
 })());
});
