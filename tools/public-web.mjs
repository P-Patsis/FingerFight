import {configureStagingClient} from './staging-target.mjs';
import {ARENA_AUDIO,PLAYABLE_ARENAS} from '../js/arena-catalog.js';
import { disableDevelopmentTools } from './release-web.mjs';
// Local staging export. Hosting and deployment are separate operator actions.
import {cp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {shellFiles,versionFor} from './stamp.mjs';
import {ANNOUNCER_ASSETS} from '../js/audio.js';

const root=new URL('../',import.meta.url);
const staging=process.argv.includes('--staging');
const output=new URL(staging?'dist/staging-web/':'dist/public-web/',root);
await rm(output,{recursive:true,force:true});
for(const path of new Set([...shellFiles(),...ANNOUNCER_ASSETS,'sw.js','assets/audio/lightning.ogg',...PLAYABLE_ARENAS.map(index=>'assets/audio/'+ARENA_AUDIO[index]+'.ogg')])){
  const destination=new URL(path,output);
  await mkdir(new URL('.',destination),{recursive:true});
  await cp(new URL(path,root),destination,{recursive:true});
}
await disableDevelopmentTools(output);
if(staging){
  await configureStagingClient(output);
  await cp(new URL('assets/announcer-preview/',root),new URL('announcer-preview/',output),{recursive:true});
}
const sw=await readFile(new URL('sw.js',output),'utf8');
await writeFile(new URL('sw.js',output),sw.replace(/const VERSION = '[^']*';/,
  "const VERSION = '"+versionFor(output)+"';"));
console.log('Built '+output.pathname+' with developer entry points disabled.');
