import test from 'node:test';
import assert from 'node:assert/strict';
import {Conn,FakePeer,installBrowser,until} from './harness.js';
import {Service} from '../js/service.js';
import {API_URL} from '../js/service-config.js';
import {cleanFighterLook,fighterSVG,FIGHTER_PRESETS} from '../js/fighters.js';

const browser=installBrowser('?sim=1');
const $=id=>browser.byId.get(id);
Object.defineProperty(Service.prototype,'enabled',{get:()=>true,configurable:true});
const user={id:'recipient',name:'Tester',code:'FRIEND123'};
localStorage.setItem('ff-session:'+API_URL,JSON.stringify({user,token:'test-session'}));
let invites=[],lookups=0,deliverPush;
navigator.serviceWorker={addEventListener(type,handler){if(type==='message')deliverPush=handler;}};
const localFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
  if(!String(url).startsWith(API_URL))return localFetch(url,options);
  const path=new URL(url).pathname;
  if(path==='/invites')lookups++;
  if(path.startsWith('/invites/')&&path!=='/invites/one')return {ok:true,status:200,json:async()=>({code:'ABCDEFGHJKLMNPQR',match:'1274caed-4d18-49cc-be36-aa5092fcce27'})};
  const payload={
    '/me':{user}, '/matches/1274caed-4d18-49cc-be36-aa5092fcce27':{match:{host:'host',guest:'recipient',state:'active'}}, '/auth/methods':{}, '/invites':{invites},
    '/friends':{friends:[]}, '/leaderboard':{leaderboard:[]}, '/blocks':{blocks:[]},
    '/notifications/config':{}, '/invites/one':{error:'Invitation expired'},
  }[path];
  return {ok:path!=='/invites/one',status:path==='/invites/one'?404:200,json:async()=>payload};
};
localStorage.setItem('ff-fighter-look',JSON.stringify({outfit:'duck',skin:'#b37550'}));
await import('../js/main.js');

test('the equipped fighter is restored from local device storage at startup',()=>{
  assert.match($('fighterMini').innerHTML,/#b37550/);
  assert.match($('fighterMini').innerHTML,/#e9ae38/);
});

test('menu checks for invites without push and offers a direct join panel',async()=>{
  await until(()=>lookups>0,'initial inbox check');
  assert.ok($('menuInvite').hidden);
  invites=[{id:'one',name:'Friend',status:'pending'}];
  $('statsBtn').onclick();$('statsBack').onclick();
  await until(()=>!$('menuInvite').hidden,'menu invitation');
  assert.match($('menuInviteText').textContent,/Friend invited you/);
  assert.match($('friendsBadge').textContent,/1/);
  await $('menuInviteReview').onclick();
  assert.equal($('joinOverlay').hidden,false);
  assert.match($('joinDetail').textContent,/Friend invited you/);
  assert.equal($('codeInput').value,'');
  await $('joinConfirm').onclick();
  assert.match($('joinStatus').textContent,/Invitation expired/);
  $('joinDismiss').onclick();
  await $('friendsBtn').onclick();
  assert.equal($('invitationSection').open,true);
  assert.match($('socialInvites').children[0].children[0].textContent,/Friend invited you/);
  invites=[];
  await $('socialRefresh').onclick();
  $('socialBack').onclick();
  assert.ok($('menuInvite').hidden);
});

test('a match notification opens the menu join panel and retries WebRTC through the relay',async()=>{
  const id=crypto.randomUUID();
  invites=[{id,name:'Friend',status:'pending'}];
  Service.prototype.prepareRelay=async()=>[{urls:'turns:relay.test.invalid',username:'tester',credential:'test'}];
  const connect=FakePeer.prototype.connect;
  const policies=[];
  const host=new FakePeer('ffight-p-ABCDEFGHJKLMNPQR');
  await new Promise(resolve=>host.on('open',resolve));
  try{
    FakePeer.prototype.connect=function(room){
      policies.push(this.options.config.iceTransportPolicy);
      if(policies.length===1){
        setTimeout(()=>this.emit('error',{type:'webrtc'}),0);
        return new Conn();
      }
      return connect.call(this,room);
    };
    await $('friendsBtn').onclick();
    deliverPush({data:{type:'friend-invite',inviteId:id}});
    await until(()=>$('joinDetail').textContent.includes('Friend invited'),'notification join panel');
    assert.deepEqual(browser.visible(),['menu']);
    assert.equal($('codeInput').value,'');
    await $('joinConfirm').onclick();
    assert.deepEqual(policies,[undefined,'relay']);
    assert.deepEqual(browser.visible(),['lobby']);
    assert.equal($('joinOverlay').hidden,true);
    $('leaveBtn').onclick();
  }finally{
    FakePeer.prototype.connect=connect;
    host.destroy();
    invites=[];
  }
});

test('fighter looks validate every editable part and preview horizontal drag only',()=>{
  assert.deepEqual(cleanFighterLook({head:'#087bad',body:'url(foo)',palette:'guest',extra:'#444444'}),
    {head:'#087bad',palette:'guest'});
  assert.match(fighterSVG('host',{head:'#087bad',body:'#ff0099'}),/fill="#087bad"[^>]*><circle cx="60" cy="33" r="25"/);
  assert.match(fighterSVG('host',{head:'#087bad',body:'#ff0099'}),/class="fist"><circle[^>]+fill="#ff0099"/);
  $('profileBtn').onclick();
  const panel=$('fighterOptions');
  panel.open=true;panel.ontoggle();
  assert.match($('fighterMini').innerHTML,/fsvg/);
  chooseFighterOption(['outfits'],'dojo-blue');
  assert.equal(JSON.parse(localStorage.getItem('ff-fighter-look')).palette,'guest');
  const preview=$('fighterPreview'), turn={};
  preview.style.setProperty=(key,value)=>{turn[key]=value;};
  preview.fire('pointerdown',{pointerId:1,clientX:0,clientY:0,button:0});
  preview.fire('pointermove',{pointerId:1,clientX:1,clientY:30});
  preview.fire('pointerup',{pointerId:1});
  assert.equal(turn['--fighter-turn'],undefined);
  preview.fire('pointerdown',{pointerId:2,clientX:0,clientY:0,button:0});
  preview.fire('pointermove',{pointerId:2,clientX:30,clientY:1});
  preview.fire('pointerup',{pointerId:2});
  assert.ok(Number(turn['--fighter-turn'])<1);
});

test('fighter presets render and use a shared skin tone and cross-style head geometry',()=>{
  assert.ok(Object.keys(FIGHTER_PRESETS).length>=34);
  for(const preset of Object.values(FIGHTER_PRESETS)){
    const svg=fighterSVG('host',{...preset,shape:'triangle',headSize:120,skin:'#a76131'});
    assert.match(svg,/scale\(1.2\)/);
    assert.match(svg,/89 56H31Z/);
    assert.ok((svg.match(/fill="#a76131"/g)||[]).length>=4);
    assert.match(svg,/class="arm-r"/);
  }
  assert.deepEqual(cleanFighterLook({outfit:'constructor',headStyle:'__proto__',shape:'<svg>',headSize:999}),{});
  assert.match(fighterSVG('guest',{headStyle:'robot',headMaterial:'#010203',eyes:'#030201'}),/fill="#010203"/);
  assert.match(fighterSVG('guest',{headStyle:'robot',headMaterial:'#010203',eyes:'#030201'}),/stroke="#030201"/);
});

function openFighterSection(path){
  const controls=$('fighterPalettes');
  let parent=controls;
  for(const [index,key] of path.entries()){
    if(index===0){
      const tabs=$('fighterTabs');
      const panes=controls.children.find(child=>child.classList.contains('fighter-tab-panels'));
      const panel=panes.children.find(child=>child.dataset.category===key);
      if(panel.hidden)tabs.children.find(button=>button.dataset.category===key).onclick();
      parent=panel;
      continue;
    }
    const section=parent.children.find(button=>button.dataset.category===key);
    assert.ok(section,key);
    section.open=true;section.ontoggle();
    parent=section.children[1];
  }
  return parent;
}
function chooseFighterOption(path,option){
  const section=openFighterSection(path);
  const rail=section.children.find(child=>child.classList.contains('fighter-choice-row'));
  assert.match(rail.className,/hrow/);
  rail.children.find(button=>button.dataset.choice===option).onclick();
}

test('grouped fighter editor places settings before the rail and persists mixed items',()=>{
  const panel=$('fighterOptions');
  panel.open=true;panel.ontoggle();
  const head=openFighterSection(['headStyle']);
  assert.equal(head.children[0].children[0].textContent,'Shape');
  assert.equal(head.children[1].children[0].textContent,'Size');
  assert.equal(head.children.some(child=>child.dataset.colour==='skin'),false);
  const skin=openFighterSection(['skin']);
  assert.equal(skin.children[0].children[0].textContent,'Size');
  assert.equal(skin.children[1].children[0].textContent,'Skin colour');
  assert.ok(skin.children[1].open);
  assert.equal(skin.children.some(child=>child.classList.contains('fighter-choice-row')),false);
  const size=skin.children[0].children[1];
  size.value='115';size.onchange();
  const picker=skin.children[1].children[1];
  picker.children[0].onpointerdown({clientX:65,clientY:29,pointerId:1});
  picker.children[2].children[2].onclick();
  const skinColour=JSON.parse(localStorage.getItem('ff-fighter-look')).skin;
  assert.match(skinColour,/^#[0-9a-f]{6}$/i);
  assert.notEqual(skinColour,'#b37550');
  chooseFighterOption(['outfits'],'ghost');
  chooseFighterOption(['accessories','hatStyle'],'flower');
  chooseFighterOption(['headStyle','expression'],'anime');
  chooseFighterOption(['bottomStyle','socks'],'odd');
  chooseFighterOption(['accessories','glasses'],'heart');
  chooseFighterOption(['headStyle','mouth'],'grin');
  chooseFighterOption(['topStyle','graphic'],'pizza');
  chooseFighterOption(['topStyle'],'tank');
  chooseFighterOption(['bottomStyle'],'cargo');
  chooseFighterOption(['bottomStyle','shoeStyle'],'skates');
  const look=JSON.parse(localStorage.getItem('ff-fighter-look'));
  assert.equal(look.outfit,'ghost');
  assert.equal(look.skin,skinColour);
  assert.equal(look.bodySize,115);
  assert.equal(look.hatStyle,'flower');
  assert.equal(look.expression,'anime');
  assert.equal(look.socks,'odd');
  assert.equal(look.glasses,'heart');
  assert.equal(look.graphic,'pizza');
  assert.equal(look.mouth,'grin');
  assert.equal(look.topStyle,'tank');
  assert.equal(look.bottomStyle,'cargo');
  assert.equal(look.shoeStyle,'skates');
  const svg=$('fighterPreview').innerHTML;
  assert.match(svg,/fighter-effect-ghost/);
  assert.match(svg,/fighter-custom-eyes/);
  assert.match(svg,/fighter-ambient-mist/);
  assert.match(fighterSVG('host',{outfit:'ghost'}),/fighter-ghost-wisp/);
  assert.match(svg,/fill="#ed83aa"/);
  assert.match(svg,/fill="#71c8b0"/);
  assert.match(fighterSVG('host',{outfit:'mech'}),/fighter-robot-core/);
  assert.match(fighterSVG('host',{outfit:'elemental'}),/fighter-elemental-core/);
});

test('all presets have ambient art and special looks get their own effects',()=>{
  for(const look of Object.values(FIGHTER_PRESETS)){
    assert.match(fighterSVG('host',look),/fighter-ambient/);
    assert.doesNotMatch(fighterSVG('host',look,{effects:false}),/fighter-ambient/);
  }
  assert.match(fighterSVG('host',FIGHTER_PRESETS.santa),/fighter-ambient-snow/);
  assert.match(fighterSVG('host',FIGHTER_PRESETS.digital),/fighter-code/);
  assert.match(fighterSVG('host',FIGHTER_PRESETS.athens),/fill="#f3ecdb"/);
  assert.match(fighterSVG('host',FIGHTER_PRESETS.athens),/fighter-custom-hat/);
  assert.equal(FIGHTER_PRESETS.spartan.outfit,'spartan');
});

test('selecting a late fighter item keeps the same rail and scroll position',()=>{
  const head=openFighterSection(['accessories','hatStyle']);
  const rail=head.children.find(child=>child.classList.contains('fighter-choice-row'));
  const hat=rail.children.find(button=>button.dataset.choice==='horns');
  rail.scrollLeft=460;
  hat.onclick();
  assert.equal(openFighterSection(['accessories','hatStyle']).children.at(-1),rail);
  assert.equal(rail.scrollLeft,460);
  assert.equal(hat.getAttribute('aria-pressed'),'true');
  openFighterSection(['bottomStyle']);
  assert.equal(openFighterSection(['accessories','hatStyle']).children.at(-1),rail);
  assert.equal(rail.scrollLeft,460);
  const tabs=$('fighterTabs');
  assert.deepEqual(tabs.children.map(tab=>tab.textContent),['Outfits','Body & skin','Head','Tops','Bottoms','Accessories','Victory Animations','Costumes']);
});

test('hat attachments vary with the silhouette and follow the head-size transform',()=>{
  const transform=shape=>fighterSVG('host',{shape,hatStyle:'santa',headSize:125},{effects:false})
    .match(/class="fighter-fitted-hat" transform="([^"]+)"/)?.[1];
  assert.notEqual(transform('circle'),transform('triangle'));
  assert.notEqual(transform('square'),transform('hexagon'));
  assert.match(fighterSVG('host',{shape:'oval',hatStyle:'sun',headSize:125}),/scale\(1.25\)[\s\S]*fighter-fitted-hat/);
  assert.doesNotMatch(fighterSVG('host',{shape:'square',hatStyle:'none'}),/fighter-fitted-hat/);
  assert.doesNotMatch(fighterSVG('host',{shape:'triangle',hatStyle:'santa'}),/M60 4 89 56H31Z/);
  assert.match(fighterSVG('host',{shape:'triangle',hatStyle:'none'}),/M60 4 89 56H31Z/);
  assert.match(fighterSVG('host',{outfit:'duck'}),/fighter-scene-ripple/);
  assert.match(fighterSVG('host',{outfit:'summer'}),/fighter-scene-wave/);
  assert.match(fighterSVG('host',{outfit:'hotdog'}),/fighter-scene-steam/);
});

test('component rails show isolated thumbnails and leave the live preview fully assembled',()=>{
  const paths=[
    [['headStyle','expression'],'anime'],
    [['headStyle','mouth'],'grin'],
    [['accessories','hatStyle'],'santa'],
    [['accessories','glasses'],'heart'],
    [['topStyle','graphic'],'pizza'],
    [['topStyle'],'tank'],
    [['bottomStyle'],'cargo'],
    [['bottomStyle','shoeStyle'],'skates'],
    [['bottomStyle','socks'],'odd'],
    [['bottomStyle','mobility'],'chair'],
    [['accessories','prop'],'basketball'],
  ];
  for(const [path,id] of paths){
    const section=openFighterSection(path);
    const rail=section.children.find(child=>child.classList.contains('fighter-choice-row'));
    const art=rail.children.find(item=>item.dataset.choice===id).children[0].innerHTML;
    assert.match(art,/fighter-part-thumb/);
    assert.doesNotMatch(art,/class="body"|class="fist"|fighter-ambient/);
  }
  const outfits=openFighterSection(['outfits']).children[0];
  assert.match(outfits.children[0].children[0].innerHTML,/class="body"/);
  assert.match($('fighterPreview').innerHTML,/class="body"/);
});

test('mobility, props and body size combine, and helmet eyes are above the helmet brim',()=>{
  chooseFighterOption(['bottomStyle','mobility'],'chair');
  chooseFighterOption(['accessories','prop'],'basketball');
  const look=JSON.parse(localStorage.getItem('ff-fighter-look'));
  assert.equal(look.mobility,'chair');
  assert.equal(look.prop,'basketball');
  const svg=$('fighterPreview').innerHTML;
  assert.match(svg,/fighter-wheelchair/);
  assert.match(svg,/fighter-body-size[^>]*scale\(1.15\)/);
  assert.match(svg,/cx="102" cy="131"/);
  const spartan=fighterSVG('host',FIGHTER_PRESETS.spartan);
  assert.match(spartan,/fighter-custom-eyes/);
  assert.match(spartan,/fighter-fitted-hat[\s\S]*translate\(49 42\)/);
  assert.equal(FIGHTER_PRESETS.digital.headStyle,'visor');
  assert.equal(FIGHTER_PRESETS.digital.glasses,undefined);
  assert.deepEqual(cleanFighterLook({bodySize:400,mobility:'constructor',prop:'__proto__'}),{});
});

test('fighter colours survive outfit changes and the peg leg can be doubled',()=>{
  function changeColour(path,part,hue){
    const section=openFighterSection(path).children.find(node=>node.dataset.colour===part);
    section.open=true;
    section.ontoggle();
    const panel=section.children[1],slider=panel.children.find(node=>node.dataset.act==='hue');
    slider.value=hue;
    slider.oninput();
    panel.children.at(-1).children.find(node=>node.dataset.act==='done').onclick();
  }
  changeColour(['topStyle'],'top','130');
  changeColour(['bottomStyle','shoeStyle'],'shoes','260');
  const saved=()=>JSON.parse(localStorage.getItem('ff-fighter-look'));
  const {top,shoes}=saved();
  assert.match(top,/^#[0-9a-f]{6}$/);
  assert.match(shoes,/^#[0-9a-f]{6}$/);
  chooseFighterOption(['outfits'],'alien');
  assert.equal(saved().top,top);
  assert.equal(saved().shoes,shoes);
  const legs=openFighterSection(['bottomStyle','mobility']);
  const rail=legs.children.find(node=>node.classList.contains('fighter-choice-row'));
  const peg=rail.children.find(node=>node.dataset.choice==='peg');
  peg.onclick();
  assert.equal(saved().mobility,'peg');
  peg.ondblclick();
  assert.equal(saved().mobility,'pegs');
  assert.match($('fighterPreview').innerHTML,/translate\(120 0\) scale\(-1 1\)/);
  assert.match($('fighterPreview').innerHTML,/fighter-prop-rocket/);
});

test('fighter randomise picks individual parts and colours, and rewarded packs unlock several outfits',async()=>{
  const {setUnlockProvider,resetUnlockProvider,stubProvider}=await import('../js/unlock.js');
  $('randomFighter').onclick();
  const look=JSON.parse(localStorage.getItem('ff-fighter-look'));
  assert.ok(look.headStyle&&look.hatStyle&&look.topStyle&&look.shoeStyle&&look.prop);
  assert.match(look.top,/^#[0-9a-f]{6}$/);
  assert.match(look.skin,/^#[0-9a-f]{6}$/);
  setUnlockProvider(stubProvider);
  try{
    $('storeBtn').onclick();
    const packs=$('fighterPackList').children;
    assert.ok(packs.length>1);
    const first=packs[0];
    assert.ok(first.children[1].children.every(item=>item.children[0].innerHTML.includes('<svg')));
    await first.children[2].onclick();
    assert.equal(localStorage.getItem('ff-fighter-pack-1'),'1');
  }finally{resetUnlockProvider();}
});
