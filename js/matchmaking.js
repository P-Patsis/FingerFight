// Shared APK/browser queue. Only identity and connection metadata reach this API, never camera frames.
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const peer=v=>typeof v==='string'&&/^ffight-q-[a-f0-9]{48}$/.test(v);
export function validateAssignment(state){
 const p=state?.pair;
 if(!p||!uuid(p.id)||!uuid(p.host)||!uuid(p.guest)||p.host===p.guest||!/^[a-f0-9]{48}$/.test(p.key)||!['host','guest'].includes(p.role)||!peer(p.hostPeer)||!peer(p.guestPeer)||p.hostPeer===p.guestPeer||state.peer!==(p.role==='host'?p.hostPeer:p.guestPeer))throw new Error('Invalid matchmaking response');
 return p;
}
const failureMessages=new Map([
 ['empty_queue','No compatible opponent found. Try again later.'],
 ['rate_limited','Too many requests. Wait a moment before searching again.'],
 ['queue_disabled','Random matchmaking is currently disabled.'],
 ['relay_disabled','Random matchmaking requires a relay, which is currently disabled.'],
 ['relay_budget','Random matchmaking is paused because the relay allowance was reached.'],
 ['relay_usage_unverified','Random matchmaking is paused while relay usage is unavailable.'],
 ['relay_credential_capacity','Relay credentials are temporarily at capacity. Try again shortly.'],
 ['relay_unavailable','The multiplayer relay could not be prepared. Try again later.'],
 ['stale_search','This search expired or is open elsewhere. Start a new search.'],
 ['backend_capacity','The online service is temporarily at capacity. Try again later.'],
 ['unavailable','Matchmaking is unavailable. Check your connection and try again.'],
]);

export function matchmakingFailure(error){
 const operation=error.matchmakingOperation;
 const code=failureMessages.has(error.code)?error.code:
   error.status===429?'rate_limited':error.status===409?'stale_search':
     error.status===503&&error.message==='Matchmaking unavailable'?'queue_disabled':
       operation==='relay'?'relay_unavailable':'unavailable';
 return {operation,code,status:error.status,message:failureMessages.get(code)};
}

async function atStep(operation,action){
 try{return await action();}
 catch(error){error.matchmakingOperation=operation;throw error;}
}

export class Matchmaker{
 constructor(service,{storage=globalThis.sessionStorage,pollMs=2000,timeout=120000,renewMs=20000}={}){this.service=service;this.storage=storage;this.pollMs=pollMs;this.timeout=timeout;this.renewMs=renewMs;this.client=null;this.stopped=false;this.timer=null;this.lastLease=0;this.storageKey='ff-search:'+service.base;}
 async cancel(){this.stopped=true;clearTimeout(this.timer);const client=this.client;this.client=null;if(!client)return;try{await this.pendingJoin;}catch{}try{if(this.storage?.getItem(this.storageKey)===client)this.storage.removeItem(this.storageKey);}catch{}try{await this.service.request('/queue/cancel','POST',{client});}catch{ /* cancellation is also covered by the server lease */ }}
 async start(name,{mode,openPeer,onPair,connect,onStatus=()=>{},onRelay=()=>{},needsRelay=()=>false}){
  this.stopped=false;
  const check=()=>{if(this.stopped)throw new Error('Search cancelled');};
  await atStep('session',()=>this.service.ensurePlayer(name));check();
  // Refuse a configured but unavailable relay; random opponents must never learn each other's IP.
  this.onRelay=onRelay;this.needsRelay=needsRelay;check();
  let old;try{old=this.storage?.getItem(this.storageKey);}catch{}
  if(uuid(old)){try{await atStep('cancel-stale',()=>this.service.request('/queue/cancel','POST',{client:old}));}catch(e){if(e.status!==409)throw e;}check();}
  this.client=crypto.randomUUID();const client=this.client;
  try{this.storage?.setItem(this.storageKey,client);}catch{}
  const call=(path,extra={})=>atStep(path,()=>this.service.request('/queue/'+path,'POST',{client,...extra}));
  try{
   this.pendingJoin=call('join',mode==='rps'?{mode}:{});const joined=await this.pendingJoin;this.pendingJoin=null;check();if(!peer(joined.peer))throw new Error('Invalid matchmaking response');
   await atStep('signalling',()=>openPeer(joined.peer,[]));check();let state=await call('ready');const deadline=Date.now()+this.timeout;
   let delay=this.pollMs;
   while(!state.pair){check();if(Date.now()>deadline)throw Object.assign(new Error('No compatible opponent found'),{code:'empty_queue',matchmakingOperation:'poll'});onStatus('Waiting for an opponent…');await pause(delay);check();state=await call('poll');delay=Math.min(8000,Math.ceil(delay*1.5));}
   const pair=validateAssignment(state);if(pair[pair.role]!==this.service.user.id)throw new Error('Invalid matchmaking identity');
   await onPair(pair);check();const relay=await atStep('relay',()=>this.service.prepareRelay(pair.id));check();onRelay(relay);state=await call('ack',{pair:pair.id});if(validateAssignment(state).id!==pair.id)throw new Error('Match assignment changed');
   while(!state.pair?.acknowledged){check();if(Date.now()>deadline)throw new Error('The other player did not connect. Please try again.');await pause(this.pollMs);check();state=await call('poll');if(validateAssignment(state).id!==pair.id)throw new Error('Match assignment changed');}
   check();await atStep('connect',()=>connect(pair));check();this.renew(client,pair.id,onStatus);return pair;
  }catch(e){await this.cancel();throw e;}
 }
 renew(client,match,onStatus,delay=this.renewMs){
  this.timer=setTimeout(async()=>{
   if(this.stopped||client!==this.client)return;
   let next=this.renewMs;
   if(this.needsRelay()){
    try{const servers=await atStep('relay',()=>this.service.prepareRelay(match));if(!this.stopped&&client===this.client)this.onRelay(servers);}
    catch(error){
     onStatus(matchmakingFailure(error).message);
     if([401,403,404].includes(error.status))return;
     next=Math.max(60_000,(error.retryAfter||0)*1000);
    }
   }
   if(!this.stopped)this.renew(client,match,onStatus,next);
  },delay);this.timer.unref?.();
 }
}
