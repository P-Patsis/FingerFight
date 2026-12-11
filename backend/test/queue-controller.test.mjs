import {relayConfig} from '../matchmaking.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {openDB} from '../sqlite.mjs';
import {createApp} from '../worker.mjs';
import {Service} from '../../js/service.js';
import {Matchmaker} from '../../js/matchmaking.js';
import {Link,newToken} from '../../js/net.js';
import {installBrowser,until,sleep,network} from '../../tests/harness.js';
// Enable the configured-backend branch without publishing a nonexistent production API URL.
for(const first of ['controller','opponent'])test('game controller uses the shared queue with '+first+' searching first',async()=>{
 const browser=installBrowser('?sim=1'),DB=openDB();
 globalThis.Capacitor={isNativePlatform:()=>first==='controller'};DB.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));const app=createApp({relay:relayConfig}),env={DB,ALLOWED_ORIGINS:'https://localhost',TURN_SERVERS_JSON:JSON.stringify([{urls:'turn:test.invalid:3478',username:'test',credential:'temporary'}])};
 const enabled=Object.getOwnPropertyDescriptor(Service.prototype,'enabled'),assetFetch=globalThis.fetch;
 Object.defineProperty(Service.prototype,'enabled',{get:()=>true,configurable:true});
 // Preserve the real HTTP client; browser fetch rejects a Service instance as its receiver.
 globalThis.fetch=async function(url,options){
  if(this!==globalThis&&this!==undefined)throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
  if(!String(url).startsWith('https://api.test')&&!String(url).startsWith('https://fingerfight-api.'))return assetFetch(url,options);
  const headers=new Headers(options?.headers);headers.set('Origin','https://localhost');
  return app.fetch(new Request('https://api.test'+new URL(url).pathname,{...options,headers}),env);
 };
 let opponent,otherLink,pair;const got=[];
 try{
  await import('../../js/main.js?queue-controller-'+first);
  const picker=browser.byId.get('randomModePicker'), open=browser.byId.get('randomBtn');
  assert.equal(picker.hidden,true);
  open.onclick();
  assert.equal(picker.hidden,false);
  assert.equal(network.size,0,'opening the mode picker does not join the queue');
  browser.byId.get('randomModeCancel').onclick();
  assert.equal(picker.hidden,true);
  const startSearch=()=>{
    open.onclick();
    const attempt=browser.byId.get('randomFinger').onclick();
    assert.equal(picker.hidden,true);
    assert.equal(localStorage.getItem('ff-random-game-mode'),'finger');
    return attempt;
  };
  const mine=first==='controller'?startSearch():null;
  if(mine)await until(()=>network.size===1,'controller registers first',5000);
  assert.equal(browser.byId.get('profileAccountSlot').hidden,false,'optional accounts are available alongside guest matching');
  const service=new Service('https://api.test');opponent=new Matchmaker(service,{pollMs:100});
  const other=opponent.start('Other player',{
   openPeer:async (id,iceServers)=>{otherLink=new Link({onOpen:()=>{if(pair?.role==='guest')otherLink.send({t:'hello',v:2,kind:'random',name:'Other player',token:otherLink.token,pair:otherLink.pairProof()});},onMessage:m=>{got.push(m);if(m.t==='hello'){otherLink.setToken(m.token);otherLink.send({t:'welcome',v:2,kind:'random',name:'Other player',yourName:m.name,settings:{},ready:false,pair:otherLink.pairProof()});}}},{relay:true,iceServers});await otherLink.host(id);},
   onPair:p=>{pair=p;otherLink.expectPair(p);if(p.role==='guest')otherLink.setToken(newToken());},
   connect:async p=>{if(p.role==='guest')await otherLink.dialRegistered(p.hostPeer);await until(()=>got.some(m=>['hello','welcome'].includes(m.t)),'peer handshake',5000);},
  });
  if(!mine)await until(()=>network.size===1,'opponent registers first',5000);
  await Promise.all([mine||startSearch(),other]);
  assert.ok(browser.visible().includes('lobby'),browser.byId.get('menuMsg').textContent);
  assert.equal(pair.role,first==='controller'?'guest':'host');
  assert.equal(network.size,2);assert.ok([...network.keys()].every(id=>id.startsWith('ffight-q-')));
  assert.equal(browser.byId.get('cancelBtn').hidden,true);
  // The cancel control resets the controller and releases the assignment on both sides.
  browser.byId.get('cancelBtn').onclick();
  const cancelledBy=Date.now()+5000;let tickets;do{tickets=(await DB.prepare('SELECT count(*) n FROM queue_tickets').first()).n;if(tickets)await sleep(20);}while(tickets&&Date.now()<cancelledBy);
  assert.equal(tickets,0,'wait for the real asynchronous cancellation response, not a fixed sleep');
  // Exercise private-room creation through the same real Service client after returning to the menu.
  await browser.byId.get('createBtn').onclick();
  assert.ok(browser.visible().includes('lobby'),browser.byId.get('menuMsg').textContent);
  assert.ok(browser.byId.get('roomCode').textContent.length>0,'private room receives a shareable code');
  browser.byId.get('cancelBtn').onclick();
 }finally{await opponent?.cancel();otherLink?.close();network.clear();Object.defineProperty(Service.prototype,'enabled',enabled);globalThis.fetch=assetFetch;delete globalThis.Capacitor;DB.close();}
});
