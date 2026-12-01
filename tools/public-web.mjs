// Local staging export. Hosting and deployment are separate operator actions.
import {cp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {shellFiles,versionFor} from './stamp.mjs';

const root=new URL('../',import.meta.url);
const output=new URL('dist/public-web/',root);
await rm(output,{recursive:true,force:true});
for(const path of new Set([...shellFiles(),'assets/audio/'])){
  const destination=new URL(path,output);
  await mkdir(new URL('.',destination),{recursive:true});
  await cp(new URL(path,root),destination,{recursive:true});
}
await writeFile(new URL('js/dev-tools.js',output),
  'export const DEVELOPMENT_TOOLS = false;\nexport const PLAYTEST_UNLOCKS = false;\n');
const sw=await readFile(new URL('sw.js',root),'utf8');
await writeFile(new URL('sw.js',output),sw.replace(/const VERSION = '[^']*';/,
  "const VERSION = '"+versionFor(output)+"';"));
console.log('Built dist/public-web with developer entry points disabled.');
