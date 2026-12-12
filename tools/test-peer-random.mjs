// Reproducible engineering inputs. Production room keys remain cryptographic.
import {createHash} from 'node:crypto';

export function testRandom(seed, identity) {
  let state=createHash('sha256').update(JSON.stringify([seed,identity])).digest().readUInt32LE(0);
  return (min,max)=>{
    state=(state+0x6D2B79F5)>>>0;
    let n=Math.imul(state^(state>>>15), state|1);
    n^=n+Math.imul(n^(n>>>7),n|61);
    return min+Math.floor(((n^(n>>>14))>>>0)/0x100000000*(max-min));
  };
}
