import { ARENA_AUDIO, BACKGROUNDS, arenaTrack, playableArena } from './arena-catalog.js';
import { cleanFit } from './fit.js';
import { COMIC_LABELS } from './handfx.js';
// Pure game rules. No DOM, no network: everything here is testable with `node --test`.
//
// A round: one player is the POINTER (holds up fingers), the other is the GUESSER (guesses the total number
// of fingers). Roles swap every round. Both sides run resolveRound() on the same inputs, so both get the same answer.

export const DEFAULTS = Object.freeze({ seconds: 5, hits: 2, maxFingers: 5, background: 0, music: 0, shrink: true });
export const ARENAS = BACKGROUNDS.length;
const MUSIC_TRACKS = ARENA_AUDIO.length;
export const LIMITS = Object.freeze({ seconds: [3, 20], hits: [1, 10], maxFingers: [1, 10] });
export const MAX_FINGERS = 10;

/** Gestures the camera can recognise. They never score; they are only shown (or filtered out) at the reveal. */
export const GESTURES = ['middle', 'moutza', 'sideways'];   // 'moutza' (open palm) is still ACCEPTED from older clients but is no longer detected, shown or filtered
/** The only gestures the rude-gesture filter hides. An open palm is a normal five and is never filtered. */
export const RUDE_GESTURES = Object.freeze(['middle', 'sideways']);

export const other = side => (side === 'host' ? 'guest' : 'host');

/** Round 1 = host points, round 2 = guest points, and so on. */
export const pointerFor = round => (round % 2 === 1 ? 'host' : 'guest');

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** Cleans settings that came from a text box or from the network. */
export function normalizeSettings(s = {}) {
  const n = k => (Number.isFinite(Number(s[k])) ? Math.round(Number(s[k])) : DEFAULTS[k]);
  const background=playableArena(Math.max(0,Math.min(ARENAS-1,n('background'))));
  return {
    ...(s.gameMode==='rps'?{gameMode:'rps',...(['a','b','fixed'].includes(s.rpsTiming)?{rpsTiming:s.rpsTiming}:{})}:{}),
    seconds: clamp(n('seconds'), LIMITS.seconds),
    hits: clamp(n('hits'), LIMITS.hits),
    maxFingers: clamp(n('maxFingers'), LIMITS.maxFingers),   // quicker matches: both players only use 0..maxFingers
    background,
    ...(s.musicMode==='arena'||s.musicMode==='random'||s.musicMode==='specific'?{musicMode:s.musicMode}:{}),
    music: s.musicMode==='arena'||s.music==null?arenaTrack(background):arenaTrack(Math.max(0,Math.min(MUSIC_TRACKS-1,n('music')))),
    ...(s.continueByTurn===true?{continueByTurn:true}:{}),
    ...(s.quickRounds===true?{quickRounds:true}:{}),
    ...(s.adaptiveTimer===true?{adaptiveTimer:true}:{}),
    ...(s.finalCombo===false?{finalCombo:false}:{}),
    ...(s.lightning===false?{lightning:false}:{}),
    shrink: s.shrink === undefined ? DEFAULTS.shrink : s.shrink === true,                                // explicit false disables the default reduction
  };
}

// ---- reduce fingers over time (optional host setting) --------------------------------------------------------------
// Rounds 1–4 retain the limit. Following pairs of turns use 4, then 3, then 2 (for default settings).
export const SHRINK_AFTER = 4;
export const SHRINK_EVERY = 2;
export const QUICK_SHRINK_AFTER = 2;
export function withoutLivePacing(settings){
  const {quickRounds,adaptiveTimer,lightning,...unchanged}=settings;
  return unchanged;
}
export const LIVE_TIMERS = Object.freeze([6,5,5,4,4,3]);
export function liveRoundSeconds(settings,round){
  return settings.adaptiveTimer===true ? LIVE_TIMERS[Math.min(LIVE_TIMERS.length-1,Math.max(0,round-1))] : normalizeSettings(settings).seconds;
}
export function standaloneRpsSeconds(settings,round){
  if(settings.rpsTiming==='fixed')return settings.seconds;
  return round===1?4:settings.rpsTiming==='b'?2:3;
}
export const SHRINK_FLOOR = 2;

/** Text for the banner when the ceiling is lower in round [round] than in the round before; '' when it did not change. */
export function shrinkNotice(settings, round) {
  const n = Number(round) || 1;
  if (n < 2) return '';
  const now = effectiveMax(settings, n);
  return now < effectiveMax(settings, n - 1) ? 'Up to ' + now + ' fingers' : '';
}

/** The finger limit for round [round] (1-based): the host's maxFingers, or less once the shrink option is on. */
export function effectiveMax(settings, round) {
  const normalized=normalizeSettings(settings),max = normalized.maxFingers;
  if (!normalized.shrink) return max;
  const after=normalized.quickRounds?QUICK_SHRINK_AFTER:SHRINK_AFTER;
  const drop = Math.max(0, Math.floor((Math.max(1, Number(round) || 1) - after + SHRINK_EVERY - 1) / SHRINK_EVERY));
  return Math.min(max, Math.max(SHRINK_FLOOR, max - drop));
}

/** At the shrinking floor require an actual 1/2-finger choice; a fist is no longer a valid answer/guess. */
export function effectiveMin(settings,round){return normalizeSettings(settings).shrink&&effectiveMax(settings,round)<=SHRINK_FLOOR?1:0;}

// ---- anti-grief: a player who shows no hand for IDLE_ROUNDS rounds in a row forfeits ------------------------------
export const LEGACY_IDLE_ROUNDS = 3;
export const IDLE_ROUNDS = 5;    // consecutive rounds with no detected hand before the match is forfeited (a warning comes one round earlier)

export const newIdle = () => ({ host: 0, guest: 0 });

/**
 * Updates the idle counters after a round. [noHand] = {host: bool, guest: bool}: true when that player showed no hand
 * (as pointer: no answer; as guesser: no guess). Seeing a hand resets the counter.
 * @returns {{idle: {host:number, guest:number}, warn: string[], forfeit: 'host'|'guest'|null}}
 */
export function trackIdle(idle, noHand, limit = IDLE_ROUNDS) {
  const next = { host: noHand.host ? idle.host + 1 : 0, guest: noHand.guest ? idle.guest + 1 : 0 };
  const warn = ['host', 'guest'].filter(s => next[s] === limit - 1);
  const gone = ['host', 'guest'].filter(s => next[s] >= limit);
  return { idle: next, warn, forfeit: gone.length === 1 ? gone[0] : null };   // both idle at once: nobody forfeits (nobody is being left waiting)
}

export function newGame(settings) {
  const st = normalizeSettings(settings);
  return { settings: st, round: 0, health: { host: st.hits, guest: st.hits }, over: false, winner: null };
}

/**
 * Outcome of one round. Only a correct guess scores.
 *  - a closed fist is a real 0 (a hand was seen with no fingers up) and can be guessed like any number
 *  - NO HAND AT ALL is "no answer" (pointer) or "no guess" (guesser): the round is a miss, nobody takes damage
 *  - guess equals the pointer's count -> the guesser hits the pointer for 1
 *  - anything else                    -> a miss
 * @returns {{target: 'host'|'guest'|null, damage: number, reason: string}}
 */
export function resolveRound({ pointer, count, guess, noHand }) {   // gestures are deliberately not an input: they never score
  if (noHand) return { target: null, damage: 0, reason: 'nohand' };                              // nothing to guess
  if (guess === null || guess === undefined) return { target: null, damage: 0, reason: 'noguess' };   // nothing guessed
  if (guess === count) return { target: pointer, damage: 1, reason: 'correct' };
  return { target: null, damage: 0, reason: 'miss' };
}

/** Applies a resolved round to the game and returns a new game state. */
export function applyResult(game, result) {
  const health = { ...game.health };
  if (result.target) health[result.target] = Math.max(0, health[result.target] - result.damage);
  const dead = ['host', 'guest'].filter(s => health[s] === 0);
  return { ...game, health, over: dead.length > 0, winner: dead.length === 1 ? other(dead[0]) : null };
}

/** Short text for the result banner. [me] is 'host' or 'guest'. */
export function describe(result, pointer, me) {
  const guesser = other(pointer);
  const iAmPointer = pointer === me;
  switch (result.reason) {
    case 'correct': return iAmPointer ? 'Your opponent guessed right.' : 'You guessed right.';
    case 'nohand': return iAmPointer ? 'Keep your hand in view.' : 'Your opponent’s hand was out of view.';
    case 'noguess': return guesser === me ? 'Show your guess before time runs out.' : 'Your opponent ran out of time.';
    default: return guesser === me ? 'Your opponent blocked the attack.' : 'You blocked the attack.';
  }
}

// ---------------------------------------------------------------------------------------------
// Checks for anything that arrives from the other player's phone. Never trust the network.
// ---------------------------------------------------------------------------------------------

const MAX_PHOTO_CHARS = 150_000;

/**
 * How a player's hand is shown to the opponent: the whole matrix of choices. The first two never involve camera pixels;
 * the "photo-" ones put the player's real photo behind the skeleton / puppet and exist in private (friends) matches only.
 */
export const VIEWS = ['skeleton', 'puppet', 'photo-skeleton', 'photo-puppet'];
export const SAFE_VIEWS = ['skeleton', 'puppet'];          // the only ones allowed against a random opponent
/** Views older versions of the game sent. Still ACCEPTED from an older phone (and shown as the nearest new view), never offered or sent. */
export const LEGACY_VIEWS = { avatar: 'puppet', blur: 'photo-skeleton', photo: 'photo-skeleton' };
/** The view to show for any received value, or null when it is unknown. */
export const normalizeView = v => (VIEWS.includes(v) ? v : (LEGACY_VIEWS[v] || null));
/** The options a player may pick for a kind of match: strangers get the drawn views only, never a photo. */
export const viewsFor = kind => (kind === 'random' ? SAFE_VIEWS : VIEWS);
/** A view that is allowed against a random opponent (drawn from finger data on the receiver's phone). */
export const isSafeView = v => SAFE_VIEWS.includes(normalizeView(v));
/** What a stranger gets of a chosen view: the drawn twin (photo + puppet -> puppet), never a photo. */
export const safeViewOf = v => (viewOf(v).endsWith('puppet') ? 'puppet' : 'skeleton');
/** A saved or stored choice -> a current view (older saved values are mapped; unknown gives the puppet). */
export const viewOf = v => normalizeView(v) || 'puppet';
/** The camera-image warning belongs to the photo views ONLY (they send a real JPEG); skeleton and puppet send finger data, never a picture. */
export const CAMERA_WARNING = 'Warning: this sends a real photo of you to your opponent.';
/** The camera starts by itself when a player creates or joins a room (one try; after a failure the button is shown instead and
 *  nothing retries behind the player's back). */
export const autoCameraWanted = ({ ready, busy, failed } = {}) => !ready && !busy && !failed;

/** The per-round instruction for the shower (pointer) and for the guesser. */
export const TURN_SHOW = 'Show fingers';
export const TURN_GUESS = 'Guess the count';
export const turnMessage = pointing => (pointing ? TURN_SHOW : TURN_GUESS);
/** How long the HIT! feedback stays up (it was 1300 ms; half a second longer so it is hard to miss). */
export const HIT_MS = 2800;
export const cameraWarning = v => (normalizeView(v) !== null && !isSafeView(v) ? CAMERA_WARNING : '');
export const RANDOM_SLOTS = 8;                              // shared matchmaking slots (see main.js)

/** A display name: letters, digits, space and _ . - only, at most 12 characters. */
/** Names are shown as plain text only, so almost any language is fine. What is removed, and why:
 *  - control, invisible-format (including right-to-left override tricks), private-use and unassigned characters
 *  - "<" and ">" (markup), and pile-ups of combining marks (a name must not grow tall over the screen)
 *  Letters of every script (Latin, Greek, Chinese, Arabic, ...), numbers, spaces, symbols such as $ * # & ' and emoji
 *  (including flags and joined emoji) stay. The limit counts what a person sees as one character, not bytes. */
export const NAME_MAX = 12;
const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = t => (segmenter ? Array.from(segmenter.segment(t), x => x.segment) : Array.from(t));
export function sanitizeName(s, max = NAME_MAX) {
  const t = String(s ?? '').normalize('NFC').replace(/[\p{Z}\s]+/gu, ' ')
    .replace(/[\p{Cc}\p{Cf}\p{Co}\p{Cn}\p{Cs}<>]/gu, c => (c === '\u200d' ? c : ''))       // keep only the joiner used inside emoji
    .replace(/\u200d(?![\p{Extended_Pictographic}])/gu, '').replace(/(?<![\p{Extended_Pictographic}\ufe0f])\u200d/gu, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .replace(/[\p{Z}\s]+/gu, ' ').trim();
  const cut = graphemes(t).slice(0, max).join('').trim();
  return cut || 'Fighter';
}

export const validGuess = g => g === null || (Number.isInteger(g) && g >= 0 && g <= MAX_FINGERS);

/** Empty (no photo) or a small inline JPEG. Nothing else: no links, no SVG. */
export const validPhoto = p => typeof p === 'string'
  && (p === '' || (p.startsWith('data:image/jpeg;base64,') && p.length <= MAX_PHOTO_CHARS));

const FINGER_KEYS = ['thumb', 'index', 'middle', 'ring', 'pinky'];
/** At most two hands, each with exactly the five finger flags as booleans. */
export const validHands = h => Array.isArray(h) && h.length <= 2
  && h.every(x => !!x && typeof x === 'object' && Object.keys(x).length === 5 && FINGER_KEYS.every(k => typeof x[k] === 'boolean'));
/** Hand landmarks for the skeleton view: at most two hands of 21 [x, y] points, integers 0..1000. */
export const validLandmarks = l => l === null || (Array.isArray(l) && l.length <= 2
  && l.every(hand => Array.isArray(hand) && hand.length === 21
    && hand.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isInteger(v) && v >= 0 && v <= 1000))));

/**
 * The picture part of a reveal or a guess: how to show the sender's hand. The finger data (`hands`) is always
 * present, so the receiver can draw a cartoon hand itself. With [allowPhoto] false (random opponents, or the
 * receiver chose not to see photos) any message carrying a photo is rejected.
 */
const COS_KEYS = ['tone', 'tattoo', 'nails', 'ring', 'glove'];
/** The optional cosmetics of a picture: {tone, tattoo, nails, ring, glove} item ids (only those keys, 1-12 lower-case letters). The receiver
 *  draws them from its own copies, so an id it does not know is simply not drawn; nothing else can travel in this field. */
export const validCos = c => c === undefined || c === null
  || (typeof c === 'object' && !Array.isArray(c) && Object.keys(c).length <= COS_KEYS.length
    && Object.entries(c).every(([k, v]) => COS_KEYS.includes(k) && typeof v === 'string' && /^[a-z]{1,12}$/.test(v)));

/** The worn items of a picture: `lay`, a list of at most 12 {id, c?, k?}: an item id (1-12 lower-case letters), optionally ONE plain #rrggbb colour `c`
 *  and a whole-number effect intensity `k` (1-10). Nothing else can travel in it; the receiver draws from its own copies in this order. `bc` is the
 *  base hand's colour (plain #rrggbb), `sk` the colour of the skeleton lines. There are no gradients any more; a phone still on the previous version may
 *  send a second stop (`d` in a `lay` entry, `bd` beside `bc`): it is still checked as a plain #rrggbb so such a picture is not refused, and then ignored. */
const HEX6 = /^#[0-9a-fA-F]{6}$/;
export const validLay = l => l === undefined || l === null
  || (Array.isArray(l) && l.length <= 12 && l.every(e => e && typeof e === 'object' && !Array.isArray(e)
    && Object.keys(e).every(k => k === 'id' || k === 'c' || k === 'd' || k === 'k') && typeof e.id === 'string' && /^[a-z]{1,12}$/.test(e.id)
    && (e.c === undefined || (typeof e.c === 'string' && HEX6.test(e.c)))
    && (e.d === undefined || (e.c !== undefined && typeof e.d === 'string' && HEX6.test(e.d)))
    && (e.k === undefined || (Number.isInteger(e.k) && e.k >= 1 && e.k <= 10))));
/** Which way each sent hand faced: `bk`, at most 2 entries, true = the back of the hand toward the camera, false = the palm, null = unknown. */
export const validBk = b => b === undefined || b === null || (Array.isArray(b) && b.length <= 2 && b.every(x => x === true || x === false || x === null));
// Depth and nail visibility are optional so earlier app versions still interoperate.
// PeerJS BinaryPack can decode an omitted optional field as null.
const validPoseData = (value,hands,size,test) => value==null||
  (Array.isArray(hands)&&Array.isArray(value)&&value.length===hands.length&&
   value.every(values=>values===null||(Array.isArray(values)&&values.length===size&&values.every(test))));
/** The skeleton style `ss`: an id like any cosmetic id; one this version does not know is drawn as the classic skeleton (so a newer phone's style never gets a picture refused). */
export const validSs = s => s === undefined || s === null || (typeof s === 'string' && /^[a-z]{1,12}$/.test(s));
/** The generated-hand numbers: `gc` Geometric detail (1-5) and `sd` Painting seed (0-999999), whole numbers only. They only pick which shapes a hand program draws. */
export const validFit = f=>f===undefined||f===null||!!cleanFit(f);
export const validGc = g => g === undefined || g === null || (Number.isInteger(g) && g >= 1 && g <= 5);
export const validComicBursts = b => b === undefined || b === null || (Array.isArray(b) && b.length <= 2 && b.every(e => e && typeof e === 'object' && !Array.isArray(e) && Object.keys(e).every(k => ['s','x','y'].includes(k)) && COMIC_LABELS.includes(e.s) && Number.isInteger(e.x) && e.x >= 0 && e.x <= 1000 && Number.isInteger(e.y) && e.y >= 0 && e.y <= 1000));
export const validElement = e => e === undefined || e === null || ['water', 'fire', 'earth', 'air'].includes(e);
export const validNl = n => n === undefined || n === null || (Number.isInteger(n) && n >= 0 && n <= 10);
export const validFi = f => f === undefined || f === null || (Number.isInteger(f) && f >= 1 && f <= 10);
export const validSd = d => d === undefined || d === null || (Number.isInteger(d) && d >= 0 && d <= 999999);
export const validBc = c => c === undefined || c === null || (typeof c === 'string' && HEX6.test(c));

export function validPicture(m, allowPhoto) {
  return !!m && normalizeView(m.view) !== null
    && typeof m.skin === 'string' && /^[a-z]{1,12}$/.test(m.skin)
    && validHands(m.hands) && validLandmarks(m.lm) && validCos(m.cos) && validLay(m.lay) && validBc(m.bc) && validBc(m.bd) && validBc(m.sk) && validSs(m.ss) && validFit(m.fit) && validGc(m.gc) && validSd(m.sd) && validFi(m.fi) && validNl(m.nl) && validElement(m.el) && validComicBursts(m.cb) && validBk(m.bk)
    && validPoseData(m.dz,m.lm,21,z=>Number.isInteger(z)&&Math.abs(z)<=1500)
    && validPoseData(m.pd,m.lm,21,z=>Number.isInteger(z)&&Math.abs(z)<=1500)
    && validPoseData(m.nf,m.lm,5,n=>n===null||(Array.isArray(n)&&n.length===3&&n.every(v=>Number.isInteger(v)&&Math.abs(v)<=100)))
    && validPoseData(m.nv,m.lm,5,n=>typeof n==='boolean')
    && typeof m.ar === 'number' && m.ar >= 0.3 && m.ar <= 3
    && validPhoto(m.photo) && (allowPhoto || m.photo === '')
    && (allowPhoto || isSafeView(m.view));
}

/** The pointer's answer: {count, gesture, noHand} + picture. */
export function validReveal(m, allowPhoto = true) {
  return !!m && typeof m === 'object'
    && Number.isInteger(m.count) && m.count >= 0 && m.count <= MAX_FINGERS
    && typeof m.noHand === 'boolean'
    && (m.gesture === undefined || m.gesture === null || GESTURES.includes(m.gesture))
    && validPicture(m, allowPhoto);
}

/** The guesser's answer: their guess is the number of fingers they held up (null = no hand seen: no guess) + picture. */
export const validGuessMsg = (m, allowPhoto = true) => !!m && typeof m === 'object' && validGuess(m.guess)
  && (m.gesture === undefined || m.gesture === null || GESTURES.includes(m.gesture))
  && validPicture(m, allowPhoto);
