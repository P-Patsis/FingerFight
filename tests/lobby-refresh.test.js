import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {effectiveMax,effectiveMin} from '../js/logic.js';
test('lobby has a compact overview and separate session-local panels',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8'),css=readFileSync(new URL('../css/style.css',import.meta.url),'utf8');
 const lobby=html.slice(html.indexOf('id="lobbyMain"'),html.indexOf('id="rulesOverlay"'));
 for(const id of ['startBtn','rulesSummary','openFighter','openArena','openMusic','openHand','hostLobbyArt','guestLobbyArt'])assert.ok(lobby.includes('id="'+id+'"'),id);
 for(const id of ['settingsCard','modePicker','bgPicker','musicPicker','friendInviteList'])assert.ok(!lobby.includes('id="'+id+'"'),id);
 assert.match(html,/<section id="rulesOverlay"[^>]*role="dialog"/);
 assert.match(html,/<button id="selectLive"[^>]*><strong>Live<\/strong>/);
 assert.match(html,/<button id="turnDuration"[^>]*><strong>Turn-based<\/strong>/);
 assert.match(css,/#lobbyMain #playerActions \{[^}]*position:sticky/);
 const preview=html.indexOf('id="pzRow"'),actions=html.indexOf('id="custOnly"');assert.ok(actions>preview&&actions<html.indexOf('id="looksRow"'));assert.match(css,/\.preview-actions \.btn \{[^}]*min-height:44px/);
});
test('paired limits keep both players on the same cap and exclude zero only at the shrinking floor',()=>{
 const s={maxFingers:5,shrink:true};assert.deepEqual(Array.from({length:12},(_,i)=>effectiveMax(s,i+1)),[5,5,5,5,4,4,3,3,2,2,2,2]);assert.deepEqual([4,5,6,7,8,9,10].map(r=>effectiveMin(s,r)),[0,0,0,0,0,1,1]);assert.equal(effectiveMin({...s,shrink:false},100),0);
});
