import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser,peers,Conn,until} from './harness.js';
const b=installBrowser('?sim=1'),$=id=>b.byId.get(id);
await import('../js/main.js');
test('private lobby customisation preserves the room, keeps the room and readiness while editing',async()=>{
 await $('createBtn').onclick();const host=peers.find(p=>p.id?.startsWith('ffight-p-')),c=new Conn();host.emit('connection',c);c.emit('open');c.emit('data',{t:'hello',v:2,kind:'private',name:'Friend'});$('acceptBtn').onclick();c.emit('data',{t:'ready',ready:true});await until(()=>!$('startBtn').disabled,'ready');
 assert.equal($('styleNote').hidden,false);assert.match($('styleNote').textContent,/only between signed-in, accepted friends/i);
 const readyMessages=c.sent.filter(m=>m.t==='ready').length;
 $('openHand').onclick();assert.equal(b.visible()[0],'lobby');assert.equal(c.sent.filter(m=>m.t==='ready').length,readyMessages);assert.equal(c.open,true);
 assert.equal($('startBtn').hidden,true);$('custDone').onclick();assert.equal($('custArea').hidden,true);assert.equal($('startBtn').textContent,'Ready to Fight');assert.equal(b.visible()[0],'lobby');assert.equal(c.sent.filter(m=>m.t==='ready').length,readyMessages);assert.equal($('nameGuest').textContent,'Friend');assert.equal($('startBtn').disabled,false);assert.equal(c.open,true);
 c.emit('data',{t:'ready',ready:false});$('startBtn').onclick();assert.equal(b.visible()[0],'lobby','host cannot start while the other player edits');
 $('leaveBtn').onclick();
});
