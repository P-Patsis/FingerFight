// Use a local Firefox Marionette endpoint. All application traffic stays on the fixture server.
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {connect} from 'node:net';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const output=resolve(process.env.FF_SCREENSHOTS||'artifacts/p04');
const pause=ms=>new Promise(done=>setTimeout(done,ms));
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm'};
const server=createServer(async(req,res)=>{
  try{
    const path=new URL(req.url,'http://127.0.0.1').pathname;
    const file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(root)||path.startsWith('/.'))throw Error('Invalid path');
    let body=await readFile(file);
    if(path==='/')body=body.toString().replace('src="js/main.js"','src="/fixture.js"');
    if(path==='/js/main.js')body=body.toString().replace("'serviceWorker' in navigator","false && 'serviceWorker' in navigator")+`
      window.fixture={
        lightning(){nextRoundForFixture();},
        report(){
          matchKind='private'; me='host'; names={host:'Playtest',guest:'Guest fixture'};
          service.user={id:'host-fixture'}; serverMatchId='12345678-1234-1234-1234-123456789012';
          show('game');
        },
        accountChanged(){service.user={id:'replacement'};syncIdentity(service.user);},
        lobby(){backToLobby('');},
        menu(){show('menu');},
      };
      function nextRoundForFixture(){beginLightning(3,{ticket:'p04-fixture',sent:Date.now()});}
    `;
    if(path==='/js/service-config.js')body="export const API_URL='';export const ACCOUNTS_ENABLED=false;export const STAGING=false;";
    res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');
    res.end(body);
  }catch{
    if(req.url==='/fixture.js'){
      res.setHeader('Content-Type','application/javascript');
      res.end(`import {HandCam} from '/js/hands.js';
        import {Computer} from '/js/computer.js';
        import {makeHand} from '/tests/helpers.js';
        localStorage.clear();
        localStorage.setItem('ff-name','Playtest');
        localStorage.setItem('ff-fighter-look',JSON.stringify({outfit:'karate',victory:'disco'}));
        const canvas=document.createElement('canvas');canvas.width=480;canvas.height=360;
        const ctx=canvas.getContext('2d');let x=0;
        setInterval(()=>{ctx.fillStyle='#27485b';ctx.fillRect(0,0,480,360);ctx.fillStyle='#9fdeee';ctx.fillRect(x++%440,40,40,220);},40);
        navigator.mediaDevices.getUserMedia=async()=>canvas.captureStream(25);
        HandCam.prototype.load=async function(){this.landmarker={detectForVideo:()=>({landmarks:[makeHand({index:true,middle:true})],handednesses:[[{score:.99,categoryName:'Right'}]]})};};
        const begin=Computer.prototype.begin;
        Computer.prototype.begin=function(...args){begin.apply(this,args);this.round.guess=1;this.round.answer=2;};
        Computer.prototype.lightning=()=> 'rock';
        await import('/js/main.js');`);
    }else res.writeHead(404).end();
  }
});
await new Promise(done=>server.listen(0,'127.0.0.1',done));
let socket,deleteSession;
try{
  const port=Number(process.env.FF_MARIONETTE_PORT||18266);
  socket=connect(port,'127.0.0.1');
  const pending=new Map();
  let serial=0,buffer=Buffer.alloc(0),greet;
  const greeting=new Promise((done,reject)=>{greet=done;socket.once('error',reject);});
  socket.on('data',data=>{
    buffer=Buffer.concat([buffer,data]);
    while(buffer.length){
      const colon=buffer.indexOf(':');
      if(colon<0)return;
      const end=colon+1+Number(buffer.subarray(0,colon));
      if(buffer.length<end)return;
      const message=JSON.parse(buffer.subarray(colon+1,end));
      buffer=buffer.subarray(end);
      if(message.applicationType)greet();else pending.get(message[1])?.(message);
    }
  });
  function command(method,params={}){
    return new Promise((done,reject)=>{
      const id=++serial;
      const timer=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'));},15000);
      pending.set(id,([,,error,result])=>{
        clearTimeout(timer);pending.delete(id);
        if(error)reject(Error(error.message));else done(result);
      });
      const payload=JSON.stringify([0,id,method,params]);
      socket.write(Buffer.byteLength(payload)+':'+payload);
    });
  }
  await greeting;
  await command('WebDriver:NewSession',{pageLoadStrategy:'none'});
  deleteSession=()=>command('WebDriver:DeleteSession');
  const evaluate=async expression=>{
    try{return (await command('WebDriver:ExecuteScript',{script:'return eval(arguments[0])',args:[expression]})).value;}
    catch(error){throw new Error(expression,{cause:error});}
  };
  async function wait(expression,timeout=35000){
    const end=Date.now()+timeout;
    while(Date.now()<end){if(await evaluate(expression))return;await pause(120);}
    throw Error('Missing browser state: '+expression);
  }
  async function shot(name){
    const {value:data}=await command('WebDriver:TakeScreenshot',{full:false,hash:false,scroll:false});
    await writeFile(resolve(output,name+'.png'),Buffer.from(data,'base64'));
  }
  const hidden=`getComputedStyle(document.getElementById('playerReport')).display==='none' && !document.getElementById('playerReport').getClientRects().length`;
  await mkdir(output,{recursive:true});
  await command('WebDriver:SetWindowRect',{width:412,height:940});
  await command('WebDriver:Navigate',{url:'http://127.0.0.1:'+server.address().port});
  await wait('Boolean(window.fixture)');
  assert.equal(await evaluate(hidden),true,'initial menu');
  await evaluate('profileBtn.click()');
  await wait('!profile.hidden');
  await evaluate('profileAppSettings.open=true;openSourceLicences.open=true');
  await wait(`document.getElementById('licenceNoticeText').textContent.includes('Apache License')`);
  await evaluate('window.fixture.menu()');
  await evaluate('computerBtn.click()');
  await wait('!lobby.hidden && !startBtn.disabled');
  assert.equal(await evaluate(hidden),true,'CPU lobby');
  await shot('corrected-lobby');
  await evaluate(`document.querySelector('[data-step="hits:-1"]').click();startBtn.click()`);
  await wait(`roleLabel.textContent.includes('CHOOSE') && opponentContext.textContent.includes('OPPONENT GUESSING')`);
  await evaluate('gameMenuBtn.click(); gameReport.click()');
  assert.equal(await evaluate('gameReport.hidden && ('+hidden+')'),true,'CPU report unavailable');
  await evaluate('gameResume.click()');
  await wait(`roleLabel.textContent.includes('GUESS') && opponentContext.textContent.includes('OPPONENT CHOOSING')`);
  await wait('!over.hidden');
  assert.equal(await evaluate(hidden),true,'CPU results');
  await wait(`(() => [...document.querySelectorAll('.cg-name svg')].filter(x=>x.getBoundingClientRect().height>35).length===2)()`);
  assert.deepEqual(await evaluate(`[localResultArt.dataset.fighterMood,localResultArt.dataset.victory,remoteResultArt.dataset.fighterMood]`),['victory','disco','defeat']);
  const cast=await evaluate(`(()=>{const a=document.querySelector('.cg-lab');const x=a.getBoundingClientRect().left;collage.scrollLeft=999;return {x,after:a.getBoundingClientRect().left,scroll:collage.scrollLeft};})()`);
  assert(cast.scroll>0);
  assert.equal(cast.x,cast.after,'cast remains fixed during horizontal scrolling');
  await shot('corrected-results');
  await evaluate('window.fixture.lobby()');
  assert.equal(await evaluate(hidden),true,'return to lobby');
  await wait('!startBtn.disabled');
  await evaluate('startBtn.click()');
  await wait(`mid.dataset.phase==='tracking'`);
  await evaluate('window.fixture.lightning()');
  assert.equal(await evaluate(hidden),true,'Lightning');
  await evaluate('window.fixture.report(); gameMenuBtn.click(); gameReport.click()');
  await wait('playerReport.matches(":modal")');
  assert.equal(await evaluate(`(()=>{const r=playerReport.getBoundingClientRect();return playerReport.contains(document.elementFromPoint(r.x+18,r.y+18));})()`),true,'native top layer');
  await shot('corrected-moderation-dialog');
  await evaluate('reportReason.selectedIndex=4; reportClose.click()');
  assert.equal(await evaluate(hidden),true,'close removes layout box');
  await evaluate('gameReport.click()');
  assert.equal(await evaluate('reportReason.selectedIndex'),0,'reason resets');
  await evaluate('window.fixture.accountChanged()');
  assert.equal(await evaluate(hidden),true,'account changes close moderation');
  await evaluate('gameReport.click(); window.fixture.lobby()');
  assert.equal(await evaluate(hidden),true,'lobby navigation closes moderation');
  console.log('Rendered Firefox checks passed at '+await evaluate('innerWidth + " × " + innerHeight')+'.');
}finally{
  await deleteSession?.().catch(()=>{});
  socket?.end();server.closeAllConnections();server.close();
}
