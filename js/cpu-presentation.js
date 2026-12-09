import { cleanFighterLook, FIGHTER_PRESETS } from './fighters.js';

const personalities = {
  Confident: {think:'Planning the next move',attack:'Right on target',hit:'Caught off guard',draw:'Evenly matched'},
  Calm: {think:'Considering the options',attack:'Well timed',hit:'Regrouping',draw:'Still even'},
  Competitive: {think:'Sizing up the round',attack:'That’s a point',hit:'On the back foot',draw:'Close round'},
  Playful: {think:'Thinking it over',attack:'Gotcha!',hit:'Nice move!',draw:'Snap!'},
  Frustrated: {think:'Looking for an opening',attack:'Finally!',hit:'Not again…',draw:'So close!'},
};

const cosmeticRandom = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2**32;
const pick = (values,random) => values[Math.floor(random()*values.length)];

export function chooseCpuPresentation(previous,random=cosmeticRandom){
  const preset=pick(Object.keys(FIGHTER_PRESETS).filter(id=>id!==previous),random);
  const personality=pick(Object.keys(personalities),random);
  return {preset,look:cleanFighterLook(FIGHTER_PRESETS[preset]),personality};
}

export function cpuReaction(personality,event){
  return personalities[personality]?.[event]??'';
}
