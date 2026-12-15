// Provision/deploy only the named staging resources in the existing Free account.
import {createHash} from 'node:crypto';
import {readdir,readFile} from 'node:fs/promises';
import {relative,join} from "node:path";
import {cfRequest} from './cf-api.mjs';
import {stagingName,stagingOrigin} from './staging-target.mjs';

const root=new URL('../',import.meta.url);
const production=JSON.parse(await readFile(new URL('backend/deploy-target.json',root)));
const account='/accounts/'+production.account_id;
const script=account+'/workers/scripts/'+stagingName;
const databaseName='fingerfight-stage';
const assetRoot=new URL('dist/staging-web/',root);
const assetFiles=await readdir(assetRoot,{recursive:true,withFileTypes:true});
const manifest={},files=new Map();
const mime={html:'text/html; charset=utf-8',js:'text/javascript; charset=utf-8',mjs:'text/javascript; charset=utf-8',webmanifest:'application/manifest+json',json:'application/json',css:'text/css; charset=utf-8',webp:'image/webp',png:'image/png',svg:'image/svg+xml',ogg:'audio/ogg',wav:'audio/wav',txt:'text/plain; charset=utf-8'};
for(const entry of assetFiles.filter(file=>file.isFile())){
  const path="/"+relative(assetRoot.pathname,join(entry.parentPath,entry.name));
  const type=mime[path.split('.').at(-1)];
  if(!type||!/^\/(?:announcer-preview\/|animation-preview\/|tracking-preview\/|assets\/|icons\/|js\/|vendor\/|css\/|index\.html$|account\.html$|sw\.js$|manifest\.webmanifest$|THIRD_PARTY_NOTICES\.txt$)/.test(path))throw Error('Unexpected asset: '+path);
  const bytes=await readFile(new URL('.'+path,assetRoot));
  const hash=createHash('sha256').update(bytes).update(path.slice(path.lastIndexOf('.'))).digest('hex').slice(0,32);
  manifest[path]={hash,size:bytes.length};
  files.set(hash,{bytes,type});
}
const config=await readFile(new URL('js/service-config.js',assetRoot),'utf8');
if(!config.includes(stagingOrigin)||!config.includes('STAGING = true'))throw Error('Run node tools/public-web.mjs --staging first');

const dbPath=account+'/d1/database';
let databases=(await cfRequest(dbPath+'?per_page=100')).result;
let db=databases.find(item=>item.name===databaseName);
if(!db){
  if(databases.length>=10)throw Error('No verified Free database slot');
  db=(await cfRequest(dbPath,{method:'POST',body:{name:databaseName}})).result;
}
if(db.name!==databaseName||!db.uuid||db.uuid===production.database_id)throw Error('Staging database mismatch');
const sql=await readFile(new URL('backend/schema.sql',root),'utf8');
const migration=await cfRequest(dbPath+'/'+db.uuid+'/query',{method:'POST',body:{sql:sql.replace(/^PRAGMA foreign_keys = ON;\s*/,'')}});
if(migration.result.some(statement=>!statement.success))throw Error('Staging schema failed');
const labSql=await readFile(new URL('backend/performance-lab.sql',root),'utf8');
const labMigration=await cfRequest(dbPath+'/'+db.uuid+'/query',{method:'POST',body:{sql:labSql}});
if(labMigration.result.some(statement=>!statement.success))throw Error('Performance Lab schema failed');
console.log('Applied additive schema to '+databaseName);

const session=(await cfRequest(script+'/assets-upload-session',{method:'POST',body:{manifest}})).result;
let completion=session.jwt;
for(const bucket of session.buckets||[]){
  const form=new FormData();
  for(const hash of bucket){
    const {bytes,type}=files.get(hash);
    form.append(hash,new Blob([bytes.toString('base64')],{type}),hash);
  }
  const response=await fetch('https://api.cloudflare.com/client/v4'+account+'/workers/assets/upload?base64=true',{
    method:'POST',headers:{Authorization:'Bearer '+session.jwt},body:form,signal:AbortSignal.timeout(90000),
  });
  const data=await response.json();
  if(!response.ok||!data.success)throw Error('Staging asset upload HTTP '+response.status+' codes '+data.errors?.map(error=>error.code));
  if(data.result?.jwt)completion=data.result.jwt;
}
const vars={
 STAGING:'true',ALLOWED_ORIGINS:stagingOrigin+',https://localhost',APP_ORIGIN:stagingOrigin,RP_ID:new URL(stagingOrigin).hostname,
 PHOTO_SHARING_ENABLED:process.argv.includes('--adult-photo-test')?'true':'false',LIVE_AUTHORITY_ENABLED:'false',TURN_RELAY_ENABLED:'false',DISABLE_RANDOM_MATCHMAKING:'true',
 TURN_MAX_CREDENTIALS:'160000',TURN_MAX_ACTIVE_CREDENTIALS:'20',TURN_BUDGET_BYTES:'700000000000',
};
const metadata={main_module:'worker.mjs',compatibility_date:'2026-11-06',compatibility_flags:['nodejs_compat'],
 assets:{jwt:completion,config:{html_handling:'auto-trailing-slash',not_found_handling:'none'}},
 bindings:[{name:'DB',type:'d1',id:db.uuid},...Object.entries(vars).map(([name,text])=>({name,text,type:'plain_text'}))]};
const payload=new FormData();
payload.append('metadata',new Blob([JSON.stringify(metadata)],{type:'application/json'}));
payload.append('worker.mjs',new Blob([await readFile(new URL('backend/dist/worker.mjs',root))],{type:'application/javascript+module'}),'worker.mjs');
await cfRequest(script,{method:'PUT',body:payload});
await cfRequest(script+'/subdomain',{method:'POST',body:{enabled:true,previews_enabled:false}});
console.log('Staging deployed at '+stagingOrigin);
