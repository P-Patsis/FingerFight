import {APPROVED_IDS, getAnimation, startAnimation, createAnimationCuePlayer} from './animations/registry.mjs';

const approved = new Set(APPROVED_IDS);
const entries = APPROVED_IDS.map(getAnimation);
const pools = new Map();
for (const entry of entries) {
  const key = entry.family === 'final-strike' ? entry.family : entry.family + ':' + entry.gesture;
  const pool = pools.get(key) ?? [];
  pool.push(entry);
  pools.set(key, pool);
}

export const COMBAT_ANIMATION_VERSION = 1;
export const PIANO_PREVIEW_ID = 'final-strike-f10-piano-drop-v5';
export const GHOST_PREVIEW_ID = 'final-strike-f14-ghost-hand-slap-v2';
export const REVEAL_MS = 1250;

export function approvedCombatAnimation(id, family) {
  if (!approved.has(id)) return null;
  const entry = getAnimation(id);
  return entry.family === family ? entry : null;
}

export function combatSeed(ticket, purpose = '') {
  let hash = 2166136261;
  for (const char of ticket + ':' + purpose) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  return hash >>> 0;
}

// Only the host draws from the winning gesture's pool.
export function chooseCombatAttack(gesture, standalone, previousId, random = Math.random) {
  if (!gesture) return null;
  const family = standalone ? 'rps' : 'signature';
  const pool = pools.get(family + ':' + gesture);
  if (!pool?.length) return null;
  const candidates = pool.length > 1 ? pool.filter(entry => entry.id !== previousId) : pool;
  return candidates[Math.floor(random() * candidates.length)];
}

export function chooseCombatFinisher(previousId, random = Math.random) {
  const pool = pools.get('final-strike').filter(entry => entry.id !== previousId);
  return pool[Math.floor(random() * pool.length)];
}

export function createCombatAudio(entry, bridge) {
  const player = createAnimationCuePlayer(entry.id, bridge);
  let prepared = false;
  const prepare = (cues, duration, seed) => {
    if (prepared || !bridge.isEnabled()) return;
    player.prepare(cues, duration, seed);
    prepared = true;
  };
  return {...player, prepare, schedule(cues,duration,offset,speed,seed) {
    prepare(cues,duration,seed);
    return player.schedule(cues,duration,offset,speed,seed);
  }};
}

export function playCombatAnimation(entry, context, bridge, audio = createCombatAudio(entry, bridge)) {
  const {stage, scene, onError, ...options} = context;
  // Earthquake's reviewed code looks for the demo scenery under its stage.
  // Supply the live scenery to that lookup without altering the locked renderer.
  const mount = entry.family === 'rps' && entry.kind === 'quake' && scene
    ? new Proxy(stage, {
      get(target, key) {
        if (key === 'querySelector') return selector => selector === '#scene' ? scene : target.querySelector(selector);
        const value = Reflect.get(target,key,target);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    })
    : stage;
  let controller;
  const request = callback => requestAnimationFrame(time => {
    try {
      callback(time);
    } catch (error) {
      controller?.cancel();
      onError?.(error);
    }
  });
  try {
    controller = startAnimation(entry.id, {...options, stage:mount, audio, request});
    return controller;
  } catch (error) {
    audio.stop();
    throw error;
  }
}
