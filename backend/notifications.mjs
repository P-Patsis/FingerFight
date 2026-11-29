// Per-device opt-in push for friend requests and match invitations. Endpoints stay private and are restricted to push vendors.
import {buildPushPayload} from '@block65/webcrypto-web-push';
import {QueueError} from './matchmaking.mjs';
const q=(db,sql,...p)=>db.prepare(sql).bind(...p),now=()=>Math.floor(Date.now()/1000);
const need=(v,status,message)=>{if(!v)throw new QueueError(status,message);};
const clean=(d,keys)=>d&&typeof d==='object'&&!Array.isArray(d)&&Object.keys(d).every(k=>keys.includes(k));
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const digest=async text=>b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
const logPush=(stage,fields={})=>console.info(JSON.stringify({component:'fingerfight-push',stage,...fields}));
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export function pushCapabilities(env){return{webPush:/^[A-Za-z0-9_-]{87}$/.test(env.VAPID_PUBLIC_KEY||'')&&/^[A-Za-z0-9_-]{43}$/.test(env.VAPID_PRIVATE_KEY||''),androidPush:!!fcmConfig(env),webPushPublicKey:/^[A-Za-z0-9_-]{87}$/.test(env.VAPID_PUBLIC_KEY||'')?env.VAPID_PUBLIC_KEY:null};}
function fcmConfig(env){try{const c=JSON.parse(env.FCM_SERVICE_ACCOUNT||'null');return c&&/^[a-z][a-z0-9-]{4,61}[a-z0-9]$/.test(c.project_id)&&/^[^\s@]+@[^\s@]+\.gserviceaccount\.com$/.test(c.client_email)&&typeof c.private_key==='string'&&c.private_key.includes('BEGIN PRIVATE KEY')?c:null;}catch{return null;}}
export function validSubscription(value){
 if(!clean(value,['endpoint','expirationTime','keys'])||typeof value.endpoint!=='string'||value.endpoint.length>2048||!clean(value.keys,['p256dh','auth']))return false;
 try{const u=new URL(value.endpoint),host=u.hostname;if(u.protocol!=='https:'||u.username||u.password||u.hash||u.port&&u.port!=='443'||u.pathname.length<4||!(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(host)||host.endsWith('.notify.windows.com')))return false;
 return /^[A-Za-z0-9_-]+$/.test(value.keys.p256dh||'')&&/^[A-Za-z0-9_-]+$/.test(value.keys.auth||'')&&decode(value.keys.p256dh).length===65&&decode(value.keys.p256dh)[0]===4&&decode(value.keys.auth).length===16;
 }catch{return false;}
}
export async function notificationRoute(path,method,data,env,user){
 const db=env.DB;
 if(path==='/notifications/config'&&method==='GET')return pushCapabilities(env);
 if(path==='/notifications/devices'&&method==='GET')return{devices:(await q(db,'SELECT id,platform FROM push_devices WHERE user_id=? AND session_hash=?',user.id,user.sessionHash).all()).results};
 if(path==='/notifications/subscribe'&&method==='POST'){
  need(clean(data,['id','platform','subscription','token','launcherSafe','socialPush'])&&/^[a-f0-9-]{36}$/.test(data.id)&&['web','android'].includes(data.platform),400,'Invalid notification device');
  need(data.launcherSafe===undefined||(data.platform==='android'&&typeof data.launcherSafe==='boolean'),400,'Invalid notification capability');
  need(data.socialPush===undefined||(data.platform==='android'&&typeof data.socialPush==='boolean'),400,'Invalid notification capability');
  const ready=pushCapabilities(env);need(data.platform==='web'?ready.webPush:ready.androidPush,503,'Invite notifications are not available on this device yet');
  need(data.platform==='web'?data.token===undefined&&validSubscription(data.subscription):data.subscription===undefined&&typeof data.token==='string'&&/^[A-Za-z0-9_:-]{20,4096}$/.test(data.token),400,'Invalid notification subscription');
  const address=data.platform==='web'?data.subscription.endpoint:data.token,key=b64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(address)));
  const existing=(await q(db,'SELECT id,user_id FROM push_devices WHERE address_hash=? OR id=?',key,data.id).all()).results;need(existing.every(d=>d.user_id===user.id),409,'Notification device belongs to another session');
  const id=existing[0]?.id||data.id,revokeKey=await crypto.subtle.importKey('raw',new TextEncoder().encode(env.VAPID_PRIVATE_KEY||env.FCM_SERVICE_ACCOUNT),{name:'HMAC',hash:'SHA-256'},false,['sign']),revokeToken=b64(await crypto.subtle.sign('HMAC',revokeKey,new TextEncoder().encode('device-revoke:'+id+':'+user.id+':'+key))),revokeHash=await digest(revokeToken);
  if(existing.length>1)await q(db,'DELETE FROM push_devices WHERE id=? AND user_id=?',existing[1].id,user.id).run();
  const inserted=await q(db,'INSERT INTO push_devices(id,user_id,session_hash,platform,address_hash,value,created,revoke_hash) SELECT ?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM push_devices WHERE user_id=?)<5 OR EXISTS(SELECT 1 FROM push_devices WHERE id=? AND user_id=?) ON CONFLICT(id) DO UPDATE SET session_hash=excluded.session_hash,platform=excluded.platform,address_hash=excluded.address_hash,value=excluded.value,created=excluded.created,revoke_hash=excluded.revoke_hash',id,user.id,user.sessionHash,data.platform,key,JSON.stringify(data.platform==='web'?data.subscription:{token:data.token,launcherSafe:data.launcherSafe===true,socialPush:data.socialPush===true}),now(),revokeHash,user.id,id,user.id).run();need(inserted.meta.changes===1,429,'Notification device limit reached');logPush('registered',{platform:data.platform,updated:existing.length>0});return{ok:true,id,revokeToken};
 }
 if(path==='/notifications/unsubscribe'&&method==='POST'){need(clean(data,['id'])&&/^[a-f0-9-]{36}$/.test(data.id),400,'Invalid notification device');await q(db,'DELETE FROM push_devices WHERE id=? AND user_id=?',data.id,user.id).run();return{ok:true};}
 throw new QueueError(404,'Not found');
}
export function enqueueInvite(db,invite,target){
 return q(db,`INSERT OR IGNORE INTO push_outbox(id,device_id,invite_id,next_attempt)
   SELECT lower(hex(randomblob(16))),d.id,?,? FROM push_devices d
   JOIN sessions s ON s.hash=d.session_hash AND s.user_id=d.user_id WHERE d.user_id=? AND s.expires>?`,invite,now(),target,now());
}
export async function startPushDelivery(env,ctx,kind,eventId,queued){
 const task=(async()=>{
  const devices=queued??(await q(env.DB,'SELECT count(*) AS n FROM friend_push_outbox WHERE friend_id=?',eventId).first()).n;
  logPush('recipient',{kind,eventId,devices});
  if(devices)await dispatchPush(env);
 })().catch(()=>logPush('dispatch_error',{kind,eventId}));
 if(ctx?.waitUntil)ctx.waitUntil(task);else await task;
}

async function fcmToken(env,context){
 if(context.token)return context.token;const c=fcmConfig(env);if(!c)throw new Error('Push unavailable');
 const encode=v=>b64(new TextEncoder().encode(JSON.stringify(v))),head=encode({alg:'RS256',typ:'JWT'}),claims=encode({iss:c.client_email,scope:'https://www.googleapis.com/auth/firebase.messaging',aud:'https://oauth2.googleapis.com/token',iat:now(),exp:now()+3600});
 const pem=c.private_key.replace(/-----[^-]+-----|\s/g,''),key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(pem),x=>x.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']),signature=b64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,new TextEncoder().encode(head+'.'+claims)));
 const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:head+'.'+claims+'.'+signature}),redirect:'manual',signal:AbortSignal.timeout(10000)});
 logPush('oauth_response',{status:response.status});if(!response.ok)throw new Error('Push authentication unavailable');const result=await response.json();if(typeof result.access_token!=='string')throw new Error('Push authentication unavailable');context.token=result.access_token;return context.token;
}
export async function sendPush(env,row,context={}){
 const value=JSON.parse(row.value),kind=row.kind||'friend-invite',eventId=row.event_id||row.invite_id;
 const isInvite=kind==='friend-invite',isTurn=kind==='match-turn';
 const bodyText=isTurn?'Your turn against '+row.name:row.name+(isInvite?' invited you to play':' sent you a friend request');
 const data={type:kind,[isTurn?'matchId':isInvite?'inviteId':'friendId']:eventId,expires:String(row.expires)};
 const ttl=row.expires-now();
 if(ttl<=0)return{ok:false,expired:true};
 if(row.platform==='web'){
  if(!pushCapabilities(env).webPush||!validSubscription(value))return{ok:false,permanent:true};
  const request=await buildPushPayload({data:{...data,name:row.name},options:{ttl,urgency:'normal',topic:eventId.replaceAll('-','')}},value,{subject:env.APP_ORIGIN||'https://p-patsis.github.io',publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY});
  const r=await fetch(value.endpoint,{...request,redirect:'manual',signal:AbortSignal.timeout(10000)});await r.body?.cancel();
  logPush('web_response',{kind,eventId,status:r.status});
  return{ok:r.ok,gone:[404,410].includes(r.status)};
 }
 const config=fcmConfig(env);if(!config)return{ok:false};
 const token=await fcmToken(env,context);
 const remaining=row.expires-now();if(remaining<=0)return{ok:false,expired:true};
 const r=await fetch('https://fcm.googleapis.com/v1/projects/'+encodeURIComponent(config.project_id)+'/messages:send',{
  method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({message:{token:value.token,notification:{title:'Finger Fight',body:bodyText},data,
   android:{priority:isInvite||isTurn?'HIGH':'NORMAL',ttl:remaining+'s',collapse_key:eventId,
    notification:{channel_id:isInvite||isTurn||!value.socialPush?'friend-invites':'friend-requests',tag:eventId,
     ...(value.launcherSafe?{click_action:'io.github.ppatsis.fingerfight.OPEN_INVITES'}:{})}}}}),
  redirect:'manual',signal:AbortSignal.timeout(10000),
 });
 const body=await r.json().catch(()=>({}));
 const errorCode=body.error?.details?.find(d=>d['@type']==='type.googleapis.com/google.firebase.fcm.v1.FcmError')?.errorCode;
 const codes=['UNREGISTERED','SENDER_ID_MISMATCH','INVALID_ARGUMENT','QUOTA_EXCEEDED','UNAVAILABLE','INTERNAL','THIRD_PARTY_AUTH_ERROR'];
 logPush('fcm_response',{kind,eventId,status:r.status,code:codes.includes(errorCode)?errorCode:undefined});
 return{ok:r.ok,gone:errorCode==='UNREGISTERED'||errorCode==='SENDER_ID_MISMATCH',permanent:r.status===400};
}

export async function dispatchPush(env,{send=sendPush}={}){
 if(!env.DB)return;
 const db=env.DB,time=now();
 await db.batch([
  q(db,'DELETE FROM push_devices WHERE session_hash IN (SELECT hash FROM sessions WHERE expires<=?)',time),
  q(db,"DELETE FROM push_outbox WHERE invite_id IN (SELECT id FROM invites WHERE status<>'pending' OR expires<=?)",time),
  q(db,`DELETE FROM async_push WHERE NOT EXISTS(SELECT 1 FROM async_matches a
   JOIN matches m ON m.id=a.id WHERE a.id=async_push.match_id AND a.revision=async_push.revision
   AND a.deadline>? AND m.state IN ('pending','active'))`,time),
  q(db,"DELETE FROM friend_push_outbox WHERE friend_id IN (SELECT id FROM friends WHERE status<>'pending' OR created<=?)",time-86400),
 ]);
 const rows=(await q(db,`SELECT * FROM (
   SELECT o.id,o.device_id,o.attempts,o.next_attempt,o.invite_id AS event_id,'friend-invite' AS kind,i.sender,i.recipient,i.expires
   FROM push_outbox o JOIN invites i ON i.id=o.invite_id WHERE o.next_attempt<=?
   UNION ALL
   SELECT o.id,o.device_id,o.attempts,o.next_attempt,o.friend_id,'friend-request',f.sender,f.recipient,f.created+86400
   FROM friend_push_outbox o JOIN friends f ON f.id=o.friend_id WHERE o.next_attempt<=?
   UNION ALL
   SELECT o.id,o.device_id,o.attempts,o.next_attempt,o.match_id,'match-turn',
    CASE WHEN d.user_id=m.host THEN m.guest ELSE m.host END,d.user_id,a.deadline
   FROM async_push o JOIN async_matches a ON a.id=o.match_id AND a.revision=o.revision
   JOIN matches m ON m.id=a.id JOIN push_devices d ON d.id=o.device_id WHERE o.next_attempt<=?
 ) ORDER BY next_attempt,id LIMIT 4`,time,time,time).all()).results;
 const context={};
 for(const row of rows){
  const invite=row.kind==='friend-invite',turn=row.kind==='match-turn',table=turn?'async_push':invite?'push_outbox':'friend_push_outbox';
  const remove=()=>q(db,`DELETE FROM ${table} WHERE id=?`,row.id).run();
  const eventTable=invite?'invites':'friends';
  // Claim before network I/O. Recheck opt-in, expiration, relationship and block state on the primary after claiming.
  const claimed=await q(db,`UPDATE ${table} SET attempts=attempts+1,next_attempt=? WHERE id=? AND next_attempt<=?`,now()+120,row.id,now()).run();
  if(claimed.meta.changes!==1)continue;
  const device=turn?await q(db,`SELECT d.platform,d.value,d.address_hash,u.name FROM async_push o
   JOIN async_matches a ON a.id=o.match_id AND a.revision=o.revision
   JOIN matches m ON m.id=a.id JOIN push_devices d ON d.id=o.device_id
   JOIN sessions s ON s.hash=d.session_hash AND s.user_id=d.user_id JOIN users u ON u.id=?
   WHERE o.id=? AND d.user_id=? AND s.expires>? AND a.deadline>? AND m.state IN ('pending','active')
   AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.actor=m.host AND b.target=m.guest) OR (b.actor=m.guest AND b.target=m.host))`,
   row.sender,row.id,row.recipient,now(),now()).first():await q(db,`SELECT d.platform,d.value,d.address_hash,u.name FROM push_devices d
   JOIN sessions s ON s.hash=d.session_hash AND s.user_id=d.user_id
   JOIN ${eventTable} e ON e.id=? AND e.status='pending' AND e.recipient=d.user_id
   JOIN users u ON u.id=e.sender
   WHERE d.id=? AND s.expires>? AND ?>?
   AND (${invite?1:0}=0 OR EXISTS(SELECT 1 FROM friends f WHERE f.status='accepted'
    AND ((f.sender=e.sender AND f.recipient=e.recipient) OR (f.sender=e.recipient AND f.recipient=e.sender))))
   AND NOT EXISTS(SELECT 1 FROM blocks b WHERE (b.actor=e.sender AND b.target=e.recipient)
    OR (b.actor=e.recipient AND b.target=e.sender))`,row.event_id,row.device_id,now(),row.expires,now()).first();
  if(!device){await remove();continue;}
  logPush('dispatch',{kind:row.kind,eventId:row.event_id,platform:device.platform,attempt:row.attempts+1});
  let result;
  try{result=await send(env,{...row,...device},context);}
  catch{logPush('transport_error',{kind:row.kind,eventId:row.event_id,platform:device.platform});}
  if(result?.gone){
   await q(db,'DELETE FROM push_devices WHERE id=? AND address_hash=?',row.device_id,device.address_hash).run();
   await remove();
  }else if(result?.ok||result?.expired||result?.permanent||row.attempts>=7)await remove();
  else await q(db,`UPDATE ${table} SET next_attempt=? WHERE id=?`,now()+Math.min(300,20*2**Math.min(row.attempts,4)),row.id).run();
 }
}

export async function revokeNotification(db,data){need(clean(data,['id','token'])&&/^[a-f0-9-]{36}$/.test(data.id)&&/^[A-Za-z0-9_-]{43}$/.test(data.token),400,'Invalid notification device');await q(db,'DELETE FROM push_devices WHERE id=? AND revoke_hash=?',data.id,await digest(data.token)).run();return{ok:true};}
