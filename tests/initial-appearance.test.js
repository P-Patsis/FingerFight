import test from 'node:test';
import assert from 'node:assert/strict';
import {installBrowser,until} from './harness.js';
import {HandCam} from '../js/hands.js';
const browser=installBrowser('?'),get=id=>browser.byId.get(id);
const canvas=get('lobbyHandMini');
let silhouette=0;
canvas.getContext=()=>new Proxy({},{
  get(_,key){ if(key==='createLinearGradient')return ()=>({addColorStop(){silhouette++;}});return ()=>{}; },
  set(){return true;}
});
localStorage.setItem('ff-mode','photo-puppet');
HandCam.prototype.load=async()=>{};
HandCam.prototype.startCamera=async()=> 'Camera permission denied.';
await import('../js/main.js');

test('saved local photo composition is painted on lobby entry and survives denied camera access',async()=>{
  await get('computerBtn').onclick();
  await until(()=>browser.visible()[0]==='lobby','CPU lobby');
  assert.ok(silhouette>=2);
  assert.equal(get('lobbyHandArt').hidden,false);
  const painted=silhouette;
  get('leaveBtn').onclick();
  await get('computerBtn').onclick();
  assert.ok(silhouette>painted,'re-entering redraws the static preview');
  assert.equal(localStorage.getItem('ff-mode'),'photo-puppet');
  get('leaveBtn').onclick();
});
