// Runs two independent application controllers over bundled PeerJS and native WebRTC.
// Requires Node 22+ and optional test dependencies: npm install --prefix /tmp/ff-rtc @roamhq/wrtc ws
// FF_RTC_MODULES=/tmp/ff-rtc node tools/two-client-playtest.mjs
import assert from 'node:assert/strict';
import {fork} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import vm from 'node:vm';

const root=fileURLToPath(new URL('../',import.meta.url));
const deps=createRequire(resolve(process.env.FF_RTC_MODULES||root,'package.json'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

if(process.argv[2]==='--opponent')await client({interactive:true});
else if(process.argv[2]==='client')await client();
else await campaign();

async function client({interactive=false}={}){
  const side=process.argv[3];
  const port=Number(process.argv[4]);
  const deployed=interactive||process.argv[5]==='live';
  const appRoot=interactive?resolve(root,'dist/staging-web'):root;
  const appModule=file=>pathToFileURL(resolve(appRoot,'js',file)).href;
  const {installBrowser}=await import('../tests/harness.js');
  const {Service}=await import(appModule('service.js'));
  const {API_URL,STAGING}=await import(appModule('service-config.js'));
  if(interactive&&(!STAGING||API_URL!=='https://fingerfight-stage.fingerfight-ppatsis.workers.dev'))throw Error('Build the staging export before launching the opponent.');
  installBrowser(interactive?'':'?sim=1');
  if(interactive){
    const {setTurnServers}=await import(appModule('ice.js'));
    setTurnServers([]);
    globalThis.confirm=()=>true;
  }
  if(deployed){
    Object.defineProperty(Service.prototype,'enabled',{get(){return Boolean(this.base);},configurable:true});
    const fetchFiles=fetch;
    globalThis.fetch=(url,options)=>fetchFiles(url,String(url).startsWith(API_URL)?
      {...options,headers:{...options?.headers,Origin:'https://localhost'}}:options);
  }else if(process.env.FF_BACKEND_OFFLINE==='1'){
    Object.defineProperty(Service.prototype,'enabled',{get(){return Boolean(this.base);},configurable:true});
    const fetchFiles=fetch;
    globalThis.__backendFailures=0;
    globalThis.fetch=(url,options)=>{
      if(String(url).startsWith(API_URL)){
        globalThis.__backendFailures++;
        if(/\/matches\/[^/]+\/live$/.test(String(url)))throw Error('Peer gameplay called the dormant authority');
        return Promise.reject(Error('Synthetic backend outage'));
      }
      return fetchFiles(url,options);
    };
  }
  const Socket=deps('ws');
  let suppressedConnection;
  class TestSocket extends Socket {
    constructor(...args){
      super(...args);
      // PeerJS removes browser-style handlers on retired sockets. Keep a Node
      // listener so a late socket error cannot terminate the test opponent.
      this.on('error',()=>{});
    }
    send(data,...options){
      if(process.env.FF_FORCE_FALLBACK==='1'&&side==='guest'){
        const packet=JSON.parse(data);
        const id=packet.payload?.connectionId;
        if(id&&packet.type==='OFFER'&&!suppressedConnection)suppressedConnection=id;
        if(id&&id===suppressedConnection)return;
      }
      return super.send(data,...options);
    }
  }
  Object.assign(globalThis,deps('@roamhq/wrtc'),{window:globalThis,WebSocket:TestSocket,MediaStream:deps('@roamhq/wrtc').MediaStream});
  location.protocol=deployed?'https:':'http:';
  location.hostname='127.0.0.1';
  const testName=interactive&&/^FF-Test-0[1-4]$/.test(process.env.FF_TEST_CLIENT)?process.env.FF_TEST_CLIENT:null;
  localStorage.setItem('ff-name',testName||(side==='host'?'Test Host':'Test Guest'));
  localStorage.setItem('ff-mode','puppet');
  localStorage.setItem('ff-puppet',side==='host'?'robot':'cartoon');
  localStorage.setItem('ff-fighter-look',JSON.stringify({outfit:side==='host'?'karate':'santa',victory:side==='host'?'disco':'celebration'}));
  const peerjs=await readFile(new URL('../vendor/peerjs.min.js',import.meta.url),'utf8');
  vm.runInThisContext(peerjs);
  const NativePeer=globalThis.Peer;
  globalThis.Peer=class extends NativePeer{
    constructor(id,options){
      if(id&&typeof id==='object'){options=id;id=undefined;}
      const config={...options?.config};
      if(!deployed)config.iceServers=[];
      if(process.env.FF_RELAY_ONLY==='1')config.iceTransportPolicy='relay';
      super(id,{...options,config,...(deployed?{}:{host:'127.0.0.1',port,secure:false})});
    }
  };

  let source=await readFile(resolve(appRoot,'js/main.js'),'utf8');
  source=source.replace(/from '([.]\/[^']+)'/g,(_,file)=>"from '"+appModule(file)+"'");
  if(!interactive&&side==='guest'&&process.env.FF_LEGACY_RPS_UI==='1')
    source=source.replace('presentStandaloneRps(beat);','void beat;');
  if(!interactive){
    let clock=Date.now();
    Date.now=()=>clock;
    globalThis.__setPlaytestTime=value=>{clock=value;};
    globalThis.__playtestSide=side;
    // Campaign deadlines are virtual. Interactive deadlines remain on the real clock.
    source=source.replace('const deadlines=new DeadlineQueue();','const deadlines=new DeadlineQueue({schedule:()=>null,cancel:()=>{}});');
  }
  const driver=await readFile(new URL(interactive?'./interactive-peer-driver.js':'./two-client-driver.js',import.meta.url),'utf8');
  const imports=interactive?"import {testHandObservation} from '"+new URL('./test-peer-hand.mjs',import.meta.url).href+"';\n":"";
  const randomImport=interactive?`import {testRandom} from '${new URL('./test-peer-random.mjs',import.meta.url).href}';\n`:'';
  source+='\n'+imports+randomImport+driver;
  await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
}

async function campaign(){
  const live=process.argv.includes('--deployed');
  const {WebSocketServer}=deps('ws');
  const peers=new Map();
  let signallingBlocked=false;
  const server=createServer((req,res)=>{
    if(req.url.includes('/id'))res.end(randomUUID());
    else {res.statusCode=404;res.end();}
  });
  const wsServer=new WebSocketServer({server});
  wsServer.on('connection',(socket,request)=>{
    const id=new URL(request.url,'http://localhost').searchParams.get('id');
    if(!id||signallingBlocked){socket.close();return;}
    if(peers.has(id)){socket.send(JSON.stringify({type:'ID-TAKEN'}));socket.close();return;}
    peers.set(id,socket);
    socket.send(JSON.stringify({type:'OPEN'}));
    socket.on('message',raw=>{
      const packet=JSON.parse(raw);
      if(signallingBlocked||!packet.dst)return;
      const other=peers.get(packet.dst);
      if(other?.readyState===1)other.send(JSON.stringify({...packet,src:id}));
      else if(packet.type==='OFFER')socket.send(JSON.stringify({type:'EXPIRE',src:packet.dst}));
    });
    socket.on('close',()=>{if(peers.get(id)===socket)peers.delete(id);});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const port=server.address().port;
  const children=[];
  const create=side=>{
    const p=fork(fileURLToPath(import.meta.url),['client',side,String(port),live?'live':'local'],{stdio:['ignore','ignore','inherit','ipc']});
    children.push(p);
    let next=0;
    const pending=new Map();
    p.on('message',m=>{const f=pending.get(m.id);if(f){pending.delete(m.id);m.error?f.reject(Error(side+': '+m.error)):f.resolve(m.value);}});
    p.on('exit',code=>{for(const f of pending.values())f.reject(Error(side+' exited '+code));});
    const call=(action,data={})=>new Promise((resolve,reject)=>{
      const id=++next;
      const timeout=setTimeout(()=>{pending.delete(id);reject(Error(side+' timed out: '+action));},25000);
      pending.set(id,{resolve:v=>{clearTimeout(timeout);resolve(v);},reject:e=>{clearTimeout(timeout);reject(e);}});
      p.send({id,action,data});
    });
    call.stop=()=>new Promise(r=>{p.once('exit',r);p.kill();});
    return call;
  };
  let host=create('host'),guest=create('guest');
  const all=(action,data)=>Promise.all([host,guest].map(call=>call(action,data)));
  let time=Date.now()+500;
  const tick=async(ms=0)=>{time+=ms;await all('set-time',{time});await all('flush');};
  const wait=async(check,label,timeout=4000)=>{
    const end=Date.now()+timeout;
    let states;
    do{
      states=await all('state');
      if(check(states))return states;
      await sleep(15);
    }while(Date.now()<end);
    throw Error(label+' '+JSON.stringify(states));
  };
  let seed=73921;
  const input=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed%6;};
  const timings={};
  const failures=[];
  let completed=0, faulted=0, rematches=0, reconnects=0;
  const networkFaults=[],reloads=[];
  let expiration, signallingOnly;
  const reloadSide=process.env.FF_RELOAD_SIDE;
  const lightning=process.env.FF_LIGHTNING==='1';
  const standalone=process.env.FF_STANDALONE_RPS;
  const emoteChecks=process.env.FF_EMOTES==='1';
  let lightningResults=[];
  const standaloneRounds=[];
  const reloadPhase=process.env.FF_RELOAD_PHASE||'result';
  async function reload(n=1){
    const start=performance.now();
    const reloadHost=reloadSide==='host'||reloadSide==='both';
    const reloadGuest=reloadSide==='guest'||reloadSide==='both';
    const snapshots=await Promise.all([reloadHost?host('checkpoint'):null,reloadGuest?guest('checkpoint'):null]);
    await Promise.all([reloadHost?host.stop():null,reloadGuest?guest.stop():null]);
    if(reloadHost){
      host=create('host');
      await host('restore',{snapshot:snapshots[0],time});
    }
    if(reloadGuest){
      guest=create('guest');
      await guest('restore',{snapshot:snapshots[1],time});
    }
    await wait(s=>s.every(x=>x.open&&x.n===n&&x.screen==='game'),'reload reconciliation',20000);
    reloads.push({side:reloadSide,phase:reloadPhase,elapsed:Math.round(performance.now()-start)});
  }
  const dropPhase=process.env.FF_DROP_PHASE||'countdown';
  const forceDrop=Boolean(process.env.FF_DROP_PHASE);
  const durations=(process.env.FF_DROP_DURATIONS||'1000,3000,5000,10000,30000').split(',').map(Number);
  async function interrupt(index,n,phase){
    const started=performance.now();
    const duration=durations[reconnects%durations.length];
    const side=process.env.FF_DROP_SIDE||(reconnects%2===0?'host':'guest');
    signallingBlocked=!live;
    await Promise.all([side!=='guest'?host('drop'):null,side!=='host'?guest('drop'):null]);
    await wait(states=>states.some(state=>state.grace),'drop detected',4000);
    const detectedMs=Math.round(performance.now()-started);
    await sleep(duration);
    signallingBlocked=false;
    await wait(states=>states.every(state=>state.open),'reconnected',25000);
    const elapsed=Math.round(performance.now()-started);
    (timings.reconnectMs??=[]).push(elapsed);
    networkFaults.push({index,n,phase,side,duration,elapsed,detectedMs,stages:(await all('state')).map(x=>x.recoveryStages)});
    reconnects++;
  }
  const normalN=Number(process.env.FF_NORMAL_MATCHES??(live?1:100));
  const faultN=Number(process.env.FF_FAULT_MATCHES??(live?1:100));
  try{
    await wait(s=>s.every(x=>x.screen==='menu'),'startup');
    time=Date.now();
    await tick();
    const start=performance.now();
    await host('create');
    const [{code}]=await wait(([h])=>h.code&&h.signal,'room open',20000);
    await guest('join',{code});
    await wait(([h])=>h.pendingGuest,'incoming hello',20000);
    await host('accept');
    await wait(s=>s.every(x=>x.open&&x.opponents),'both seats');
    timings.joinMs=Math.round(performance.now()-start);
    timings.guestAttempts=(await guest('state')).joinAttempts;
    if(emoteChecks){
      await host('emote',{id:'hey',fault:true});
      await host('emote',{id:'luck'});
      const lobby=await wait(([h,g])=>h.emotes.length&&g.emotes.length,'lobby emote');
      const expected=[{id:'hey',side:'host',space:'lobby',skin:'robot'}];
      assert.deepEqual(lobby.map(state=>state.emotes),[expected,expected]);
    }
    for(let index=0;index<normalN+faultN;index++){
      const fault=index>=normalN;
      const missedFirst=fault&&index%2===0||Boolean(reloadSide)&&index===0;
      const duplicate=fault&&!missedFirst;
      const inject=fault&&(forceDrop||index%10===1);
      try{
        if(index){
          await host('again');
          await wait(s=>s.every(x=>x.screen==='lobby'&&x.open),'rematch lobby');
          rematches++;
        }
        if(inject&&dropPhase==='lobby')await interrupt(index,0,dropPhase);
        await host('rules',{lightning,standalone,disabled:process.env.FF_RPS_DISABLED==='1'});
        await wait(s=>s.every(x=>x.hits===1),'rules synchronised');
        if(inject&&dropPhase==='intro')await guest('drop-camera-ready');
        await guest('ready');
        await host('ready');
        await wait(s=>s.every(x=>x.screen==='game'),'match start');
        let wins=0;
        if(standalone){
          const words=['ROCK','PAPER','SCISSORS'];
          const oldUi=process.env.FF_LEGACY_RPS_UI==='1';
          for(let n=1;n<=2;n++){
            await tick(n===1?300:4000);
            const armed=s=>s[0].armed&&s.every(x=>x.n===n&&x.start);
            let peers=await wait(armed,'standalone RPS cameras armed');
            if(inject&&n===2&&dropPhase!=='chant'){
              const oldTicket=peers[0].ticket;
              await interrupt(index,n,'standalone RPS camera countdown');
              await tick(1505);
              peers=await wait(s=>armed(s)&&s.every(x=>x.ticket!==oldTicket),'standalone RPS cameras rearmed');
            }
            assert.equal(peers[0].ticket,peers[1].ticket);
            const duration=(standalone==='fixed'?5:n===1?4:standalone==='b'?2:3)*1000;
            assert.ok(peers.every(p=>p.expires-p.start===duration));
            assert.ok(Math.abs(peers[0].expires-peers[1].expires)<150);
            const startAt=Math.max(...peers.map(x=>x.start));
            for(const [beat,word] of words.entries()){
              const target=startAt+Math.ceil(duration*beat/3)+5;
              await tick(Math.max(0,target-time));
              const states=await all('state');
              assert.deepEqual(states.map(x=>x.cue),[word,oldUi?'':word]);
              assert.ok(states.every(x=>!x.lightning.revealed));
              if(inject&&n===2&&dropPhase==='chant'&&beat===1){
                await interrupt(index,n,'standalone RPS Paper callout');
                const restored=await all('state');
                assert.ok(restored.every((x,i)=>x.ticket===states[i].ticket&&x.expires===states[i].expires));
                assert.deepEqual(restored.map(x=>x.cue),[word,oldUi?'':word]);
              }
            }
            await host('rps',{value:'rock'});
            await guest('rps',{value:n===1?'rock':'scissors'});
            await tick(Math.max(...peers.map(x=>x.expires))-time);
            const shot=await all('state');
            assert.deepEqual(shot.map(x=>x.cue),['SHOOT!',oldUi?'':'SHOOT!']);
            const resolved=await wait(s=>s.every(x=>x.phase==='result'&&x.ack),'standalone committed result');
            assert.deepEqual(resolved[0].health,resolved[1].health);
            assert.equal(resolved[0].winner,resolved[1].winner);
            assert.equal(resolved[0].winner,n===1?null:'host');
            standaloneRounds.push({n,duration,cues:[...words,'SHOOT!'],winner:resolved[0].winner,legacyGuest:oldUi});
          }
          wins=1;
        }
        if(lightning){
          const advanceToOpen=async(n,delay)=>{
            await tick(delay);
            const ready=await wait(s=>s[0].armed&&s.every(x=>x.n===n&&x.start),'lightning camera handshake');
            await tick(Math.max(0,Math.max(...ready.map(x=>x.start))-time+5));
            await wait(s=>s.every(x=>x.phase==='guess'),'lightning timer');
          };
          for(let n=1;n<=2;n++){
            await advanceToOpen(n,n===1?300:2200);
            await host('input',{count:2,missing:false});
            await guest('input',{count:3,missing:false});
            await tick(3001);
            await wait(s=>s.every(x=>x.phase==='result'&&x.ack),'non-scoring regular rounds');
          }
          if(process.env.FF_RPS_CAMERA_FAILURE==='1'||process.env.FF_RPS_DISABLED==='1'){
            if(process.env.FF_RPS_CAMERA_FAILURE==='1'){
              await tick(2200);
              await wait(s=>s.every(x=>x.lightning&&x.regularRound===2),'event preparation');
              await guest('rps-abort');
              await wait(s=>s.every(x=>x.phase==='result'),'camera failure skip');
              await advanceToOpen(3,705);
            }else await advanceToOpen(3,2200);
            const regular=await all('state');
            assert.ok(regular.every(x=>!x.lightning&&x.regularRound===3&&x.history===2));
            await all('input',{count:2,missing:false});
            await tick(3001);
            await wait(s=>s.every(x=>x.phase==='result'&&x.ack),'regular round after bypass');
          }else{
            await advanceToOpen(3,2200);
            const hidden=await all('state');
            assert.ok(hidden.every(x=>x.lightning&&!x.lightning.revealed&&x.regularRound===2&&x.history===2));
            await tick(4400);
            const picks=[process.env.FF_RPS_HOST||'rock',process.env.FF_RPS_GUEST||'scissors'];
            for(const [i,call] of [host,guest].entries())if(picks[i]!=='none')await call('rps',{value:picks[i]});
            if(fault)await interrupt(index,3,'lightning-after-lock');
            if(reloadSide&&reloadPhase==='locked')await reload(3);
            const preReveal=await all('state');
            assert.ok(preReveal.every(x=>x.lightning&&!x.lightning.revealed));
            if(process.env.FF_RPS_MESSAGE_FAULT==='1')await guest('rps-fault');
            await tick(5000);
            if(process.env.FF_RPS_MESSAGE_FAULT==='1'){
              await wait(s=>s.every(x=>x.phase==='waiting'),'before commitment retry');
              await tick(1100);
            }
            const scored=await wait(s=>s.every(x=>x.phase==='result'&&x.ack),'lightning reveal');
            assert.deepEqual(scored[0].lightningResult,scored[1].lightningResult);
            assert.deepEqual(scored[0].health,scored[1].health);
            assert.ok(scored.every(x=>x.regularRound===2&&x.history===3));
            lightningResults.push(scored[0].lightningResult);
            if(process.env.FF_RPS_RESULT_DROP==='1')await interrupt(index,3,'lightning-resolved');
            if(reloadSide&&reloadPhase==='result')await reload(3);
            if(!scored[0].winner){
              await advanceToOpen(3,3500);
              assert.ok((await all('state')).every(x=>!x.lightning&&x.regularRound===3&&x.limit===4));
              await all('input',{count:2,missing:false});
              await tick(3001);
              await wait(s=>s.every(x=>x.phase==='result'&&x.ack),'regular fight finishes after draw');
            }
          }
          wins=1;
        }
        for(let n=1;!lightning&&!standalone&&n<=(missedFirst?2:1);n++){
          await tick(n===1?300:2600);
          const cameraStarted=s=>s[0].armed&&s.every(x=>x.n===n&&x.start);
          let prepared;
          if(inject&&n===1&&['intro','armed'].includes(dropPhase)){
            const [previous]=await wait(dropPhase==='armed'?cameraStarted:
              s=>s.every(x=>x.n===n&&x.phase==='intro'),'round before camera interruption');
            await interrupt(index,n,dropPhase);
            await tick(1505);
            prepared=await wait(s=>cameraStarted(s)&&s[0].start!==previous.start,'camera rearmed');
            assert.ok(prepared[0].ticket&&prepared[0].ticket!==previous.ticket);
            assert.equal(prepared[0].ticket,prepared[1].ticket);
            assert.ok(prepared.every(x=>x.history===previous.history));
            assert.deepEqual(prepared.map(x=>x.health),[previous.health,previous.health]);
          }else prepared=await wait(cameraStarted,'camera start acknowledged');
          const startAt=Math.max(...prepared.map(x=>x.start));
          await tick(Math.max(0,startAt-time+5));
          await wait(s=>s.every(x=>x.phase==='guess'),'countdown');
          if(emoteChecks&&index===0&&n===1){
            await guest('emote',{id:'nice',fault:true});
            const reactions=await wait(s=>s.every(x=>x.emotes.length===2),'game emote');
            assert.deepEqual(reactions.map(x=>x.emotes.at(-1)),Array(2).fill({id:'nice',side:'guest',space:'game',skin:'cartoon'}));
            assert.ok(reactions.every(x=>x.phase==='guess'&&x.history===0&&x.health.host===1&&x.health.guest===1));
            await guest('emote-mute',{value:true});
            await interrupt(index,n,'game-emote');
            await tick(2001);
            await guest('emote-replay');
            await host('emote',{id:'palm'});
            const muted=await wait(([h])=>h.emotes.length===3,'muted game emote sent');
            assert.deepEqual(muted[0].emotes.at(-1),{id:'palm',side:'host',space:'game',skin:'robot'});
            await sleep(100);
            assert.equal((await guest('state')).emotes.length,2);
            await guest('emote-mute',{value:false});
          }
          const count=input();
          const missing=missedFirst&&n===1;
          await host('input',{count,missing});
          await guest('input',{count,missing:false});
          if(duplicate)await guest('duplicate');
          if(index===0&&n===1&&process.env.FF_SIGNAL_ONLY==='1'){
            if(live)throw Error('Signalling-only injection requires the local broker');
            signallingBlocked=true;
            for(const socket of peers.values())socket.terminate();
            await sleep(1000);
            signallingBlocked=false;
            const states=await all('state');
            assert.ok(states.every(x=>x.open&&x.phase==='guess'&&!x.grace));
            signallingOnly={duration:1000,dataChannelStayedOpen:true};
          }
          if(index===0&&n===1&&process.env.FF_EXPIRE_GRACE==='1'){
            if(live)throw Error('Grace-expiry injection requires the local broker');
            await all('grace',{ms:1200});
            signallingBlocked=true;
            const started=performance.now();
            await all('drop');
            const states=await wait(s=>s[0].screen==='lobby'&&s[1].screen==='menu','explicit expiry',6000);
            assert.ok(states.every(s=>s.matches===0));
            expiration={configuredMs:1200,elapsed:Math.round(performance.now()-started),outcomes:states.map(s=>s.screen)};
            break;
          }
          if(inject&&n===1&&dropPhase==='countdown')await interrupt(index,n,dropPhase);
          if(inject&&n===1&&dropPhase==='one-locked'){
            time+=3001;
            await host('set-time',{time});
            await host('flush');
            await wait(([h,g])=>h.phase==='waiting'&&g.phase==='guess','one side locked');
            await interrupt(index,n,dropPhase);
            await tick();
          }
          if(reloadSide&&index===0&&n===1&&reloadPhase==='locked'){
            time+=3001;
            await host('set-time',{time});
            await host('flush');
            await wait(([h,g])=>h.phase==='waiting'&&g.phase==='guess','host locked first');
            await reload();
            await guest('set-time',{time});
            await guest('flush');
          }else if(!inject||n!==1||dropPhase!=='one-locked')await tick(3001);
          const state=await wait(s=>s.every(x=>x.phase==='result'&&x.ack),'round resolution');
          if(inject&&n===1&&dropPhase==='result')await interrupt(index,n,dropPhase);
          assert.deepEqual(state[0].health,state[1].health);
          assert.deepEqual(state[0].rounds,state[1].rounds);
          assert.equal(state[0].rounds.length,n);
          assert.deepEqual(state[0].rounds[n-1],[missing?null:count,missing&&reloadPhase==='locked'&&['guest','both'].includes(reloadSide)?null:count]);
          assert.equal(state[0].history,state[1].history);
          assert.deepEqual(state[0].skins,state[1].skins);
          assert.notEqual(state[0].fighter,state[1].fighter);
          if(reloadSide&&index===0&&n===1&&reloadPhase==='result'&&process.env.FF_RELOAD_TERMINAL!=='1')await reload();
          if(reloadSide&&index===0&&state[0].winner&&process.env.FF_RELOAD_TERMINAL==='1')await reload(n);
          if(missing)assert.deepEqual(state[0].health,{host:1,guest:1});
          else {
            assert.deepEqual(state[0].health,n%2?{host:0,guest:1}:{host:1,guest:0});
            wins++;
          }
        }
        if(expiration)break;
        assert.equal(wins,1);
        await tick(lightning||standalone?6500:2550);
        await tick(2900);
        const result=await wait(s=>s.every(x=>x.screen==='over'),'results');
        if(process.env.FF_CHECKPOINT_CHECK==='1'&&index===0){
          await guest('checkpoint-conflict');
          const disagreement=await wait(([h])=>h.recordStatus.includes('unconfirmed'),'checkpoint disagreement');
          assert.equal(disagreement[0].matches,result[0].matches);
          assert.deepEqual(disagreement[0].health,result[0].health);
        }
        if(emoteChecks&&index===0){
          await guest('emote',{id:'rematch'});
          const results=await wait(([h,g])=>h.emotes.length===4&&g.emotes.length===3,'results emote');
          const reaction={id:'rematch',side:'guest',space:'over',skin:'cartoon'};
          assert.deepEqual(results.map(x=>x.emotes.at(-1)),[reaction,reaction]);
          assert.equal(results[0].winner,results[1].winner);
        }
        if(inject&&dropPhase==='over')await interrupt(index,result[0].n,dropPhase);
        assert.equal(result[0].winner,result[1].winner);
        assert.deepEqual(result[0].health,result[1].health);
        assert.deepEqual(result.map(state=>state.remoteVictory),['celebration','disco']);
        for(const state of result)assert.deepEqual(state.resultMoods,state.winner===state.side?['victory','defeat']:['defeat','victory']);
        assert.equal(result[0].matches,index+1);
        assert.equal(result[1].matches,index+1);
        if(fault)faulted++;else completed++;
        if((index+1)%50===0)console.error(JSON.stringify({completed,faulted,rematches,reconnects}));
      }catch(error){failures.push({index,fault,seed,error:error.message});break;}
    }
    const states=await all('state');
    const transport=await all('transport');
    const applicationTraffic=await all('traffic');
    console.log(JSON.stringify({scope:live?'deployed signalling and TURN configuration':'local signalling broker and native WebRTC',seed:73921,completed,faulted,rematches,reconnects,networkFaults,reloads,lightningResults,standaloneRounds,expiration,signallingOnly,timings,transport,applicationTraffic,failures,states},null,2));
    if(expiration)return;
    assert.equal(completed,normalN);
    assert.equal(faulted,faultN);
    if(normalN+faultN>=21)assert.ok(rematches>=20);
  }finally{
    for(const p of children)p.kill();
    for(const socket of peers.values())socket.terminate();
    wsServer.close();
    server.close();
  }
}
