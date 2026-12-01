import {QueueError} from './matchmaking.mjs';
const q=(db,sql,...values)=>db.prepare(sql).bind(...values);
const now=()=>Math.floor(Date.now()/1000);
const need=(value,status,message)=>{if(!value)throw new QueueError(status,message);};
const uuid=value=>typeof value==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value);
const reasons=['cheating','abuse','image','harassment','disruption','other'];
const fields=(value,keys)=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).every(key=>keys.includes(key));
export async function assertOnlineAccount(db,id){
  const record=await q(db,'SELECT 1 FROM account_restrictions WHERE user_id=? AND (expires IS NULL OR expires>?)',id,now()).first();
  need(!record,403,'Online access is restricted for this account. You can still play against the CPU.');
}
export async function reportMatch(db,actor,data,rate){
  need(fields(data,['match','reason'])&&uuid(data.match)&&reasons.includes(data.reason),400,'Choose a match and report reason');
  const match=await q(db,`SELECT host,guest FROM matches WHERE id=? AND (host=? OR guest=?)
    AND state IN ('active','done') AND created>?`,data.match,actor,actor,now()-7*86400).first();
  need(match,404,'Match not found');
  await rate(db,'reports:'+actor,10,86400);
  const target=actor===match.host?match.guest:match.host;
  const result=await q(db,`INSERT OR IGNORE INTO match_reports(id,match_id,actor,target,reason,created)
    VALUES(?,?,?,?,?,?)`,crypto.randomUUID(),data.match,actor,target,data.reason,now()).run();
  return {status:result.meta.changes?'received':'already-received'};
}
export async function operatorModeration(db,method,data){
  if(method==='GET'){
    return {reports:(await q(db,'SELECT id,match_id,actor,target,reason,created FROM match_reports ORDER BY created DESC LIMIT 50').all()).results};
  }
  need(method==='POST'&&fields(data,['target','action','hours'])&&uuid(data.target)&&
    ['suspend','ban','reverse'].includes(data.action),400,'Invalid moderation action');
  const {target,action,hours}=data;
  need(action==='suspend'?Number.isInteger(hours)&&hours>=1&&hours<=720:hours===undefined,400,'Invalid duration');
  need(await q(db,'SELECT 1 FROM users WHERE id=?',target).first(),404,'Account not found');
  const at=now();
  const mutation=action==='reverse'?q(db,'DELETE FROM account_restrictions WHERE user_id=?',target):
    q(db,`INSERT INTO account_restrictions(user_id,mode,expires,changed) VALUES(?,?,?,?)
      ON CONFLICT(user_id) DO UPDATE SET mode=excluded.mode,expires=excluded.expires,changed=excluded.changed`,
      target,action==='ban'?'banned':'suspended',action==='ban'?null:at+hours*3600,at);
  await db.batch([mutation,
    q(db,'INSERT INTO moderation_actions(id,target,action,created) VALUES(?,?,?,?)',crypto.randomUUID(),target,action,at)]);
  return {ok:true};
}
