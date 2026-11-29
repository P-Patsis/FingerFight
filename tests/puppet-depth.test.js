import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {nearerRegion,depthGroups} from '../js/puppet-depth.js';
import {renderLandmarks,smoothRenderHand,nailNormals} from '../js/hand-pose.js';
import {CHAIN,SEGMENTS,parseSkin,projectNail,rigPlan} from '../js/puppet.js';
import {ALL,makeHand} from './helpers.js';

test('crossing surfaces occlude opposite halves of the same overlap',()=>{
  const area=[[0,0],[100,0],[100,100],[0,100]];
  const finger={x:0,y:1,c:-50},palm={x:0,y:0,c:0};
  const palmInFront=nearerRegion(finger,palm,area);
  const fingerInFront=nearerRegion(palm,finger,area);
  assert.ok(palmInFront.every(([,y])=>y>=50));
  assert.ok(fingerInFront.every(([,y])=>y<=50));
  assert.equal(palmInFront.filter(([,y])=>y===50).length,2);
  assert.equal(fingerInFront.filter(([,y])=>y===50).length,2);
});

test('a finger and its cosmetics share one occlusion mask against the palm and other fingers',()=>{
  const point=makeHand(ALL).map(p=>({x:p.x*100,y:p.y*100,z:0}));
  point[6]={x:44,y:77,z:14}; point[7]={x:44,y:28,z:-14};
  point[14]={x:35,y:52,z:0}; point[15]={x:67,y:52,z:0};
  const matrix=[1,0,0,1,42,68];
  const steps=['palm','index_mid','index_mid@ring','ring_mid'].map(part=>({part,m:matrix,shapes:[]}));
  const skin={parts:{index_mid:{length:25},ring_mid:{length:25}}};
  const groups=depthGroups(steps,point,skin,SEGMENTS);
  const index=groups.find(group=>group.name==='index_mid');
  assert.deepEqual(index.steps.map(step=>step.part),['index_mid','index_mid@ring']);
  assert.ok(index.masks.some(mask=>mask.silhouette[0].part==='palm'));
  assert.ok(index.masks.some(mask=>mask.silhouette[0].part==='ring_mid'));
  assert.ok(groups.find(group=>group.name==='ring_mid').masks.some(mask=>mask.silhouette[0].part==='index_mid'));
});

test('render depth uses registered world data and rejects reflected or extreme world estimates',()=>{
  const image=makeHand(ALL).map(p=>({x:p.x*100,y:p.y*100,z:0}));
  const world=image.map(p=>({x:p.x/1000,y:p.y/1000,z:0}));
  world[8].z=-.02;
  const registered=renderLandmarks(image,world);
  assert.equal(registered[8].x,image[8].x);
  assert.ok(registered[8].z<0);
  assert.equal(image[8].z,0,'tracking used for counts keeps the original depth');
  assert.equal(renderLandmarks(image,world.map(p=>({...p,x:-p.x,y:-p.y}))),image);
  world[8].z=20;
  assert.equal(renderLandmarks(image,world),image);
});

test('distal normals and nail width respond independently to curl and camera angle',()=>{
  const hand=makeHand(ALL).map(p=>({...p,z:0}));
  hand[7]={...hand[6],z:.12};
  hand[8]={x:hand[6].x,y:hand[6].y+.10,z:.12};
  const normals=nailNormals(hand,'Right',CHAIN);
  assert.ok(normals[1].z>0);
  assert.ok(normals[2].z<-.9);
  const base=[1,0,0,1,0,0],a={x:0,y:0,z:0},b={x:0,y:-100,z:0};
  const flat=projectNail(base,a,b,{x:0,y:0,z:-1});
  const angled=projectNail(base,a,b,{x:Math.sqrt(.96),y:0,z:-.2});
  assert.ok(angled.m[0]<flat.m[0]*.3);
  assert.ok(angled.opacity>0&&angled.opacity<flat.opacity);
  assert.equal(projectNail(base,a,b,{x:0,y:0,z:1}).opacity,0);
});

test('depth-guided edge projection keeps palm thickness and smooths render geometry only',()=>{
  const hand=makeHand(ALL).map(p=>({x:65,y:p.y*100,z:(p.x-.5)*100}));
  const moved=hand.map(p=>({...p,x:p.x+5,z:p.z+4}));
  const smoothed=smoothRenderHand(hand,moved,.016,35);
  assert.ok(smoothed[0].x>65&&smoothed[0].x<70);
  assert.equal(hand[0].x,65);
  const skin=parseSkin(JSON.parse(readFileSync(new URL('../assets/skins/cartoon.json',import.meta.url))));
  const palm=rigPlan(hand,skin,[],undefined).find(step=>step.part==='palm');
  assert.ok(Math.abs(palm.m[0]*palm.m[3]-palm.m[1]*palm.m[2])>.01);
});

test('the cartoon’s built-in nails use the same projected surface as equipped polish',()=>{
  const hand=makeHand(ALL).map(p=>({x:p.x*100,y:p.y*100,z:0}));
  const skin=parseSkin(JSON.parse(readFileSync(new URL('../assets/skins/cartoon.json',import.meta.url))));
  const normals=nailNormals(hand,'Right',CHAIN);
  normals[1]={x:Math.sqrt(.96),y:0,z:-.2};
  const plan=rigPlan(hand,skin,[],true,null,[true,true,true,true,true],normals);
  const body=plan.find(step=>step.part==='index_tip');
  const nail=plan.find(step=>step.part==='index_tip+nail');
  assert.ok(body.shapes.every(shape=>shape.side!=='back'));
  assert.ok(nail.shapes.every(shape=>shape.side==='back'));
  assert.ok(nail.opacity>0&&nail.opacity<1);
  assert.ok(Math.hypot(nail.m[0],nail.m[1])<Math.hypot(body.m[0],body.m[1])*.3);
});

test('the embedded thumb root is masked by the palm while distal thumb keeps its own depth',()=>{
  const hand=makeHand(ALL).map(p=>({x:p.x*100,y:p.y*100,z:0}));
  hand[1]={x:46,y:83,z:-10};hand[2]={x:38,y:75,z:-12};
  hand[3]={x:53,y:68,z:-16};hand[4]={x:63,y:66,z:-18};
  const skin={parts:{thumb_base:{length:25},thumb_mid:{length:20},thumb_tip:{length:16}}};
  const steps=[
    {part:'palm',m:[1,0,0,1,0,0],shapes:[]},
    ...['base','mid','tip'].map(part=>({part:'thumb_'+part,m:[1,0,0,1,48,73],shapes:[]})),
  ];
  const groups=depthGroups(steps,hand,skin,SEGMENTS);
  const byName=name=>groups.find(group=>group.name===name);
  const palm=byName('palm'),root=byName('thumb_base'),tip=byName('thumb_tip');
  assert.ok(palm.before.has(root));
  assert.ok(root.masks.some(mask=>mask.occluder===palm));
  assert.ok(tip.before.has(palm),'a near fingertip can cross in front of the palm');
  hand[3].z=16;hand[4].z=18;
  const far=depthGroups(steps,hand,skin,SEGMENTS).find(group=>group.name==='thumb_tip');
  assert.ok(far.masks.some(mask=>mask.occluder.name==='palm'));
});
