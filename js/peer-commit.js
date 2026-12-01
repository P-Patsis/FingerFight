// Seat and ticket are local authenticated-room context, not peer-provided values.
const text = new TextEncoder();
export const validCommitDigest = value => typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
const hex = bytes => Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
export const roundNonce = () => hex(crypto.getRandomValues(new Uint8Array(32)));
export const lockedValue = packet => packet.t==='reveal'?(packet.noHand?null:packet.count):packet.guess;
export async function peerCommitDigest(match,ticket,number,seat,role,value,nonce){
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',
    text.encode(JSON.stringify(['fingerfight-peer',1,match,ticket,number,seat,role,value,nonce])))));
}
