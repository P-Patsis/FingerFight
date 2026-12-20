import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {stagingOrigin,stagingName} from './staging-target.mjs';
import {authenticator} from '../backend/test/authenticator.mjs';
import {normalizeSettings} from '../js/logic.js';
import {cfRequest} from './cf-api.mjs';
import target from '../backend/deploy-target.json' with {type:'json'};

const url=path=>stagingOrigin+path;
const host=new URL(stagingOrigin).hostname;
const tokens=new Set();
async function call(path,method='GET',body,token,expected=200){
  const response=await fetch(url(path),{
    method,headers:{Origin:stagingOrigin,...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},
    ...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000),
  });
  assert.equal(response.status,expected,path);
  return response.json();
}
async function player(name){
  const guest=await call('/players/session','POST',{name},undefined,201);
  tokens.add(guest.token);
  const device=await authenticator(host,stagingOrigin);
  const options=await call('/auth/register/options','POST',{},guest.token);
  const user=await call('/auth/register/verify','POST',{id:options.id,response:await device.register(options.options.challenge)},guest.token);
  tokens.delete(guest.token);
  tokens.add(user.token);
  return user;
}
const releaseVersion=/\d+\.\d+\.\d+(?:[a-z]|-prototype)/;
const source=await readFile(new URL('../index.html',import.meta.url),'utf8');
const expectedVersion=source.match(releaseVersion)?.[0];
assert.ok(expectedVersion,'The application source must declare its release version');
const deployed=await (await fetch(url('/'))).text();
assert.equal(deployed.match(releaseVersion)?.[0],expectedVersion,'Staging release version');
assert.match(await (await fetch(url('/js/service-config.js'))).text(),/STAGING = true/);
const animationModule=await fetch(url('/js/animations/registry.mjs'));
assert.equal(animationModule.status,200);
assert.match(animationModule.headers.get('content-type'),/javascript/);
assert.match(await animationModule.text(),/APPROVED_IDS/);
for(const path of ['/backend/schema.sql','/backend/worker.mjs','/tools/android-build.sh','/js/debug.js','/tests/helpers.js']){
  const response=await fetch(url(path));
  assert.ok([401,404].includes(response.status),path);
  assert.match(response.headers.get('content-type'),/application\/json/);
}
assert.equal((await call('/health')).ok,true);
try{
  const a=await player('Stage fixture A'),b=await player('Stage fixture B');
  const {id:friend}=await call('/friends','POST',{code:b.user.code},a.token,201);
  await call('/friends/'+friend,'PATCH',{accept:true},b.token);
  const {id:match}=await call('/matches','POST',{opponent:b.user.id,settings:{}},a.token,201);
  await call('/matches/'+match+'/accept','POST',{accept:true},b.token);
  const photoPath='/matches/'+match+'/photo-permissions';
  if(process.argv.includes('--adult-photo-test')){
    const first={version:2,key:'A'.repeat(87),peer:'B'.repeat(87),revision:crypto.randomUUID(),share:true,receive:false};
    const second={version:2,key:first.peer,peer:first.key,revision:crypto.randomUUID(),share:false,receive:true};
    assert.equal((await call(photoPath,'POST',first,a.token)).allowShare,false);
    assert.equal((await call(photoPath,'POST',second,b.token)).allowReceive,true);
    assert.equal((await call(photoPath,'POST',first,a.token)).allowShare,true);
    await call(photoPath,'POST',{...second,receive:false},b.token);
    assert.equal((await call(photoPath,'POST',first,a.token)).allowShare,false);
    console.log('Staging adult fixture directional photo grant and revocation passed.');
  }else await call(photoPath,'POST',{},a.token,403);
  assert.equal((await call('/queue/join','POST',{client:crypto.randomUUID()},a.token,503)).code,'queue_disabled');
  const result={settings:normalizeSettings({}),rounds:[[1,1],[1,1],[1,1]]};
  assert.equal((await call('/matches/'+match+'/result','POST',result,a.token)).confirmed,false);
  assert.equal((await call('/matches/'+match+'/result','POST',result,b.token)).confirmed,true);
  assert.equal((await call('/reports','POST',{match,reason:'other'},a.token,201)).status,'received');
  assert.equal((await call('/reports','POST',{match,reason:'other'},a.token,201)).status,'already-received');
  await call('/blocks','POST',{target:b.user.id},a.token);
  await call('/friends','POST',{code:a.user.code},b.token,403);
  if(process.argv.includes('--restrictions')){
    const endpoint='/accounts/'+target.account_id+'/d1/database';
    const {result:databases}=await cfRequest(endpoint+'?per_page=100');
    const db=databases.find(database=>database.name===stagingName);
    assert.ok(db?.uuid&&db.uuid!==target.database_id);
    const run=(sql,params)=>cfRequest(endpoint+'/'+db.uuid+'/query',{method:'POST',body:{sql,params}});
    try{
      await run("INSERT INTO account_restrictions(user_id,mode,expires,changed) VALUES(?,'suspended',unixepoch()+120,unixepoch())",[b.user.id]);
      await call('/me','GET',undefined,b.token,403);
    }finally{
      await run('DELETE FROM account_restrictions WHERE user_id=?',[b.user.id]);
    }
    await call('/me','GET',undefined,b.token);
    console.log('Staging synthetic account suspension and reversal passed.');
  }
  console.log('Staging HTTPS, runtime allowlist, passkeys, friendship, tracked results, reports, blocking and expected photo/queue policy passed.');
}finally{
  for(const token of tokens)await call('/me','DELETE',{confirm:true},token);
}
