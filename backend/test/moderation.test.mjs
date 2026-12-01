import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createApp,digest} from '../worker.mjs';
import {openDB} from '../sqlite.mjs';

test('reports bind participants, deduplicate, rate limit and require separate moderation authority',async t=>{
 const DB=openDB();t.after(()=>DB.close());
 DB.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
 const operator='O'.repeat(43);
 const env={DB,MODERATION_TOKEN_HASH:await digest(operator)};
 const app=createApp();
 const call=async(path,token,body)=>{
  const res=await app.fetch(new Request('https://moderation.invalid'+path,{
   method:body===undefined?'GET':'POST',headers:token?{Authorization:'Bearer '+token}:{},
   body:body===undefined?undefined:JSON.stringify(body)
  }),env);
  return {status:res.status,body:await res.json(),retryAfter:res.headers.get('Retry-After')};
 };
 const [host,guest,other]=await Promise.all(['Host','Guest','Other'].map(async name=>(await call('/players/session',null,{name})).body));
 const match=crypto.randomUUID();
 await DB.prepare("INSERT INTO matches(id,host,guest,settings,hp_host,hp_guest,state,created) VALUES(?,?,?,'{}',2,2,'active',unixepoch())").bind(match,host.user.id,guest.user.id).run();
 assert.equal((await call('/reports',other.token,{match,reason:'other'})).status,404);
 assert.equal((await call('/reports',host.token,{match,reason:'other',target:other.user.id})).status,400);
 assert.equal((await call('/reports',host.token,{match,reason:'abuse'})).body.status,'received');
 assert.equal((await call('/reports',host.token,{match,reason:'other'})).body.status,'already-received');
 for(let i=0;i<8;i++)await call('/reports',host.token,{match,reason:'other'});
 const limited=await call('/reports',host.token,{match,reason:'other'});
 assert.equal(limited.status,429);assert.equal(limited.retryAfter,'60');
 assert.equal((await call('/operator/moderation',host.token)).status,404);
 const listed=(await call('/operator/moderation',operator)).body.reports;
 assert.equal(listed.length,1);assert.equal(listed[0].target,guest.user.id);assert.equal(listed[0].reason,'abuse');
 assert.equal((await call('/operator/moderation',other.token,{target:guest.user.id,action:'ban'})).status,404);
 assert.equal((await call('/operator/moderation',operator,{target:guest.user.id,action:'suspend',hours:1})).status,200);
 assert.equal((await call('/me',guest.token)).status,403);
 assert.equal((await call('/operator/moderation',operator,{target:guest.user.id,action:'ban'})).status,200);
 assert.equal((await call('/rtc/config',guest.token,{match})).status,403);
 assert.equal((await call('/operator/moderation',operator,{target:guest.user.id,action:'reverse'})).status,200);
 assert.equal((await call('/me',guest.token)).status,200);
 assert.equal((await call('/queue/join',guest.token,{client:crypto.randomUUID()})).status,503);
});

test('a simulated D1 quota returns capacity feedback and a bounded retry hint',async()=>{
 const app=createApp();
 const response=await app.fetch(new Request('https://quota.invalid/me'),{
  DB:{prepare(){throw Error('D1_ERROR: daily row quota exceeded');}}
 });
 assert.equal(response.status,503);assert.equal(response.headers.get('Retry-After'),'60');
 assert.match((await response.json()).error,/CPU/);
});
