// Unified handoff registry. Original reviewed implementations stay in their own namespaces.
import {REGISTRY as RPS} from './rps/src/registry.mjs';
import {REGISTRY as P04} from './signature-final-strike/src/registry.mjs';
import {createCuePlayer as createRpsCuePlayer} from './rps/src/cue-player.mjs';
import {createCuePlayer as createP04CuePlayer} from './signature-final-strike/src/cue-player.mjs';
import {createGhostHandAdapter} from './signature-final-strike/src/mediapipe-ghost-adapter.mjs';
const entries=Object.entries({...RPS,...P04}).map(([id,e])=>{
 const family=Object.hasOwn(RPS,id)?'rps':e.group==='signature'?'signature':'final-strike';
 const namespace=family==='rps'?'rps':'signature-final-strike';
 const approval=e.status==='Approved'&&e.audioStatus==='Approved'?'approved':e.kind==='ghost'?'pending-live-camera':'conditional-final-piano-check';
 return [id,Object.freeze({...e,family,namespace,approval})];
});
export const REGISTRY=Object.freeze(Object.fromEntries(entries));
export const APPROVED_IDS=Object.freeze(entries.filter(([,e])=>e.approval==='approved').map(([id])=>id));
export function getAnimation(id){return REGISTRY[id]||null;}
export function startAnimation(id,context){const e=getAnimation(id);if(!e)throw new Error('Unknown animation '+id);return e.start(context);}
// Do not use the wrong generator for similarly named cues in the other namespace.
export function createAnimationCuePlayer(id,bridge){const e=getAnimation(id);if(!e)throw new Error('Unknown animation '+id);return e.family==='rps'?createRpsCuePlayer(bridge):createP04CuePlayer(bridge);}
export {createGhostHandAdapter};
