import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const vendor=readFileSync(new URL('../vendor/peerjs.min.js',import.meta.url),'utf8');
const window={};
assert.ok(vendor.includes('eZ.DEFAULT_KEY='));
vm.runInNewContext(vendor.replace('eZ.DEFAULT_KEY=','window.boundary={handler:eX.prototype,pack:json=>o(JSON.parse(json))};eZ.DEFAULT_KEY='),{
  window,ArrayBuffer,Uint8Array,Blob,TextEncoder,TextDecoder,console
});

test('the vendor handler bounds data before decode and closes on truncated data',async()=>{
  const {handler,pack}=window.boundary;
  const valid=await pack(JSON.stringify({t:'ping'}));
  function channel(){
    let callback,closed=false,delivered=null;
    const state={
      open:true,
      _handleDataMessage:handler._handleDataMessage,
      emit(name,value){assert.equal(name,'data');delivered=value.t;},
      close(){closed=true;this.open=false;}
    };
    handler._initializeDataChannel.call(state,{addEventListener(name,fn){assert.equal(name,'message');callback=fn;}});
    return data=>{callback({data});return{closed,delivered};};
  }
  assert.deepEqual(channel()(valid),{closed:false,delivered:'ping'});
  assert.deepEqual(channel()(new ArrayBuffer(256001)),{closed:true,delivered:null});
  assert.deepEqual(channel()(valid.slice(0,-1)),{closed:true,delivered:null});
  assert.deepEqual(channel()('unexpected text'),{closed:true,delivered:null});
});
