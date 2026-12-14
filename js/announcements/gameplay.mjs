import {map, duration} from './registry.mjs';

// Fixed for both peers. The longest spoken Round and Fight phrases have
// trailing silence in their packaged WAVs. The audible phrases fit these slots.
export const ROUND_TITLE_MS = 1750;
export const ROUND_ROLE_MS = 1100;
export const FIGHT_TITLE_MS = 1350;
export const LIGHTNING_TITLE_MS = 2000;
export const FINAL_STRIKE_INTRO_MS = 1630;
export const KNOCKOUT_TITLE_MS = 1630;
export const OUTCOME_TITLE_MS = 2280;
export const rpsCalls = ['rock','paper','scissors','shoot'];

export function roundAnnouncementPlan(round, role, compact=false,spaced=false){
  const later=compact&&round>1;
  const calls = [{id:round<=6?'round'+round:'round1',ms:spaced?(later?(round<=6?1500:1000):1800):later?(round<=6?1650:950):ROUND_TITLE_MS,
    gap:spaced?(later?160:300):0,
    ...(round>6?{label:'ROUND '+round,lines:['ROUND',String(round)],silent:true}:{})}];
  if(role&&!later)calls.push({id:role,ms:compact?1200:ROUND_ROLE_MS,gap:spaced?300:0});
  calls.push({id:'fight',ms:spaced?(later?1100:1300):later?1250:FIGHT_TITLE_MS,gap:spaced?(later?150:300):0});
  return calls;
}

export function announcementTiming(id, ms){
  const [entrance,,exit] = duration(map[id]);
  const factor = Math.min(1, ms*.48/(entrance+exit));
  return [entrance*factor,ms-(entrance+exit)*factor,exit*factor];
}

export function guessAnnouncement(id){
  const move=/^guess-([ad])0?(\d+)-v1$/.exec(id);
  return move?move[1]+Number(move[2]):null;
}

export function signatureAnnouncement(id, label){
  const known={
    'signature-meteor-polish-v1':'meteor',
    'signature-mummy-polish-v1':'mummy',
    'signature-phantom-quickdraw-v4':'phantom',
  };
  return known[id] || ({'Meteor Crush':'meteor','Mummy Wrap':'mummy','Phantom Slice':'phantom'})[label]
    || (id?.startsWith('rps-paper-')?'mummy':id?.startsWith('rps-scissors-')?'phantom':'meteor');
}
