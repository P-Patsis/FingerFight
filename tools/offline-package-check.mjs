// Exercise the debug Android web package with a simulated camera and all remote I/O disabled.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {installBrowser,peers,until} from '../tests/harness.js';

const ui=installBrowser('?sim=1');
const $=id=>ui.byId.get(id);
const packageRoot=new URL('../dist/android-web/',import.meta.url);
let attempts=0;
globalThis.fetch=async value=>{
 if(/^(?:https?:|wss?:)/.test(String(value))){attempts++;throw Error('Offline');}
 const bytes=await readFile(new URL(value,packageRoot));
 return new Response(bytes);
};
await import(new URL('js/main.js',packageRoot));
const random=Math.random;
try{Math.random=()=>0;await $('computerBtn').onclick();}finally{Math.random=random;}
await until(()=>!$('startBtn').disabled,'offline CPU ready');
const step=key=>$('settingsCard').fire('click',{target:{closest:()=>({dataset:{step:key}})}});
step('hits:-1');step('seconds:-1');step('seconds:-1');$('startBtn').onclick();
await until(()=>ui.visible()[0]==='over','offline CPU results',26000);
assert.equal(peers.length,0);
assert.ok($('collage').children.length>0);
console.log(JSON.stringify({packagedCpu:'completed with simulated camera',remoteAttempts:attempts,signallingPeers:peers.length}));
