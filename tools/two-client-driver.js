// Loaded inside the controller module by two-client-playtest.mjs.
const harnessSide=globalThis.__playtestSide;
let wireBytes=0,wirePackets=0;
let dropCameraReady=false;
let duplicateNext=false,lightningFault=false,emoteFault=false,lastEmote=null;
const emoteEvents=[];
const presentReaction=quickEmotes.present.bind(quickEmotes);
quickEmotes.present=(event,context)=>{
  presentReaction(event,context);
  if(quickEmotes.bubbles.has(event.from))emoteEvents.push({id:event.id,side:event.from,space:event.space,skin:event.hand?.skin});
};
const originalHarnessSend=Link.prototype.send;
Link.prototype.send=function(message){
  if(dropCameraReady&&message.t==='camera-ready'){
    dropCameraReady=false;
    return;
  }
  if(this.open){wirePackets++;wireBytes+=new TextEncoder().encode(JSON.stringify(message)).byteLength;}
  if(duplicateNext&&message.t==='normal-open'){
    duplicateNext=false;
    originalHarnessSend.call(this,{...message,nonce:'0'.repeat(64)});
    originalHarnessSend.call(this,{...message,ticket:'previous-ticket'});
    originalHarnessSend.call(this,message);
  }
  if(message.t==='quick-emote'){
    lastEmote=message;
    if(emoteFault)originalHarnessSend.call(this,{...message,room:'another-room'});
    originalHarnessSend.call(this,message);
    if(emoteFault)originalHarnessSend.call(this,message);
    emoteFault=false;
    return;
  }
  if(lightningFault===true&&message.t==='rps-commit'){
    lightningFault='duplicate';
    return;
  }
  if(lightningFault==='duplicate'&&message.t==='rps-reveal'){
    lightningFault=false;
    originalHarnessSend.call(this,{...message,ticket:message.ticket+'-stale'});
    originalHarnessSend.call(this,message);
  }
  originalHarnessSend.call(this,message);
  if(duplicateNext&&['guess','reveal'].includes(message.t)){
    duplicateNext=false;
    originalHarnessSend.call(this,message);
  }
};
process.on('message',async({id,action,data})=>{
  try{
    let value;
    switch(action){
      case 'create':await $('createBtn').onclick();break;
      case 'join':$('codeInput').value=data.code;await $('joinBtn').onclick();break;
      case 'accept':$('acceptBtn').onclick();break;
      case 'rules':settings=normalizeSettings({...settings,hits:1,seconds:3,adaptiveTimer:false,...(data.standalone?{gameMode:'rps',rpsTiming:data.standalone,seconds:5}:data.lightning?{quickRounds:true,lightning:!data.disabled}:{})});send({t:'settings',settings});break;
      case 'ready':await $('startBtn').onclick();break;
      case 'again':$('againBtn').onclick();break;
      case 'checkpoint':
        saveSession();
        value=localStorage.getItem(SESSION_KEY);
        break;
      case 'restore':
        globalThis.__setPlaytestTime(data.time);
        localStorage.setItem(SESSION_KEY,data.snapshot);
        await $('rejoinBtn').onclick();
        break;
      case 'drop-camera-ready':dropCameraReady=true;break;
      case 'drop':link?.conn?.close();break;
      case 'grace':link.reconnectMs=data.ms;break;
      case 'emote':emoteFault=!!data.fault;quickEmotes.select(data.id);break;
      case 'emote-replay':if(lastEmote)originalHarnessSend.call(link,lastEmote);break;
      case 'emote-mute':$('muteEmotes').checked=data.value;$('muteEmotes').onchange();break;
      case 'checkpoint-conflict':
        originalHarnessSend.call(link,{t:'peer-checkpoint',n:round.n,ticket:round.ticket,
          host:game.health.host===0?1:0,guest:game.health.guest});
        break;
      case 'duplicate':duplicateNext=true;break;
      case 'rps':selectSyntheticLightning(data.value);break;
      case 'rps-fault':lightningFault=true;break;
      case 'rps-abort':abortCameraRound('Synthetic camera failure');break;
      case 'input':cam?.set({count:data.count,noHand:data.missing});break;
      case 'set-time':globalThis.__setPlaytestTime(data.time);break;
      case 'flush':deadlines.flush();roundTick?.();break;
      case 'traffic':value={packets:wirePackets,bytes:wireBytes,backendFailures:globalThis.__backendFailures??0};break;
      case 'transport':{
        const pc=link?.conn?.peerConnection;
        const report=pc&&await pc.getStats();
        const transport=report&&[...report.values()].find(s=>s.selectedCandidatePairId);
        const pair=transport&&report.get(transport.selectedCandidatePairId)||report&&[...report.values()].find(s=>s.type==='candidate-pair'&&s.nominated&&s.state==='succeeded');
        value=pair?{local:report.get(pair.localCandidateId)?.candidateType,remote:report.get(pair.remoteCandidateId)?.candidateType}:null;
        break;
      }
      case 'state':value={
        side:harnessSide,screen:currentScreen,open:!!link?.open,signal:!!link?.peer?.open,grace:!!link?.grace,
        code:roomCodeRaw,pendingGuest:!!pendingGuest,opponents:!!names.host&&!!names.guest,hits:settings.hits,
        n:round?.n,ticket:round?.ticket,phase:round?.phase,start:round?.startsAt,armed:round?.peerArmed,ack:round?.inputAcknowledged,winner:game?.winner,
        cue:$('rpsCallout').firstElementChild?.textContent??'',expires:round?.endsAt,seconds:round?.seconds,health:game?.health,rounds:scoreRounds,history:fightLog.length,skins:fightLog.map(h=>h.lightning?[h.players.host.picture?.skin,h.players.guest.picture?.skin]:[h.reveal.skin,h.guessMsg.skin]),
        lightning:round?.rps?{local:round.rps.capture?.value,revealed:!!round.rps.remote}:null,
        lightningResult:fightLog.find(h=>h.lightning)?.result,regularRound:game?.round,limit:curMax(),
        recoveryStages:matchDiagnostics.filter(x=>x.event.startsWith('reconnect-')).slice(-14).map(({event,wallMs,reason,state})=>({event,wallMs,reason,state})),
        joinAttempts:matchDiagnostics.filter(x=>x.event.startsWith('join-')).map(({event,mode,elapsedMs,code})=>({event,mode,elapsedMs,code})),
        emotes:emoteEvents,bubbles:[...quickEmotes.bubbles.keys()],fighter:opponentFighter.outfit,remoteVictory:opponentFighter.victory,
        resultMoods:[$('localResultArt').dataset.fighterMood,$('remoteResultArt').dataset.fighterMood],matches:matchStats().matches,recordStatus:$('matchRecordStatus').textContent,lobby:$('lobbyMsg').textContent,
      };break;
      default:throw Error('Unknown campaign action');
    }
    process.send({id,value});
  }catch(error){process.send({id,error:error.message});}
});
