// Local SQLite/Worker benchmark. These counters are not D1 billing counters.
import {readFileSync} from 'node:fs';
import {openDB} from '../backend/sqlite.mjs';
import {createApp} from '../backend/worker.mjs';
import {normalizeSettings} from '../js/logic.js';

const raw=openDB();
raw.exec(readFileSync(new URL('../backend/schema.sql',import.meta.url),'utf8'));
let tally;
function statement(sql,rawStatement){
 const mutation=/^\s*(?:INSERT|UPDATE|DELETE|WITH)/i.test(sql);
 return {raw:rawStatement,mutation,
  bind(...values){return statement(sql,rawStatement.bind(...values));},
  async first(){const row=await rawStatement.first();tally.statements++;if(row)tally[mutation?'changed':'returned']++;return row;},
  async all(){const rows=await rawStatement.all();tally.statements++;tally.returned+=rows.results.length;return rows;},
  async run(){const result=await rawStatement.run();tally.statements++;tally.changed+=result.meta.changes;return result;}
 };
}
const DB={
 prepare:sql=>statement(sql,raw.prepare(sql)),
 async batch(statements){
  const results=await raw.batch(statements.map(s=>s.raw));
  tally.statements+=results.length;
  for(const result of results){tally.changed+=result.meta?.changes||0;tally.returned+=result.results?.length||0;}
  return results;
 }
};
const worker=createApp({relay:()=>{tally.credentials++;return {fixture:true};}});
const call=async(path,body,token,method=body===undefined?'GET':'POST')=>{
 tally.requests++;
 const response=await worker.fetch(new Request('https://local.invalid'+path,{
  method,headers:token?{Authorization:'Bearer '+token}:{},body:body===undefined?undefined:JSON.stringify(body)
 }),{DB});
 if(!response.ok)throw new Error(path+' '+response.status);
 return response.json();
};
const measure=async(name,scenario)=>{
 tally={name,requests:0,statements:0,returned:0,changed:0,credentials:0};
 await scenario();console.log(JSON.stringify(tally));
};
try{
 let a,b;
 await measure('create-two-accounts',async()=>{a=await call('/players/session',{name:'A'});b=await call('/players/session',{name:'B'});});
 const ids=[crypto.randomUUID(),crypto.randomUUID()];
 const players=[a,b];
 let pair;
 await measure('random-join-one-poll-each',async()=>{
  for(let i=0;i<2;i++)await call('/queue/join',{client:ids[i]},players[i].token);
  for(let i=0;i<2;i++)await call('/queue/ready',{client:ids[i]},players[i].token);
  for(let i=0;i<2;i++)pair=(await call('/queue/poll',{client:ids[i]},players[i].token)).pair.id;
  for(let i=0;i<2;i++)await call('/rtc/config',{match:pair},players[i].token);
  for(let i=0;i<2;i++)await call('/queue/ack',{client:ids[i],pair},players[i].token);
 });
 await measure('normal-result-both-confirmations',async()=>{
  const data={settings:normalizeSettings({}),rounds:[[1,1],[1,1],[1,1]]};
  for(const p of players)await call('/matches/'+pair+'/result',data,p.token);
 });
 await measure('cancel-paired-search',()=>call('/queue/cancel',{client:ids[0]},a.token));
 await measure('menu-one-inbox-refresh',async()=>{await call('/invites',undefined,a.token);await call('/friends',undefined,a.token);});
}finally{raw.close();}
