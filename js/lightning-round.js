import {statesToLandmarks} from './puppet.js';
import { effectiveMax, QUICK_SHRINK_AFTER, SHRINK_AFTER } from './logic.js';

export const RPS = Object.freeze(['rock','paper','scissors']);
export const RPS_MOVES = Object.freeze({ rock:'Ground Breaker', paper:'Palm Storm', scissors:'Cross Strike' });
export const CHANT_MS = 2400;
export const EXPLAIN_MS = 2000;
export const WARNING_MS = 2000;
export const SHOOT_MS = 5000;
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

export function readRps(sample,aspect=1) {
  const reject=reason=>({value:null,confidence:0,reason});
  if(!sample?.has||!sample.hands?.length)return reject('no-hand');
  if(sample.hands.length!==1)return reject('multiple-hands');
  const valid=hand=>hand?.length===21&&hand.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!valid(sample.hands[0]))return reject('invalid-landmarks');
  const world=sample.worlds?.[0];
  const palm=valid(world)?world:sample.hands[0];
  const scale=palm===world?1:aspect;
  const point=p=>[p.x*scale,p.y,Number.isFinite(p.z)?p.z*scale:0];
  const points=palm.map(point);
  const delta=(a,b)=>points[b].map((n,i)=>n-points[a][i]);
  const length=v=>Math.hypot(...v);
  const dist=(a,b)=>length(delta(a,b));
  const palmSize=dist(0,9);
  if(palmSize<1e-6)return reject('degenerate-hand');
  // The four finger chains identify the gesture. Thumb placement and finger spacing vary naturally.
  const fingers=[5,9,13,17].map(a=>{
    const lengthSum=dist(a,a+1)+dist(a+1,a+2)+dist(a+2,a+3);
    if(lengthSum<palmSize*.13)return NaN;
    return dist(a,a+3)/lengthSum;
  });
  if(fingers.some(n=>!Number.isFinite(n)))return reject('degenerate-hand');
  const openness=fingers.map(n=>Math.max(0,Math.min(1,(n-.59)/.25)));
  const [index,middle,ring,pinky]=openness;
  const mean=openness.reduce((a,b)=>a+b,0)/4;
  const separation=Math.min(1,dist(8,12)/Math.max(dist(5,9),palmSize*.15));
  const scores=[['rock',1-mean],['paper',mean],['scissors',
    .55*Math.min(index,middle)+.40*(1-Math.max(ring,pinky))+.05*separation]];
  scores.sort((a,b)=>b[1]-a[1]);
  const [[value,confidence],[,second]]=scores;
  return confidence>=.67&&confidence-second>=.09?
    {value,confidence,reason:null}:reject('ambiguous-fingers');
}
export const classifyRps=(sample,aspect)=>readRps(sample,aspect).value;

export const RPS_WINDOW_MS=170;
export const RPS_FRESH_MS=340;
export const RPS_SETTLE_MS=70;
export function pushRpsFrame(history,reading,at,start,end){
  if(!Number.isFinite(at)||at<start||at>=end||at<(history.at(-1)?.at??-Infinity))return history;
  return [...history.filter(frame=>frame.at>=at-RPS_FRESH_MS),{...reading,at}];
}
export function deadlineGesture(history,end){
  const frames=history.filter(frame=>frame.at<end&&frame.at>=end-RPS_FRESH_MS&&frame.value);
  for(let i=frames.length-1;i>=0;i--){
    const latest=frames[i];
    if(latest.confidence>=.80||frames.slice(0,i).some(frame=>frame.value===latest.value&&latest.at-frame.at<=RPS_WINDOW_MS))return latest;
  }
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
    return [[440,858],[315,755],[267,669],[354,590],[505,581],
      [251,547],[235,443],[267,481],[309,556],
      [390,510],[375,411],[416,448],[438,543],
      [514,520],[519,418],[556,455],[550,565],
      [631,551],[660,471],[684,514],[647,600]];
  }
  return pose.map(([x,y])=>[Math.round(x*1.33+100),y]);
}


// All clocks are in the same domain. The acquisition owner supplies one deadline.
export function acceptInput(previous, value, sample, at, start, end) {
  if(value==null||!Number.isFinite(at)||at<start||at>=end||at<(previous?.at??-Infinity))return previous;
  return {value,sample,at};
}
