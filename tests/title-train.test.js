import test from 'node:test';
import assert from 'node:assert/strict';
import {trainJump,trainRoofs} from '../js/title-train.js';

test('train jumps clear both painted gaps in either direction and land on the next roof',()=>{
  const track=trainRoofs({left:0,top:0,width:1240,height:413});
  assert.equal(track.y,253);
  for(const [a,b] of [[284,326],[916,956],[1524,1564],[2154,2196]]){
    // The second panel is mirrored, so the same jumps work in reverse.
    for(const direction of [1,-1]){
      const samples=Array.from({length:b-a+41},(_,i)=>direction>0?a-20+i:b+20-i);
      const poses=samples.map(x=>trainJump(track,x));
      assert.equal(poses[0].lift,0);
      assert.equal(poses.at(-1).lift,0);
      assert.ok(samples.every((x,i)=>x<a||x>b||poses[i].lift>10));
    }
  }
});

test('train contact moves with the panorama and CSS cover scaling',()=>{
  const frame={left:5,top:0,width:960,height:413};
  const before=trainRoofs(frame);
  const shifted=trainRoofs({...frame,left:frame.left-72,top:17});
  const gap=(before.spans[0][1]+before.spans[1][0])/2;
  assert.equal(before.y+17,shifted.y);
  assert.deepEqual(trainJump(before,gap),trainJump(shifted,gap-72));
});
