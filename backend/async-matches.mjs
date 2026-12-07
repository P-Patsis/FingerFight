import { RPS, resolveRps } from '../js/lightning-round.js';
import { effectiveMin, effectiveMax, normalizeSettings, pointerFor, resolveRound, applyResult, newGame } from '../js/logic.js';
import { QueueError } from './matchmaking.mjs';

const week = 7 * 86400;
const q = (db, sql, ...params) => db.prepare(sql).bind(...params);
const require = (condition, status, message) => { if (!condition) throw new QueueError(status, message); };
const columns = `m.id,m.host,m.guest,m.settings,m.round,m.hp_host,m.hp_guest,m.state,m.winner,
 m.created,a.revision,a.phase,a.answer,a.deadline,a.last_round,h.name AS host_name,g.name AS guest_name`;
const tables = `async_matches a JOIN matches m ON m.id=a.id
 JOIN users h ON h.id=m.host JOIN users g ON g.id=m.guest`;
const unblocked = `NOT EXISTS(SELECT 1 FROM blocks b WHERE
 (b.actor=m.host AND b.target=m.guest) OR (b.actor=m.guest AND b.target=m.host))`;
const actor = match => {
 if (match.phase === 'invite') return match.guest;
 const pointer = match[pointerFor(match.round)];
 return match.phase === 'point' ? pointer : pointer === match.host ? match.guest : match.host;
};
async function checkCapacity(db,player,now){
 const row=await q(db,`SELECT count(*) AS total FROM matches m JOIN async_matches a ON a.id=m.id
  WHERE (m.host=? OR m.guest=?) AND m.state IN ('pending','active') AND a.deadline>?`,player,player,now).first();
 require(row.total<24,429,'Active turn-based match limit reached');
}
const opponent = (match, player) => player === match.host ? match.guest : match.host;

function publicState(match, player, now) {
 const settings=JSON.parse(match.settings);
 const expired = match.deadline <= now && ['pending','active'].includes(match.state);
 return {
  id: match.id, revision: match.revision, phase: match.phase, deadline: match.deadline,
  opponentId:opponent(match,player),
  opponent: player === match.host ? match.guest_name : match.host_name,
  gameMode:settings.gameMode??'finger', settings, lastActivity:match.revision?match.deadline-week:match.created,
  round: match.round, state: expired ? 'expired' : match.state,
  yourTurn: !expired && ['pending','active'].includes(match.state) && actor(match) === player,
  health: player === match.host ? [match.hp_host,match.hp_guest] : [match.hp_guest,match.hp_host],
  won: match.winner === player, lastRound: match.last_round ? JSON.parse(match.last_round) : null,
  min: effectiveMin(JSON.parse(match.settings),match.round), max: effectiveMax(JSON.parse(match.settings),match.round),
 };
}

function enqueue(db, id, revision, recipient, time) {
 return q(db,`INSERT OR IGNORE INTO async_push(id,match_id,revision,device_id,next_attempt)
  SELECT lower(hex(randomblob(16))),a.id,a.revision,d.id,? FROM async_matches a
  JOIN matches m ON m.id=a.id AND m.state IN ('pending','active')
  JOIN push_devices d ON d.user_id=? AND d.user_id IN (m.host,m.guest) WHERE a.id=? AND a.revision=?`,time,recipient,id,revision);
}

async function checkpointRoute(db,user,id,action,data,{friendPair,notify},now){
 const match=await q(db,`SELECT m.* FROM matches m WHERE m.id=? AND (m.host=? OR m.guest=?)
  AND NOT EXISTS(SELECT 1 FROM queue_pairs p WHERE p.id=m.id) AND ${unblocked}`,id,user.id,user.id).first();
 require(match,404,'Live friend match not found');
 require(!await q(db,'SELECT 1 FROM live_authority WHERE match_id=?',id).first(),409,'Authoritative matches cannot use a peer checkpoint');
 const readAsync=()=>q(db,`SELECT ${columns} FROM ${tables} WHERE m.id=?`,id).first();
 const existing=await readAsync();
 if(existing)return {match:publicState(existing,user.id,now)};
 require(match.state==='active'||(match.state==='pending'&&action==='checkpoint'),409,'Live match is no longer active');
 await friendPair(db,match.host,match.guest);
 if(action==='checkpoint'){
  require(data.settings&&typeof data.settings==='object'&&Array.isArray(data.rounds)&&data.rounds.length<=500,400,'Invalid live score');
  const settings=normalizeSettings(data.settings);
  require(settings.continueByTurn===true,400,'Turn-based continuation is off');
  require(data.rounds.every((pair,index)=>Array.isArray(pair)&&pair.length===2&&pair.every(value=>
   value===null||Number.isInteger(value)&&value>=effectiveMin(settings,index+1)&&value<=effectiveMax(settings,index+1))),400,'Invalid live score');
  await q(db,`INSERT INTO live_turn_checkpoints(match_id,player,settings,rounds,length)
   SELECT ?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM async_matches WHERE id=?)
   ON CONFLICT(match_id,player) DO UPDATE SET rounds=excluded.rounds,length=excluded.length
   WHERE excluded.length>live_turn_checkpoints.length AND excluded.settings=live_turn_checkpoints.settings`,
   id,user.id,JSON.stringify(settings),JSON.stringify(data.rounds),data.rounds.length,id).run();
  return {ok:true};
 }
 const rows=(await q(db,'SELECT settings,rounds FROM live_turn_checkpoints WHERE match_id=?',id).all()).results;
 require(rows.length===2&&rows[0].settings===rows[1].settings,409,'Both players must enable turn-based continuation');
 const settings=JSON.parse(rows[0].settings),[left,right]=rows.map(row=>JSON.parse(row.rounds));
 let round=1,game=newGame(settings),last=null;
 for(const pair of left){
  const remote=right[round-1];
  if(!remote||pair[0]!==remote[0]||pair[1]!==remote[1])break;
  const [answer,guess]=pair;
  game=applyResult(game,resolveRound({pointer:pointerFor(round),count:answer??0,guess,noHand:answer===null}));
  require(!game.over,409,'The live match already finished');
  last=JSON.stringify({round,answer,guess});
  round++;
 }
 require(round<=500,409,'The match reached the round limit');
 const next=match[pointerFor(round)];
 await db.batch([
  q(db,`INSERT OR IGNORE INTO async_matches(id,phase,deadline,last_round)
   SELECT id,'point',?,? FROM matches WHERE id=? AND state='active'
   AND NOT EXISTS(SELECT 1 FROM match_results r WHERE r.match_id=matches.id)`,now+week,last,id),
  q(db,`UPDATE matches SET round=?,hp_host=?,hp_guest=?,settings=? WHERE id=? AND changes()=1`,
   round,game.health.host,game.health.guest,rows[0].settings,id),
  enqueue(db,id,0,next,now),
 ]);
 const saved=await readAsync();
 require(saved,409,'The live match already finished');
 notify();
 return {match:publicState(saved,user.id,now)};
}

export async function asyncMatchRoute(db, user, path, method, data, {friendPair, allowedPair, rate, notify}) {
 const now = Math.floor(Date.now()/1000);
 const read = id => q(db,`SELECT ${columns} FROM ${tables}
  WHERE m.id=? AND (m.host=? OR m.guest=?) AND ${unblocked}`,id,user.id,user.id).first();
 if(path==='/async-matches/room'&&method==='POST'){
  require(/^T[A-HJ-NP-Z2-9]{16}$/.test(data?.code||''),400,'Invalid turn-based code');
  const existing=await q(db,'SELECT host FROM async_room_codes WHERE code=?',data.code).first();
  require(!existing||existing.host===user.id,409,'Code already in use');
  const settings=JSON.stringify(normalizeSettings(data.settings||{}));
  if(existing){
   await q(db,`UPDATE async_room_codes SET settings=? WHERE code=? AND host=? AND expires>?
    AND NOT EXISTS(SELECT 1 FROM matches WHERE id=async_room_codes.match_id)`,settings,data.code,user.id,now).run();
  }else{
   await rate(db,'async-room:'+user.id,20,3600);
   await q(db,'INSERT INTO async_room_codes(code,match_id,host,settings,expires) VALUES(?,?,?,?,?)',
    data.code,crypto.randomUUID(),user.id,settings,now+week).run();
  }
  return {code:data.code};
 }
 if(path==='/async-matches/redeem'&&method==='POST'){
  require(/^T[A-HJ-NP-Z2-9]{16}$/.test(data?.code||''),400,'Invalid turn-based code');
  const room=await q(db,'SELECT * FROM async_room_codes WHERE code=? AND expires>?',data.code,now).first();
  require(room,404,'This code has expired or could not be found');
  const guest=data.opponent===undefined?user.id:data.opponent;
  if(data.opponent!==undefined){
   require(user.id===room.host,403,'Only the host can invite a friend');
   await friendPair(db,room.host,guest);
  }else await allowedPair(db,room.host,guest);
  if(!await read(room.match_id)){await checkCapacity(db,room.host,now);await checkCapacity(db,guest,now);}
  const result=await db.batch([
   q(db,`INSERT OR IGNORE INTO matches(id,host,guest,settings,hp_host,hp_guest,created)
    SELECT match_id,host,?,settings,json_extract(settings,'$.hits'),json_extract(settings,'$.hits'),?
    FROM async_room_codes WHERE code=? AND expires>?`,guest,now,room.code,now),
   q(db,`INSERT OR IGNORE INTO async_matches(id,deadline) SELECT id,? FROM matches
    WHERE id=? AND guest=?`,now+week,room.match_id,guest),
   ...(data.opponent===undefined?[]:[enqueue(db,room.match_id,0,guest,now)]),
  ]);
  const match=await read(room.match_id);
  require(match&&match.guest===guest,409,'Someone has already used this code');
  if(result[0].meta.changes&&data.opponent!==undefined)notify();
  return {match:publicState(match,user.id,now)};
 }
 if (path === '/async-matches' && method === 'GET') {
  const rows = await q(db,`SELECT ${columns} FROM ${tables} WHERE (m.host=? OR m.guest=?)
   AND ${unblocked} ORDER BY m.state IN ('pending','active') AND a.deadline>? DESC,a.deadline DESC LIMIT 100`,user.id,user.id,now).all();
  return {matches: rows.results.map(match => publicState(match,user.id,now))};
 }
 if (path === '/async-matches' && method === 'POST') {
  require(typeof data?.opponent==='string',400,'Choose a friend');
  await friendPair(db,user.id,data.opponent);
  await checkCapacity(db,user.id,now);await checkCapacity(db,data.opponent,now);
  await rate(db,'async-match:'+user.id,15,3600);
  const id=crypto.randomUUID(), settings=normalizeSettings(data.settings||{});
  await db.batch([
   q(db,'INSERT INTO matches(id,host,guest,settings,hp_host,hp_guest,created) VALUES(?,?,?,?,?,?,?)',
    id,user.id,data.opponent,JSON.stringify(settings),settings.hits,settings.hits,now),
   q(db,'INSERT INTO async_matches(id,deadline) VALUES(?,?)',id,now+week),
   enqueue(db,id,0,data.opponent,now),
  ]);
  notify();
  return {match: publicState(await read(id),user.id,now)};
 }
 const checkpoint=/^\/async-matches\/([a-f0-9-]{36})\/(checkpoint|continue)$/.exec(path);
 if(checkpoint&&method==='POST')return checkpointRoute(db,user,checkpoint[1],checkpoint[2],data,{friendPair,notify},now);
 const id = /^\/async-matches\/([a-f0-9-]{36})$/.exec(path)?.[1];
 require(id,404,'Match not found');
 const match = await read(id);
 require(match,404,'Match not found');
 if (method==='GET') {
  const history=(await q(db,'SELECT result FROM async_round_history WHERE match_id=? ORDER BY round DESC LIMIT 100',id).all()).results;
  return {match:{...publicState(match,user.id,now),history:history.reverse().map(row=>JSON.parse(row.result))}};
 }
 require(method==='POST',405,'Method not allowed');
 require(match.deadline>now && ['pending','active'].includes(match.state),409,'The match is no longer active');
 require(data.revision===match.revision && (data.concede===true||actor(match)===user.id),409,'The turn has already changed');
 let phase=match.phase, answer=null, round=match.round, host=match.hp_host, guest=match.hp_guest;
 let state='active', winner=null, last=match.last_round;
 if(data.concede===true){state=match.state==='pending'?'abandoned':'done';winner=state==='done'?opponent(match,user.id):null;}
 else if (phase==='invite') {
  require(typeof data.accept==='boolean',400,'Choose whether to accept the match');
  state=data.accept?'active':'abandoned';
  phase='point';
 } else {
  const settings=JSON.parse(match.settings), value=data.value;
  const rps=settings.gameMode==='rps';
  const input=rps?RPS.indexOf(value):value;
  require(rps?input>=0:Number.isInteger(input)&&input>=effectiveMin(settings,round)&&input<=effectiveMax(settings,round),400,'Choose a valid input');
  if (phase==='point') {phase='guess';answer=input;}
  else {
   const pointer=pointerFor(round);
   if(rps){
    const values={[pointer]:RPS[match.answer],[pointer==='host'?'guest':'host']:value};
    const result=resolveRps(values.host,values.guest);
    if(result.target==='host')host--;
    else if(result.target==='guest')guest--;
    last=JSON.stringify({round,gameMode:'rps',values,...result});
   }else{
    if(input===match.answer){if(pointer==='host')host--;else guest--;}
    last=JSON.stringify({round,answer:match.answer,guess:input});
   }
   winner=host===0?match.guest:guest===0?match.host:null;
   state=winner?'done':round>=500?'abandoned':'active';
   if(state==='active')round++;
   phase='point';
  }
 }
 const revision=match.revision+1, next=actor({...match,phase,round});
 const writes=await db.batch([
  q(db,`UPDATE async_matches SET revision=?,phase=?,answer=?,deadline=?,last_round=?
   WHERE id=? AND revision=? AND deadline>?`,revision,phase,answer,now+week,last,id,match.revision,now),
  q(db,`UPDATE matches SET state=?,winner=?,round=?,hp_host=?,hp_guest=?
   WHERE id=? AND changes()=1`,state,winner,round,host,guest,id),
  ...(last&&last!==match.last_round?[q(db,`INSERT OR IGNORE INTO async_round_history(match_id,round,result)
   SELECT ?,?,? WHERE changes()=1`,id,match.round,last)]:[]),
  ...(state==='active'&&(next!==user.id||match.phase==='invite')?[enqueue(db,id,revision,next,now)]:[]),
 ]);
 require(writes[0].meta.changes===1,409,'The turn has already changed');
 notify();
 return {match: publicState(await read(id),user.id,now)};
}
