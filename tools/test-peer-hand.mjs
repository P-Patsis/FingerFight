import {ALL, FAN, makeHand} from '../tests/helpers.js';
import {statesFromCount} from '../js/avatars.js';
import {countHands} from '../js/gestures.js';

const gestures={
  rock:[makeHand()],
  paper:[makeHand(ALL,FAN)],
  scissors:[makeHand({index:true,middle:true},{index:-13,middle:12})],
};

export function testHandObservation(input, at, capturedMono, streamGeneration){
  let hands=[];
  if(typeof input==='number'){
    const states=statesFromCount(input);
    hands=states.map((state,i)=>makeHand(state).map(point=>({
      x:point.x+(states.length===2?(i===0?-.22:.22):0),y:point.y,
    })));
  }else if(input!=null)hands=gestures[input]??[];
  return {has:hands.length>0,count:countHands(hands,4/3),gesture:null,hands,
    at,capturedAt:at,capturedMono,previewRendered:true,streamGeneration};
}
