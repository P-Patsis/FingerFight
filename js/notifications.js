import {isNative} from './native-auth.js';
const UUID=/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const trace=(stage,fields={})=>console.info('[FingerFightPush]',stage,fields);
const keyBytes=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
export class InviteNotifications {
 constructor(api,{storage=globalThis.localStorage,notification=globalThis.Notification,serviceWorker=globalThis.navigator?.serviceWorker,native=isNative(),plugin=null,nativeConfigured=()=>globalThis.FF_ANDROID_PUSH_CONFIGURED===true,onInvite=()=>{}}={}){
  this.api=api;this.storage=storage;this.notification=notification;this.serviceWorker=serviceWorker;this.native=native;this.plugin=plugin;this.nativeConfigured=nativeConfigured;this.onInvite=onInvite;this.key='ff-invite-notifications:'+api.base;this.capabilities=null;this.syncError='';
  const receive=(data,opened)=>{
   const kind=data?.type,id=kind==='friend-request'?data.friendId:kind==='friend-invite'?data.inviteId:kind==='match-turn'?data.matchId:null;
   if(!UUID.test(id||''))return;
   trace(opened?'opened':'received',{kind});
   if(data.expires&&Number(data.expires)*1000<=Date.now()&&!opened)return;
   this.onInvite(id,{opened,kind});
  };
  serviceWorker?.addEventListener?.('message',event=>receive(event.data,true));
  if(native){
   const push=this.push();
   push?.addListener('pushNotificationActionPerformed',event=>receive(event.notification?.data,true));
   push?.addListener('pushNotificationReceived',event=>receive(event.data,false));
   push?.addListener('registration',event=>{
    if(this.enabled&&!this.enabling&&event.value&&event.value!==this.synced?.fcmToken)
     void this.sync({fcmToken:event.value}).catch(()=>{});
   });
   push?.addListener('registrationError',()=>trace('fcm_registration_error'));
  }
 }
 push(){return this.plugin||(this.native&&globalThis.Capacitor?.registerPlugin?.('PushNotifications'));}
 state(){try{return JSON.parse(this.storage?.getItem(this.key)||'null')||{};}catch{return{};}}
 save(value){try{this.storage?.setItem(this.key,JSON.stringify(value));}catch{}}
 get enabled(){const s=this.state();return !!s.enabled&&s.owner===this.api.user?.id;}
 get available(){const c=this.capabilities;return !!c&&(this.native?c.androidPush&&this.nativeConfigured():!!(c.webPush&&this.notification&&this.serviceWorker&&globalThis.PushManager));}
 async load(){if(!this.api.user?.id)return{available:false,enabled:false};this.capabilities=await this.api.request('/notifications/config');return{available:this.available,enabled:this.enabled};}
 async androidToken(){
  const push=this.push();return new Promise(async(resolve,reject)=>{
   let registration,error,settled=false;const done=async(value,failure)=>{if(settled)return;settled=true;clearTimeout(timer);await Promise.allSettled([registration?.remove(),error?.remove()]);failure?reject(failure):resolve(value);};
   const timer=setTimeout(()=>void done(null,new Error('Notification setup timed out. Try again.')),20000);timer.unref?.();
   try{registration=await push.addListener('registration',value=>void done(value.value));error=await push.addListener('registrationError',()=>void done(null,new Error('Could not enable invite notifications')));await push.register();}catch(e){await done(null,new Error('Could not enable invite notifications'));}
  });
 }
 enable(options={}){if(this.disabling)return this.disabling;if(this.enabling)return this.enabling;const job=this.enableNow(options);this.enabling=job;const clear=()=>{if(this.enabling===job)this.enabling=null;};job.then(clear,clear);return job;}
 async enableNow({ask=true,fcmToken:suppliedToken}={}){
  if(!this.api.user?.id)throw new Error('Open Friends to set up this device first');
  const owner=this.api.user.id,c=this.capabilities;if(!c||(this.native?!c.androidPush||!this.nativeConfigured():!c.webPush||!this.notification||!this.serviceWorker||!globalThis.PushManager))throw new Error('Invite notifications are not available on this device yet');
  const permission=this.native?(ask?await this.push().requestPermissions():await this.push().checkPermissions()).receive:(ask?await this.notification.requestPermission():this.notification.permission);
  trace('permission',{native:this.native,status:permission});
  if(permission!=='granted')throw new Error('Notifications are blocked. You can allow them in your device or browser settings.');
  const session=this.api.token,previous=this.state(),id=previous.owner===this.api.user.id&&UUID.test(previous.id||'')?previous.id:crypto.randomUUID();let subscription;
  try{
   let payload;
   if(this.native){
    const push=this.push();
    await push.createChannel({id:'friend-invites',name:'Match invitations',description:'Invitations to play Finger Fight',importance:3,visibility:0});
    await push.createChannel({id:'friend-requests',name:'Friend requests',description:'Requests to add you as a friend',importance:3,visibility:0});
    const nativeStatus=globalThis.Capacitor?.registerPlugin?.('FingerFightPush');
    const channels=await nativeStatus?.status().catch(()=>null);
    if(channels&&!channels.enabled)throw new Error('Finger Fight notifications are off in Android settings.');
    this.channelWarning=channels&&(channels.invites===0||channels.requests===0)
      ?'A notification channel is muted in Android settings.':'';
    const fcmToken=suppliedToken||await this.androidToken();
    trace('fcm_token_acquired');
    if(!ask&&this.synced?.session===session&&this.synced?.fcmToken===fcmToken&&Date.now()-this.synced.at<300000){
     this.syncError='';return true;
    }
    payload={id,platform:'android',token:fcmToken,launcherSafe:true,socialPush:true};
   }
   else{const registration=await this.serviceWorker.ready;subscription=await registration.pushManager.getSubscription();if(subscription&&previous.owner&&previous.owner!==this.api.user.id){await subscription.unsubscribe();subscription=null;}subscription=subscription||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(c.webPushPublicKey)});payload={id,platform:'web',subscription:subscription.toJSON()};}
   if(this.api.user?.id!==owner||this.api.token!==session)throw new Error('Account changed. Try enabling notifications again.');
   const result=await this.api.request('/notifications/subscribe','POST',payload,{token:session});if(this.api.user?.id!==owner||this.api.token!==session){await this.api.request('/notifications/revoke','POST',{id:result.id||id,token:result.revokeToken}).catch(()=>{});throw new Error('Account changed. Try enabling notifications again.');}this.save({id:result.id||id,owner:this.api.user.id,enabled:true,revokeToken:result.revokeToken});this.synced={session,fcmToken:payload.token,at:Date.now()};this.syncError='';trace('server_registration_confirmed',{platform:payload.platform});return true;
  }catch(e){await subscription?.unsubscribe().catch(()=>{});throw e;}
 }
 disable(){if(this.disabling)return this.disabling;const job=(async()=>{if(this.enabling)await this.enabling.catch(()=>{});return this.disableNow();})();this.disabling=job;const clear=()=>{if(this.disabling===job)this.disabling=null;};job.then(clear,clear);return job;}
 async disableNow(){
  this.synced=null;
  const state=this.state();let stopped=!state.id;
  if(state.id&&state.revokeToken)try{await this.api.request('/notifications/revoke','POST',{id:state.id,token:state.revokeToken});stopped=true;}catch{}
  else if(state.id&&state.owner===this.api.user?.id)try{await this.api.request('/notifications/unsubscribe','POST',{id:state.id});stopped=true;}catch{}
  if(this.native){if(this.nativeConfigured())try{await this.push().unregister();}catch{}}
  else try{const registration=await this.serviceWorker?.ready,subscription=await registration?.pushManager?.getSubscription();if(!subscription||await subscription.unsubscribe())stopped=true;}catch{}
  this.save({...state,enabled:false,pendingDisable:!stopped});trace('disabled',{serverRevoked:stopped});if(!stopped)throw new Error('Notification removal will finish when you are online');
 }
 async sync({fcmToken}={}){const state=this.state();if(state.pendingDisable)return this.disable();if(state.owner!==this.api.user?.id){if(state.enabled)return this.disable();return;}if(state.enabled){try{await this.load();return await this.enable({ask:false,fcmToken});}catch(e){this.syncError=e.message||'Notification setup could not be refreshed.';throw e;}}}
}
