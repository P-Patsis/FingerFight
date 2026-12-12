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

// Only the host draws. A bag is shared by standalone RPS and expanded Lightning.
export function createCombatAttackPicker(random = Math.random) {
  const bags = new Map();
  return (gesture, family, previousId) => {
    const pool = pools.get(family + ':' + gesture);
    if (!pool?.length) return null;
    const key = family + ':' + gesture;
    let bag = bags.get(key);
    if (!bag?.length) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      bags.set(key, bag);
    }
    const next = bag.findLastIndex(entry => entry.id !== previousId);
    if (next >= 0) return bag.splice(next, 1)[0];
    // Keep the last undrawn entry available for a later round.
    if (pool.length > 1) return pool.find(entry => entry.id !== previousId);
    return bag.pop();
  };
}

export function combatAttackFamily(standalone, expandedLightning) {
  return standalone || expandedLightning ? 'rps' : 'signature';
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
