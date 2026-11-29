// Friends first; sign-in is optional recovery/sync, never a prerequisite for a match.
export function initSocial(api,{getName,invite,join,onBack,onIdentity=()=>{},leaderboards=false,fighterArt=()=>'',notifications=null,onInvites=()=>{},onPendingFriends=()=>{},onJoinInvite=null,inviteAsync=null}){
 let actionRevision=0,timer=null,opened=false,showFriends=true,revision=0,opening=0,boardLimit=15,focus=null,lastPending=0;
 const messageTimers=new Map();
 const $=id=>document.getElementById(id);
 function msg(text,id='socialMsg'){
  clearTimeout(messageTimers.get(id));
  const status=$(id);
  status.textContent=text;
  if(text){
   const timeout=setTimeout(()=>{status.textContent='';messageTimers.delete(id);},6000);
   timeout.unref?.();
   messageTimers.set(id,timeout);
  }else messageTimers.delete(id);
 }
 async function run(fn,id){
  const action=++actionRevision;
  try{msg('',id);await fn();}
  catch(e){
   if(action===actionRevision)msg(e.name==='NotAllowedError'?'Sign-in cancelled.':e.message||'Could not complete request',id);
  }
 }
 const accountAction=fn=>run(fn,'accountMsg');
 const button=(text,action)=>{const b=document.createElement('button');b.className='btn small';b.textContent=text;b.onclick=()=>run(action);return b;};
 const line=text=>{const row=document.createElement('div'),name=document.createElement('span');row.className='social-row';name.textContent=text;row.append(name);return row;};
 const showFighter=(row,id,look)=>{
  const picture=fighterArt(id,look);
  if(!picture)return;
  const avatar=document.createElement('i');
  avatar.className='social-avatar';
  avatar.setAttribute('aria-hidden','true');
  avatar.innerHTML=picture;
  row.children[0].append(avatar);
 };
 $('socialBoardTitle').hidden=!leaderboards;$('socialBoard').hidden=!leaderboards;
 function renderAccount(user){
  const signedIn=!!user?.registered;
  $('accountStatus').textContent=signedIn?`Signed in as ${user.name}`:'Signed out';
  $('socialAccountInfo').textContent=signedIn
   ?(user.google?'Google is connected. Your friends are saved to this account.':'Your friends are saved to this account.')
   :'Sign in to recover your profile and friends on another device.';
  $('accountCreate').hidden=signedIn;
  $('accountLogin').hidden=!!user?.google;
  $('accountLogin').textContent=signedIn?'Confirm passkey sign-in':'Sign in with passkey';
  $('passkeyOptions').hidden=!!user?.google;
  $('accountLogout').hidden=!signedIn;
  $('accountDelete').hidden=!user;
  $('accountDelete').textContent=signedIn?'Delete account':'Delete device profile';
 }
 async function render(){
  const mine=++revision,user=api.user,ready=!!user?.id;
  renderAccount(user);
  if(!ready||user.google)$('accountGoogle').hidden=true;
  if(ready){
   const auth=await api.request('/auth/methods').catch(()=>({googleEnabled:false}));
   if(mine!==revision||api.user?.id!==user.id)return;
   $('accountGoogle').hidden=!auth.googleEnabled||!!user.google;
   $('accountGoogle').textContent=user.registered?'Connect Google':'Continue with Google';
  }
  if(!showFriends){await renderNotificationToggle(ready,mine);return;}
  $('socialMembers').hidden=!ready;$('accountCopyCode').hidden=!ready;
  if($('friendShare'))$('friendShare').hidden=!ready;
  $('socialIdentity').textContent=ready?`${user.name} · Friend code: ${user.code}`:'Connecting your device profile…';
  $('socialFriends').replaceChildren();$('socialInvites').replaceChildren();$('socialBlocks').replaceChildren();$('friendAdd').disabled=!ready;
  $('inviteNotifyRow').hidden=!ready||!notifications;
  if(!ready)return;
  const [f,i,b]=await Promise.all([api.request('/friends'),api.request('/invites'),api.request('/blocks')]);
  if(mine!==revision||api.user?.id!==user.id)return;
  onInvites(i.invites);
  const pending=f.friends.filter(friend=>friend.status==='pending'&&friend.recipient===user.id);
  onPendingFriends(pending.length);
  const badge=$('friendRequestBadge');
  badge.textContent=pending.length?String(pending.length):'';
  badge.hidden=!pending.length;
  if(pending.length&&!lastPending)$('friendsListSection').open=true;
  lastPending=pending.length;
  for(const r of b.blocks){const row=line(r.name);row.append(button('Unblock',async()=>{await api.request('/blocks/'+r.target,'DELETE');await render();}));$('socialBlocks').append(row);}
  for(const r of f.friends){const row=line(r.name+(r.status==='pending'?(r.recipient===user.id?' · sent you a friend request':' · request pending'):''));row.dataset.eventId=r.id;showFighter(row,r.other,r.fighter);if(r.status==='pending'&&r.recipient===user.id)row.append(button('Accept',async()=>{await api.request('/friends/'+r.id,'PATCH',{accept:true});await render();}));if(r.status==='accepted'){
   row.append(button('Invite',async()=>{close();await invite(r.other);}));
   if(inviteAsync)row.append(button('Turn-based',()=>inviteAsync(r.other,r.name)));
  }const incoming=r.status==='pending'&&r.recipient===user.id;row.classList.toggle('social-pending',incoming);const manage=incoming?row:document.createElement('details');if(!incoming){manage.append(Object.assign(document.createElement('summary'),{textContent:'More'}));row.append(manage);}manage.append(button(r.status==='pending'&&r.recipient===user.id?'Decline':'Remove',async()=>{await api.request('/friends/'+r.id,'DELETE');await render();}));manage.append(button('Block',async()=>{await api.request('/blocks','POST',{target:r.other});await render();}));manage.append(button('Report',async()=>{const reason=globalThis.prompt?.('Reason: abuse, cheating, name, or other','other');if(!reason)return;const detail=globalThis.prompt?.('Describe what happened (up to 500 characters)','');if(detail===null)return;await api.request('/reports','POST',{target:r.other,reason,detail:(detail||'').slice(0,500)});msg('Report received.');}));$('socialFriends').append(row);}
  if(!f.friends.length)$('socialFriends').append(line('Play a match and tap Add friend in the lobby, match menu or results.'));
  for(const r of i.invites){const row=line(r.name+' invited you');row.classList.toggle('social-pending',r.status==='pending');row.dataset.eventId=r.id;showFighter(row,r.sender,r.fighter);row.append(button('Join',async()=>{if(onJoinInvite){onJoinInvite(r);return;}const accepted=await api.request('/invites/'+r.id,'PATCH',{accept:true});await join(accepted.code,accepted.match);}));if(r.status!=='accepted')row.append(button('Decline',async()=>{await api.request('/invites/'+r.id,'PATCH',{accept:false});await render();}));$('socialInvites').append(row);}
  if(!i.invites.length)$('socialInvites').append(line('No invitations right now.'));
  if(focus){
   const parent=$(focus.kind==='friend-request'?'socialFriends':'socialInvites');
   const row=Array.from(parent.children).find(child=>child.dataset.eventId===focus.id);
   if(row){row.classList.add('social-target');row.scrollIntoView?.({block:'nearest'});}
   else msg(focus.kind==='friend-request'?'That friend request is no longer pending.':'That match invitation is no longer available.');
   focus=null;
  }
  await renderNotificationToggle(ready,mine);
 }
 async function openLeaderboard(){
  if(!leaderboards)return;
  const board=$('socialBoard'),user=api.user?.id;
  board.replaceChildren();
  if(!user){board.append(line('Open Friends to set up your profile.'));return;}
  try{
   const {leaderboard}=await api.request('/leaderboard');
   if(api.user?.id!==user)return;
   boardLimit=15;
   function renderBoard(){
    board.replaceChildren();
    for(const r of leaderboard.slice(0,boardLimit)){
      const row=line(r.name),result=document.createElement('strong');
      result.className='leaderboard-total';
      result.textContent=`${r.wins} wins · ${r.matches} matches`;
      showFighter(row,r.id,r.fighter);row.append(result);board.append(row);
    }
    if(!leaderboard.length)board.append(line('No confirmed matches yet.'));
    if(leaderboard.length>boardLimit){
     const rows=button('Show more',()=>{boardLimit+=15;renderBoard();});
     board.append(rows);
    }
   }
   renderBoard();
  }catch{if(api.user?.id===user)board.replaceChildren(line('Could not load the leaderboard.'));}
 }
 async function renderNotificationToggle(ready,mine){
  if(!notifications)return;
  const state=ready?(notifications.capabilities?{available:notifications.available,enabled:notifications.enabled}
   :await notifications.load().catch(()=>({available:false,enabled:false}))):{available:false,enabled:false};
  if(mine!==revision)return;
  const toggle=$('inviteNotify');
  toggle.disabled=!state.available;
  toggle.textContent=state.enabled?'On':'Off';
  toggle.classList.toggle('on',!!state.enabled);
  toggle.setAttribute?.('aria-checked',String(!!state.enabled));
  toggle.title=state.available?'Friend and match notifications':'Notifications unavailable on this device';
  renderNotificationStatus();
 }
 function renderNotificationStatus(){
  const status=$('inviteNotifyStatus');
  if(!status)return;
  status.textContent=notifications?.enabled?notifications.syncError||notifications.channelWarning||'':'';
  status.hidden=!status.textContent;
 }
 function close(){
  opened=false;focus=null;lastPending=0;boardLimit=15;opening++;revision++;actionRevision++;
  clearInterval(timer);timer=null;
  msg('');msg('','accountMsg');
 }
 async function open({friends=true,ensure=true,pushFocus=null}={}){
  const attempt=++opening;
  opened=true;showFriends=friends;focus=pushFocus;clearInterval(timer);
  renderAccount(api.user);
  if(!ensure){await renderNotificationToggle(false,revision);return;}
  await run(async()=>{
   await api.ensurePlayer(getName());
   if(attempt!==opening)return;
   if(notifications)void notifications.sync().catch(()=>{}).then(()=>{if(attempt===opening)renderNotificationStatus();});
   if(attempt===opening)await render();
  },friends?'socialMsg':'accountMsg');
  if(attempt===opening&&friends){timer=setInterval(()=>{if(opened&&!document.hidden)void render().catch(()=>{});},20000);timer.unref?.();}
 }
 $('accountCreate').onclick=()=>accountAction(async()=>{await api.register(getName());onIdentity(api.user);await notifications?.sync().catch(()=>{});await render();});
 $('accountLogin').onclick=()=>accountAction(async()=>{await api.login();onIdentity(api.user);await notifications?.sync().catch(()=>{});await render();});
 $('accountGoogle').onclick=()=>accountAction(async()=>{await api.googleLogin(getName(),api.user?.registered?'link':'signin');onIdentity(api.user);await notifications?.sync().catch(()=>{});await render();});
 $('accountCopyCode').onclick=()=>run(async()=>{if(!api.user?.id)return;if(!globalThis.navigator?.clipboard?.writeText){msg('Friend code: '+api.user.code);return;}await navigator.clipboard.writeText(api.user.code);msg('Friend code copied.');});
 $('accountLogout').onclick=()=>accountAction(async()=>{if(notifications?.enabled)await notifications.disable().catch(()=>{});await api.logout();await api.ensurePlayer(getName());onIdentity(api.user);await render();});
 $('accountDelete').onclick=()=>accountAction(async()=>{if(!globalThis.confirm?.('Delete this profile, its friends and online match history?'))return;try{await api.request('/me','DELETE',{confirm:true});}catch(e){if(e.status!==403)throw e;const target=api.user?.id;msg('Confirm sign-in to delete the account.','accountMsg');await (api.user?.google?api.googleLogin(getName()):api.login());if(api.user?.id!==target){await render();throw new Error('A different account was selected. The original profile was not deleted.');}await api.request('/me','DELETE',{confirm:true});}await notifications?.disable().catch(()=>{});await api.logout();await api.ensurePlayer(getName());await render();msg('Profile deleted.','accountMsg');});
 $('socialRefresh').onclick=()=>run(render);$('socialBack').onclick=()=>{close();onBack();};
 $('friendAdd').onclick=()=>run(async()=>{await api.request('/friends','POST',{code:$('friendCode').value.trim()});await render();msg('Friend request sent.');});
 $('inviteNotify').onclick=()=>run(async()=>{const b=$('inviteNotify');b.disabled=true;try{if(notifications.enabled)await notifications.disable();else await notifications.enable();}finally{await render();}},showFriends?'socialMsg':'accountMsg');
 return{open,close,openLeaderboard,refresh:()=>opened?run(render,showFriends?'socialMsg':'accountMsg'):Promise.resolve()};
}
