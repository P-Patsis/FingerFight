// Portrait recordings of the real match UI with a synthetic video stream and landmark input.
// Node 22+ and Firefox launched headless with Marionette.
import {createServer} from 'node:http';
import {connect} from 'node:net';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {extname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('../',import.meta.url)));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fps=7;
const output=resolve(process.env.FF_RECORD_DIR||'/tmp/fingerfight-lightning');
await mkdir(output,{recursive:true});

const harness=`
import { HandCam } from '/js/hands.js';
import { Computer } from '/js/computer.js';
import { makeHand, ALL, FAN } from '/tests/helpers.js';
const picks=new URLSearchParams(location.search);
const player=picks.get('player'),opponent=picks.get('cpu');
localStorage.setItem('ff-name','Playtest');
localStorage.setItem('ff-mode','photo-puppet');
localStorage.setItem('ff-favbg','13');
localStorage.setItem('ff-fighter-look',JSON.stringify({outfit:'karate'}));
const media=document.createElement('canvas');media.width=480;media.height=360;
const ctx=media.getContext('2d');let frame=0;
function paint(){
 ctx.fillStyle='#286d85';ctx.fillRect(0,0,480,360);
 ctx.fillStyle='#9bc5df';ctx.fillRect(12+frame%320,42,36,220);
 ctx.fillStyle='#e6f6ff';ctx.font='25px system-ui';ctx.fillText('SYNTHETIC CAMERA',22,315);
 ctx.fillStyle='#f0c374';ctx.fillRect(138,85,199,172);
 ctx.fillStyle='#725268';ctx.fillRect(138,150,199,13);
 frame+=4;
}
paint();
setInterval(paint,40);
Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>media.captureStream(25)});
const shapes={
 rock:makeHand(),paper:makeHand(ALL,FAN),scissors:makeHand({index:true,middle:true}),
 one:makeHand({index:true}),two:makeHand({index:true,middle:true}),
};
HandCam.prototype.load=async function(){
 this.landmarker={detectForVideo(){
  const screen=document.getElementById('matchStage');
  const round=document.getElementById('roundLabel').textContent;
  const hand=screen.classList.contains('lightning-stage')?player:round==='ROUND 3'?'two':'one';
  return {landmarks:[shapes[hand]],handednesses:[[{score:.99,categoryName:'Right'}]]};
 }};
};
const begin=Computer.prototype.begin;
Computer.prototype.begin=function(n,settings){begin.call(this,n,settings);this.round.answer=2;this.round.guess=2;};
Computer.prototype.lightning=function(){return opponent;};
await import('/js/main.js');
window.__recordReady=true;
`;
const mime={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg'};
const server=createServer(async(request,response)=>{
  try{
    const path=new URL(request.url,'http://localhost').pathname;
    const file=resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(root+'/')||path.startsWith('/.'))throw Error('unavailable');
    if(path==='/recording.js'){response.setHeader('content-type','application/javascript');response.end(harness);return;}
    response.setHeader('content-type',mime[extname(file)]||'application/octet-stream');
    let body=await readFile(file);
    if(path==='/')body=body.toString().replace('src="js/main.js"','src="/recording.js"');
    if(path==='/js/main.js')body=body.toString().replace("if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator","if (false && typeof navigator !== 'undefined' && 'serviceWorker' in navigator");
    response.end(body);
  }catch{response.writeHead(404).end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const port=server.address().port;
const cases=process.argv.slice(2);
const scenarios=[['rock','scissors'],['paper','rock'],['scissors','paper'],['paper','paper']].filter(([p,c])=>!cases.length||cases.includes(p+'-'+c));
const socket=connect(Number(process.env.FF_MARIONETTE_PORT||18260),'127.0.0.1');
let closeSession;
try{
  const pending=new Map();
  let id=0,buffer=Buffer.alloc(0),hello;
  const greeting=new Promise((resolve,reject)=>{
    hello=resolve;
    socket.once('error',reject);
    socket.once('close',()=>reject(Error('Firefox closed the recording connection before opening a session.')));
  });
  socket.on('data',chunk=>{
    buffer=Buffer.concat([buffer,chunk]);
    for(;;){
      const separator=buffer.indexOf(58);
      if(separator<0)break;
      const length=Number(buffer.subarray(0,separator).toString());
      if(buffer.length<separator+1+length)break;
      const message=JSON.parse(buffer.subarray(separator+1,separator+1+length));
      buffer=buffer.subarray(separator+1+length);
      if(message.applicationType){hello();continue;}
      const callback=pending.get(message[1]);
      if(callback){pending.delete(message[1]);callback(message);}
    }
  });
  const send=(method,params={})=>new Promise((resolve,reject)=>{
    const target=++id;
    const timer=setTimeout(()=>{pending.delete(target);reject(Error('Marionette timeout '+method));},20000);
    pending.set(target,message=>{
      clearTimeout(timer);
      if(message[2])reject(Error(message[2].message));else resolve(message[3]);
    });
    const body=JSON.stringify([0,target,method,params]);
    socket.write(Buffer.byteLength(body)+':'+body);
  });
  const evaluate=async expression=>(await send('WebDriver:ExecuteScript',{script:'return ('+expression+')',args:[]})).value;
  await greeting;
  await send('WebDriver:NewSession',{pageLoadStrategy:'none'});
  closeSession=()=>send('WebDriver:DeleteSession');
  await send('WebDriver:SetWindowRect',{width:500,height:954});
  for(const [player,cpu] of scenarios){
    const label=player===cpu?'draw':player;
    await send('WebDriver:Navigate',{url:`http://127.0.0.1:${port}/?player=${player}&cpu=${cpu}`});
    let ready=false;
    for(let i=0;i<100;i++){
      try{ready=await evaluate('window.__recordReady===true');}catch{}
      if(ready)break;
      await sleep(150);
    }
    if(!ready)throw Error('Camera fixture did not load');
    await evaluate("document.getElementById('computerBtn').click()");
    let canStart=false;
    for(let i=0;i<100;i++){
      canStart=await evaluate("!document.getElementById('startBtn').disabled&&!document.getElementById('lobby').hidden");
      if(canStart)break;
      await sleep(100);
    }
    if(!canStart)throw Error('Synthetic camera did not start');
    await evaluate(`(()=>{document.querySelector('[data-step="hits:-1"]').click();document.getElementById('startBtn').click();})()`);
    const started=performance.now(),frames=[],states=[],posters=new Set();
    let previous='',finishAt=Infinity;
    while(performance.now()-started<54000&&performance.now()<finishAt){
      const tick=performance.now();
      const state=await evaluate(`(()=>{
        const get=id=>document.getElementById(id),canvas=get('overlayCanvas'),r=canvas.getBoundingClientRect();
        const box=get('camBox'),stage=get('matchStage'),banner=get('banner'),v=get('video');
        const sample=canvas.width&&canvas.height?canvas.getContext('2d').getImageData(Math.floor(canvas.width/2),Math.floor(canvas.height/2),1,1).data[3]:0;
        return {round:get('roundLabel').textContent,phase:get('mid').dataset.phase,role:get('roleLabel').firstElementChild?.textContent,
          lock:get('roleLabel').lastElementChild?.textContent,frame:get('bottomContent').dataset.frameState,replay:get('replayProgress').textContent,
          title:banner.firstElementChild?.textContent,titleVisible:!!banner.firstElementChild&&Number(getComputedStyle(banner.firstElementChild).opacity)>.65&&getComputedStyle(banner).display!=='none',move:stage.dataset.rps,impact:stage.classList.contains('rps-impact'),
          camera:!box.hidden&&!box.classList.contains('camera-starting')&&r.width>0&&r.height>0&&getComputedStyle(canvas).visibility==='visible'&&!!sample,
          mediaTime:v.currentTime,over:!get('over').hidden,history:!!document.querySelector('.rps-history')};
      })()`);
      const png=await send('WebDriver:TakeScreenshot',{full:false,hash:false,scroll:false});
      frames.push(Buffer.from(png.value,'base64'));
      states.push({ms:Math.round(tick-started),...state});
      const key=state.over?(state.replay.startsWith('1 /')?'results-start':state.replay.includes('Lightning Round')?'results-lightning':'results'):state.impact?'impact':state.title==='LIGHTNING ROUND'&&state.titleVisible?'title':state.title==='ROCK PAPER SCISSORS'&&state.titleVisible?'instructions':state.lock==='LOCKED'&&state.round==='LIGHTNING ROUND'?'locked':state.camera&&state.round==='ROUND 1'?'live':null;
      if(key&&!posters.has(key)){
        posters.add(key);
        await writeFile(resolve(output,label+'-'+key+'.png'),frames.at(-1));
      }
      if(state.over&&finishAt===Infinity)finishAt=performance.now()+6800;
      if(state.round+state.phase+state.title!==previous){previous=state.round+state.phase+state.title;console.log(label,state.round,state.phase,state.title||'');}
      await sleep(Math.max(0,1000/fps-(performance.now()-tick)));
    }
    const recording=encodeAvi(frames,states);
    await writeFile(resolve(output,label+'.avi'),recording);
    await writeFile(resolve(output,label+'.json'),JSON.stringify(states,null,2));
    const expectedMove={rock:'Ground Breaker',paper:'Palm Storm',scissors:'Cross Strike',draw:'POWER CLASH'}[label];
    if(!states.some(x=>x.title===expectedMove))throw Error(label+' recording missed the expected attack');
    if(!states.some(x=>x.over&&x.history)||!states.some(x=>x.camera&&x.round==='LIGHTNING ROUND'&&x.phase==='tracking')||
      !states.some(x=>x.camera&&x.round==='ROUND 1'&&x.phase==='tracking'))throw Error(label+' recording did not verify camera or history');
  }
}finally{
  try{await closeSession?.();}catch(error){console.warn(error.message);}
  socket.end();
  server.close();
}

function encodeAvi(frames,states){
  const width=frames[0].readUInt32BE(16),height=frames[0].readUInt32BE(20);
  const rate=Math.round(1000000*frames.length/Math.max(1,states.at(-1).ms));
  const le=(...values)=>{const b=Buffer.alloc(values.length*4);values.forEach((v,i)=>b.writeUInt32LE(v,i*4));return b;};
  const ascii=s=>Buffer.from(s);
  const chunk=(id,data)=>Buffer.concat([ascii(id),le(data.length),data,data.length%2?Buffer.alloc(1):Buffer.alloc(0)]);
  const list=(id,data)=>chunk('LIST',Buffer.concat([ascii(id),data]));
  const strh=Buffer.concat([ascii('vidsMPNG'),le(0,0,0,1000,rate,0,frames.length,0,0xffffffff,0),Buffer.alloc(8)]);
  strh.writeUInt16LE(width,52);strh.writeUInt16LE(height,54);
  const strf=Buffer.concat([le(40,width,height,0x00180001),ascii('MPNG'),le(width*height*3,0,0,0,0)]);
  const header=list('hdrl',Buffer.concat([
    chunk('avih',le(Math.round(1000000000/rate),0,0,0x10,frames.length,0,1,0,width,height,0,0,0,0)),
    list('strl',Buffer.concat([chunk('strh',strh),chunk('strf',strf)]))
  ]));
  const pictures=[],indexes=[];
  let offset=4;
  for(const frame of frames){
    const packet=chunk('00dc',frame);
    pictures.push(packet);
    indexes.push(Buffer.concat([ascii('00dc'),le(16,offset,frame.length)]));
    offset+=packet.length;
  }
  return chunk('RIFF',Buffer.concat([ascii('AVI '),header,list('movi',Buffer.concat(pictures)),chunk('idx1',Buffer.concat(indexes))]));
}
