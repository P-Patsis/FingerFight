import { STAGING } from './service-config.js';
// Two-player link over PeerJS (WebRTC data channel). The public PeerJS server only introduces the two phones;
// after that, messages go phone to phone. `Peer` is the global from vendor/peerjs.min.js.
//
// Two kinds of room id:
//   private: 'ffight-p-' + a 16-character random code (80 bits: not guessable), shared by the host with friends
//   random:  'ffight-r-' + slot number, a few well-known slots where strangers find each other (see main.js)

import { STUN_SERVERS, turnServers } from './ice.js';
import {RelayRenewal} from './relay-renewal.js';

const PRIVATE = STAGING ? 'ffight-stage-p-' : 'ffight-p-';
const RANDOM = 'ffight-r-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 32 symbols, no 0/O/1/I
const MAX_MESSAGE_CHARS = 200_000;                      // a photo is ~20k; anything huge is ignored
export const CODE_LEN = 16;

export function newCode() {
  let c = '';
  const buf = new Uint32Array(CODE_LEN);
  crypto.getRandomValues(buf);
  for (const n of buf) c += ALPHABET[n % ALPHABET.length];
  return c;
}

/** Uppercase letters and digits only, at most CODE_LEN: so a pasted "ABCD-EFGH-…" or a link tail works. */
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LEN);
/** "ABCD-EFGH-JKLM-NPQR" for showing. */
export const formatCode = c => String(c).replace(/(.{4})(?=.)/g, '$1-');
export const privateId = code => PRIVATE + code;
export const randomId = slot => RANDOM + slot;

const PING_MS = 1500;           // heartbeat: a silent link is declared dead after DEAD_MS and re-dialled
const DEAD_MS = 4800;
const isSignallingError=type=>['network','server-error','socket-error','socket-closed','disconnected'].includes(type);
export const RECONNECT_GRACE_MS = 5 * 60_000;         // how long a dropped link keeps trying before the match is given up
/** [relay]: only ever talk through a TURN relay, so the other phone never learns this phone's IP address. */
export const newPeer = (id, relay = false, iceServers = null) => {
  const config = {
    iceServers: [...STUN_SERVERS, ...(iceServers || turnServers())],       // see ice.js: the relay list lives there
    sdpSemantics: 'unified-plan',
    ...(relay ? { iceTransportPolicy: 'relay' } : {}),
  };
  const peer = id ? new Peer(id, { config }) : new Peer({ config });
  peer.on('call', call => call.close());
  return peer;
};
export const newToken = () => {
  const buf = new Uint32Array(24);
  crypto.getRandomValues(buf);
  return Array.from(buf, n => ALPHABET[n % ALPHABET.length]).join('');
};
export const validToken = t => typeof t === 'string' && /^[A-Z0-9]{24}$/.test(t);

export class Link {
  /** handlers: onOpen(), onMessage(obj), onClose(reason), onStatus(text), onReconnecting(), onReconnected(), canResume() */
  constructor(handlers, opts = {}) {
    this.h = handlers;
    this.renewal=new RelayRenewal(()=>this.closed||this.grace?null:this.conn,()=>this.role);
    this.reconnectMs = opts.reconnectMs ?? RECONNECT_GRACE_MS;
    this.relay = !!opts.relay;
    this.iceServers = opts.iceServers || null;
    this.peer = null;
    this.conn = null;
    this.closed = false;
    this.token = null;           // shared secret of this pairing: only the player who holds it can take the seat back
    this.grace = false;
    this.role = null;            // 'host' | 'guest'
    this.roomId = null;
    this.lastSeen = 0;
    this.timers = [];
    this.candidates = new Set();
    this.queueSince = 0;         // random host only: when this player started waiting (told to joiners so the longest wait is matched first)
  }

  get open() { return !!this.conn && this.conn.open && !this.grace; }

  /** Refresh active ICE credentials and future dials without replacing a healthy data channel. */
  setRelayServers(list) {
    if(list===this.iceServers)return;
    this.iceServers = list;
    const iceServers=[...STUN_SERVERS,...list];
    if (this.peer?.options?.config) this.peer.options.config.iceServers = iceServers;
    const pc=this.conn?.peerConnection;if(pc?.setConfiguration)try{pc.setConfiguration({...pc.getConfiguration(),iceServers});this.renewal.request();}catch{/* A closing channel uses the fresh credentials on its next dial. */}
  }

  expectPair(pair) { this.pairGuard = pair; }
  pairProof() { return this.pairGuard ? { id: this.pairGuard.id, key: this.pairGuard.key } : undefined; }

  setToken(t) { this.token = validToken(t) ? t : null; }

  /** Opens a room under [peerId]. Resolves with the id, rejects ('taken') if someone already uses it. */
  host(peerId) {
    this.role = 'host'; this.roomId = peerId;
    return new Promise((resolve, reject) => {
      this.peer = newPeer(peerId, this.relay, this.iceServers);
      this.peer.on('open', () => { this.h.onStatus?.('Room is open. Waiting for a player…'); resolve(peerId); });
      this.peer.on('error', e => {
        if (e.type === 'unavailable-id') reject(new Error('taken'));
        else if (!this.conn && !this.grace) reject(new Error(e.type || 'error'));
        else if (isSignallingError(e.type)) this.#softReconnectPeer();
        // other errors while a game is on (e.g. a failed stranger) do not end it
      });
      this.peer.on('connection', c => this.#incoming(c));
      this.peer.on('disconnected', () => this.#softReconnectPeer());
    });
  }

  /** Host after a page reload: re-claim the same room id, retrying while the signalling server frees the old one. */
  async rehost(peerId, tries = 12) {
    for (let i = 0; i < tries; i++) {
      if(this.closed)throw new Error('cancelled');
      try { await this.host(peerId); return; } catch (e) {
        try { this.peer?.destroy(); } catch { /* ignore */ }
        if (e.message !== 'taken' || this.closed) throw e;
        await new Promise(r => setTimeout(r, 2500));
      }
    }
    throw new Error('taken');
  }

  #softReconnectPeer() {
    if(this.closed||!this.peer||this.signallingRetry)return;
    this.signallingRetry=setTimeout(()=>{
      this.signallingRetry=null;
      if(!this.closed&&this.peer?.disconnected&&!this.peer.destroyed){
        try{this.peer.reconnect();}catch{ /* peer is no longer reconnectable */ }
      }
    },1000);
    this.signallingRetry.unref?.();
  }

  /** Joins the room [peerId]. Resolves when the data channel is open (and, with [resume], the host took us back). */
  join(peerId, timeoutMs = 15000, resume = null) {
    this.role = 'guest'; this.roomId = peerId;
    if (resume) this.setToken(resume);
    return new Promise((resolve, reject) => {
      let pending=true, joined=false;
      const finish=error=>{
        if(!pending)return false;
        pending=false;
        clearTimeout(timer);
        if(error)reject(new Error(error));else resolve();
        return true;
      };
      const timer=setTimeout(()=>finish('timeout'),timeoutMs);
      this.peer=newPeer(null,this.relay,this.iceServers);
      this.peer.on('error',e=>{
        if(pending){finish(e.type==='peer-unavailable'?'no-room':e.type||'error');}
        else if(isSignallingError(e.type))this.#softReconnectPeer();
        // Once joined, connection-specific close/error or heartbeat owns data-channel recovery.
      });
      this.peer.on('disconnected',()=>this.#softReconnectPeer());
      this.peer.on('open',()=>{
        if(!pending||this.closed)return;
        this.h.onStatus?.('Connecting…');
        try{this.#dial(()=>{joined=true;finish();},!!resume,()=>{
          if(joined)return false;
          finish('webrtc');
          return true;
        });}
        catch{finish('webrtc');}
      });
    });
  }

  /** Queue guests already registered their own opaque id before becoming eligible. */
  dialRegistered(peerId, timeoutMs = 15000) {
    if (!this.peer || this.closed) return Promise.reject(new Error('Connection closed'));
    this.role = 'guest'; this.roomId = peerId;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Connection timed out')), timeoutMs);
      this.#dial(() => { clearTimeout(timer); resolve(); }, false);
    });
  }

  /**
   * Random matches: look at ALL the slots at once with one signalling connection (instead of one slot after another).
   * Every waiting host says how long it has been waiting ('queue'); after a short window the joiner picks the longest wait.
   * Resolves with the chosen id once its data channel is open; rejects 'no-room' (nobody waiting) or 'timeout'.
   */
  joinAny(ids, timeoutMs = 9000, windowMs = 450) {
    this.role = 'guest';
    return new Promise((resolve, reject) => {
      const cands = new Map();
      let chosen = false, unavailable = 0, windowTimer = null;
      const closeAll = except => { for (const r of cands.values()) if (r !== except) { try { r.c.close(); } catch { /* ignore */ } } };
      const finish = err => { if (chosen) return; chosen = true; clearTimeout(timer); clearTimeout(windowTimer); closeAll(); reject(new Error(err)); };
      const timer = setTimeout(() => finish([...cands.values()].some(r => r.opened && !r.dead) ? 'timeout' : 'no-room'), timeoutMs);
      const alive = () => [...cands.values()].filter(r => r.opened && !r.dead && r.c.open);
      const pick = () => {
        if (chosen) return;
        const best = alive().sort((a, b) => (b.waited - a.waited) || (a.n - b.n))[0];     // longest wait first, then the lowest slot
        if (!best) return;
        chosen = true; clearTimeout(timer); clearTimeout(windowTimer);
        closeAll(best);
        this.roomId = best.id;
        this.#adopt(best.c);
        this.h.onOpen?.();
        resolve(best.id);
      };
      const check = () => { const open = [...cands.values()].filter(r => r.opened && !r.dead); if (open.length && open.every(r => r.got)) pick(); };
      this.peer = newPeer(null, this.relay, this.iceServers);
      this.peer.on('error', e => {
        if (e.type === 'peer-unavailable') { if (!chosen && ++unavailable >= ids.length) finish('no-room'); return; }
        if (!chosen) finish(e.type || 'error');
        else if (!this.grace) this.#drop(e.type || 'error');
      });
      this.peer.on('disconnected', () => this.#softReconnectPeer());
      this.peer.on('open', () => {
        this.h.onStatus?.('Looking for an opponent…');
        ids.forEach((id, n) => {
          const c = this.peer.connect(id, { reliable: true });
          const r = { id, n, c, waited: 0, got: false, opened: false, dead: false };
          cands.set(id, r);
          c.on('open', () => {
            if (chosen) { try { c.close(); } catch { /* ignore */ } return; }
            r.opened = true;
            if (!windowTimer) windowTimer = setTimeout(pick, windowMs);
            check();
          });
          c.on('data', d => {
            if (chosen || !d) return;
            if (d.t === 'queue') { r.waited = Math.max(0, Number(d.waited) || 0); r.got = true; check(); }
            else if (d.t === 'full') { r.dead = true; check(); }
          });
          c.on('close', () => { r.dead = true; });
          c.on('error', () => { r.dead = true; });
        });
      });
    });
  }

  #dial(onUp, resuming, onFailure) {
    const c = this.peer.connect(this.roomId, { reliable: true });
    this.#adopt(c, () => {
      if (resuming) this.#requestResume(c);
      else onUp();
    }, resuming ? onUp : null, false, onFailure);
  }

  #requestResume(conn) {
    let remaining=20;
    const sendResume=()=>{
      if(!remaining--||this.closed||this.conn!==conn||!conn.open||!this.resumedCb)return;
      try{conn.send({t:'resume',token:this.token});}
      catch{return;}
      setTimeout(sendResume,650).unref?.();
    };
    sendResume();
  }

  #adopt(conn, onOpen, onResumed, trusted = false, onFailure, adoptedResume = null) {
    this.renewal.close();
    let authenticated = !this.pairGuard || !!onResumed || trusted;
    this.conn = conn;
    conn.peerConnection?.addEventListener?.('track',event=>{
      event.track.stop();
      // An authenticated data connection is still not a media connection.
      conn.close();
    },{once:true});
    this.lastSeen = performance.now();
    this.resumedCb = onResumed || null;
    conn.on('open', () => { this.lastSeen = performance.now(); this.#heartbeat(); onOpen?.(); if (!onResumed) this.h.onOpen?.(); });
    if (conn.open && !onOpen && !onResumed) this.#heartbeat();      // adopted after it was already open
    conn.on('data', d => {
      if (conn !== this.conn||d===adoptedResume) return;
      this.lastSeen = performance.now();
      if (!d || typeof d !== 'object' || typeof d.t !== 'string') return;
      if (Object.keys(d).length>40||Object.values(d).some(value=>typeof value==='string'&&value.length>MAX_MESSAGE_CHARS)) return;
      if (JSON.stringify(d).length > MAX_MESSAGE_CHARS) return;
      if (this.pairGuard && (d.t === 'hello' || d.t === 'welcome')) {
        if (d.pair?.id !== this.pairGuard.id || d.pair?.key !== this.pairGuard.key) { try { conn.close(); } catch {} return; }
        authenticated = true;
      }
      if (!authenticated && d.t !== 'ping') return;
      if (d.t === 'ice-renew') { void this.renewal.receive(d); return; }
      if (d.t === 'ping') { this.peerPings = true; return; }
      if (d.t === 'resumed') { this.#resumedOk(); return; }
      if (d.t === 'resume') {
        // Re-acknowledge the already adopted seat without running recovery twice.
        if(this.role==='host'&&this.token&&d.token===this.token&&conn.open){
          try{conn.send({t:'resumed'});}catch{/* The guest retries within the current connection attempt. */}
        }
        return;
      }
      this.h.onMessage?.(d);
    });
    const failed=reason=>{
      if(conn===this.conn&&!this.closed&&!onFailure?.())this.#drop(reason);
    };
    conn.on('close',()=>failed('closed'));
    conn.on('error',e=>failed(e.type||'error'));
  }

  #heartbeat() {
    if (this.hb) return;
    this.hb = setInterval(() => {
      if (this.closed) return;
      if (this.grace) return;
      if (this.conn?.open) { try { this.conn.send({ t: 'ping' }); } catch { /* ignore */ } }
      if (this.conn && this.peerPings && performance.now() - this.lastSeen > DEAD_MS) this.#drop('silent');
    }, PING_MS);
    this.hb.unref?.();
  }

  /** Host: a new connection. If a seat is taken it must prove it holds the token; otherwise it is "full". */
  #incoming(c) {
    if (this.pairGuard && c.peer !== this.pairGuard.guestPeer) { c.on('open', () => c.close()); if(c.open)c.close(); return; }
    if (this.queueSince) {                                                      // random host: tell the joiner how long we have waited
      const say = () => { try { c.send({ t: 'queue', waited: Date.now() - this.queueSince }); } catch { /* ignore */ } };
      if (c.open) say(); else c.on('open', say);
    }
    if(this.conn&&!this.conn.open&&!this.grace&&!this.token&&this.h.keepRoom?.()&&!this.queueSince)this.dropGuest();
    if (!this.conn && !this.grace && !this.token) { this.#adopt(c); return; }   // a fresh guest (a re-opened room with a token checks for 'resume' below)
    if (!this.token && !this.grace) {                                           // seat taken, nobody could be resuming
      c.on('open', () => { c.send({ t: 'full' }); setTimeout(() => c.close(), 300); });
      return;
    }
    this.candidates.add(c);
    const kill = reply => { this.candidates.delete(c); if (reply) { try { c.send(reply); } catch { /* ignore */ } } setTimeout(() => { try { c.close(); } catch { /* ignore */ } }, 300); };
    let timer=setTimeout(()=>kill(),12000);
    timer.unref?.();
    c.on('open',()=>{
      if(!this.candidates.has(c))return;
      clearTimeout(timer);
      timer=setTimeout(()=>kill(),4000);
      timer.unref?.();
    });
    c.on('data', d => {
      if (!this.candidates.has(c)) return;
      clearTimeout(timer);
      if (d && d.t === 'resume' && this.token && d.token === this.token && !this.closed) {
        this.candidates.delete(c);
        const old = this.conn;
        this.conn = null;
        try { old?.close(); } catch { /* ignore */ }
        this.#adopt(c, null, null, true, undefined, d);
        this.resumedCb = null;
        c.send({ t: 'resumed' });
        this.#resumedOk(true);
      } else if (!this.pairGuard && !this.conn && !this.grace) {
        // the seat is empty and this is a normal first message: treat as a fresh guest
        this.candidates.delete(c);
        this.#adopt(c);
        this.h.onMessage?.(d);
      } else if (d && d.t === 'hello' && this.h.canReplaceSeat?.() && (this.grace || this.#seatLooksDead())) {
        // nothing is being played, and the seated player is gone (dropped, reloading, or silent): the seat is free again
        this.candidates.delete(c);
        this.freeSeat();
        this.h.onSeatReplaced?.();
        this.#adopt(c);
        this.h.onMessage?.(d);
      } else kill({ t: 'full' });
    });
    c.on('close',()=>{clearTimeout(timer);this.candidates.delete(c);});
  }

  /** A live player pings every PING_MS; two missed pings mean the phone is gone even though the browser has not noticed yet. */
  #seatLooksDead() { return !!this.conn && performance.now() - this.lastSeen > PING_MS * 2 + 500; }

  #resumedOk(asHost = false) {
    if (!this.grace && !this.rejoining && !asHost) { this.resumedCb?.(); this.resumedCb = null; return; }
    this.#stopRedial();
    this.grace = false; this.rejoining = false;
    this.timers.forEach(clearTimeout); this.timers = [];
    this.lastSeen = performance.now();
    this.resumedCb?.(); this.resumedCb = null;
    this.redialFailures=0;
    this.h.onTrace?.('reconnect-state-restored');
    this.h.onReconnected?.();
  }

  #drop(reason) {
    if (this.closed || this.grace) return;
    if (this.token && this.h.canResume?.()) {
      this.redialFailures=0;
      this.h.onTrace?.('reconnect-detected',{reason});
      this.grace = true;
      this.reconnectUntil = Date.now() + this.reconnectMs;
      this.h.onReconnecting?.(this.reconnectUntil);
      this.timers.push(setTimeout(() => { this.grace = false; this.#lost('timeout'); }, this.reconnectMs));
      try { this.conn?.close(); } catch { /* ignore */ }
      if (this.role === 'guest') this.#redial();
      return;
    }
    this.#lost(reason);
  }

  /**
   * The network just came back, or the page woke up: don't wait for the next timer. Re-opens the signalling socket if it died,
   * re-dials at once while the match is in its grace period, and pings so a dead link is noticed quickly.
   */
  nudge() {
    if (this.closed) return;
    if (this.peer?.disconnected) this.#softReconnectPeer();
    if (!this.grace && this.peerPings && performance.now() - this.lastSeen > DEAD_MS) this.#drop('silent');
    if (this.grace) { if (this.role === 'guest' && performance.now() - (this.lastRedial || 0) > 7000) this.#redial(); }
    else if (this.conn?.open) { try { this.conn.send({ t: 'ping' }); } catch { /* ignore */ } }
  }

  #stopRedial() {
    clearTimeout(this.redialRetry);
    clearTimeout(this.redialPending?.timer);
    this.redialRetry=null;
    this.redialPending=null;
  }

  #redial() {
    if(this.closed||!this.grace||this.redialPending)return;
    this.#stopRedial();
    this.lastRedial=performance.now();
    this.h.onTrace?.('reconnect-dial');
    const attempt={};
    this.redialPending=attempt;
    const failed=()=>{
      if(this.redialPending!==attempt)return;
      this.#stopRedial();
      try{attempt.conn?.close();}catch{ /* already closed */ }
      if(this.grace&&!this.closed){
        const failures=this.redialFailures??0;
        this.redialFailures=failures+1;
        this.redialRetry=setTimeout(()=>this.#redial(),Math.min(8000,300*2**Math.min(failures,5)));
      }
    };
    const dial=()=>{
      if(this.redialPending!==attempt)return;
      try{
        const conn=this.peer.connect(this.roomId,{reliable:true});
        attempt.conn=conn;
        this.rejoining=true;
        conn.peerConnection?.addEventListener?.('iceconnectionstatechange',()=>{
          this.h.onTrace?.('reconnect-ice',{state:conn.peerConnection?.iceConnectionState});
        });
        this.#adopt(conn,()=>{this.h.onTrace?.('reconnect-channel-open');this.#requestResume(conn);},()=>this.#stopRedial());
        conn.on('close',failed);
      }catch{failed();}
    };
    attempt.timer=setTimeout(failed,this.relay||this.redialFailures?5000:2100);
    try{
      if(!this.peer||this.peer.destroyed||this.peer.disconnected){
        try{this.peer?.destroy();}catch{ /* already closed */ }
        this.peer=newPeer(this.pairGuard?.guestPeer||null,this.relay,this.iceServers);
        this.peer.on('error',failed);
        this.peer.on('open',()=>{this.h.onTrace?.('reconnect-signalling-open');dial();});
      }else dial();
    }catch{failed();}
  }

  #lost(reason) {
    if (this.closed) return;
    if (this.role === 'host' && this.h.keepRoom?.()) {            // a private room outlives its guest: free the seat, keep the room open
      this.freeSeat();
      this.h.onSeatFreed?.(reason);
      return;
    }
    this.close();
    this.h.onClose?.(reason);
  }

  /** Host after a reload: the guest is expected back with the token. Behaves like a dropped link (grace period, "reconnecting"). */
  expectResume() {
    if (this.closed || this.grace || this.conn) return;
    this.grace = true;
    this.reconnectUntil = Date.now() + this.reconnectMs;
    this.h.onReconnecting?.(this.reconnectUntil);
    this.timers.push(setTimeout(() => { this.grace = false; this.#lost('timeout'); }, this.reconnectMs));
  }

  /** Host only: the guest left or vanished. Forget them completely (connection, token, grace period) so anyone can take the seat. */
  freeSeat() {
    this.#stopRedial();
    this.timers.forEach(clearTimeout); this.timers = [];
    this.grace = false; this.rejoining = false;
    for (const c of this.candidates) { try { c.close(); } catch { /* ignore */ } }
    this.candidates.clear();
    this.dropGuest();
  }

  /** Host only: disconnect the current guest (declined, or never said hello) and keep the room open for another. */
  dropGuest() {
    this.renewal.close();
    const c = this.conn;
    this.conn = null;                 // events from the old connection are now ignored
    this.token = null;
    try { c?.close(); } catch { /* ignore */ }
  }

  send(obj) {
    if (this.open) this.conn.send(obj);
  }

  close() {
    clearTimeout(this.signallingRetry);
    this.#stopRedial();
    this.closed = true;
    this.renewal.close();
    this.timers.forEach(clearTimeout);
    clearInterval(this.hb);
    try { this.conn?.close(); } catch { /* ignore */ }
    try { this.peer?.destroy(); } catch { /* ignore */ }
  }
}
