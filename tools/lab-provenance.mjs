import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readdir,readFile,writeFile} from 'node:fs/promises';
import {LAB_VERSION} from '../js/performance-report.js';

export async function writeLabProvenance(root,variant){
  const paths=(await readdir(root,{recursive:true,withFileTypes:true}))
    .filter(entry=>entry.isFile())
    .map(entry=>entry.parentPath.slice(root.pathname.length).replace(/^\//,'')+'/'+entry.name)
    .map(path=>path.replace(/^\//,'')).sort();
  const digest=createHash('sha256');
  for(const path of paths){
    if(path==='tracking-preview/build.json')continue;
    const content=await readFile(new URL(path,root));
    digest.update(path+'\0'+content.length+'\0').update(content);
  }
  const commit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
  await writeFile(new URL('tracking-preview/build.json',root),JSON.stringify({
    version:LAB_VERSION,commit,assetRevision:digest.digest('hex'),
    platform:variant==='web'?'browser':'android',variant,
    ...(process.env.FF_ANDROID_CAMERAX==='1'&&variant==='android-native'?{cameraX:true}:{}),
  }));
}
