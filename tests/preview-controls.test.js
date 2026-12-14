import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {installBrowser,until} from './harness.js';
import {openPicker} from './pickerhelp.js';
const b=installBrowser('?sim=1'),$=id=>b.byId.get(id);
await import('../js/main.js');
const find=(n,act)=>n.dataset?.act===act?n:n.children?.map(c=>find(c,act)).find(Boolean);
test('custom colour is the only toolbar icon and hand sizing shares its row and stays open during editing',async()=>{
 $('profileBtn').onclick();await $('custBtn').onclick();await until(()=>$('profileGrid').children.length,'catalog');
 $('profileLayers').children.find(c=>c.dataset.value==='base').onclick();
 const row=()=>$('catColor').children.find(c=>c.classList.contains('cprow'));
 assert.equal(row().children[0].dataset.act,'any');assert.equal(row().children[1].dataset.act,'saved-looks');assert.equal(row().children[2].tagName,'DETAILS');
 assert.equal(row().children[2].children[0].textContent,'Adjust Hand Size');
 assert.equal(row().children.some(c=>c.dataset.color),false);
 assert.equal($('savedLooksPanel').hidden,true);row().children[1].onclick();assert.equal($('savedLooksPanel').hidden,false);assert.equal(row().children[1].getAttribute('aria-expanded'),'true');
 row().children[2].open=true;row().children[2].ontoggle();
 const input=find($('catColor'),'fit-f');input.value='135';input.oninput();input.onchange();
 assert.equal(JSON.parse(localStorage.getItem('ff-fit')).f,135);assert.equal(row().children[2].open,true);assert.equal($('savedLooksPanel').hidden,false,'open saved looks survives colour/fit rerenders');row().children[1].onclick();assert.equal($('savedLooksPanel').hidden,true);
 const p=openPicker($('catColor'));assert.equal(p.panel.children[2].children[3].textContent,'Original');p.done();
 $('profileBack').onclick();
});
test('preview actions are inside the viewer, Store exposes packs while inventory filters belong to the editor',()=>{
 const html=readFileSync(new URL('../index.html',import.meta.url),'utf8').replace(/<!--[\s\S]*?-->/g,'');
 const parents=new Map(),stack=[],voids=new Set(['meta','link','input','br','hr','img']);
 for(const m of html.matchAll(/<(\/?)([\w-]+)\b([^>]*?)>/g)){
  if(m[1]){const n=stack.map(x=>x.tag).lastIndexOf(m[2]);if(n>=0)stack.length=n;continue;}
  const id=m[3].match(/\bid="([^"]+)"/)?.[1];if(id)parents.set(id,stack.map(x=>x.id));
  if(!voids.has(m[2])&&!m[3].endsWith('/'))stack.push({tag:m[2],id});
 }
 for(const id of ['custBtn','tryBtn','tryNow','saveLookBtn','custDone'])assert.ok(parents.get(id).includes('pzRow'),id);
 for(const id of ['storeSnap','wearCamOff'])assert.ok(parents.get(id).includes('wearBox'),id);
 assert.ok(parents.get('wearSlotStore').includes('store'));
 assert.ok(parents.get('puppetPackList').includes('store'));
 for(const id of ['storeGrid','storeCats','storeLayers'])assert.equal(parents.has(id),false,id);
 assert.ok(!parents.get('profileGrid').includes('store'));
});

test('Profile and Store share the dedicated hand editor and its saved looks',async()=>{
 $('profileBtn').onclick();$('profileHand').onclick();
 await until(()=>$('profileGrid').children.length,'owned items');
 assert.equal($('styleCard').parentElement,$('handEditorBody'));
 assert.equal($('custArea').hidden,false);
 assert.equal($('profileLayers').children.at(-2).dataset.value,'effect');
 assert.equal($('profileLayers').children.at(-1).textContent,'Reset');
 const owned=localStorage.getItem('ff-owned'),looks=localStorage.getItem('ff-looks');
 $('profileGrid').children.find(item=>item.dataset.id==='paw').onclick();
 assert.equal(localStorage.getItem('ff-puppet'),'paw');
 $('profileLayers').children.at(-1).onclick();
 assert.equal(localStorage.getItem('ff-puppet'),'cartoon');
 assert.equal(localStorage.getItem('ff-owned'),owned);
 assert.equal(localStorage.getItem('ff-looks'),looks);
 $('handEditorDone').onclick();
 assert.equal($('styleCard').parentElement,$('styleSlotProfile'));
 $('profileStore').onclick();
 $('storeCustomise').onclick();assert.equal($('styleCard').parentElement,$('handEditorBody'));
 assert.ok($('catColor').querySelector('.cprow').classList.contains('has-looks'));
 $('handEditorDone').onclick();assert.deepEqual(b.visible(),['store']);$('storeBack').onclick();
});
