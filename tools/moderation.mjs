// Operator secret stays in the environment. Never pass it on the command line.
const base=process.env.FF_MODERATION_URL;
const token=process.env.FF_MODERATION_TOKEN;
const [action='list',target,hours]=process.argv.slice(2);
if(!base||!/^https:\/\//.test(base)||!/^[A-Za-z0-9_-]{43}$/.test(token||'')||
  !['list','suspend','ban','reverse'].includes(action)||(action!=='list'&&!target)){
  throw new Error('Set FF_MODERATION_URL and FF_MODERATION_TOKEN. Use list, suspend ACCOUNT HOURS, ban ACCOUNT or reverse ACCOUNT.');
}
const request=await fetch(new URL('/operator/moderation',base),{
  method:action==='list'?'GET':'POST',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  ...(action==='list'?{}:{body:JSON.stringify({action,target,...(hours?{hours:Number(hours)}:{})})}),
  redirect:'error',signal:AbortSignal.timeout(15000)
});
if(!request.ok)throw new Error('Moderation request failed (HTTP '+request.status+')');
console.log(JSON.stringify(await request.json(),null,2));
