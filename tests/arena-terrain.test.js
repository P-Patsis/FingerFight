import test from 'node:test';
import assert from 'node:assert/strict';
import {TERRAIN,sampleTerrain,groundedFall} from '../js/arena-terrain.js';

test('visual terrain and platform sampling use the same repeat period',()=>{
  for(const terrain of Object.values(TERRAIN)){
    for(let x=0;x<terrain.width;x+=3.5){
      assert.deepEqual(sampleTerrain(terrain,x),sampleTerrain(terrain,x+terrain.width*3));
    }
    assert.equal(sampleTerrain(terrain,0).height,sampleTerrain(terrain,terrain.width).height);
  }
});

test('fighters take off before a roof gap and follow steps, crates, snow and water',()=>{
  const roof=TERRAIN[2];
  assert.equal(sampleTerrain(roof,256).airborne,false);
  assert.equal(sampleTerrain(roof,267).airborne,true);
  assert.ok(sampleTerrain(roof,286).lift>0);
  assert.equal(TERRAIN[5].kind,'painted-train');
  assert.ok(sampleTerrain(TERRAIN[12],365).height>sampleTerrain(TERRAIN[12],12).height);
  assert.ok(sampleTerrain(TERRAIN[13],125).lift>25);
  for(const index of [3,6,10]){
    const terrain=TERRAIN[index];
    assert.ok(sampleTerrain(terrain,terrain.width/8).height>sampleTerrain(terrain,0).height);
  }
});

test('the body’s rotated silhouette stays on the sole plane',()=>{
  const box={x:10,y:20,width:100,height:143};
  assert.equal(groundedFall(box,0,163),'translate(0 0) rotate(0 60 91.5)');
  assert.equal(groundedFall(box,90,163),'translate(0 21.5) rotate(90 60 91.5)');
});
