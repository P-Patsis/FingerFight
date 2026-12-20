import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('approved audio queues behind a speaking clip, expires stale cues and cancels at scene boundaries',async()=>{
  const voices=[],mix=[];
  const gain=()=>({
    gain:{value:1,cancelScheduledValues(){},setValueAtTime(v){this.value=v;},
      linearRampToValueAtTime(v){mix.push(v);}},
    connect(){return this;},disconnect(){},
  });
  class AudioContext {
    currentTime=1;
    state='running';
    destination={};
    createGain(){return gain();}
    decodeAudioData(bytes){assert.equal(Buffer.from(bytes).subarray(0,4).toString(),'RIFF');return Promise.resolve({duration:.4});}
    createBufferSource(){
      return {
        connect(){},disconnect(){},start(){voices.push(this);},
        stop(){this.stopped=true;},end(){this.onended?.();},
      };
    }
  }
  const oldFetch=globalThis.fetch;
  const oldWindow=globalThis.window;
  globalThis.window={AudioContext};
  globalThis.fetch=async(path,{signal}={})=>{
    assert.ok(signal);
    return new Response(await readFile(new URL(path,new URL('../',import.meta.url))));
  };
  const {announcer,sfx,audioDiagnostics}=await import('../js/audio.js');
  try{
    sfx.unlock();announcer.setStyle('dragon',false);
    assert.equal(await announcer.play('round-1'),true);
    const first=voices[0];
    const waiting=announcer.play('fight');
    const expired=announcer.play('round-2',{ttl:0});
    assert.equal(voices.length,1);
    first.end();
    assert.equal(await waiting,true);
    assert.equal(voices.length,2);

    let current=true;
    const previousRound=announcer.play('round-3',{current:()=>current});
    current=false;
    voices[1].end();
    // The active clip can hold the expired entry until the next queue drain.
    assert.equal(await expired,false);
    assert.equal(await previousRound,false);
    assert.equal(voices.length,2);

    assert.equal(await announcer.play('fight'),true);
    const beforeMute=voices.at(-1);
    const pending=announcer.play('knockout');
    sfx.setMuted(true,false);
    assert.equal(beforeMute.stopped,true);
    assert.equal(await pending,false);
    assert.equal(await announcer.play('fight'),false);
    assert.equal(voices.length,3);
    assert.ok(mix.includes(.26*.42));
    assert.equal(mix.at(-1),.26);
    const events=audioDiagnostics().filter(entry=>entry.channel==='announcer');
    assert.equal(events.filter(entry=>entry.event==='scheduled-on-bus').length,3);
    assert.ok(events.some(entry=>entry.event==='expired'));
  }finally{
    announcer.stop();
    globalThis.window=oldWindow;
    globalThis.fetch=oldFetch;
  }
});
