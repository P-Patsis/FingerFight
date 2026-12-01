import {effectiveMin,effectiveMax,liveRoundSeconds,normalizeSettings,other,pointerFor,resolveRound,trackIdle} from '../js/logic.js';
import {lightningBefore,resolveRps,RPS} from '../js/lightning-round.js';
import {QueueError} from './matchmaking.mjs';

const sides=['host','guest'];
const hex=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
const exact=(object,fields)=>object&&typeof object==='object'&&!Array.isArray(object)&&
  Object.keys(object).length===fields.length&&fields.every(key=>Object.hasOwn(object,key));
const need=(ok,status,message)=>{if(!ok)throw new QueueError(status,message);};
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
const MAX_AGE=30*60_000;
const REVEAL_MS=8000;
const READY_MS=60_000;
const RESULT_MS=3000;
const MAX_ROUNDS=100;

export async function liveCommitment({match,event,player,role,value,nonce}){
  const encoded=new TextEncoder().encode(JSON.stringify(['fingerfight-live',1,match,event,player,role,value,nonce]));
  const hash=await crypto.subtle.digest('SHA-256',encoded);
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}

function terminal(s,winner,reason,now){
  Object.assign(s,{phase:'ended',winner,reason,deadline:now});
}

function startRound(s,now){
  s.event++;
  s.lightning=s.settings.lightning!==false&&!s.lightningPlayed&&s.round===lightningBefore(s.settings);
  s.pointer=s.lightning?null:pointerFor(s.round);
  s.input={};
  s.commit={};
  s.phase='commit';
  s.deadline=Math.min(s.expires,now+(s.lightning?10:liveRoundSeconds(s.settings,s.round))*1000);
}

function resolve(s,now){
  const pointer=s.pointer;
  const values=Object.fromEntries(sides.map(side=>[side,s.input[side]?.value??null]));
  const result=s.lightning?resolveRps(values.host,values.guest):
    resolveRound({pointer,count:values[pointer],guess:values[other(pointer)],noHand:values[pointer]===null});
  s.result={event:s.event,round:s.round,lightning:s.lightning,values,...result};
  if(result.target)s.health[result.target]-=result.damage;
  if(result.target&&s.health[result.target]===0)return terminal(s,other(result.target),'knockout',now);
  if(!s.lightning){
    const verdict=trackIdle(s.idle,{host:values.host===null,guest:values.guest===null});
    s.idle=verdict.idle;
    if(verdict.forfeit)return terminal(s,other(verdict.forfeit),'inactive',now);
    if(s.idle.host>=5||s.round>=MAX_ROUNDS)return terminal(s,null,'round-limit',now);
  }
  s.phase='result';
  s.deadline=Math.min(s.expires,now+RESULT_MS);
}

function advance(s,now){
  if(s.phase==='ended'||now<s.deadline)return false;
  if(now>=s.expires)terminal(s,null,'expired',now);
  else if(s.phase==='ready'){
    terminal(s,null,'ready-timeout',now);
  }else if(s.phase==='commit'){
    // A missing commitment counts as an implicit, unrevealable no-input.
    if(Object.keys(s.commit).length){s.phase='reveal';s.deadline=Math.min(s.expires,now+REVEAL_MS);}
    else resolve(s,now);
  }else if(s.phase==='reveal'){
    const withheld=sides.filter(side=>s.commit[side]&&!Object.hasOwn(s.input,side));
    if(withheld.length)terminal(s,withheld.length===1?other(withheld[0]):null,'withheld-reveal',now);
    else resolve(s,now);
  }else{
    if(s.lightning)s.lightningPlayed=true;
    else s.round++;
    startRound(s,now);
  }
  return true;
}

async function apply(s,action,side,match,now){
  if(!action)return false;
  const {type}=action;
  if(type==='concede'){
    need(exact(action,['version','type','event'])&&action.event===s.event,409,'Wrong event');
    if(s.phase==='ended')return false;
    terminal(s,s.phase==='ready'?null:other(side),'conceded',now);
    return true;
  }
  if(type==='ready'){
    need(exact(action,['version','type'])&&s.phase==='ready',409,'Not accepting readiness');
    if(s.ready[side])return false;
    s.ready[side]=true;
    if(s.ready.host&&s.ready.guest)startRound(s,now);
    return true;
  }
  need(action.event===s.event,409,'Wrong event');
  if(type==='commit'){
    need(exact(action,['version','type','event','commitment'])&&hex(action.commitment),400,'Invalid commitment');
    if(s.commit[side]===action.commitment)return false;
    need(s.phase==='commit'&&!s.commit[side],409,'Commitment closed or locked');
    s.commit[side]=action.commitment;
    if(s.commit.host&&s.commit.guest){s.phase='reveal';s.deadline=Math.min(s.expires,now+REVEAL_MS);}
    return true;
  }
  need(type==='reveal'&&exact(action,['version','type','event','value','nonce'])&&hex(action.nonce),400,'Invalid reveal');
  need(s.phase==='reveal'&&s.commit[side],409,'Reveal unavailable');
  const value=action.value;
  const valid=s.lightning?RPS.includes(value):
    Number.isInteger(value)&&value>=effectiveMin(s.settings,s.round)&&value<=effectiveMax(s.settings,s.round);
  need(value===null||valid,400,'Invalid selection');
  const role=s.lightning?'rps':s.pointer===side?'pointer':'guesser';
  need(await liveCommitment({match:match.id,event:s.event,player:match[side],role,value,nonce:action.nonce})===s.commit[side],409,'Commitment mismatch');
  if(s.input[side])return false;
  s.input[side]={value};
  if(sides.every(seat=>!s.commit[seat]||s.input[seat]))resolve(s,now);
  return true;
}

function view(s,row,side,now){
  return {id:row.match_id,version:1,revision:row.revision,serverTime:now,side,
    kind:s.kind,settings:s.settings,phase:s.phase,event:s.event,round:s.round,pointer:s.pointer,
    lightning:!!s.lightning,range:s.lightning?null:[effectiveMin(s.settings,s.round),effectiveMax(s.settings,s.round)],
    ready:s.ready,deadline:s.deadline,health:s.health,winner:s.winner??null,reason:s.reason??null,
    committed:sides.filter(seat=>s.commit[seat]),revealed:sides.filter(seat=>s.input[seat]),result:s.result??null};
}

export async function liveAuthority(db,user,id,method,action,now=Date.now()){
  need(method==='GET'||method==='POST',405,'Method not allowed');
  need(method==='GET'||action?.version===1,400,'Unsupported live protocol');
  const match=await q(db,`SELECT m.*, EXISTS(SELECT 1 FROM queue_pairs WHERE id=m.id) AS queued
    FROM matches m WHERE m.id=? AND (m.host=? OR m.guest=?)
    AND NOT EXISTS(SELECT 1 FROM async_matches a WHERE a.id=m.id)`,id,user,user).first();
  need(match,404,'Match not found');
  need(!await q(db,`SELECT 1 FROM blocks WHERE (actor=? AND target=?) OR (actor=? AND target=?)`,
    match.host,match.guest,match.guest,match.host).first(),403,'Connection unavailable');
  const side=match.host===user?'host':'guest';
  let row=await q(db,'SELECT * FROM live_authority WHERE match_id=?',id).first();
  if(!row&&method==='POST'&&action.type==='ready'){
    need(match.state==='active'&&now-match.created*1000<MAX_AGE,409,'Match unavailable');
    const settings=normalizeSettings(JSON.parse(match.settings));
    const state={settings,kind:match.queued?'random':'private',phase:'ready',round:1,event:0,
      ready:{host:false,guest:false},health:{host:settings.hits,guest:settings.hits},idle:{host:0,guest:0},
      commit:{},input:{},expires:now+MAX_AGE,deadline:now+READY_MS};
    await q(db,`INSERT OR IGNORE INTO live_authority(match_id,revision,deadline,snapshot)
      SELECT id,0,?,? FROM matches WHERE id=? AND state='active'
      AND NOT EXISTS(SELECT 1 FROM turns WHERE match_id=?)
      AND NOT EXISTS(SELECT 1 FROM match_results WHERE match_id=?)
      AND NOT EXISTS(SELECT 1 FROM live_turn_checkpoints WHERE match_id=?)`,state.deadline,JSON.stringify(state),id,id,id,id).run();
    row=await q(db,'SELECT * FROM live_authority WHERE match_id=?',id).first();
  }
  need(row,404,'Live state unavailable');
  for(let i=0;i<5;i++){
    const state=JSON.parse(row.snapshot);
    // Settle expired phases before evaluating a client action. Late input never rolls a transition back.
    const changed=advance(state,now);
    if(!changed&&!(await apply(state,method==='POST'?action:null,side,match,now)))return view(state,row,side,now);
    const updated=await q(db,`UPDATE live_authority SET revision=revision+1,deadline=?,snapshot=?,
      terminal=?,winner=?,hp_host=?,hp_guest=?,round=? WHERE match_id=? AND revision=? RETURNING *`,
      state.deadline,JSON.stringify(state),+(state.phase==='ended'),match[state.winner]??null,
      state.health.host,state.health.guest,state.round,id,row.revision).first();
    if(updated){
      if(changed&&method==='POST')throw new QueueError(409,'Deadline elapsed. Fetch the current state.');
      return view(state,updated,side,now);
    }
    row=await q(db,'SELECT * FROM live_authority WHERE match_id=?',id).first();
    need(row,404,'Live state unavailable');
  }
  throw new QueueError(409,'Concurrent event. Fetch the current state.');
}

export async function expireLiveMatches(db,now=Date.now()){
  const due=await q(db,`SELECT l.match_id,m.host FROM live_authority l JOIN matches m ON m.id=l.match_id
    WHERE l.terminal=0 AND l.deadline<=? ORDER BY l.deadline LIMIT 5`,now).all();
  for(const row of due.results){
    try{await liveAuthority(db,row.host,row.match_id,'GET',null,now);}
    catch(error){
      if(error.status!==403)throw error;
      await q(db,`UPDATE live_authority SET terminal=1,revision=revision+1,winner=NULL,
        snapshot=json_set(snapshot,'$.phase','ended','$.reason','blocked','$.winner',NULL)
        WHERE match_id=? AND terminal=0`,row.match_id).run();
    }
  }
}
