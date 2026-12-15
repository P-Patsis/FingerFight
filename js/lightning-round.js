import {fingerStates} from './gestures.js';
import {statesToLandmarks} from './puppet.js';
import { effectiveMax, QUICK_SHRINK_AFTER, SHRINK_AFTER } from './logic.js';

export const RPS = Object.freeze(['rock','paper','scissors']);
export const RPS_MOVES = Object.freeze({ rock:'Meteor Crush', paper:'Mummy Wrap', scissors:'Phantom Slice' });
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

// Keep the previously established hand when a second appears. Ambiguous matches
// retain the existing classifier rejection instead of switching the committed hand.
export function selectTrackedRpsHand(sample,state){
  const hands=sample.hands??[],wrist=hand=>hand?.[0];
  if(hands.length===1&&wrist(hands[0])){
    const point=wrist(hands[0]);
    state.activeHand={x:point.x,y:point.y,side:sample.scores?.[0]?.side};
    return sample;
  }
  if(hands.length!==2||!state.activeHand)return sample;
  const last=state.activeHand;
  const candidates=hands.map((hand,index)=>{
    const point=wrist(hand),side=sample.scores?.[index]?.side;
    const distance=point&&(!last.side||!side||last.side===side)?Math.hypot(last.x-point.x,last.y-point.y):Infinity;
    return {hand,point,side,distance};
  }).sort((a,b)=>a.distance-b.distance);
  const [first,second]=candidates;
  if(first.distance>.18||second.distance-first.distance<.06)return sample;
  state.activeHand={x:first.point.x,y:first.point.y,side:first.side};
  return {...sample,hands:[first.hand]};
}

export function readRps(sample,aspect=1) {
  const reject=reason=>({value:null,confidence:0,reason});
  if(!sample?.has||!sample.hands?.length)return reject('no-hand');
  if(sample.hands.length!==1)return reject('multiple-hands');
  const valid=hand=>hand?.length===21&&hand.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!valid(sample.hands[0]))return reject('invalid-landmarks');
  const hand=sample.hands[0];
  const scale=Math.hypot((hand[9].x-hand[0].x)*aspect,hand[9].y-hand[0].y, (hand[9].z||0)-(hand[0].z||0));
  if(scale<1e-6)return reject('degenerate-hand');
  const fingers=fingerStates(hand,aspect);
  const {index,middle,ring,pinky}=fingers;
  const count=[index,middle,ring,pinky].filter(Boolean).length;
  const pairs=[[5,8],[9,12],[13,16],[17,20]];
  const reach=pairs.map(([a,b])=>Math.hypot((hand[a].x-hand[b].x)*aspect,hand[a].y-hand[b].y)/scale);
  const separation=Math.min(1,Math.hypot((hand[8].x-hand[12].x)*aspect,hand[8].y-hand[12].y)/scale);
  const scores={
    rock:count===0?1:count===1&&reach.filter(r=>r<.68).length>=3?.72:0,
    paper:count===4?1:count===3&&reach.every(r=>r>=.36)?.76:0,
    scissors:index&&middle&&!ring&&!pinky?.90+.10*separation:0,
  };
  const value=RPS.find(name=>scores[name]>0)??null;
  return {value,confidence:value?scores[value]:0,reason:value?null:'ambiguous-fingers',fingers,scores};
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


// An initial valid read is immediate. A contradictory read needs a second
// observation if it is weak, or changes between the two opposite poses.
export function confirmRpsChange(previous, pending, reading, at){
  const value=reading.value;
  if(!value)return {value,pending:pending&&at-pending.at<=350?pending:null};
  if(value===previous)return {value,pending:null};
  const opposite=(previous==='rock'&&value==='paper')||(previous==='paper'&&value==='rock');
  if(!previous||(!opposite&&reading.confidence>=.9)||pending?.value===value&&at>=pending.at&&at-pending.at<=350)
    return {value,pending:null};
  return {value:null,pending:{value,at}};
}

// The first three beats divide acquisition; Shoot is the deadline itself.
export function standaloneRpsBeat(remainingMs,durationMs){
  if(remainingMs<=0)return 3;
  return Math.max(0,Math.min(2,Math.floor((durationMs-remainingMs)*3/durationMs)));
}
