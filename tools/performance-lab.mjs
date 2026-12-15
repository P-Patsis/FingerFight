import {readFile,writeFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {cfRequest} from './cf-api.mjs';
const target=JSON.parse(await readFile(new URL('../backend/deploy-target.json',import.meta.url)));
const root='/accounts/'+target.account_id+'/d1/database';
const {result}=await cfRequest(root+'?per_page=100');
const db=result.find(item=>item.name==='fingerfight-stage');
if(!db||db.uuid===target.database_id)throw Error('Staging database not found');
const query=async(sql,params=[])=>{
  const {result}=await cfRequest(root+'/'+db.uuid+'/query',{method:'POST',body:{sql,params}});
  if(!result[0]?.success)throw Error('Staging query failed');
  return result[0].results;
};
const command=process.argv[2];
const option=name=>process.argv.slice(3).find(arg=>arg.startsWith('--'+name+'='))?.split('=').slice(1).join('=');
const now=Math.floor(Date.now()/1000);
if(command==='usage'){
  console.log(JSON.stringify({databaseBytes:db.file_size??null,created:db.created_at??null},null,2));
}else if(command==='authorize'){
  const file=option('file');
  if(!file)throw Error('Provide --file=PATH for the single-report access code');
  const token=randomBytes(24).toString('hex'),hash=createHash('sha256').update(token).digest('hex');
  await query('DELETE FROM performance_lab_grants WHERE expires<=?',[now]);
  await query('INSERT INTO performance_lab_grants VALUES(?,?)',[hash,now+48*3600]);
  await writeFile(file,token+'\n',{mode:0o600,flag:'wx'});
  console.log('48-hour upload code saved to '+file);
}else if(command==='delete'){
  await query('DELETE FROM performance_lab_reports WHERE id=?',[option('session')]);
}else if(['list','latest','report'].includes(command)){
  await query('DELETE FROM performance_lab_reports WHERE received<?',[now-30*86400]);
  const platform=option('platform'),id=option('session');
  if(command==='report'&&!id)throw Error('Provide --session=ID');
  const rows=await query(`SELECT id,received,platform,${command==='list'?'NULL':'report'} AS report
    FROM performance_lab_reports WHERE (? IS NULL OR platform=?) AND (? IS NULL OR id=?)
    ORDER BY received DESC LIMIT ${command==='list'?100:1}`,[platform??null,platform??null,id??null,id??null]);
  console.log(JSON.stringify(rows.map(row=>({...row,report:row.report?JSON.parse(row.report):undefined})),null,2));
}else throw Error('Use usage, authorize, list, latest, report or delete');
