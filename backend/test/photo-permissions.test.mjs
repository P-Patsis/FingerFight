import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {createApp,digest} from '../worker.mjs';
import {openDB} from '../sqlite.mjs';
import {MatchPrivacy,snapshotBytes} from '../../js/match-privacy.js';

import {syntheticJpeg as image} from '../../tests/photo-fixture.js';

const uuid=()=>crypto.randomUUID();
async function fixture(t){
  const DB=openDB();
  const pending=new Set();
  t.after(async()=>{await Promise.allSettled([...pending]);DB.close();});
  DB.exec(readFileSync(new URL('../schema.sql',import.meta.url),'utf8'));
  const app=createApp(),env={DB,PHOTO_SHARING_ENABLED:'true'};
  const accounts=await Promise.all(['Host','Guest','Other'].map(async(name,i)=>{
    const id=uuid(),token=['A','B','C'][i].repeat(43);
    await DB.prepare('INSERT INTO users VALUES(?,?,?,?,?)').bind(id,name,name,1,0).run();
    await DB.prepare('INSERT INTO sessions VALUES(?,?,?,?)').bind(await digest(token),id,Math.floor(Date.now()/1000)+3600,1).run();
    return {id,async request(path,method,data){
      const operation=app.fetch(new Request('https://local.test'+path,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(data)}),env);
      pending.add(operation);
      const response=await operation.finally(()=>pending.delete(operation));
      const result=await response.json();
      if(!response.ok)throw Object.assign(new Error(result.error),{status:response.status});
      return result;
    }};
  }));
  const [a,b]=accounts, match=uuid();
  await DB.prepare("INSERT INTO matches(id,host,guest,settings,hp_host,hp_guest,state,created) VALUES(?,?,?,'{}',2,2,'active',0)").bind(match,a.id,b.id).run();
  return {DB,env,accounts,match,async friend(){
    await DB.prepare("INSERT INTO friends VALUES(?,?,?,'accepted',0)").bind(uuid(),a.id,b.id).run();
  }};
}
test('photo grants require registered participants, accepted friendship and an enabled live private match',async t=>{
  const {DB,env,accounts:[a,b,c],match,friend}=await fixture(t);
  const path='/matches/'+match+'/photo-permissions';
  const data={version:2,key:'A'.repeat(87),peer:'B'.repeat(87),revision:uuid(),share:true,receive:true};
  await assert.rejects(a.request(path,'POST',data),{status:403});
  await friend();
  await assert.rejects(c.request(path,'POST',data),{status:404});
  await assert.rejects(a.request(path,'POST',{...data,version:0}),{status:400});
  await assert.rejects(a.request(path,'POST',{...data,photo:image}),{status:400});
  env.PHOTO_SHARING_ENABLED='false';
  await assert.rejects(a.request(path,'POST',data),{status:403});
  env.PHOTO_SHARING_ENABLED='true';
  assert.equal((await a.request(path,'POST',data)).allowShare,false);
  const peer={...data,key:data.peer,peer:data.key,share:false,receive:true,revision:uuid()};
  assert.equal((await b.request(path,'POST',{...peer,key:'C'.repeat(87)})).allowReceive,false,'an unmatched peer key has no grant');
  assert.equal((await b.request(path,'POST',peer)).allowReceive,true);
  assert.equal((await a.request(path,'POST',data)).allowReceive,false);
  assert.equal((await a.request(path,'POST',data)).allowShare,true);
  await DB.prepare('INSERT INTO async_matches(id,deadline) VALUES(?,0)').bind(match).run();
  await assert.rejects(a.request(path,'POST',data),{status:403});
  await DB.prepare('DELETE FROM async_matches').run();
  await DB.prepare('INSERT INTO queue_pairs(id,secret,host_peer,guest_peer,expires) VALUES(?,?,?,?,0)').bind(match,'test','host','guest').run();
  await assert.rejects(a.request(path,'POST',data),{status:403});
});
// Opt-in native transport coverage with the same optional dependency as the app's RTC campaign.
async function nativeDataChannel(t,receive){
  const modules=process.env.FF_PHOTO_RTC_MODULES;
  if(!modules)return null;
  const {RTCPeerConnection}=createRequire(resolve(modules,'package.json'))('@roamhq/wrtc');
  const host=new RTCPeerConnection(),guest=new RTCPeerConnection();
  t.after(()=>{host.close();guest.close();});
  const hostChannel=host.createDataChannel('snapshots');
  hostChannel.onmessage=event=>receive(0,JSON.parse(event.data));
  let guestChannel;
  guest.ondatachannel=event=>{
    guestChannel=event.channel;
    guestChannel.onmessage=message=>receive(1,JSON.parse(message.data));
  };
  const gathered=async(peer,description)=>{
    await peer.setLocalDescription(description);
    for(let i=0;i<150&&peer.iceGatheringState!=='complete';i++)await pause(20);
    assert.equal(peer.iceGatheringState,'complete');
    return peer.localDescription;
  };
  await guest.setRemoteDescription(await gathered(host,await host.createOffer()));
  await host.setRemoteDescription(await gathered(guest,await guest.createAnswer()));
  for(let i=0;i<150&&(hostChannel.readyState!=='open'||guestChannel?.readyState!=='open');i++)await pause(20);
  assert.equal(hostChannel.readyState,'open');
  assert.equal(guestChannel?.readyState,'open');
  return (side,packet)=>[hostChannel,guestChannel][side].send(JSON.stringify(packet));
}
test('two independent privacy clients exchange an ephemeral directional snapshot through the Worker',async t=>{
  assert.ok(snapshotBytes(image),'JPEG fixture passes structural inspection');
  const {DB,accounts:[a,b],match,friend}=await fixture(t);
  await friend();
  const sessions=[],wire=[],failures=[],leaseCaps=[];
  t.after(()=>sessions.forEach(session=>session.close()));
  const nativeDeliveries=[];
  const nativeSend=await nativeDataChannel(t,(index,packet)=>{
    nativeDeliveries.push(packet.t);
    void sessions[index].receive(packet);
  });
  for(const [index,account] of [a,b].entries()){
    sessions.push(new MatchPrivacy({request:async(...args)=>{
      const grant=await account.request(...args);
      return leaseCaps[index]?{...grant,leaseMs:Math.min(grant.leaseMs,leaseCaps[index])}:grant;
    },changed(){},error:error=>failures.push(error),
      send(packet){wire.push(packet);if(nativeSend&&packet.t!=='snapshot-photo')nativeSend(index,packet);else if(!nativeSend&&packet.t!=='snapshot-photo')void sessions[1-index].receive(structuredClone(packet));}}));
  }
  const [host,guest]=sessions, prefs=[{share:true,receive:false},{share:false,receive:true}];
  await Promise.all(sessions.map((session,i)=>session.open({kind:'private',match,account:[a,b][i].id,side:i?'guest':'host'},prefs[i])));
  for(let i=0;i<100&&!host.allowed('allowShare');i++){await pause(20);await host.check(host.session);}
  assert.equal(host.allowed('allowShare'),true);
  assert.equal(host.allowed('allowReceive'),false);
  const ticket='test-round-1';
  host.capture(ticket,image);
  await host.reveal(ticket);
  const packet=wire.find(m=>m.t==='snapshot-photo');
  assert.ok(packet);
  await guest.receive(packet);
  assert.ok(!guest.photo(ticket,false),'hidden before reveal');
  // Hold the genuine packet while exercising the authenticated envelope.
  guest.session.queued.delete(ticket);
  await guest.reveal(ticket);
  const flip=(body,index)=>body.slice(0,index)+(body[index]==='A'?'B':'A')+body.slice(index+1);
  await guest.receive({...packet,match:crypto.randomUUID()});
  await guest.reveal('test-round-2');
  await guest.receive({...packet,ticket:'test-round-2'});
  await guest.receive({...packet,body:flip(packet.body,0)});
  await guest.receive({...packet,body:flip(packet.body,packet.body.length-3)});
  assert.equal(failures.splice(0).length,3,'altered associated data, ciphertext and tag fail authentication');
  assert.ok(!guest.photo(ticket,false));
  if(nativeSend){
    nativeSend(0,packet);
    for(let i=0;i<50&&!nativeDeliveries.includes('snapshot-photo');i++)await pause(20);
    assert.ok(nativeDeliveries.includes('snapshot-photo'));
  }else await guest.receive(packet);
  for(let i=0;i<30&&!guest.photo(ticket,false);i++)await pause(20);
  assert.equal(guest.photo(ticket,false),image);
  leaseCaps[1]=35;
  await guest.check(guest.session,true);
  assert.equal(guest.photo(ticket,false),image);
  await pause(70);
  assert.equal(guest.photos.size,0,'a missed revocation or hanging refresh cannot retain a displayed photo past the lease');
  leaseCaps[1]=0;
  assert.notEqual(guest.session.revision,packet.toRev);
  await guest.check(guest.session,true);
  await guest.receive(packet);
  assert.ok(!guest.photo(ticket,false),'the old revision remains invalid even after renewal');
  await DB.prepare('UPDATE photo_permissions SET expires=0 WHERE player_id=?').bind(a.id).run();
  await guest.check(guest.session,true);
  assert.ok(!guest.photo(ticket,false),'expired sender permission removes the photo');
  await guest.receive(packet);
  assert.ok(!guest.photo(ticket,false));
  await host.check(host.session,true);
  await guest.check(guest.session,true);
  assert.ok(!JSON.stringify(wire).includes(image),'cleartext photos stay outside the wire');
  guest.update({share:false,receive:false});
  await guest.receive(packet);
  assert.equal(guest.photo(ticket,false),null);
  await guest.open({kind:'private',match,account:b.id,side:'guest'},prefs[1]);
  await guest.reveal(ticket);
  await guest.receive(packet);
  assert.equal(guest.photo(ticket,false),null);
  await guest.open({kind:'private',match:uuid(),account:b.id,side:'guest'},prefs[1]);
  await guest.reveal(ticket);
  await guest.receive(packet);
  assert.equal(guest.photo(ticket,false),null,'an old photo cannot be displayed in a rematch');
  guest.close();
  await guest.open({kind:'random',match,account:b.id,side:'guest'},prefs[1]);
  await guest.receive(packet);
  assert.equal(guest.session,null);
  assert.deepEqual(failures,[]);
  assert.ok(!(await DB.prepare('SELECT * FROM photo_permissions').all()).results.some(row=>JSON.stringify(row).includes(image)));
});
test('snapshot byte inspection accepts only bounded JPEG camera-sized data',()=>{
  assert.ok(snapshotBytes(image));
  for(const value of [null,new Uint8Array([255,216]),'https://example.test/hand.jpg','data:image/png;base64,AAAA','data:image/webp;base64,AAAA',image.split(',')[1],image+'AAAA','data:image/jpeg;base64,'+'A'.repeat(150000)])assert.equal(snapshotBytes(value),null);
});
