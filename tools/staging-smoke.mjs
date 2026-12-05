import assert from 'node:assert/strict';
import {stagingOrigin} from './staging-target.mjs';
import {authenticator} from '../backend/test/authenticator.mjs';
import {normalizeSettings} from '../js/logic.js';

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
assert.match(await (await fetch(url('/'))).text(),/0\.2\.67-prototype/);
assert.match(await (await fetch(url('/js/service-config.js'))).text(),/STAGING = true/);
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
  await call('/matches/'+match+'/photo-permissions','POST',{},a.token,403);
  await call('/queue/join','POST',{client:crypto.randomUUID()},a.token,503);
  const result={settings:normalizeSettings({}),rounds:[[1,1],[1,1],[1,1]]};
  assert.equal((await call('/matches/'+match+'/result','POST',result,a.token)).confirmed,false);
  assert.equal((await call('/matches/'+match+'/result','POST',result,b.token)).confirmed,true);
  assert.equal((await call('/reports','POST',{match,reason:'other'},a.token,201)).status,'received');
  assert.equal((await call('/reports','POST',{match,reason:'other'},a.token,201)).status,'already-received');
  await call('/blocks','POST',{target:b.user.id},a.token);
  await call('/friends','POST',{code:a.user.code},b.token,403);
  console.log('Staging HTTPS, runtime allowlist, passkeys, friendship, tracked results, reports, blocking and photo/queue shutdown passed.');
}finally{
  for(const token of tokens)await call('/me','DELETE',{confirm:true},token);
}
