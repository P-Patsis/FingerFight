import {writeLabProvenance} from './lab-provenance.mjs';
import {execFileSync} from 'node:child_process';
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
  await cp(new URL('assets/tracking-preview/',root),new URL('tracking-preview/',output),{recursive:true});
  await cp(new URL('assets/announcer-preview/',root),new URL('announcer-preview/',output),{recursive:true});
  const studio=new URL('animation-preview/',output);
  await mkdir(studio,{recursive:true});
  for(const name of ['index.html','studio.css','studio.js'])await cp(new URL('assets/animation-preview/'+name,root),new URL(name,studio));
  const app=await readFile(new URL('index.html',output),'utf8');
  const arena=app.replace('<head>','<head><base href="/">').replace('src="js/main.js"','src="animation-preview/arena.js"')
    .replace('</head>','<style>body.animation-studio-arena #game.screen{grid-template-rows:1fr;padding:0;overflow:hidden}body.animation-studio-arena #matchStage{grid-row:1;grid-column:1;align-self:stretch}body.animation-studio-arena :is(#top,#bottom,.match-toolbar,.match-hud,#timerWrap,.fighter-chat){display:none}body.animation-studio-arena #banner{z-index:12}</style></head>');
  const main=await readFile(new URL('js/main.js',output),'utf8');
  const isolated=main.replace(/from ['"]\.\/([^'"]+)['"]/g,"from '../js/$1'").replace('new Service(API_URL)',"new Service('')");
  await writeFile(new URL('arena.html',studio),arena);
  await writeFile(new URL('arena.js',studio),isolated+'\n'+await readFile(new URL('assets/animation-preview/adapter.js',root),'utf8'));
  const commit=execFileSync('git',['rev-parse','--short','HEAD'],{cwd:root,encoding:'utf8'}).trim();
  await writeFile(new URL('build.json',studio),JSON.stringify({version:app.match(/\d+\.\d+\.\d+(?:[a-z]|-prototype)/)?.[0]||'staging',commit}));

}
const sw=await readFile(new URL('sw.js',output),'utf8');
await writeFile(new URL('sw.js',output),sw.replace(/const VERSION = '[^']*';/,
  "const VERSION = '"+versionFor(output)+"';"));
if(staging)await writeLabProvenance(output,'web');
console.log('Built '+output.pathname+' with developer entry points disabled.');
