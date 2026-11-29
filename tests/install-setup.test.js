import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser} from './harness.js';

test('only a fresh Android install offers setup, and the offer can be skipped',async()=>{
 const browser=installBrowser('?sim=1'),$=id=>browser.byId.get(id);
 const events=new Map();
 globalThis.addEventListener=(type,callback)=>{
  if(!events.has(type))events.set(type,[]);
  events.get(type).push(callback);
 };
 let freshInstall=false;
 globalThis.Capacitor={
  isNativePlatform:()=>true,
  registerPlugin:name=>name==='InstallSetup'?{claim:async()=>({freshInstall})}:{addListener(){}},
 };
 await import('../js/main.js');
 assert.equal($('firstRun').hidden,true);
 const androidReady=()=>Promise.all(events.get('ff-native-ready').map(listener=>listener()));
 await androidReady();
 assert.equal($('firstRun').hidden,true,'updates do not offer setup');
 freshInstall=true;
 await androidReady();
 assert.equal($('firstRun').hidden,false);
 $('firstDismiss').onclick();
 assert.deepEqual(browser.visible(),['menu']);
 assert.equal($('firstRun').hidden,true);
 await androidReady();
 $('firstProfile').onclick();
 assert.deepEqual(browser.visible(),['profile']);
 assert.equal($('profileTitle').textContent,'SET UP');
 assert.equal($('profileAppSettings').open,true);
 $('setupDone').onclick();
 assert.deepEqual(browser.visible(),['menu']);
 assert.equal($('profileTitle').textContent,'PROFILE');
});
