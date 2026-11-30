import {statesToLandmarks} from './puppet.js';
import { effectiveMax, QUICK_SHRINK_AFTER, SHRINK_AFTER } from './logic.js';
import { fingerStates } from './gestures.js';

export const RPS = Object.freeze(['rock','paper','scissors']);
export const RPS_MOVES = Object.freeze({ rock:'Ground Breaker', paper:'Palm Storm', scissors:'Cross Strike' });
export const CHANT_MS = 2400;
export const EXPLAIN_MS = 2000;
export const WARNING_MS = 2000;
export const SHOOT_MS = 3000;
export const LIGHTNING_MS = EXPLAIN_MS + CHANT_MS + SHOOT_MS;
export const STABLE_MS = 150;
const UNCLASSIFIED_GRACE_MS = 350;
const MAX_SAMPLE_GAP_MS = 700;
const BEATS = { rock:'scissors', paper:'rock', scissors:'paper' };

export function lightningBefore(settings) {
  const after=settings.quickRounds?QUICK_SHRINK_AFTER:SHRINK_AFTER;
  if(settings.shrink){
    for(let n=2;n<=after+1;n++)if(effectiveMax(settings,n)<effectiveMax(settings,n-1))return n;
  }
  return 3;
}

export function classifyRps(sample,aspect=1) {
  if(!sample?.has||sample.hands?.length!==1)return null;
  if(sample.hands[0]?.length!==21)return null;
  if(Number.isFinite(sample.scores?.[0]?.score)&&sample.scores[0].score<.65)return null;
  const {thumb,index,middle,ring,pinky}=fingerStates(sample.hands[0],aspect);
  if(!thumb&&!index&&!middle&&!ring&&!pinky)return 'rock';
  if(thumb&&index&&middle&&ring&&pinky)return 'paper';
  if(!thumb&&index&&middle&&!ring&&!pinky)return 'scissors';
  return null;
}

export function observeRps(previous,value,at) {
  if(!value)return previous&&at-previous.last<=UNCLASSIFIED_GRACE_MS?previous:null;
  if(!previous||previous.value!==value||at-previous.last>MAX_SAMPLE_GAP_MS)return {value,first:at,last:at,frames:1};
  return {...previous,last:at,frames:previous.frames+1};
}

export const stableRps = sample => !!sample&&sample.frames>=3&&sample.last-sample.first>=STABLE_MS;

export function resolveRps(host,guest) {
  const winner=host===guest?null:!guest||BEATS[host]===guest?'host':'guest';
  const gesture=winner==='host'?host:winner==='guest'?guest:null;
  return {winner,gesture,move:RPS_MOVES[gesture]||'Clash',target:winner==='host'?'guest':winner==='guest'?'host':null,damage:winner?1:0};
}

export async function rpsDigest(ticket,lock) {
  const bytes=new TextEncoder().encode(JSON.stringify([ticket,lock.value,lock.salt]));
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
}

export function rpsHand(value) {
  return {thumb:value==='paper',index:value!=='rock',middle:value!=='rock',ring:value==='paper',pinky:value==='paper'};
}

export function rpsPose(value){
  const pose=statesToLandmarks(rpsHand(value));
  if(value==='rock'){
    // Knuckle ridge and curled fingertips sit over the palm. Thumb crosses the curled fingers.
    return [[440,858],[315,755],[270,645],[337,549],[468,572],
      [251,547],[223,440],[263,464],[305,564],
      [390,510],[375,402],[416,432],[438,551],
      [514,520],[519,418],[556,455],[550,565],
      [631,551],[660,471],[684,514],[647,600]];
  }
  return pose.map(([x,y])=>[Math.round(x*1.33+100),y]);
}
