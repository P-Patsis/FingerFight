import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {arenaImage,arenaThumbnail,panoramaHTML} from '../js/arena-art.js';
import {PLAYABLE_ARENAS} from '../js/arena-catalog.js';
import {normalizeSettings} from '../js/logic.js';

test('each arena uses the same packaged artwork in thumbnails and both scene modes',()=>{
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const index of PLAYABLE_ARENAS){
    const src=arenaImage(index);
    assert.match(src,/\/assets\/arenas\/[\w-]+\.webp$/);
    assert.ok(sw.includes(src.slice(src.indexOf('assets/arenas/'))));
    assert.equal(readFileSync(new URL(src)).subarray(8,12).toString(),'WEBP');
    for(const [html,count] of [[arenaThumbnail(index),1],[panoramaHTML(index),1],[panoramaHTML(index,{scroll:true}),4]]){
      assert.deepEqual([...html.matchAll(/<img\b[^>]*src="([^"]+)"/g)].map(match=>match[1]),Array(count).fill(src));
    }
  }
});

test('Freefall leaves the picker and falls back to Space Station without shifting later IDs',()=>{
  assert.ok(!PLAYABLE_ARENAS.includes(11));
  assert.equal(arenaImage(11),arenaImage(4));
  assert.deepEqual([normalizeSettings({background:11,music:11}).background,normalizeSettings({background:11,music:11}).music],[4,4]);
  assert.equal(normalizeSettings({background:12}).background,12);
  assert.match(arenaImage(13),/factory\.webp$/);
});
