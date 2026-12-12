// Appended to the real staging controller by two-client-playtest.mjs.
import {createInterface} from 'node:readline';
import {createHash, randomInt} from 'node:crypto';
import {writeFile} from 'node:fs/promises';

const printPeer = data => process.stdout.write(JSON.stringify(data)+'\n');
const sessionHash=value=>value?createHash('sha256').update(value).digest('hex').slice(0,12):null;
const peerEvents=[];
const campaignClient=process.send&&/^FF-Test-0[1-4]$/.test(process.env.FF_TEST_CLIENT);
let chooseInput=campaignClient?testRandom(process.env.FF_TEST_SEED,process.env.FF_TEST_CLIENT):randomInt;
let packets=0,packetBytes=0,photoPayloads=0,relayRequests=0,peerAdmissionRequests=0;
if(campaignClient){
 const request=service.request.bind(service);
 service.request=(path,...args)=>{
   if(path==='/rtc/config')relayRequests++;
   if(path.startsWith('/queue/'))peerAdmissionRequests++;
   return request(path,...args);
 };
}
let autoInput=true, manualInput=null, sampledRound=null, chosenInput=null;
let syntheticTimer=null;
let strikeMode='success', skippedStrike=null;
HandCam.prototype.load=async function(){};
HandCam.prototype.startCamera=async function(){
  this.gen++;
  Object.assign(this.video,{readyState:2,videoWidth:640,videoHeight:480,play:async()=>{}});
  const track={readyState:'live',stop(){this.readyState='ended';}};
  this.stream={getTracks:()=>[track]};
  return null;
};
const pauseCamera=HandCam.prototype.pause;
HandCam.prototype.pause=function(){
  clearInterval(syntheticTimer);syntheticTimer=null;
  pauseCamera.call(this);
};
HandCam.prototype.run=function(){
  this.running=true;
  clearInterval(syntheticTimer);
  const sample=()=>{
    if(!this.running||!this.cameraOn)return;
    if(round?.phase==='guess'&&sampledRound!==round){
      sampledRound=round;
      const rps=Boolean(round.rps);
      const manual=typeof manualInput===(rps?'string':'number')?manualInput:null;
      if(manual!==null)manualInput=null;
      const valid=manual!==null&&(rps||(manual>=curMin()&&manual<=curMax()));
      chosenInput=valid?manual:autoInput?rps?RPS[chooseInput(0,RPS.length)]:chooseInput(curMin(),curMax()+1):null;
    }
    const challenge=finalCombo?.state&&!finalCombo.spectator&&!finalCombo.finishing;
    let input=round===sampledRound?chosenInput:null;
    if(challenge){
      const state=finalCombo.state;
      const required=state.values[state.step];
      input=strikeMode==='success'?required:strikeMode==='wrong'?
        (typeof required==='string'?RPS.find(value=>value!==required):required%5+1):null;
      if(strikeMode==='skip'&&skippedStrike!==finalCombo){
        skippedStrike=finalCombo;
        finalCombo.box.querySelector('button')?.click();
        return;
      }
    }
    const observation=testHandObservation(input,Date.now(),performance.now(),this.gen);
    this.samples=[observation];
    this.onFrame?.(observation);
  };
  syntheticTimer=setInterval(sample,40);
};
const snapshot=HandCam.prototype.snap;
HandCam.prototype.snap=function(style,options){
  return snapshot.call(this,{...style,mode:'puppet'},options);
};

// Faults affect this peer's own outbound application traffic. Link still owns
// commitments, replay validation, heartbeats, reconnection and ICE renewal.
const sendNormally=Link.prototype.send;
const replayable=new Set(['rps-commit','rps-reveal','normal-commit','normal-open','input-ack']);
let pauseUntil=0, nextDelay=0, nextDuplicate=false;
Link.prototype.send=function(message){
  if(campaignClient&&this===link&&this.open){
    const json=JSON.stringify(message);
    packets++;packetBytes+=Buffer.byteLength(json);
    if(/"photo":"[^"]|data:image\//i.test(json))photoPayloads++;
  }
  if(this===link&&Date.now()<pauseUntil&&replayable.has(message.t))return;
  if(this!==link||!replayable.has(message.t)||(!nextDelay&&!nextDuplicate))return sendNormally.call(this,message);
  const conn=this.conn, originalRound=round, delay=nextDelay, duplicate=nextDuplicate;
  nextDelay=0;nextDuplicate=false;
  const deliver=()=>{
    if(this!==link||this.conn!==conn||round!==originalRound||!this.open)return;
    sendNormally.call(this,message);
    if(duplicate)sendNormally.call(this,message);
  };
  if(delay)setTimeout(deliver,delay);else deliver();
};

const candidateTypes=new Set(['host','srflx','prflx','relay']);
async function peerTransport(){
  const pc=link?.conn?.peerConnection;
  const stats=await pc?.getStats().catch(()=>null);
  const transport=stats&&[...stats.values()].find(item=>item.selectedCandidatePairId);
  const pair=transport&&stats.get(transport.selectedCandidatePairId)||
    stats&&[...stats.values()].find(item=>item.type==='candidate-pair'&&item.nominated&&item.state==='succeeded');
  const kind=id=>{const type=stats?.get(id)?.candidateType;return candidateTypes.has(type)?type:null;};
  const local=kind(pair?.localCandidateId),remote=kind(pair?.remoteCandidateId);
  return {ice:pc?.iceConnectionState??null,local,remote,route:local==='relay'||remote==='relay'?'relay':local&&remote?'direct':'unknown'};
}

function peerState(){
  const history=fightLog.slice(-60).map(entry=>({
    round:entry.n, ticket:sessionHash(entry.ticket),
    input:entry.lightning?{host:entry.players.host.value,guest:entry.players.guest.value}:
      {pointer:entry.pointer,count:entry.reveal?.noHand?null:entry.reveal?.count??null,guess:entry.guessMsg?.guess??null},
    ...(campaignClient&&entry.lightning?{poses:Object.fromEntries(['host','guest'].map(side=>[
      side,entry.players[side].picture?.hands??[],
    ]))}:{}),
    animation:entry.presentation?.id??null,
  }));
  return {
    room:sessionHash(roomCodeRaw),match:sessionHash(serverMatchId),screen:currentScreen,side:me,
    connected:Boolean(link?.open),signalling:Boolean(link?.peer?.open),roomListening:Boolean(link?.peer?.open&&roomCodeRaw&&me==='host'),
    reconnecting:Boolean(link?.grace),reconnectUntil:link?.grace?link.reconnectUntil:null,
    opponent:Boolean(me&&names[other(me)]),pendingGuest:Boolean(pendingGuest),
    ready:{host:ready.host,guest:ready.guest},mode:settings.gameMode,
    round:round?.n,ticket:sessionHash(round?.ticket),phase:round?.phase,deadline:round?.endsAt,
    readiness:round?.synced?{local:Boolean(round.localReady),peer:Boolean(round.peerReady),armed:Boolean(round.peerArmed)}:null,
    attacks:round?.rps?.attacks,health:game?.health?{...game.health}:null,winner:game?.winner,
    score:game?{host:settings.hits-game.health.guest,guest:settings.hits-game.health.host}:null,
    finalMove:game?.finalMove??null,finalStrike:finalCombo?{spectator:Boolean(finalCombo.spectator),step:finalCombo.state?.step,finishing:Boolean(finalCombo.finishing),selectedAnimation:finalCombo.animationId,name:game?.finalMove}:null,
    rematch:currentScreen==='over'&&me==='host'&&!$('againBtn').disabled,
    automatic:autoInput,history,resources:{packets,packetBytes,photoPayloads,relayRequests,peerAdmissionRequests},
  };
}
let lastStatus='';
const monitor=setInterval(()=>{
  const {history, ...live}=peerState();
  const current=JSON.stringify(live);
  if(current===lastStatus)return;
  lastStatus=current;
  const item={at:Date.now(),...live,lastDisclosed:history.at(-1)};
  peerEvents.push(item);
  if(peerEvents.length>400)peerEvents.shift();
  printPeer(item);
},350);

const commands='create [finger|rps|lightning], join CODE, accept, ready, cancel-ready, auto [on|off], next NUMBER|rock|paper|scissors, strike success|wrong|timeout|skip, pause MS, delay MS, duplicate, disconnect, reconnect, renew-ice, rematch, concede, leave, status, export PATH, quit';
const consoleInput=createInterface({input:process.stdin,terminal:false});
const boundedDelay=arg=>{
  const ms=Number(arg);
  if(!Number.isInteger(ms)||ms<1||ms>3000)throw Error('Use 1–3000 milliseconds.');
  return ms;
};
async function peerCommand(line){
  const [verb,...parts]=line.trim().split(/\s+/);
  const arg=parts.join(' ');
  switch(verb){
    case 'create':
      if(currentScreen!=='menu'||!['','finger','rps','lightning'].includes(arg))throw Error('Use create [finger|rps|lightning] from the menu.');
      await $('createBtn').onclick();
      if(!roomCodeRaw)throw Error('Staging signalling did not open the room.');
      settings=normalizeSettings({...settings,gameMode:arg==='rps'?'rps':'finger',lightning:arg==='lightning',
        ...(arg==='lightning'?{quickRounds:true}:{})});
      renderLobby();
      printPeer({joinCode:formatCode(roomCodeRaw),mode:arg||'finger'});
      break;
    case 'join':
      if(currentScreen!=='menu'||!/^[A-HJ-NP-Z2-9]{16}$/.test(cleanCode(arg)))throw Error('Use join CODE from the menu.');
      $('codeInput').value=arg;await $('joinBtn').onclick();break;
    case 'accept': if(!pendingGuest)throw Error('No pending guest.');$('acceptBtn').onclick();break;
    case 'ready':
    case 'cancel-ready':
      if(currentScreen!=='lobby'||!me||!link)throw Error('Ready commands require a private lobby.');
      if(ready[me]!== (verb==='ready'))await $('startBtn').onclick();
      break;
    case 'auto': if(!['','on','off'].includes(arg))throw Error('Use auto on or auto off.');autoInput=arg!=='off';break;
    case 'next':
      if(!RPS.includes(arg)&&!/^([0-9]|10)$/.test(arg))throw Error('Choose a gesture or a number from 0 to 10.');
      manualInput=RPS.includes(arg)?arg:Number(arg);break;
    case 'strike':
      if(!['success','wrong','timeout','skip'].includes(arg))throw Error('Use strike success, wrong, timeout or skip.');
      strikeMode=arg;break;
    case 'pause': pauseUntil=Date.now()+boundedDelay(arg);printPeer({fault:'simulated outbound input interruption',until:pauseUntil});break;
    case 'delay': nextDelay=boundedDelay(arg);printPeer({fault:'delay next outbound input packet',ms:nextDelay});break;
    case 'duplicate': nextDuplicate=true;printPeer({fault:'duplicate next outbound input packet'});break;
    case 'disconnect': if(!link?.conn?.open)throw Error('No open data channel.');link.conn.close();printPeer({fault:'closed local data channel'});break;
    case 'reconnect': if(link&&!link.closed)link.nudge();else await $('rejoinBtn').onclick();break;
    case 'renew-ice': if(!link?.open)throw Error('No open data channel.');link.renewal.request();printPeer({iceRestart:'requested on current transport'});break;
    case 'rematch': if(currentScreen!=='over'||me!=='host'||$('againBtn').disabled)throw Error('The host can rematch from results.');$('againBtn').onclick();break;
    case 'concede': if(!inGame||game?.over)throw Error('No active match.');$('gameForfeit').onclick();break;
    case 'leave': leave();break;
    case 'status': printPeer({...peerState(),transport:await peerTransport()});break;
    case 'export':
      if(!arg)throw Error('Use export PATH. Existing files are preserved.');
      await writeFile(arg,JSON.stringify({state:peerState(),transport:await peerTransport(),events:peerEvents,trace:matchDiagnostics},null,2)+'\n',{flag:'wx',mode:0o600});
      printPeer({exported:true});break;
    case 'quit': leave();clearInterval(monitor);consoleInput.close();process.exit(0);break;
    case 'help': printPeer({commands});break;
    case '': break;
    default: throw Error('Unknown command. Type help.');
  }
}
let pendingCommand=Promise.resolve();
consoleInput.on('line',line=>{
  pendingCommand=pendingCommand.then(()=>peerCommand(line)).catch(()=>{
    printPeer({error:'Command failed. Check status and help for valid commands and match state.'});
  });
});
if(campaignClient){
 process.on('message',({id,action,value})=>{
  pendingCommand=pendingCommand.then(async()=>{
    let result;
    if(action==='account'){
      if(value?.user?.name!==process.env.FF_TEST_CLIENT||!value.user.registered)throw Error('Unexpected staging fixture identity');
      service.save(value);
    }else if(action==='match-seed'){
      if(currentScreen!=='menu'||!Number.isInteger(value)||value<1||value>20)throw Error('Set the match seed before joining');
      chooseInput=testRandom(process.env.FF_TEST_SEED,process.env.FF_TEST_CLIENT+':live:'+value);
    }else if(action==='state')result={...peerState(),transport:await peerTransport()};
    else if(action==='trace')result=matchDiagnostics.slice(-80);
    else if(action==='attack-selections'){
      const tickets=new Set(peerState().history.filter(entry=>entry.input.host!==undefined).map(entry=>entry.ticket));
      result=[...new Map(peerEvents.filter(event=>tickets.has(event.ticket)&&event.attacks)
        .map(event=>[event.ticket,event.attacks]))].map(([ticket,attacks])=>({ticket,attacks}));
    }
    else if(action==='room')result=roomCodeRaw;
    else if(action==='rules'){
      if(me!=='host'||currentScreen!=='lobby'||!roomCodeRaw)throw Error('Configure rules in the host lobby');
      settings=normalizeSettings({...settings,hits:value.hits,seconds:3,adaptiveTimer:false,rpsTiming:'fixed',maxFingers:value.fingers});
      send({t:'settings',settings});renderLobby();
    }else if(action==='command')await peerCommand(value);
    else throw Error('Unknown campaign command');
    process.send({id,result});
  }).catch(()=>process.send({id,error:'Fixture action failed: '+action}));
 });
}
printPeer({opponent:'Finger Fight staging test peer',commands});
