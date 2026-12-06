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
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.wasm':'application/wasm','.ogg':'audio/ogg'};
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
        finish(won,lightning){
          token++;deadlines.clear();
          matchKind='computer';me='host';names={host:'Playtest',guest:'Computer'};
          opponentFighter={outfit:'santa',victory:'respect'};
          show('game');
          const winner=won?'host':'guest';
          game={...newGame(settings),round:1,health:{host:won?1:0,guest:won?0:1},over:true,winner};
          const x={noHand:true,count:0},y={guess:null};
          fightLog=[{n:1,pointer:'host',reveal:x,guessMsg:y},{n:2,pointer:'guest',reveal:x,guessMsg:y}];
          if(lightning)fightLog.push({n:3,lightning:true,players:{host:{value:'rock'},guest:{value:'scissors'}},result:{winner,move:'Ground Breaker',damage:1}});
          knockout();
          // Advance only the terminal presentation deadline through the production queue.
          for(const job of [...deadlines.jobs])deadlines.run(job);
        },
        pauseTimer(){return {deadline:round.endsAt,phase:round.phase,paused:practicePaused};},
        async renderedAudio(){
          const peaks={};
          for(const file of ['dojo.ogg','lightning.ogg']){
            const context=new OfflineAudioContext(1,48000,48000);
            const response=await fetch('assets/audio/'+file);
            const source=context.createBufferSource();
            source.buffer=await context.decodeAudioData(await response.arrayBuffer());
            source.connect(context.destination);source.start();
            const rendered=await context.startRendering();
            peaks[file]=rendered.getChannelData(0).reduce((peak,sample)=>Math.max(peak,Math.abs(sample)),0);
          }
          return peaks;
        },
        async offlineAudio(){
          const audio=window.testAudio;
          audio.sfx.setBackground(false);
          audio.sfx.setMuted(false);
          audio.sfx.unlock();
          const loads=[],starts=[];
          const request=window.fetch;
          const start=AudioBufferSourceNode.prototype.start;
          window.fetch=(url,options)=>{
            if(!String(url).startsWith('assets/audio/'))return Promise.reject(Error('Offline fixture'));
            loads.push(String(url));
            return request(url,options);
          };
          AudioBufferSourceNode.prototype.start=function(...args){
            starts.push({seconds:this.buffer?.duration||0,loop:this.loop});
            return start.apply(this,args);
          };
          try{
            await audio.music.setArena(0);
            audio.music.setLightning(true);
            await audio.music.setArena(0);
            audio.announcer.setStyle('off');
            await audio.announcer.play('lightning');
            audio.music.setLightning(false);
            return {loads,starts};
          }finally{
            window.fetch=request;
            AudioBufferSourceNode.prototype.start=start;
          }
        },
      };
      function nextRoundForFixture(){beginLightning(3,{ticket:'p04-fixture',sent:Date.now()});}
    `;
    if(path==='/js/service-config.js')body="export const API_URL='';export const ACCOUNTS_ENABLED=false;export const STAGING=false;";
    res.setHeader('Content-Type',mime[extname(file)]||'application/octet-stream');
    res.end(body);
  }catch{
    if(req.url==='/fixture.js'){
      res.setHeader('Content-Type','application/javascript');
      res.end(`import * as audio from '/js/audio.js'; window.testAudio=audio;
        import {HandCam} from '/js/hands.js';
        import {Computer} from '/js/computer.js';
        import {makeHand} from '/tests/helpers.js';
        if(!sessionStorage.getItem('ff-fixture-started')){localStorage.clear();sessionStorage.setItem('ff-fixture-started','1');}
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
  await wait('Boolean(window.fixture && document.getElementById("playerReport"))');
  async function checkLocalAudio(){
    await evaluate('void window.fixture.offlineAudio().then(value=>window.audioProof=value,error=>window.audioProof={error:String(error)})');
    await wait('Boolean(window.audioProof)');
    const proof=await evaluate('window.audioProof');
    assert.ok(proof.starts,JSON.stringify(proof));
    assert.equal(proof.loads.filter(path=>path.includes('/announcer/')).length,0);
    assert.ok(proof.starts.some(clip=>clip.loop&&clip.seconds>15));
    assert.ok(proof.starts.some(clip=>clip.loop&&Math.abs(clip.seconds-12.8)<.05));
    await evaluate('void window.fixture.renderedAudio().then(value=>window.audioPeaks=value,error=>window.audioPeaks={error:String(error)})');
    await wait('Boolean(window.audioPeaks)');
    const peaks=await evaluate('window.audioPeaks');
    assert.ok(peaks['dojo.ogg']>.01&&peaks['lightning.ogg']>.01,JSON.stringify(peaks));
    console.log('Offline-rendered signal peaks',peaks);
    console.log('Local-only Web Audio decoded and started the arena and Lightning loops, with the announcer off.');
  }
  if(process.env.FF_AUDIO_ONLY==='1')await checkLocalAudio();
  else{
  assert.equal(await evaluate(hidden),true,'initial menu');
  const firstArena=await evaluate('stage.className');
  await evaluate('profileBtn.click()');
  assert.equal(await evaluate('document.activeElement===nameInput'),false);
  await evaluate('profileAppSettings.click()');
  assert.equal(await evaluate('!setupOptions.hidden && !setupAudio.hidden && setupPrivacy.hidden'),true);
  assert.equal(await evaluate('getComputedStyle(mixMusic).accentColor'),'rgb(255, 195, 106)');
  await evaluate('setupOptionsDone.click();profilePrivacy.click()');
  assert.equal(await evaluate('!setupOptions.hidden && setupAudio.hidden && !setupPrivacy.hidden'),true);
  assert.equal(await evaluate('privacyControls.parentElement===setupPrivacySlot'),true);
  await evaluate('setupOptionsDone.click()');
  assert.equal(await evaluate('stage.className'),firstArena);
  await wait('!profile.hidden');
  await evaluate('profileAbout.click();openSourceLicences.open=true');
  await wait(`document.getElementById('licenceNoticeText').textContent.includes('Apache License')`);
  await evaluate('window.fixture.menu()');
  await evaluate('computerBtn.click()');
  await wait('!lobby.hidden && !startBtn.disabled');
  assert.equal(await evaluate(hidden),true,'CPU lobby');
  await shot('corrected-lobby');
  await evaluate(`document.querySelector('[data-step="hits:-1"]').click();startBtn.click()`);
  await wait(`roleLabel.textContent.includes('CHOOSE') && opponentContext.textContent.includes('OPPONENT GUESSING')`);
  await wait("mid.dataset.phase==='tracking'");
  await evaluate('gameMenuBtn.click(); gameReport.click()');
  assert.equal(await evaluate('gameReport.hidden && ('+hidden+')'),true,'CPU report unavailable');
  await evaluate('practicePause.click()');
  const paused=await evaluate('window.fixture.pauseTimer()');
  await pause(1200);
  assert.deepEqual(await evaluate('window.fixture.pauseTimer()'),paused);
  await evaluate('gameMenuShade.click()');
  assert.equal(await evaluate('gameMenu.hidden && gameMenuShade.hidden'),true);
  await evaluate('gameMenuBtn.click();practicePause.click()');
  assert.equal(await evaluate('window.fixture.pauseTimer().paused'),false);
  await wait(`roleLabel.textContent.includes('GUESS') && opponentContext.textContent.includes('OPPONENT CHOOSING')`);
  await wait('!over.hidden');
  assert.equal(await evaluate(hidden),true,'CPU results');
  await wait(`(() => [...document.querySelectorAll('.cg-name svg')].filter(x=>x.getBoundingClientRect().height>35).length===2)()`);
  assert.deepEqual(await evaluate(`[localResultArt.dataset.fighterMood,localResultArt.dataset.victory,remoteResultArt.dataset.fighterMood]`),['victory','disco','defeat']);
  const cast=await evaluate(`(()=>{const a=document.querySelector('.cg-lab');const x=a.getBoundingClientRect().left;collage.scrollLeft=999;return {x,after:a.getBoundingClientRect().left,scroll:collage.scrollLeft};})()`);
  assert(cast.scroll>0);
  assert.equal(cast.x,cast.after,'cast remains fixed during horizontal scrolling');
  await shot('corrected-results');
  await evaluate('overFighter.click()');
  assert.equal(await evaluate('!fighterOverlay.hidden'),true);
  await evaluate('closeFighter.click()');
  await evaluate('overCustomise.click()');
  assert.equal(await evaluate('!handEditor.hidden'),true);
  await evaluate('handEditorDone.click()');
  for(let i=0;i<20;i++){
    const won=i%2===0,lightning=i%4>=2;
    await evaluate('againBtn.click();window.fixture.finish('+won+','+lightning+')');
    const result=await evaluate(`(()=>[...document.querySelectorAll('.cg-name .result-emote-art')].map(art=>{
      const svg=art.querySelector('svg'), box=svg.getBoundingClientRect();
      return {visible:box.width>35&&box.height>35&&getComputedStyle(svg).visibility==='visible',
        mood:art.dataset.fighterMood,move:art.dataset.victory||null,
        arms:[...art.querySelectorAll('.arm-l,.arm-r')].map(node=>getComputedStyle(node).animationName)};
    }))()`);
    assert.equal(result.length,2);
    assert.ok(result.every(fighter=>fighter.visible),'both rendered on result '+i);
    assert.equal(result[0].mood,won?'victory':'defeat');
    assert.equal(result[1].mood,won?'defeat':'victory');
    assert.equal(result.find(fighter=>fighter.mood==='defeat').move,null);
    assert.ok(result.find(fighter=>fighter.mood==='defeat').arms.every(name=>name==='none'));
    assert.equal(await evaluate('document.querySelectorAll(".rps-history").length'),lightning?1:0);
  }
  console.log('20 alternating normal/Lightning terminal renders passed.');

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
  await command('WebDriver:Navigate',{url:'http://127.0.0.1:'+server.address().port+'/?cold=2'});
  await wait('Boolean(window.fixture && document.getElementById("playerReport"))');
  assert.notEqual(await evaluate('stage.className'),firstArena,'new page launch excludes the previous arena');
  console.log('Rendered Firefox checks passed at '+await evaluate('innerWidth + " × " + innerHeight')+'.');
  }
}finally{
  await deleteSession?.().catch(()=>{});
  socket?.end();server.closeAllConnections();server.close();
}
