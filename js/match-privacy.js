export const SNAPSHOT_VERSION = 2;
const keyPattern = /^[A-Za-z0-9_-]{87}$/;
const revisionPattern = /^[a-f0-9-]{36}$/;
const ticketPattern = /^[A-Za-z0-9_-]{8,80}$/;
const jpegPrefix = 'data:image/jpeg;base64,';
const encode = bytes => btoa(Array.from(new Uint8Array(bytes), n => String.fromCharCode(n)).join('')).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
const decode = value => Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')), c => c.charCodeAt(0));
const encoder = new TextEncoder();

export function snapshotBytes(photo) {
  if(typeof photo !== 'string' || photo.length > 150000 || !photo.startsWith(jpegPrefix)) return null;
  const body = photo.slice(jpegPrefix.length);
  if(!/^[A-Za-z0-9+/]+={0,2}$/.test(body) || body.length % 4) return null;
  try {
    const bytes = decode(body);
    if(bytes[0]!==255 || bytes[1]!==216 || bytes.at(-2)!==255 || bytes.at(-1)!==217) return null;
    let size = false;
    for(let i=2;i+8<bytes.length;) {
      if(bytes[i++]!==255) return null;
      const marker=bytes[i++];
      const length=(bytes[i]<<8)|bytes[i+1];
      if(length<2 || i+length>bytes.length) return null;
      if(marker===192 || marker===194) {
        const height=(bytes[i+3]<<8)|bytes[i+4],width=(bytes[i+5]<<8)|bytes[i+6];
        if(length<8 || !width || !height || width>720 || height>960) return null;
        size=true;
      }
      if(marker===218) return size ? bytes : null;
      i+=length;
    }
  } catch { /* Invalid encoded JPEG. */ }
  return null;
}

const exact = (value, keys) => value && typeof value==='object' && Object.keys(value).length===keys.length && keys.every(k=>Object.hasOwn(value,k));
const header = m => encoder.encode(JSON.stringify([m.v,m.match,m.ticket,m.from,m.fromRev,m.toRev]));
export class MatchPrivacy {
  constructor({request,send,changed,error}) {Object.assign(this,{request,send,changed,error});this.photos=new Map();}
  close(){
    clearInterval(this.timer);
    clearTimeout(this.session?.expiryTimer);
    this.session=null;
    this.photos.clear();
    this.changed();
  }
  async open(context,prefs){
    this.close();
    if(context?.kind!=='private'||!revisionPattern.test(context.match)||!context.account)return;
    const s=this.session={...context,prefs,revision:crypto.randomUUID(),revealed:new Set(),accepted:new Set(),queued:new Map()};
    try{
      s.keys=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
      s.key=encode(await crypto.subtle.exportKey('raw',s.keys.publicKey));
      if(this.session!==s)return;
      this.hello(s);
      this.timer=setInterval(()=>{if(!s.peer)this.hello(s);else void this.check(s);},4500);
      this.timer.unref?.();
    }catch(error){this.error(error);}
  }
  hello(s){this.send({t:'snapshot-hello',v:SNAPSHOT_VERSION,match:s.match,key:s.key});}
  async check(s, fresh=false){
    if(this.session!==s || !s.peer || !s.key || !s.keysBySide)return null;
    if(s.pending){
      if(!fresh)return s.pending;
      await s.pending;
      return this.check(s,true);
    }
    const revision=s.revision,peer=s.peer,epoch=s.epoch;
    const operation=(async()=>{
      let grant=null;
      try{
        grant=await this.request('/matches/'+s.match+'/photo-permissions','POST',{
          version:SNAPSHOT_VERSION,key:s.key,peer,revision,share:s.prefs.share,receive:s.prefs.receive
        });
      }catch(error){if(this.session===s&&s.grant)this.error(error);}
      if(this.session!==s||s.revision!==revision||s.peer!==peer||s.epoch!==epoch)return null;
      if(!grant?.allowReceive||s.grant?.peerRevision!==grant.peerRevision){
        for(const k of this.photos.keys())if(k.startsWith('remote:'))this.photos.delete(k);
      }
      if(!grant?.allowShare)for(const k of this.photos.keys())if(k.startsWith('own:'))this.photos.delete(k);
      const previous=s.grant;
      s.grant=grant?.side===s.side&&grant.leaseMs>0&&grant.peerRevision!==s.revokedPeerRevision?{...grant,until:Date.now()+Math.min(grant.leaseMs,7500)}:null;
      clearTimeout(s.expiryTimer);
      const lease=s.grant;
      if(!lease&&(previous?.allowShare||previous?.allowReceive)){
        this.update(s.prefs);
        return null;
      }
      if(lease){
        s.expiryTimer=setTimeout(()=>{
          if(this.session!==s||s.grant!==lease)return;
          if(lease.allowShare||lease.allowReceive)this.update(s.prefs);
          else { s.grant=null;this.changed(); }
        },Math.max(0,lease.until-Date.now()));
        s.expiryTimer.unref?.();
      }
      this.changed();
      return lease;
    })();
    s.pending=operation;
    const result=await operation;
    if(s.pending===operation)s.pending=null;
    return result;
  }
  allowed(direction){
    const s=this.session;
    return !!(s?.grant?.[direction]&&s.grant.until>Date.now());
  }
  update(prefs){
    const s=this.session;
    if(!s)return;
    s.prefs=prefs;s.revision=crypto.randomUUID();s.grant=null;s.epoch=(s.epoch||0)+1;this.photos.clear();s.queued.clear();this.changed();
    this.send({t:'snapshot-refresh',v:SNAPSHOT_VERSION,match:s.match});
    void this.check(s,true);
  }
  async receive(m){
    const s=this.session;
    if(!s?.keys || m.match!==s.match || m.v!==SNAPSHOT_VERSION)return;
    try{
      if(m.t==='snapshot-hello'){
        if(!exact(m,['t','v','match','key'])||typeof m.key!=='string'||!keyPattern.test(m.key)||m.key===s.key||m.key===s.peer)return;
        const peer=await crypto.subtle.importKey('raw',decode(m.key),{name:'ECDH',namedCurve:'P-256'},false,[]);
        if(this.session!==s||m.key===s.peer)return;
        s.peer=m.key;s.keysBySide=null;s.grant=null;s.epoch=(s.epoch||0)+1;this.photos.clear();s.queued.clear();this.changed();
        const shared=await crypto.subtle.deriveBits({name:'ECDH',public:peer},s.keys.privateKey,256);
        const material=await crypto.subtle.importKey('raw',shared,'HKDF',false,['deriveKey']);
        const salt=encoder.encode(JSON.stringify([SNAPSHOT_VERSION,s.match,...[s.key,m.key].sort()]));
        const keysBySide=Object.fromEntries(await Promise.all(['host','guest'].map(async side=>[side,
          await crypto.subtle.deriveKey({name:'HKDF',hash:'SHA-256',salt,info:encoder.encode('fingerfight-snapshot:'+side)},
            material,{name:'AES-GCM',length:256},false,[side===s.side?'encrypt':'decrypt'])])));
        if(this.session!==s||s.peer!==m.key)return;
        s.keysBySide=keysBySide;this.hello(s);void this.check(s,true);
      }else if(m.t==='snapshot-refresh'&&exact(m,['t','v','match'])){
        s.revokedPeerRevision=s.grant?.peerRevision??s.revokedPeerRevision;
        s.grant=null;s.epoch=(s.epoch||0)+1;this.photos.clear();s.queued.clear();this.changed();void this.check(s,true);
      }else if(m.t==='snapshot-photo'){
        if(!exact(m,['t','v','match','ticket','from','iv','body','fromRev','toRev'])||
          m.from!==(s.side==='host'?'guest':'host')||typeof m.ticket!=='string'||!ticketPattern.test(m.ticket)||
          !s.prefs.receive||m.toRev!==s.revision||!revisionPattern.test(m.fromRev)||
          typeof m.iv!=='string'||!/^[A-Za-z0-9_-]{16}$/.test(m.iv)||
          typeof m.body!=='string'||m.body.length>150000||!/^[A-Za-z0-9_-]+$/.test(m.body)||
          s.accepted.has(m.ticket))return;
        if(!s.revealed.has(m.ticket)){
          if(s.queued.size<2)s.queued.set(m.ticket,{packet:m,until:Date.now()+3000});
          return;
        }
        const grant=await this.check(s,true);
        if(this.session!==s||!s.keysBySide||!grant?.allowReceive||grant.peerRevision!==m.fromRev||m.toRev!==s.revision)return;
        const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(m.iv),additionalData:header(m)},s.keysBySide[m.from],decode(m.body));
        const restored=encode(bytes).replaceAll('-','+').replaceAll('_','/');
        const photo=jpegPrefix+restored.padEnd(Math.ceil(restored.length/4)*4,'=');
        if(this.session===s&&this.allowed('allowReceive')&&s.grant?.peerRevision===m.fromRev&&m.toRev===s.revision&&snapshotBytes(photo)){
          if(!s.revealed.has(m.ticket)||s.accepted.has(m.ticket))return;
          s.accepted.add(m.ticket);
          this.put('remote:'+m.ticket,photo);
        }
      }
    }catch(error){this.error(error);}
  }
  put(key,photo){
    this.photos.set(key,photo);
    if(this.photos.size>64)this.photos.delete(this.photos.keys().next().value);
    this.changed();
  }
  capture(ticket,photo){
    if(this.allowed('allowShare')&&ticketPattern.test(ticket||'')&&snapshotBytes(photo))this.put('own:'+ticket,photo);
  }
  async reveal(ticket){
    const s=this.session;
    if(!s||typeof ticket!=='string'||!ticketPattern.test(ticket)||s.revealed.has(ticket))return;
    s.revealed.add(ticket);
    const early=s.queued.get(ticket);
    s.queued.delete(ticket);
    for(const [id,value] of s.queued)if(Date.now()>value.until)s.queued.delete(id);
    if(early?.until>Date.now())void this.receive(early.packet);
    if(s.revealed.size>64){
      const expired=s.revealed.values().next().value;
      s.revealed.delete(expired);
      s.accepted.delete(expired);
    }
    const photo=this.photos.get('own:'+ticket);
    if(!photo||!s.prefs.share)return;
    try{
      const grant=await this.check(s,true);
      if(this.session!==s||!grant?.allowShare||this.photos.get('own:'+ticket)!==photo)return;
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const m={t:'snapshot-photo',v:SNAPSHOT_VERSION,match:s.match,ticket,from:s.side,fromRev:s.revision,toRev:grant.peerRevision,iv:encode(iv)};
      m.body=encode(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:header(m)},s.keysBySide[m.from],snapshotBytes(photo)));
      if(this.session===s&&this.allowed('allowShare')&&s.grant?.peerRevision===m.toRev&&s.revision===m.fromRev&&m.body.length<=150000)this.send(m);
    }catch(error){this.error(error);}
  }
  photo(ticket,own){return this.allowed(own?'allowShare':'allowReceive')?this.photos.get((own?'own:':'remote:')+ticket):null;}
}
