import {SAMPLE_RATE as RATE,SFX_LENGTHS as BASE,renderCue as baseRender} from './base-audio-generators.mjs';
import {POLISH_LENGTHS,renderPolish} from './polish-audio.mjs';
export const SAMPLE_RATE=RATE;
export const SFX_LENGTHS=Object.freeze({...BASE,...POLISH_LENGTHS});
export function renderCue(name,seed=0,rate=SAMPLE_RATE){return Object.hasOwn(POLISH_LENGTHS,name)?renderPolish(name,seed,rate):baseRender(name,seed,rate);}
