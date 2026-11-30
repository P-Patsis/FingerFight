// Loaded inside the controller module by two-client-playtest.mjs.
const harnessSide=globalThis.__playtestSide;
let duplicateNext=false;
const originalHarnessSend=Link.prototype.send;
Link.prototype.send=function(message){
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
      case 'rules':settings=normalizeSettings({...settings,hits:1,seconds:3,adaptiveTimer:false});send({t:'settings',settings});break;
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
      case 'drop':link?.conn?.close();break;
      case 'grace':link.reconnectMs=data.ms;break;
      case 'duplicate':duplicateNext=true;break;
      case 'input':cam?.set({count:data.count,noHand:data.missing});break;
      case 'set-time':globalThis.__setPlaytestTime(data.time);break;
      case 'flush':deadlines.flush();roundTick?.();break;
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
        n:round?.n,phase:round?.phase,start:round?.startsAt,armed:round?.peerArmed,ack:round?.inputAcknowledged,winner:game?.winner,
        health:game?.health,rounds:scoreRounds,history:fightLog.length,skins:fightLog.map(h=>[h.reveal.skin,h.guessMsg.skin]),
        joinAttempts:matchDiagnostics.filter(x=>x.event.startsWith('join-')).map(({event,mode,elapsedMs,code})=>({event,mode,elapsedMs,code})),
        fighter:opponentFighter.outfit,matches:matchStats().matches,lobby:$('lobbyMsg').textContent,
      };break;
      default:throw Error('Unknown campaign action');
    }
    process.send({id,value});
  }catch(error){process.send({id,error:error.message});}
});
