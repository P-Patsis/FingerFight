// A bounded four-account staging campaign. Uses the interactive peer and the
// same staging passkey verifier as staging-smoke. The report contains no tokens.
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {writeFile} from 'node:fs/promises';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {authenticator} from '../backend/test/authenticator.mjs';
import {effectiveMin, effectiveMax} from '../js/logic.js';
import {newCode} from '../js/net.js';
import {rpsHand} from '../js/lightning-round.js';
import {stagingName, stagingOrigin} from './staging-target.mjs';
import {testRandom} from './test-peer-random.mjs';

const args=Object.fromEntries(process.argv.slice(2).map(arg=>arg.replace(/^--/,'').split('=')));
const seed=args.seed??'ff089-first';
const ownerSlot=args['owner-slot']===undefined?null:Number(args['owner-slot'])-1;
assert.ok(ownerSlot===null||Number.isInteger(ownerSlot)&&ownerSlot>=0&&ownerSlot<4,'--owner-slot must be 1–4');
assert.ok(/^[\w.-]{1,64}$/.test(seed),'Use a short seed of letters, digits, dots or hyphens');
const only=args.matches===undefined?null:new Set(args.matches.split(',').map(Number));
assert.ok(!only||[...only].every(n=>Number.isInteger(n)&&n>=1&&n<=20),'--matches takes comma-separated match indices from 1–20');
const selected=Array.from({length:20},(_,i)=>i+1).filter(i=>!only||only.has(i));
const path=args.report??'fingerfight-staging-campaign-'+seed+'.json';
const report={seed,staging:stagingOrigin,started:new Date().toISOString(),planned:selected.length,selected,scenarios:[],matches:[],resources:{apiRequests:0,apiResponseBytes:0,byOperation:{}}};
const peers=[],accounts=[],requestTimes=[];
let stopping=false;
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{stopping=true;});
await writeFile(path,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
const checkpoint=()=>writeFile(path,JSON.stringify(report,null,2)+'\n');
function failure(error){
 if(error.code==='ERR_ASSERTION')return error.message.split('\n')[0];
 return String(error.message).replace(/[\r\n].*/,'').slice(0,180);
}
async function scenario(name,activity){
 try{report.scenarios.push({name,status:'pass',detail:await activity()});}
 catch(error){report.scenarios.push({name,status:'fail',detail:failure(error)});}
 await checkpoint();
}

async function api(player,url,method='GET',body,expected=200){
 // Leave room for WebRTC peers, cleanup and ordinary staging users.
 while(requestTimes.length&&Date.now()-requestTimes[0]>=60000)requestTimes.shift();
 while(requestTimes.length>=100){
  await sleep(Math.max(1,60001+requestTimes[0]-Date.now()));
  while(requestTimes.length&&Date.now()-requestTimes[0]>=60000)requestTimes.shift();
 }
 if(report.resources.apiRequests>=500&&!(url==='/me'&&method==='DELETE')&&!url.startsWith('/auth/login'))throw Error('Campaign API budget reached');
 requestTimes.push(Date.now());
 const key=method+' '+url.replace(/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}/g,':id');
 const counter=report.resources.byOperation[key]??={requests:0,status:{}};
 counter.requests++;report.resources.apiRequests++;
 const response=await fetch(stagingOrigin+url,{method,redirect:'error',
  headers:{Origin:stagingOrigin,...(player?.token?{Authorization:'Bearer '+player.token}:{}),...(body?{'Content-Type':'application/json'}:{})},
  body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000),
 });
 counter.status[response.status]=(counter.status[response.status]??0)+1;
 const text=await response.text();
 report.resources.apiResponseBytes+=Buffer.byteLength(text);
 assert.equal(response.status,expected,key+' returned unexpected HTTP '+response.status);
 return JSON.parse(text);
}
async function register(number){
 const name='FF-Test-0'+number;
 const player={name,device:await authenticator(new URL(stagingOrigin).hostname,stagingOrigin)};
 Object.assign(player,await api(null,'/players/session','POST',{name},201));
 accounts.push(player);
 const {id,options}=await api(player,'/auth/register/options','POST',{});
 Object.assign(player,await api(player,'/auth/register/verify','POST',{id,response:await player.device.register(options.challenge)}));
 return player;
}

function client(player){
 const child=fork(fileURLToPath(new URL('two-client-playtest.mjs',import.meta.url)),['--opponent'],{
  env:{...process.env,FF_TEST_CLIENT:player.name,FF_TEST_SEED:seed},
  stdio:['ignore','ignore','ignore','ipc'],
 });
 const pending=new Map();
 let sequence=0,gone=false;
 child.on('message',message=>pending.get(message.id)?.(message));
 child.on('exit',()=>{
  gone=true;
  for(const done of pending.values())done({error:'Fixture process exited'});
 });
 const call=(action,value)=>new Promise((resolve,reject)=>{
   if(gone||!child.connected){reject(Error('Fixture process unavailable'));return;}
   const id=++sequence;
   const timeout=setTimeout(()=>{pending.delete(id);reject(Error('Timed out: '+action));},45000);
   pending.set(id,message=>{
    clearTimeout(timeout);pending.delete(id);
    if(message.error)reject(Error(message.error));else resolve(message.result);
   });
   child.send({id,action,value},error=>{
    if(error)pending.get(id)?.({error:'Fixture IPC closed'});
   });
 });
 return {child,call,command:line=>call('command',line),state:()=>call('state'),trace:()=>call('trace')};
}

async function waitFor(sample,predicate,label,ms=45000){
 const end=Date.now()+ms;
 while(Date.now()<end&&!stopping){
  const state=await sample();
  if(predicate(state))return state;
  await sleep(500);
 }
 throw Error(label+' did not complete within its deadline');
}

const rounds=[
 [[0,1],[2,3]],[[0,2],[1,3]],[[0,3],[1,2]],
];
const order=testRandom(seed,'pairings');
const pairsFor=(block)=>rounds[(block+order(0,3))%rounds.length].map(pair=>order(0,2)?[...pair].reverse():pair);
async function liveMatch(ids,mode,index){
 const participants=[...ids];
 if(participants[0]===ownerSlot)participants.reverse();
 const [a,b]=participants.map(i=>peers[i]);
 const owner=participants[1]===ownerSlot;
 const started=Date.now();
 const result={index,kind:'private-live',mode,players:participants.map(i=>i===ownerSlot?'Owner':accounts[i].name)};
 try{
  await Promise.all([a,...(owner?[]:[b])].map(peer=>peer.call('match-seed',index)));
  await a.command('create '+mode);
  await a.call('rules',{fingers:mode==='lightning'?5:2,hits:mode==='lightning'?2:1});
  const code=await a.call('room');
  if(owner)process.stdout.write(JSON.stringify({ownerJoinCode:code,mode,index})+'\n');
  const joined=owner?null:b.command('join '+code).catch(error=>error);
  await waitFor(a.state,s=>s.pendingGuest,'staging guest arrival',owner?120000:35000);
  await a.command('accept');
  if(!owner){
   const joinResult=await joined;
   if(joinResult instanceof Error)throw joinResult;
   await waitFor(b.state,s=>s.connected&&s.screen==='lobby','guest lobby');
   if(index===1){await b.command('ready');await b.command('cancel-ready');assert.equal((await b.state()).ready.guest,false);}
   await b.command('ready');
  }
  await a.command('ready');
  await waitFor(a.state,s=>s.screen==='game','match start',owner?120000:35000);
  if(index===1&&!owner){
   await waitFor(a.state,s=>s.phase==='guess','fault window');
   await b.command('delay 250');await b.command('duplicate');
  }
  if(index===2&&!owner){
   await waitFor(b.state,s=>s.phase==='guess','reconnect window');
   await b.command('disconnect');await b.command('reconnect');
   const recovered=await waitFor(b.state,s=>s.connected&&!s.reconnecting,'channel recovery',20000);
   result.recovery=Boolean(recovered.connected);
  }
  // A drawn Lightning round can be followed by several non-scoring rounds.
  // Include the negotiated introductions in the engineering fixture budget.
  const resultBudget=owner||mode==='lightning'?240000:145000;
  const ended=await waitFor(a.state,s=>s.screen==='over','live match results',resultBudget);
  if(!owner){
   const remote=await waitFor(b.state,s=>s.screen==='over','guest results',30000);
   assert.deepEqual(ended.health,remote.health,'Live health diverged');
   assert.deepEqual(ended.history.map(x=>x.input),remote.history.map(x=>x.input),'Disclosed inputs diverged');
   assert.equal(ended.winner,remote.winner,'Live winner diverged');
   assert.deepEqual(ended.history.map(x=>x.animation),remote.history.map(x=>x.animation),'Played animation IDs diverged');
   const gestureRounds=ended.history.filter(entry=>entry.poses);
   const remoteRounds=remote.history.filter(entry=>entry.poses);
   assert.deepEqual(gestureRounds.map(entry=>entry.poses),remoteRounds.map(entry=>entry.poses),
     'Revealed puppet poses diverged');
   for(const entry of gestureRounds)for(const side of ['host','guest']){
    const gesture=entry.input[side];
    assert.deepEqual(entry.poses[side],gesture?[rpsHand(gesture)]:[],
      'Revealed puppet does not match the committed gesture');
   }
   result.lightningRounds=gestureRounds.length;
   if(result.lightningRounds){
    const [hostSelections,guestSelections]=await Promise.all([a,b].map(peer=>peer.call('attack-selections')));
    assert.equal(hostSelections.length,result.lightningRounds,'Missing approved animation assignments');
    assert.deepEqual(hostSelections,guestSelections,'Announced animation IDs diverged');
    result.attackSelections=hostSelections;
   }
   result.finalStrike=ended.finalMove??remote.finalMove??null;
   assert.equal(ended.room,remote.room,'Private sessions disagree');
   assert.equal(remote.resources.photoPayloads,0,'Guest emitted photographic payload');
  }
  assert.equal(ended.resources.photoPayloads,0,'Host emitted photographic payload');
  result.status='pass';result.state=ended;
 }catch(error){result.status='fail';result.error=failure(error);}
 finally{
  result.durationMs=Date.now()-started;
  result.trace=await Promise.all([a,...(owner?[]:[b])].map(peer=>peer.trace().catch(()=>[])));
  result.lastState=await a.state().catch(()=>null);
  await Promise.allSettled([a,...(owner?[]:[b])].map(peer=>peer.command('leave')));
 }
 return result;
}

async function friends(a,b){
 const edge=await api(a,'/friends','POST',{code:b.user.code},201);
 await api(b,'/friends/'+edge.id,'PATCH',{accept:true});
}
async function turnMatch(ids,mode,index){
 const [a,b]=ids.map(i=>accounts[i]);
 const started=Date.now(),result={index,kind:'turn-based',mode,players:[a.name,b.name]};
 try{
  const settings={gameMode:mode,hits:1,maxFingers:2};
  const {match}=await api(a,'/async-matches','POST',{opponent:b.user.id,settings});
  const url='/async-matches/'+match.id;
  const outsider=accounts.find(p=>p!==a&&p!==b);
  await api(outsider,url,'GET',undefined,404);
  let {match:state}=await api(b,url,'POST',{revision:0,accept:true});
  const inputs=new Map([a,b].map(player=>[player,testRandom(seed,player.name+':turn:'+index)]));
  for(let n=1;state.state==='active'&&n<=14&&!stopping;n++){
   const [first,second]=n%2?[a,b]:[b,a];
   const pick=player=>{
    const draw=inputs.get(player);
    return mode==='rps'?['rock','paper','scissors'][draw(0,3)]:
      draw(effectiveMin(state.settings??settings,n),effectiveMax(state.settings??settings,n)+1);
   };
   // Draw independently before either request. The second input never depends on the first.
   const value=pick(first),guess=pick(second);
   ({match:state}=await api(first,url,'POST',{revision:state.revision,value}));
   const pending=(await api(second,url)).match;
   assert.equal(pending.answer,undefined,'Opponent choice leaked before disclosure');
   assert.equal(pending.yourTurn,true,'The second turn was assigned incorrectly');
   ({match:state}=await api(second,url,'POST',{revision:pending.revision,value:guess}));
  }
  assert.equal(state.state,'done','Turn match exceeded its round budget');
  const [left,right]=await Promise.all([api(a,url),api(b,url)]);
  assert.deepEqual(left.match.history,right.match.history,'Turn result history diverged');
  assert.deepEqual(left.match.health,[...right.match.health].reverse(),'Turn result health diverged');
  assert.notEqual(left.match.won,right.match.won,'Turn match winners disagree');
  result.status='pass';result.health=left.match.health;result.rounds=left.match.history.length;
 }catch(error){result.status='fail';result.error=failure(error);}
 result.durationMs=Date.now()-started;
 return result;
}

async function readAccounting(){
 if(!args.accounting)return {status:'not-requested'};
 try{
  const {cfRequest}=await import('./cf-api.mjs');
  const {default:target}=await import('../backend/deploy-target.json',{with:{type:'json'}});
  const endpoint='/accounts/'+target.account_id+'/d1/database';
  const {result:dbs}=await cfRequest(endpoint+'?per_page=100');
  const db=dbs.find(entry=>entry.name===stagingName);
  assert.ok(db?.uuid&&db.uuid!==target.database_id,'Staging database binding mismatch');
  const sql=`SELECT (SELECT count(*) FROM queue_tickets WHERE expires>unixepoch()) AS active_tickets,
    (SELECT count(*) FROM turn_credential_slots WHERE expires>unixepoch()) AS active_slots,
    (SELECT count(*) FROM turn_credentials WHERE expires>unixepoch() AND revoked=0) AS active_turn_credentials,
    (SELECT coalesce(sum(issued),0) FROM turn_budget_windows) AS issued,
    (SELECT coalesce(sum(reported_bytes),0) FROM turn_budget_windows) AS reported_bytes`;
  const {result}=await cfRequest(endpoint+'/'+db.uuid+'/query',{method:'POST',body:{sql}});
  return result[0].results[0];
 }catch{return {status:'unavailable',detail:'Staging D1 accounting requires the project Cloudflare login'};}
}

try{
 report.resources.before=await readAccounting();
 for(let number=1;number<=4;number++)await register(number);
 assert.equal(new Set(accounts.map(a=>a.user.id)).size,4,'Fixture identities must be independent');
 for(const account of accounts){
  const peer=client(account);
  peers.push(peer);
  await peer.call('account',{token:account.token,user:account.user});
 }
 await scenario('Friend requests, invitations and block exclusion',async()=>{
  for(let i=0;i<4;i++)for(let j=i+1;j<4;j++)await friends(accounts[i],accounts[j]);
  const [a,b]=accounts;
  const code=newCode();
  const {id}=await api(a,'/invites','POST',{target:b.user.id,code},201);
  assert.equal((await api(b,'/invites/'+id,'PATCH',{accept:true})).code,code,'Wrong invitation code');
  await api(a,'/blocks','POST',{target:b.user.id});
  await api(b,'/invites','POST',{target:a.user.id,code},403);
  await api(a,'/blocks/'+b.user.id,'DELETE');
  await friends(a,b);
  return 'All friends accepted, invitation accepted, and blocked invitation rejected';
 });
 const queue=[];
 for(const player of accounts){
  const clientId=crypto.randomUUID();
  try{queue.push((await api(player,'/queue/join','POST',{client:clientId},503)).code??'pre-0.2.89-disabled');}
  catch(error){
   await api(player,'/queue/cancel','POST',{client:clientId}).catch(()=>{});
   queue.push(failure(error));
  }
 }
 report.scenarios.push({name:'Four-account random matchmaking and queue block exclusion',status:'blocked',
   detail:'Staging queue/relay is closed or unavailable. Admission only was probed, with no pairing or relay issuance.',responses:queue});
 await checkpoint();
 for(let block=0;block<2&&!stopping;block++){
  const pairings=pairsFor(block);
  const modes=block===0?['finger','rps']:['lightning','rps'];
  const finished=(await Promise.all(pairings.map((ids,i)=>selected.includes(1+2*block+i)?liveMatch(ids,modes[i],1+2*block+i):null))).filter(Boolean);
  if(finished.length===2&&finished.every(row=>row.state)&&finished[0].state.room===finished[1].state.room)throw Error('Parallel live rooms shared the same identity');
  report.matches.push(...finished);await checkpoint();
 }
 for(let block=0;block<8&&!stopping;block++){
  const results=(await Promise.all(pairsFor(block).map((ids,i)=>{
   const index=5+2*block+i;
   return selected.includes(index)?turnMatch(ids,(block+i)%2?'rps':'finger',index):null;
  }))).filter(Boolean);
  report.matches.push(...results);await checkpoint();
 }
}catch(error){
 report.scenarios.push({name:'Campaign orchestration',status:'fail',detail:failure(error)});
}finally{
 report.resources.clients=await Promise.all(peers.map(peer=>peer.state().then(state=>state.resources).catch(()=>null)));
 report.resources.after=await readAccounting();
 for(const peer of peers)peer.child.kill();
 report.cleanup=[];
 for(const player of accounts){
  try{await api(player,'/me','DELETE',{confirm:true});report.cleanup.push({account:player.name,status:'deleted'});}
  catch{
   try{
    const {id,options}=await api(null,'/auth/login/options','POST',{});
    Object.assign(player,await api(null,'/auth/login/verify','POST',{id,response:await player.device.login(options.challenge)}));
    await api(player,'/me','DELETE',{confirm:true});
    report.cleanup.push({account:player.name,status:'deleted'});
   }catch(error){report.cleanup.push({account:player.name,status:'pending',detail:failure(error)});}
  }
 }
 report.ended=new Date().toISOString();
 await checkpoint();
}
process.stdout.write(JSON.stringify({report:path,attempted:report.matches.length,passed:report.matches.filter(x=>x.status==='pass').length})+'\n');
if(report.matches.some(x=>x.status==='fail')||report.scenarios.some(x=>x.status==='fail')||report.matches.length!==selected.length)process.exitCode=1;
