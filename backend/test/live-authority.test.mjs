import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createApp,digest} from '../worker.mjs';
import {liveAuthority,liveCommitment,expireLiveMatches} from '../live-authority.mjs';
import {openDB} from '../sqlite.mjs';

async function fixture(t){
  const db=openDB();
  t.after(()=>db.close());
  db.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  const clock=Date.now();
  const players=[];
  for(const letter of ['A','B','C']){
    const id=crypto.randomUUID(),token=letter.repeat(43);
    await db.prepare('INSERT INTO users VALUES(?,?,?,?,?)').bind(id,letter,letter,1,0).run();
    await db.prepare('INSERT INTO sessions(hash,user_id,expires) VALUES(?,?,?)')
      .bind(await digest(token),id,Math.floor(clock/1000)+7200).run();
    players.push({id,token});
  }
  const [host,guest,outsider]=players;
  const match=crypto.randomUUID();
  await db.prepare(`INSERT INTO matches(id,host,guest,settings,hp_host,hp_guest,state,created)
    VALUES(?,?,?,?,?,?,'active',?)`).bind(match,host.id,guest.id,
    JSON.stringify({seconds:5,hits:1,quickRounds:true}),1,1,Math.floor(clock/1000)).run();
  const route=(player,action,offset=0)=>liveAuthority(db,player.id,match,action?'POST':'GET',
    action?{version:1,...action}:null,clock+offset);
  const open=async()=>{await route(host,{type:'ready'});return route(guest,{type:'ready'});};
  const seal=async(player,event,role,value,override={})=>{
    const nonce=Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
    const commitment=await liveCommitment({match,event,player:player.id,role,value,nonce,...override});
    return {commit:{type:'commit',event,commitment},reveal:{type:'reveal',event,value,nonce}};
  };
  return {db,clock,match,host,guest,outsider,route,open,seal};
}

test('authenticated seat, strict mutations, emergency switches and route isolation',async t=>{
  const {db,host,guest,outsider,match}=await fixture(t);
  const env={DB:db,LIVE_AUTHORITY_ENABLED:'true'};
  const worker=createApp();
  const request=(path,token,body)=>worker.fetch(new Request('https://local.invalid'+path,{
    method:body===undefined?'GET':'POST',headers:token?{Authorization:'Bearer '+token}:{},
    body:body===undefined?undefined:JSON.stringify(body)
  }),env);
  const path='/matches/'+match+'/live';
  for(const token of [undefined,'X'.repeat(43)])assert.equal((await request(path,token)).status,401);
  assert.equal((await request(path,outsider.token,{version:1,type:'ready'})).status,404);
  assert.equal((await request(path,host.token,{version:1,type:'ready'})).status,200);
  assert.equal((await request(path,guest.token,{version:1,type:'ready'})).status,200);
  for(const field of ['winner','damage','health','round','deadline','forfeit']){
    assert.ok((await request(path,host.token,{version:1,type:'concede',event:1,[field]:1})).status>=400);
  }
  assert.equal((await request('/matches/'+match+'/result',guest.token,{})).status,409);
  assert.equal((await request('/matches/'+match+'/concede',outsider.token,{})).status,404);
  assert.equal((await request('/async-matches/'+match+'/checkpoint',guest.token,{})).status,409);
  const rename=(data)=>worker.fetch(new Request('https://local.invalid/me',{
    method:'PATCH',headers:{Authorization:'Bearer '+host.token},body:JSON.stringify(data)
  }),env);
  assert.equal((await rename({player:guest.id,name:'Other'})).status,400);
  assert.equal((await rename({name:"<shape>O'Neil"})).status,200);
  const profiles=(await db.prepare('SELECT name FROM users WHERE id IN (?,?) ORDER BY name').bind(host.id,guest.id).all()).results;
  assert.deepEqual(profiles.map(p=>p.name),['B',"shapeO'Neil"]);
  assert.equal((await request('/me/stats',host.token,{wins:99})).status,404);
  assert.equal((await request('/rtc/config',undefined,{})).status,401);
  env.DISABLE_ACCOUNT_CREATION='true';
  env.DISABLE_RANDOM_MATCHMAKING='true';
  env.DISABLED_API_ROUTES='GET /me';
  for(const p of ['/auth/guest','/players/session','/queue/join'])assert.equal((await request(p,host.token,{})).status,503);
  assert.equal((await request('/me',host.token)).status,503);
  env.DISABLED_API_ROUTES='';
  await db.prepare('UPDATE sessions SET expires=0 WHERE user_id=?').bind(outsider.id).run();
  assert.equal((await request('/me',outsider.token)).status,401);
  await worker.scheduled({},env);
  assert.equal(await db.prepare('SELECT 1 FROM sessions WHERE user_id=?').bind(outsider.id).first(),null);
  assert.equal((await request('/auth/logout',host.token,{})).status,200);
  assert.equal((await request('/me',host.token)).status,401);
  assert.equal((await request('/auth/guest',guest.token,{name:'x'.repeat(21000)})).status,503);
  env.DISABLE_ACCOUNT_CREATION='';
  assert.equal((await request('/auth/guest',guest.token,{name:'x'.repeat(21000)})).status,413);
});

test('regular round hides values, pins commitments and finalizes concurrently exactly once',async t=>{
  const {db,match,host,guest,route,open,seal}=await fixture(t);
  await open();
  const a=await seal(host,1,'pointer',0),b=await seal(guest,1,'guesser',0);
  await assert.rejects(route(host,a.reveal),{status:409});
  const lock=await route(host,a.commit);
  assert.equal((await route(host,a.commit)).revision,lock.revision);
  await assert.rejects(route(host,{...a.commit,commitment:'f'.repeat(64)}),{status:409});
  await assert.rejects(route(guest,{...b.commit,event:2}),{status:409});
  await route(guest,b.commit);
  await assert.rejects(route(host,{...a.reveal,value:11}),{status:400});
  await assert.rejects(route(host,{...a.reveal,value:2}),{status:409});
  const one=await route(host,a.reveal);
  assert.equal(one.result,null);
  assert.deepEqual((await route(guest)).revealed,['host']);
  assert.equal(Object.hasOwn(await route(guest),'input'),false);
  await Promise.allSettled([route(guest,b.reveal),route(guest,b.reveal)]);
  const final=await route(host);
  assert.equal(final.phase,'ended');
  assert.equal(final.winner,'guest');
  assert.deepEqual(final.health,{host:0,guest:1});
  assert.equal(final.result.damage,1);
  assert.equal((await route(guest)).revision,final.revision);
  assert.equal((await db.prepare('SELECT winner FROM matches WHERE id=?').bind(match).first()).winner,guest.id);
});

test('cross-match commitments and withheld reveals cannot alter the server-selected outcome',async t=>{
  const {db,match,host,guest,route,open,seal,clock}=await fixture(t);
  await open();
  const a=await seal(host,1,'pointer',2,{match:crypto.randomUUID()});
  const b=await seal(guest,1,'guesser',2);
  await route(host,a.commit);
  await route(guest,b.commit);
  await assert.rejects(route(host,a.reveal),{status:409});
  await route(guest,b.reveal);
  await expireLiveMatches(db,clock+8000);
  assert.equal((await route(guest,null,8001)).reason,'withheld-reveal');
  assert.equal((await db.prepare('SELECT winner FROM matches WHERE id=?').bind(match).first()).winner,guest.id);
});

test('Lightning uses a distinct event and its terminal result survives a new authenticated read',async t=>{
  const {host,guest,route,open,seal}=await fixture(t);
  await open();
  let now=0;
  for(const event of [1,2]){
    const a=await seal(host,event,event===1?'pointer':'guesser',1);
    const b=await seal(guest,event,event===1?'guesser':'pointer',2);
    for(const [p,a1] of [[host,a],[guest,b]])await route(p,a1.commit,now);
    for(const [p,a1] of [[host,a],[guest,b]])await route(p,a1.reveal,now);
    now+=3000;
    await route(host,null,now);
  }
  const stage=await route(host,null,now);
  assert.equal(stage.lightning,true);
  const a=await seal(host,3,'rps','rock'),b=await seal(guest,3,'rps','scissors');
  await route(host,a.commit,now);await route(guest,b.commit,now);
  await assert.rejects(route(host,{...a.reveal,event:2},now),{status:409});
  await assert.rejects(route(host,{...a.reveal,value:'fire'},now),{status:400});
  await route(host,a.reveal,now);await route(guest,b.reveal,now);
  assert.deepEqual((await route(host,null,now+1)).result,(await route(guest,null,now+10)).result);
  assert.equal((await route(guest,null,now+10)).winner,'host');
});

test('network signup and authenticated relay issuance have separate limits',async t=>{
 const {db,host}=await fixture(t);
 const worker=createApp({relay:()=>({managed:true})});
 const post=(path,body,token)=>worker.fetch(new Request('https://local.invalid'+path,{
   method:'POST',headers:{'CF-Connecting-IP':'192.0.2.4',...(token?{Authorization:'Bearer '+token}:{})},
   body:JSON.stringify(body)
 }),{DB:db});
 for(let i=0;i<5;i++)assert.equal((await post('/auth/guest',{name:'Test'})).status,201);
 assert.equal((await post('/auth/guest',{name:'Test'})).status,429);
 for(let i=0;i<12;i++)assert.equal((await post('/rtc/config',{},host.token)).status,200);
 assert.equal((await post('/rtc/config',{},host.token)).status,429);
});

test('effective per-round finger floor is enforced independently of the digest',async t=>{
 const {db,match,host,guest,route,open,seal}=await fixture(t);
 await db.prepare('UPDATE matches SET settings=? WHERE id=?').bind(JSON.stringify({maxFingers:2,shrink:true}),match).run();
 assert.deepEqual((await open()).range,[1,2]);
 const a=await seal(host,1,'pointer',0),b=await seal(guest,1,'guesser',2);
 await route(host,a.commit);await route(guest,b.commit);
 await assert.rejects(route(host,a.reveal),{status:400});
});
