import {validateLabReport} from '../js/performance-report.js';
import {assertOnlineAccount,reportMatch,operatorModeration} from './moderation.mjs';
import {liveAuthority,expireLiveMatches} from './live-authority.mjs';
import {asyncMatchRoute} from './async-matches.mjs';
import {JOIN_PAGE,JOIN_SCRIPT,JOIN_APP_LINKS} from './join-page.mjs';
import {googleMethods,startGoogleAuth,googleAuthRoute,GOOGLE_PAGE,GOOGLE_SCRIPT} from './google-auth.mjs';
import {contactCard,friendFromMatch} from './contact-friends.mjs';
import {notificationRoute,enqueueInvite,startPushDelivery,dispatchPush,revokeNotification} from './notifications.mjs';
import {startNativeAuth,handleNativeAuth} from './native-auth.mjs';
import {confirmedResult} from './confirmed-results.mjs';
import {budgetedRelayConfig,monitorRelayBudget} from './turn-budget.mjs';
import {handleQueue,cleanQueue,QueueError} from './matchmaking.mjs';
import {generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse} from '@simplewebauthn/server';
import {normalizeSettings,effectiveMin,effectiveMax,pointerFor,resolveRound} from '../js/logic.js';
const encoder=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...b)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const bytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const token=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
export const digest=async s=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(s)))].map(n=>n.toString(16).padStart(2,'0')).join('');
const uuid=v=>typeof v==='string'&&/^[a-f0-9-]{36}$/.test(v);
const id=()=>crypto.randomUUID(),now=()=>Math.floor(Date.now()/1000);
class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
const need=(value,status=400,message='Invalid request')=>{if(!value)throw new ApiError(status,message);};
const publicUser=u=>({id:u.id,code:u.code,name:u.name,registered:!!u.registered,google:!!u.google});
const nameOf=v=>typeof v==='string'?v.normalize('NFKC').replace(/[<>\x00-\x1f]/g,'').trim().slice(0,24):'';
const strict=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).every(k=>keys.includes(k));
async function body(req){const reader=req.body?.getReader();if(!reader)return {};const parts=[];let n=0;while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>20000){await reader.cancel();throw new ApiError(413,'Request too large');}parts.push(value);}if(!n)return {};const data=new Uint8Array(n);let offset=0;for(const p of parts){data.set(p,offset);offset+=p.length;}try{return JSON.parse(new TextDecoder().decode(data));}catch{throw new ApiError(400,'Invalid JSON');}}
const q=(db,sql,...params)=>db.prepare(sql).bind(...params);
async function rate(db,key,max=60,seconds=60){const t=now();const row=await q(db,'INSERT INTO limits(key,n,until) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET n=CASE WHEN limits.until<=? THEN 1 ELSE limits.n+1 END,until=CASE WHEN limits.until<=? THEN excluded.until ELSE limits.until END RETURNING n',key,t+seconds,t,t).first();need(row.n<=max,429,'Too many requests; try again later');}
async function session(db,req){const bearer=req.headers.get('Authorization')||'';need(/^Bearer [A-Za-z0-9_-]{43}$/.test(bearer),401,'Sign in required');const hash=await digest(bearer.slice(7));const u=await q(db,'SELECT users.*,sessions.auth_at,sessions.expires AS sessionExpires,EXISTS(SELECT 1 FROM google_identities WHERE user_id=users.id) AS google FROM sessions JOIN users ON users.id=sessions.user_id WHERE sessions.hash=? AND sessions.expires>?',hash,now()).first();need(u,401,'Session expired');await assertOnlineAccount(db,u.id);if(u.sessionExpires<now()+15*86400)await q(db,'UPDATE sessions SET expires=? WHERE hash=?',now()+30*86400,hash).run();return {...u,sessionHash:hash};}
async function issue(db,user,verified=false){await assertOnlineAccount(db,user.id);const value=token();await q(db,'INSERT INTO sessions(hash,user_id,expires,auth_at) VALUES(?,?,?,?)',await digest(value),user.id,now()+30*86400,verified?now():0).run();return {token:value,user:publicUser(user)};}
async function allowedPair(db,a,b){need(a!==b,400,'Choose another player');await assertOnlineAccount(db,b);need(!await q(db,'SELECT 1 FROM blocks WHERE (actor=? AND target=?) OR (actor=? AND target=?)',a,b,b,a).first(),403,'This connection is unavailable');}
async function friendPair(db,a,b){await allowedPair(db,a,b);need(await q(db,"SELECT 1 FROM friends WHERE status='accepted' AND ((sender=? AND recipient=?) OR (sender=? AND recipient=?))",a,b,b,a).first(),403,'Accepted friends only');}
export const roundCommitment=(match,round,value,nonce)=>digest(`${match}:${round}:${value===null?'null':value}:${nonce}`);
export function createApp({relay=budgetedRelayConfig,webauthn={generateRegistrationOptions,verifyRegistrationResponse,generateAuthenticationOptions,verifyAuthenticationResponse}}={}){
 return {async fetch(req,env,ctx){
  const requestUrl=new URL(req.url),origin=req.headers.get('Origin'),allowed=(env.ALLOWED_ORIGINS||'').split(',').map(s=>s.trim()).filter(Boolean);
  const headers={'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Vary':'Origin'};
  if(origin&&allowed.includes(origin)){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Headers']='Authorization,Content-Type';headers['Access-Control-Expose-Headers']='Retry-After';headers['Access-Control-Allow-Methods']='GET,POST,PATCH,DELETE,OPTIONS';}
  const out=(value,status=200)=>new Response(JSON.stringify(value),{status,headers});
  try{
   need(!origin||allowed.includes(origin)||requestUrl.pathname.startsWith('/auth/google')&&origin===requestUrl.origin,403,'Origin not allowed');
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
   const url=new URL(req.url),path=url.pathname.replace(/\/$/,''),db=env.DB,method=req.method;
   if((path==='/auth/google'||path==='/auth/google.js')&&method==='GET')return new Response(path.endsWith('.js')?GOOGLE_SCRIPT:GOOGLE_PAGE,{headers:{'Content-Type':path.endsWith('.js')?'text/javascript; charset=utf-8':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Opener-Policy':'unsafe-none','Content-Security-Policy':"default-src 'self'; script-src 'self' https://accounts.google.com; style-src 'self' 'unsafe-inline' https://accounts.google.com; connect-src 'self' https://accounts.google.com; frame-src https://accounts.google.com; base-uri 'none'; frame-ancestors 'none'"}});
   if(method==='GET'&&path==='/.well-known/assetlinks.json')return new Response(JSON.stringify(env.STAGING==='true'?JOIN_APP_LINKS.map(link=>({...link,target:{...link.target,package_name:'io.github.ppatsis.fingerfight.staging'}})):JOIN_APP_LINKS),{headers:{'Content-Type':'application/json','Cache-Control':'public, max-age=300'}});
   if(method==='GET'&&(path==='/join'||path==='/join.js')){
    const script=path.endsWith('.js');
    const body=script&&env.STAGING==='true'?JOIN_SCRIPT.replace('https://p-patsis.github.io/FingerFight/',requestUrl.origin+'/').replaceAll('fingerfight:', 'fingerfight-stage:').replace('scheme=fingerfight;', 'scheme=fingerfight-stage;'):script?JOIN_SCRIPT:JOIN_PAGE;
    return new Response(body,{headers:{
     'Content-Type':script?'text/javascript; charset=utf-8':'text/html; charset=utf-8',
     'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
     'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
    }});
   }
   if(path==='/health')return out({ok:true,service:'fingerfight',version:1});
   need(db,503,'Database not configured');
   need(['GET','POST','PATCH','DELETE'].includes(method),405,'Method not allowed');
   if(env.DISABLE_ACCOUNT_CREATION==='true'&&method==='POST'&&['/auth/guest','/players/session','/auth/register/options','/auth/register/verify'].includes(path))throw new ApiError(503,'Account creation unavailable');
   if(env.DISABLE_RANDOM_MATCHMAKING==='true'&&path.startsWith('/queue/')&&path!=='/queue/cancel')throw new QueueError(503,'Matchmaking unavailable','queue_disabled');
   if((env.DISABLED_API_ROUTES||'').split(',').map(value=>value.trim()).includes(method+' '+path))throw new ApiError(503,'Endpoint unavailable');
   need(Number(req.headers.get('Content-Length')||0)<=20000,413,'Request too large');
   const ip=req.headers.get('CF-Connecting-IP')||'local';await rate(db,'ip:'+await digest(ip)+(path.startsWith('/queue/')||path==='/players/session'||path==='/rtc/config'?':play':':account'),path.startsWith('/queue/')||path==='/players/session'||path==='/rtc/config'?1800:180);
   const data=method==='GET'?{}:await body(req);
   if(path==='/performance-lab'){
    need(env.STAGING==='true'&&method==='POST',404,'Not found');
    const key=req.headers.get('Authorization')||'';
    need(/^Bearer [a-f0-9]{48}$/.test(key),401,'Benchmark grant required');
    const hash=await digest(key.slice(7)),t=now();
    need(await q(db,'SELECT 1 FROM performance_lab_grants WHERE hash=? AND expires>?',hash,t).first(),401,'Benchmark grant expired');
    await rate(db,'benchmark:'+hash,10,3600);
    need(validateLabReport(data),400,'Invalid benchmark report');
    await q(db,'DELETE FROM performance_lab_reports WHERE received<?',t-30*86400).run();
    await q(db,`INSERT OR IGNORE INTO performance_lab_reports(id,grant_hash,received,platform,report)
      SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM performance_lab_reports)<100`,
      data.id,hash,t,data.platform,JSON.stringify(data)).run();
    const stored=await q(db,'SELECT report FROM performance_lab_reports WHERE id=? AND grant_hash=?',data.id,hash).first();
    need(stored?.report===JSON.stringify(data),409,'Benchmark grant used or report store full');
    return out({id:data.id});
   }
   if(path==='/operator/moderation'){
    const key=req.headers.get('Authorization')||'';
    need(typeof env.MODERATION_TOKEN_HASH==='string'&&/^[a-f0-9]{64}$/.test(env.MODERATION_TOKEN_HASH)&&
      /^Bearer [A-Za-z0-9_-]{43}$/.test(key),404,'Not found');
    const supplied=await digest(key.slice(7));
    let mismatch=0;
    for(let i=0;i<64;i++)mismatch|=supplied.charCodeAt(i)^env.MODERATION_TOKEN_HASH.charCodeAt(i);
    need(mismatch===0,404,'Not found');
    return out(await operatorModeration(db,method,data));
   }
   if((path==='/auth/guest'||path==='/players/session')&&method==='POST'){
    need(strict(data,['name']));await rate(db,(path==='/players/session'?'players:':'create:')+await digest(ip),path==='/players/session'?120:5,3600);
    const u={id:id(),code:token().slice(0,12).toUpperCase(),name:nameOf(data.name)||'Fighter',registered:0};
    await q(db,'INSERT INTO users(id,code,name,created) VALUES(?,?,?,?)',u.id,u.code,u.name,now()).run();return out(await issue(db,u),201);
   }
   if(path==='/auth/login/options'&&method==='POST'){
    await rate(db,'login:'+await digest(ip),20,300);const options=await webauthn.generateAuthenticationOptions({rpID:env.RP_ID,userVerification:'required'}),cid=id();
    await q(db,"INSERT INTO challenges(id,user_id,kind,value,expires) VALUES(?,NULL,'login',?,?)",cid,options.challenge,now()+300).run();return out({id:cid,options});
   }
   if(path==='/auth/login/verify'&&method==='POST'){
    need(strict(data,['id','response'])&&uuid(data.id)&&data.response&&typeof data.response==='object');const challenge=await q(db,"DELETE FROM challenges WHERE id=? AND kind='login' AND expires>? RETURNING *",data.id,now()).first();need(challenge,400,'Challenge expired');
    const cred=await q(db,'SELECT * FROM credentials WHERE id=?',data.response?.id||'').first();need(cred,401,'Passkey not recognised');
    let result;try{result=await webauthn.verifyAuthenticationResponse({response:data.response,expectedChallenge:challenge.value,expectedOrigin:env.APP_ORIGIN,expectedRPID:env.RP_ID,requireUserVerification:true,credential:{id:cred.id,publicKey:bytes(cred.public_key),counter:cred.counter,transports:JSON.parse(cred.transports)}});}catch{throw new ApiError(401,'Passkey verification failed');}
    need(result.verified,401,'Passkey verification failed');const updated=await q(db,'UPDATE credentials SET counter=? WHERE id=? AND counter=?',result.authenticationInfo.newCounter,cred.id,cred.counter).run();need(updated.meta.changes===1,409,'Passkey state changed; sign in again');const u=await q(db,'SELECT * FROM users WHERE id=?',cred.user_id).first();return out(await issue(db,u,true));
   }
   if(['/auth/native/options','/auth/native/verify','/auth/native/exchange'].includes(path)&&method==='POST'){await rate(db,'native-ip:'+await digest(ip),30,300);return out(await handleNativeAuth(path,db,data,env,webauthn,issue));}
   if(path==='/notifications/revoke'&&method==='POST'){await rate(db,'push-revoke:'+await digest(ip),30,3600);return out(await revokeNotification(db,data));}
   if(['/auth/google/options','/auth/google/verify','/auth/google/exchange'].includes(path)&&method==='POST'){await rate(db,'google:'+await digest(ip),40,300);return out(await googleAuthRoute(path,db,data,env,issue));}
   const u=await session(db,req);await rate(db,'user:'+u.id,100);
   if(path==='/auth/native/start'&&method==='POST'){need(data.action!=='register'||env.DISABLE_ACCOUNT_CREATION!=='true',503,'Account creation unavailable');await rate(db,'native-start:'+u.id,5,300);return out(await startNativeAuth(db,u,data));}
   if(path.startsWith('/queue/')&&path!=='/queue/cancel'&&relay===budgetedRelayConfig){
    const budget=env.TURN_BUDGET_START&&await q(db,'SELECT blocked,stopped FROM turn_budget_windows WHERE period_start=?',env.TURN_BUDGET_START).first();
    if(env.TURN_RELAY_ENABLED!=='true')throw new QueueError(503,'Online relay is disabled.','relay_disabled');
    if(budget?.stopped)throw new QueueError(503,'Online play paused: relay allowance reached.','relay_budget');
    if(budget?.blocked)throw new QueueError(503,'Online play paused: relay usage could not be verified.','relay_usage_unverified');
   }
   if(path.startsWith('/queue/'))return out(await handleQueue(path,method,data,u,db));
   if(path==='/rtc/config'&&method==='POST'){
    need(strict(data,['match'])&&(data.match===undefined||uuid(data.match)));
    if(relay===budgetedRelayConfig&&env.TURN_RELAY_ENABLED==='true'){
     need(uuid(data.match),403,'A paired match is required for relay access');
     const match=await q(db,`SELECT host,guest FROM matches WHERE id=? AND (host=? OR guest=?)
      AND (state='active' OR (state='pending' AND EXISTS(SELECT 1 FROM queue_pairs p WHERE p.id=matches.id AND p.expires>?)))
      AND created>?`,data.match,u.id,u.id,now(),now()-1800).first();
     need(match,404,'Match not available for relay');
     await allowedPair(db,u.id,u.id===match.host?match.guest:match.host);
    }
    await rate(db,'relay:'+u.id,12,3600);
    return out(await relay(env,{player:u.id,match:data.match}));
   }
   if(path==='/auth/methods'&&method==='GET')return out(await googleMethods(db,u,env));
   if(path==='/auth/google/start'&&method==='POST')return out(await startGoogleAuth(db,u,data,env));
   if(path==='/me'&&method==='GET')return out({user:publicUser(u)});
   if(path==='/me'&&method==='PATCH'){need(strict(data,['name'])&&nameOf(data.name));await q(db,'UPDATE users SET name=? WHERE id=?',nameOf(data.name),u.id).run();return out({user:publicUser({...u,name:nameOf(data.name)})});}
   if(path==='/auth/logout'&&method==='POST'){await db.batch([q(db,'DELETE FROM native_handoffs WHERE creator_session=?',u.sessionHash),q(db,'DELETE FROM google_handoffs WHERE creator_session=?',u.sessionHash),q(db,'DELETE FROM sessions WHERE hash=?',u.sessionHash)]);return out({ok:true});}
   if(path==='/auth/register/options'&&method==='POST'){
    need(!u.registered,409,'This account already has a passkey');const options=await webauthn.generateRegistrationOptions({rpName:'Finger Fight',rpID:env.RP_ID,userName:u.code,userDisplayName:u.name,userID:encoder.encode(u.id),attestationType:'none',supportedAlgorithmIDs:[-7],authenticatorSelection:{residentKey:'required',userVerification:'required'}}),cid=id();
    await q(db,"INSERT INTO challenges(id,user_id,kind,value,expires) VALUES(?,?,'register',?,?)",cid,u.id,options.challenge,now()+300).run();return out({id:cid,options});
   }
   if(path==='/auth/register/verify'&&method==='POST'){
    need(!u.registered&&strict(data,['id','response'])&&uuid(data.id)&&data.response&&typeof data.response==='object');const challenge=await q(db,"DELETE FROM challenges WHERE id=? AND user_id=? AND kind='register' AND expires>? RETURNING *",data.id,u.id,now()).first();need(challenge,400,'Challenge expired');
    let result;try{result=await webauthn.verifyRegistrationResponse({response:data.response,expectedChallenge:challenge.value,expectedOrigin:env.APP_ORIGIN,expectedRPID:env.RP_ID,requireUserVerification:true});}catch{throw new ApiError(401,'Passkey verification failed');}need(result.verified,401,'Passkey verification failed');
    const c=result.registrationInfo.credential;
    const change=await db.batch([q(db,'INSERT INTO credentials(id,user_id,public_key,counter,transports) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE id=? AND registered=0)',c.id,u.id,b64(c.publicKey),c.counter,JSON.stringify(c.transports||[]),u.id),q(db,'UPDATE users SET registered=1 WHERE id=? AND EXISTS(SELECT 1 FROM credentials WHERE id=? AND user_id=?)',u.id,c.id,u.id),q(db,'DELETE FROM sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM credentials WHERE id=? AND user_id=?)',u.id,c.id,u.id)]);
    need(change[0].meta.changes===1,409,'Account already registered');return out(await issue(db,{...u,registered:1},true));
   }
   if(path==='/me'&&method==='DELETE'){need(data.confirm===true&&(!u.registered||u.auth_at>now()-600),403,'Sign in again before deleting your account');await q(db,'DELETE FROM users WHERE id=?',u.id).run();return out({ok:true});}
   if(path==='/contacts/card'&&method==='POST'){await rate(db,'contacts:'+u.id,60,3600);return out(await contactCard(db,u,data));}
   if(path==='/friends/from-match'&&method==='POST'){if(data.request!==false)await rate(db,'friends:'+u.id,20,3600);const {newRequest,...result}=await friendFromMatch(db,u,data);if(newRequest)await startPushDelivery(env,ctx,'friend-request',newRequest);return out(result);}
   if(path.startsWith('/notifications/')){if(method!=='GET')await rate(db,'notifications:'+u.id,30,3600);return out(await notificationRoute(path,method,data,env,u));}
   if(path==='/friends'&&method==='GET'){const rows=await q(db,"SELECT f.*,u.code,u.name FROM friends f JOIN users u ON u.id=CASE WHEN f.sender=? THEN f.recipient ELSE f.sender END WHERE f.sender=? OR f.recipient=? ORDER BY f.created DESC LIMIT 200",u.id,u.id,u.id).all();return out({friends:rows.results.map(f=>({...f,other:f.sender===u.id?f.recipient:f.sender}))});}
   if(path==='/friends'&&method==='POST'){
    need(strict(data,['code'])&&typeof data.code==='string');await rate(db,'friends:'+u.id,20,3600);const target=await q(db,'SELECT id FROM users WHERE code=?',data.code.toUpperCase()).first();need(target,404,'Friend code not found');await allowedPair(db,u.id,target.id);need(!await q(db,'SELECT 1 FROM friends WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)',u.id,target.id,target.id,u.id).first(),409,'Friend request already exists');const fid=id();await q(db,"INSERT INTO friends(id,sender,recipient,status,created) VALUES(?,?,?,'pending',?)",fid,u.id,target.id,now()).run();await startPushDelivery(env,ctx,'friend-request',fid);return out({id:fid},201);
   }
   const friend=path.match(/^\/friends\/([a-f0-9-]{36})$/);
   if(friend&&method==='PATCH'){need(data.accept===true&&strict(data,['accept']));const r=await q(db,"SELECT * FROM friends WHERE id=? AND recipient=? AND status='pending'",friend[1],u.id).first();need(r,404,'Request not found');await allowedPair(db,u.id,r.sender);await q(db,"UPDATE friends SET status='accepted' WHERE id=?",r.id).run();return out({ok:true});}
   if(friend&&method==='DELETE'){const relation=await q(db,'SELECT * FROM friends WHERE id=? AND (sender=? OR recipient=?)',friend[1],u.id,u.id).first();if(relation)await db.batch([q(db,"UPDATE invites SET status='declined' WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",relation.sender,relation.recipient,relation.recipient,relation.sender),q(db,'DELETE FROM friends WHERE id=?',relation.id)]);return out({ok:true});}
   if(path==='/blocks'&&method==='GET')return out({blocks:(await q(db,'SELECT b.target,u.name,u.code FROM blocks b JOIN users u ON u.id=b.target WHERE b.actor=?',u.id).all()).results});
   if(path==='/blocks'&&method==='POST'){
    need(strict(data,['target'])&&uuid(data.target));await allowedPair(db,u.id,data.target).catch(e=>{if(e.status!==403)throw e;});need(await q(db,'SELECT 1 FROM users WHERE id=?',data.target).first(),404,'Player not found');await db.batch([q(db,'INSERT OR IGNORE INTO blocks(actor,target) VALUES(?,?)',u.id,data.target),q(db,'DELETE FROM friends WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)',u.id,data.target,data.target,u.id),q(db,"UPDATE invites SET status='declined' WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?)",u.id,data.target,data.target,u.id)]);return out({ok:true});
   }
   const block=path.match(/^\/blocks\/([a-f0-9-]{36})$/);if(block&&method==='DELETE'){await q(db,'DELETE FROM blocks WHERE actor=? AND target=?',u.id,block[1]).run();return out({ok:true});}
   if(path==='/invites'&&method==='GET')return out({invites:(await q(db,`SELECT i.*,u.name FROM invites i JOIN users u ON u.id=i.sender
    LEFT JOIN invite_matches im ON im.invite_id=i.id LEFT JOIN matches m ON m.id=im.match_id
    WHERE i.recipient=? AND i.expires>? AND (i.status='pending' OR (i.status='accepted' AND m.state='active'))
    ORDER BY i.expires DESC LIMIT 50`,u.id,now()).all()).results});
   if(path==='/invites'&&method==='POST'){need(strict(data,['target','code','match'])&&typeof data.target==='string'&&/^[A-HJ-NP-Z2-9]{16}$/.test(data.code));await friendPair(db,u.id,data.target);await rate(db,'invite:'+u.id,20,3600);const iid=id();if(data.match!==undefined){need(uuid(data.match)&&await q(db,"SELECT 1 FROM matches WHERE id=? AND host=? AND guest=? AND state='pending'",data.match,u.id,data.target).first(),400,'Invalid invited match');}
    const writes=await db.batch([q(db,"INSERT INTO invites(id,sender,recipient,code,status,expires) VALUES(?,?,?,?,'pending',?)",iid,u.id,data.target,data.code,now()+600),...(data.match?[q(db,'INSERT INTO invite_matches(invite_id,match_id) VALUES(?,?)',iid,data.match)]:[]),enqueueInvite(db,iid,data.target)]);await startPushDelivery(env,ctx,'friend-invite',iid,writes.at(-1).meta.changes);return out({id:iid},201);}
   const invite=path.match(/^\/invites\/([a-f0-9-]{36})$/);
   if(invite&&method==='PATCH'){
    need(strict(data,['accept'])&&typeof data.accept==='boolean');
    const r=await q(db,`SELECT i.*,m.id AS match_id,m.state AS match_state FROM invites i
     LEFT JOIN invite_matches im ON im.invite_id=i.id LEFT JOIN matches m ON m.id=im.match_id
     WHERE i.id=? AND i.recipient=? AND i.status IN ('pending','accepted') AND i.expires>?`,invite[1],u.id,now()).first();
    need(r&&(!r.match_id||['pending','active'].includes(r.match_state)),404,'Invitation expired');
    await friendPair(db,u.id,r.sender);
    const status=data.accept?'accepted':'declined';
    const accepted={ok:true,code:r.code,...(r.match_id?{match:r.match_id}:{})};
    if(r.status==='accepted'){need(data.accept,409,'Invitation already accepted');return out(accepted);}
    const updated=await db.batch([
     q(db,"UPDATE invites SET status=? WHERE id=? AND status='pending' AND expires>?",status,r.id,now()),
     ...(r.match_id?[q(db,"UPDATE matches SET state=? WHERE id=? AND state='pending' AND EXISTS(SELECT 1 FROM invites WHERE id=? AND status=?)",data.accept?'active':'abandoned',r.match_id,r.id,status)]:[])
    ]);
    if(updated[0].meta.changes!==1){
     const current=await q(db,'SELECT status FROM invites WHERE id=? AND expires>?',r.id,now()).first();
     need(data.accept&&current?.status==='accepted',409,'Invitation changed; refresh and try again');
    }
    return out(data.accept?accepted:{ok:true});
   }
   if(invite&&method==='DELETE'){
    const sent=await q(db,'SELECT status FROM invites WHERE id=? AND sender=?',invite[1],u.id).first();need(sent,404,'Invitation not found');need(sent.status!=='accepted',409,'Your friend has already accepted');
    await db.batch([q(db,"UPDATE invites SET status='declined' WHERE id=? AND sender=? AND status='pending'",invite[1],u.id),q(db,"UPDATE matches SET state='abandoned' WHERE id IN (SELECT match_id FROM invite_matches WHERE invite_id=?) AND state='pending' AND EXISTS(SELECT 1 FROM invites WHERE id=? AND status='declined')",invite[1],invite[1])]);need((await q(db,'SELECT status FROM invites WHERE id=?',invite[1]).first())?.status!=='accepted',409,'Your friend has already accepted');return out({ok:true});
   }
   if(path==='/reports'&&method==='POST')return out(await reportMatch(db,u.id,data,rate),201);
   if(path==='/async-matches'||path.startsWith('/async-matches/'))return out(await asyncMatchRoute(db,u,path,method,data,{
    friendPair,allowedPair,rate,notify:()=>ctx?.waitUntil?.(dispatchPush(env).catch(()=>{})),
   }));
   if(path==='/matches'&&method==='POST'){need(strict(data,['opponent','settings'])&&typeof data.opponent==='string');await friendPair(db,u.id,data.opponent);await rate(db,'matches:'+u.id,30,3600);const mid=id(),s=normalizeSettings(data.settings||{});await q(db,'INSERT INTO matches(id,host,guest,settings,hp_host,hp_guest,created) VALUES(?,?,?,?,?,?,?)',mid,u.id,data.opponent,JSON.stringify(s),s.hits,s.hits,now()).run();return out({id:mid},201);}
   const liveMatch=path.match(/^\/matches\/([a-f0-9-]{36})\/live$/);
   if(liveMatch){
    need(env.LIVE_AUTHORITY_ENABLED==='true',503,'Live authority unavailable');
    await rate(db,'live:'+u.id,80,60);
    return out(await liveAuthority(db,u.id,liveMatch[1],method,data));
   }
   const photoMatch=path.match(/^\/matches\/([a-f0-9-]{36})\/photo-permissions$/);
   if(photoMatch&&method==='POST'){
    need(env.PHOTO_SHARING_ENABLED==='true'&&u.registered,403,'Snapshots unavailable');
    const {version,key,peer,revision,share,receive}=data;
    const keyOk=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{87}$/.test(value);
    need(strict(data,['version','key','peer','revision','share','receive'])&&version===2&&keyOk(key)&&keyOk(peer)&&key!==peer&&uuid(revision)&&typeof share==='boolean'&&typeof receive==='boolean');
    const row=await q(db,"SELECT host,guest,state FROM matches WHERE id=? AND (host=? OR guest=?) AND state IN ('active','done')",photoMatch[1],u.id,u.id).first();
    need(row,404,'Match not available');
    const matchId=photoMatch[1],opponent=row.host===u.id?row.guest:row.host;
    await friendPair(db,u.id,opponent);
    need(!await q(db,'SELECT 1 FROM async_matches WHERE id=? UNION ALL SELECT 1 FROM queue_pairs WHERE id=?',matchId,matchId).first(),403,'Snapshots unavailable for this match');
    await rate(db,'photo-permissions:'+u.id,90,60);
    const results=await db.batch([
      q(db,'DELETE FROM photo_permissions WHERE expires<=?',now()),
      q(db,`INSERT INTO photo_permissions(match_id,player_id,public_key,peer_key,revision,sharing,receiving,expires)
        VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(match_id,player_id) DO UPDATE SET
        public_key=excluded.public_key,peer_key=excluded.peer_key,revision=excluded.revision,
        sharing=excluded.sharing,receiving=excluded.receiving,expires=excluded.expires`,
        matchId,u.id,key,peer,revision,+share,+receive,now()+12),
      q(db,'SELECT revision,sharing,receiving,expires FROM photo_permissions WHERE match_id=? AND player_id=? AND public_key=? AND peer_key=? AND expires>?',matchId,opponent,peer,key,now())
    ]);
    const other=results[2]?.results?.[0];
    return out({side:row.host===u.id?'host':'guest',leaseMs:other?Math.max(0,Math.min(6500,(other.expires-now())*1000)):0,peerRevision:other?.revision,allowShare:!!(share&&other?.receiving),allowReceive:!!(receive&&other?.sharing)});
   }
   const match=path.match(/^\/matches\/([a-f0-9-]{36})(?:\/(accept|turn|cancel|result|concede))?$/);
   if(match){let m=await q(db,'SELECT * FROM matches WHERE id=? AND (host=? OR guest=?)',match[1],u.id,u.id).first();need(m&&!await q(db,'SELECT 1 FROM async_matches WHERE id=?',m.id).first(),404,'Match not found');await allowedPair(db,m.host,m.guest);
    if(method==='POST'&&['result','concede','cancel','turn'].includes(match[2])){
     const owned=await q(db,'SELECT 1 FROM live_authority WHERE match_id=?',m.id).first();
     const legacyDisabled=env.DISABLE_LEGACY_RESULTS==='true'&&match[2]!=='cancel';
     need(!owned&&!legacyDisabled,409,'Match requires the authoritative protocol');
    }
    if(match[2]==='result'&&method==='POST')return out(await confirmedResult(db,m,u,data));
    if(match[2]==='concede'&&method==='POST'){need(strict(data,[]),400);need(m.state==='active'||m.state==='done',409,'Match is not active');await q(db,"UPDATE matches SET state='done',winner=? WHERE id=? AND state='active'",u.id===m.host?m.guest:m.host,m.id).run();return out({ok:true});}
    if(method==='GET'){const turns=(await q(db,'SELECT player,revealed FROM turns WHERE match_id=? AND round=?',m.id,m.round).all()).results;return out({match:publicMatch(m),committed:turns.map(t=>t.player),revealed:turns.filter(t=>t.revealed).map(t=>t.player)});}
    if(match[2]==='cancel'&&method==='POST'){await db.batch([q(db,"UPDATE matches SET state='abandoned',winner=NULL WHERE id=? AND state<>'done'",m.id),q(db,"UPDATE queue_pairs SET state='cancelled',expires=? WHERE id=?",now(),m.id),q(db,'DELETE FROM queue_tickets WHERE pair_id=?',m.id)]);return out({ok:true});}
    if(match[2]==='accept'&&method==='POST'){need(!await q(db,'SELECT 1 FROM queue_pairs WHERE id=?',m.id).first(),403,'Queue matches require both player acknowledgements');need(u.id===m.guest&&m.state==='pending'&&data.accept===true,403);await q(db,"UPDATE matches SET state='active' WHERE id=? AND state='pending'",m.id).run();return out({ok:true});}
    if(match[2]==='turn'&&method==='POST'){
     need(m.state==='active'&&m.round<=500,409,'Match is not active');need(data.round===m.round,409,'Wrong round');const s=JSON.parse(m.settings);
     if(data.commitment!==undefined){need(strict(data,['round','commitment'])&&/^[a-f0-9]{64}$/.test(data.commitment));await q(db,'INSERT OR IGNORE INTO turns(match_id,round,player,commitment) VALUES(?,?,?,?)',m.id,m.round,u.id,data.commitment).run();return out({ok:true});}
     need(strict(data,['round','value','nonce'])&&(data.value===null||Number.isInteger(data.value)&&data.value>=effectiveMin(s,m.round)&&data.value<=effectiveMax(s,m.round))&&/^[a-f0-9]{64}$/.test(data.nonce));
     const turns=(await q(db,'SELECT * FROM turns WHERE match_id=? AND round=?',m.id,m.round).all()).results;need(turns.length===2,409,'Both players must commit first');const mine=turns.find(t=>t.player===u.id);need(mine&&!mine.revealed&&await roundCommitment(m.id,m.round,data.value,data.nonce)===mine.commitment,409,'Commitment mismatch or replay');await q(db,'UPDATE turns SET revealed=1,value=? WHERE match_id=? AND round=? AND player=? AND revealed=0',data.value,m.id,m.round,u.id).run();
     const revealed=(await q(db,'SELECT * FROM turns WHERE match_id=? AND round=? AND revealed=1',m.id,m.round).all()).results;
     if(revealed.length===2){const side=pointerFor(m.round),pointer=side==='host'?m.host:m.guest,p= revealed.find(t=>t.player===pointer),g=revealed.find(t=>t.player!==pointer),result=resolveRound({pointer:side,count:p.value??0,guess:g.value,noHand:p.value===null});let h=m.hp_host,v=m.hp_guest;if(result.target==='host')h=Math.max(0,h-result.damage);if(result.target==='guest')v=Math.max(0,v-result.damage);let winner=h===0?m.guest:v===0?m.host:null;if(!winner&&m.round>=3){const recent=(await q(db,'SELECT round,player,value FROM turns WHERE match_id=? AND round>=? AND round<=? AND revealed=1',m.id,m.round-2,m.round).all()).results,away=[m.host,m.guest].filter(uid=>[0,1,2].every(k=>recent.some(t=>t.player===uid&&t.round===m.round-k&&t.value===null)));if(away.length===1)winner=away[0]===m.host?m.guest:m.host;}await q(db,'UPDATE matches SET hp_host=?,hp_guest=?,round=round+1,state=?,winner=? WHERE id=? AND round=? AND state=\'active\'',h,v,winner?'done':'active',winner,m.id,m.round).run();}
     m=await q(db,'SELECT * FROM matches WHERE id=?',m.id).first();return out({match:publicMatch(m)});
    }
   }
   if(path==='/leaderboard'&&method==='GET'){const rows=await q(db,"SELECT u.id,u.code,u.name,sum(CASE WHEN m.winner=u.id THEN 1 ELSE 0 END) wins,count(m.id) matches FROM users u LEFT JOIN matches m ON (m.host=u.id OR m.guest=u.id) AND m.state='done' WHERE u.id=? OR u.id IN (SELECT CASE WHEN sender=? THEN recipient ELSE sender END FROM friends WHERE status='accepted' AND (sender=? OR recipient=?)) GROUP BY u.id ORDER BY wins DESC,matches DESC LIMIT 201",u.id,u.id,u.id,u.id).all();return out({leaderboard:rows.results});}
   throw new ApiError(404,'Not found');
  }catch(error){if(error instanceof ApiError||error instanceof QueueError){
    if(env.SECURITY_LOGS==='true'&&[400,401,403,409,413,429].includes(error.status)&&Math.random()<0.05){
     const family=requestUrl.pathname.split('/')[1];
     console.info(JSON.stringify({event:'security_rejection',status:error.status,
      family:['auth','matches','queue','friends','rtc','invites','notifications'].includes(family)?family:'other'}));
    }
    if(error.status===429||error.status===503)headers['Retry-After']='60';
    return out({error:error.message,...(error.code?{code:error.code}:{})},error.status);
   }if(/D1_ERROR:.*(?:quota|limit|exceeded)/i.test(error?.message||'')){headers['Retry-After']='60';return out({error:'Online storage is temporarily at capacity. You can still play against the CPU.',code:'backend_capacity'},503);}if(/UNIQUE constraint failed/.test(error?.message||''))return out({error:'Already exists'},409);console.error(JSON.stringify({event:'api_error',message:'Request failed',kind:error?.name,frames:typeof error?.stack==='string'?error.stack.split('\n').slice(1,4):[]}));return out({error:'Request failed'},500);}
 },async scheduled(event,env){await Promise.allSettled([monitorRelayBudget(env),dispatchPush(env)]);if(env.LIVE_AUTHORITY_ENABLED==='true')await expireLiveMatches(env.DB);if(event?.cron==='* * * * *')return;await cleanQueue(env.DB);await env.DB.batch([env.DB.prepare('DELETE FROM match_reports WHERE id IN (SELECT id FROM match_reports WHERE created<unixepoch()-7776000 ORDER BY created LIMIT 500)'),env.DB.prepare('DELETE FROM live_authority WHERE match_id IN (SELECT match_id FROM live_authority WHERE terminal=1 AND deadline<unixepoch()*1000-2592000000 ORDER BY deadline LIMIT 1000)'),env.DB.prepare('DELETE FROM sessions WHERE hash IN (SELECT hash FROM sessions WHERE expires<=unixepoch() ORDER BY expires LIMIT 1000)'),env.DB.prepare('DELETE FROM challenges WHERE expires<unixepoch()'),env.DB.prepare('DELETE FROM native_handoffs WHERE expires<unixepoch()'),env.DB.prepare('DELETE FROM photo_permissions WHERE expires<=unixepoch()'),env.DB.prepare('DELETE FROM contact_cards WHERE expires<unixepoch()'),env.DB.prepare('DELETE FROM google_handoffs WHERE expires<unixepoch()'),env.DB.prepare('DELETE FROM limits WHERE until<unixepoch()'),env.DB.prepare('DELETE FROM invites WHERE expires<unixepoch()-86400'),env.DB.prepare('DELETE FROM async_room_codes WHERE expires<=unixepoch()'),env.DB.prepare('DELETE FROM matches WHERE id IN (SELECT id FROM async_matches WHERE deadline<unixepoch()-7776000 ORDER BY deadline LIMIT 250)'),env.DB.prepare('DELETE FROM users WHERE registered=0 AND created<unixepoch()-2592000 AND NOT EXISTS(SELECT 1 FROM sessions WHERE user_id=users.id)')]);}};
}
function publicMatch(m){return {id:m.id,host:m.host,guest:m.guest,settings:JSON.parse(m.settings),round:m.round,health:{host:m.hp_host,guest:m.hp_guest},state:m.state,winner:m.winner,forfeit:m.state==='done'&&m.hp_host>0&&m.hp_guest>0?(m.winner===m.host?m.guest:m.host):null};}
export default createApp();
