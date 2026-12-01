import { drawFromMessage } from './avatars.js';
import { rpsPose } from './lightning-round.js';
import { validPicture } from './logic.js';

export const EMOTE_MS = 2000;
const MAX_FUTURE_MS = 1000;
const reactions = {
  hey: ['Hey!', 'wave'],
  luck: ['Good luck!', 'cross'],
  goodGame: ['Good game!', 'bow'],
  nice: ['Nice one!', 'clap'],
  thanks: ['Thanks!', 'thumb'],
  respect: ['Respect!', 'bump'],
  bringIt: ['Bring it on!', 'beckon'],
  palm: ['Talk to the hand!', 'palm'],
  laugh: ['Ha ha!', 'laugh'],
  ohNo: ['Oh no!', 'facepalm'],
  easy: ['Too easy!', 'shrug'],
  rematch: ['Rematch?', 'clash'],
};
export const EMOTES = Object.freeze(Object.entries(reactions).map(([id,[label,motion]])=>Object.freeze({id,label,motion})));
const groups=[
  ['Friendly','friendly',['hey','luck','thanks','respect']],
  ['Reactions','reactions',['nice','ohNo','goodGame','rematch']],
  ['Taunts','taunts',['laugh','palm','bringIt','easy']],
];
const byId = new Map(EMOTES.map(emote=>[emote.id,emote]));
const fighterMotions = new Set(['bow','laugh','facepalm','shrug']);
const displaySpaces = new Set(['lobby','game','over']);
const appearanceKeys = ['skin','lay','bc','gc','sd','fi','nl','el','fit'];
const eventKeys = new Set(['t','id','room','space','from','event','at','hand']);

export function emoteHand(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const hand = Object.fromEntries(appearanceKeys.filter(key=>input[key]!==undefined).map(key=>[key,input[key]]));
  return validPicture({...hand,view:'puppet',ar:1.333,photo:'',hands:[],lm:null},false) ? hand : null;
}

export class EmoteGate {
  constructor({clock=()=>Date.now(), monotonic=()=>performance.now(), ticket=()=>crypto.randomUUID()}={}) {
    this.clock=clock;
    this.monotonic=monotonic;
    this.ticket=ticket;
    this.reset();
  }

  reset() {
    this.lastSend=-Infinity;
    this.lastReceive=-Infinity;
    this.seen=new Set();
  }

  create(id, context, hand) {
    if (!context || !byId.has(id) || !displaySpaces.has(context.space)) return null;
    const now=this.monotonic();
    if (now-this.lastSend<EMOTE_MS) return null;
    this.lastSend=now;
    return {t:'quick-emote',id,room:context.room,space:context.space,from:context.side,
      event:this.ticket(),at:this.clock(),hand:emoteHand(hand)};
  }

  accept(message, context) {
    if (!context?.remote || !message || !byId.has(message.id) || message.t!=='quick-emote' ||
      message.room!==context.room || message.space!==context.space || !displaySpaces.has(message.space) ||
      message.from!==context.remote || Object.keys(message).some(key=>!eventKeys.has(key)) ||
      typeof message.event!=='string' || !/^[a-zA-Z0-9_-]{16,64}$/.test(message.event) ||
      !Number.isSafeInteger(message.at) || this.seen.has(message.event)) return null;
    const age=this.clock()-message.at,now=this.monotonic();
    if (age>=EMOTE_MS || age < -MAX_FUTURE_MS || now-this.lastReceive<EMOTE_MS) return null;
    this.lastReceive=now;
    this.seen.add(message.event);
    if (this.seen.size>24) this.seen.delete(this.seen.values().next().value);
    return {...message,hand:emoteHand(message.hand)};
  }
}

const openPose = rpsPose('paper');
const fistPose = rpsPose('rock');
function gesturePose(motion, frame=0) {
  if (motion==='cross') {
    const pose=rpsPose('scissors');
    pose[7]=[516,350]; pose[8]=[584,215];
    pose[11]=[479,326]; pose[12]=[425,185];
    return pose;
  }
  if (motion==='thumb') {
    const pose=fistPose.map(point=>[...point]);
    pose.splice(1,4,[315,744],[249,570],[248,359],[286,193]);
    for(let i=5;i<pose.length;i++)pose[i][0]+=80;
    return pose;
  }
  if (motion==='beckon') {
    const pose=fistPose.map(point=>[...point]);
    pose.splice(5,4,[258,544],[228,332],frame?[305,325]:[303,238],frame?[315,440]:[369,324]);
    return pose;
  }
  return ['bump','clash'].includes(motion)?fistPose:openPose;
}

function element(doc,tag,className,text) {
  const node=doc.createElement(tag);
  node.className=className;
  if(text)node.textContent=text;
  return node;
}

export function renderEmoteArt(doc, emote, hand, fighter) {
  const art=element(doc,'span','emote-art emote-motion-'+emote.motion);
  art.setAttribute('aria-hidden','true');
  if(fighterMotions.has(emote.motion)) {
    art.innerHTML=fighter();
    if(!art.firstElementChild)throw Error('Fighter reaction artwork unavailable');
    return art;
  }
  const two=['clap','bump','clash','beckon'].includes(emote.motion);
  for(let i=0;i<(two?2:1);i++){
    const canvas=element(doc,'canvas','emote-puppet');
    canvas.width=88;
    canvas.height=70;
    drawFromMessage(canvas.getContext('2d'),88,70,{...(hand||{skin:'cartoon'}),view:'puppet',ar:1.333,photo:'',
      hands:[],lm:[gesturePose(emote.motion,i)]},false,{noBg:true});
    art.append(canvas);
  }
  return art;
}

export class QuickEmotes {
  constructor({doc, context, hand, fighter, send, muted, trace}) {
    Object.assign(this,{doc,context,hand,fighter,send,muted,trace});
    this.gate=new EmoteGate();
    this.bubbles=new Map();
  }

  bind(button) {
    button.setAttribute('aria-expanded','false');
    button.onclick=()=>this.toggle(button);
  }

  toggle(trigger) {
    if(this.close()||!this.context()?.canSend)return;
    const panel=element(this.doc,'section','quick-emote-picker');
    panel.id='quickEmotePicker';
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-label','Quick emotes');
    const heading=element(this.doc,'header','emote-picker-header');
    heading.append(element(this.doc,'strong','','Quick emotes'));
    const close=element(this.doc,'button','emote-close','×');
    close.type='button';
    close.setAttribute('aria-label','Close quick emotes');
    close.onclick=()=>this.close(true);
    heading.append(close);
    const grid=element(this.doc,'div','emote-grid');
    const context=this.context();
    let hand;
    try{hand=this.hand();}catch(error){this.trace('emote-picker-loadout',error);}
    for(const [label,tone,ids] of groups){
      const group=element(this.doc,'section','emote-group '+tone);
      group.append(element(this.doc,'h3','',label));
      const row=element(this.doc,'div','emote-group-row');
      for(const id of ids){
        const emote=byId.get(id);
        const choice=element(this.doc,'button','emote-choice');
      choice.type='button';
      try{choice.append(renderEmoteArt(this.doc,emote,hand,()=>this.fighter(context.side)));}
      catch(error){this.trace('emote-picker-art',error);}
      choice.append(element(this.doc,'span','emote-label',emote.label));
      choice.onclick=event=>{this.close(event.detail===0);this.select(emote.id);};
        row.append(choice);
      }
      group.append(row);
      grid.append(group);
    }
    panel.append(heading,grid);
    this.menu=panel;
    this.trigger=trigger;
    this.outside=event=>{if(!panel.contains(event.target)&&!trigger.contains(event.target))this.close();};
    this.keydown=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();this.close(true);}};
    trigger.setAttribute('aria-expanded','true');
    trigger.setAttribute('aria-controls',panel.id);
    this.doc.body.append(panel);
    this.doc.addEventListener('pointerdown',this.outside,true);
    this.doc.addEventListener('keydown',this.keydown,true);
    grid.querySelector('.emote-choice')?.focus?.({preventScroll:true});
  }

  close(restore=false) {
    if(!this.menu)return false;
    this.menu.remove();
    this.menu=null;
    this.trigger.setAttribute('aria-expanded','false');
    this.trigger.removeAttribute('aria-controls');
    if(restore)this.trigger.focus?.({preventScroll:true});
    this.doc.removeEventListener('pointerdown',this.outside,true);
    this.doc.removeEventListener('keydown',this.keydown,true);
    this.trigger=null;
    return true;
  }

  select(id) {
    const context=this.context();
    if(!context?.canSend)return;
    try {
      const event=this.gate.create(id,context,this.hand());
      if(!event)return;
      if(context.remote) {
        try{this.send(event);}catch(error){this.trace('emote-send',error);}
      }
      this.present(event,context);
    } catch(error){this.trace('emote-local',error);}
  }

  receive(event) {
    try {
      const context=this.context();
      const accepted=this.gate.accept(event,context);
      if(accepted&&!this.muted())this.present(accepted,context);
    } catch(error){this.trace('emote-remote',error);}
  }

  present(event,context) {
    if(!context.presentationAllowed())return;
    const target=context.anchor(event.from),emote=byId.get(event.id);
    if(!target||!emote)return;
    this.remove(event.from);
    const bubble=element(this.doc,'span','quick-emote-bubble');
    bubble.setAttribute('role','status');
    try{bubble.append(renderEmoteArt(this.doc,emote,event.hand,()=>this.fighter(event.from)));}
    catch(error){this.trace('emote-art',error);}
    bubble.append(element(this.doc,'b','',emote.label));
    target.append(bubble);
    const rig=context.rig(event.from);
    if(rig&&fighterMotions.has(emote.motion))rig.dataset.quickReaction=emote.motion;
    const timer=setTimeout(()=>this.remove(event.from),EMOTE_MS);
    this.bubbles.set(event.from,{bubble,timer,rig});
  }

  remove(side) {
    const previous=this.bubbles.get(side);
    if(!previous)return;
    clearTimeout(previous.timer);
    previous.bubble.remove();
    if(previous.rig)delete previous.rig.dataset.quickReaction;
    this.bubbles.delete(side);
  }

  clear() {
    this.close();
    for(const side of this.bubbles.keys())this.remove(side);
  }

  reset() {
    this.clear();
    this.gate.reset();
  }
}
