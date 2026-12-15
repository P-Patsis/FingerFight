import {configureStagingClient} from './staging-target.mjs';
import { disableDevelopmentTools } from './release-web.mjs';
// Assemble only the public game shell, never the backend or repository files.
import { execFileSync } from 'node:child_process';
import { mkdir, copyFile, readFile, writeFile, cp, rm, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { shellFiles } from './stamp.mjs';
import {ANNOUNCER_ASSETS} from '../js/audio.js';
const out = new URL('../dist/android-web/', import.meta.url);
await rm(out, { recursive: true, force: true });
for (const file of new Set([...shellFiles(),...ANNOUNCER_ASSETS])) {
  if (file.includes('..') || file.startsWith('/')) throw new Error('Unsafe shell path');
  const target = new URL(file, out);
  await mkdir(new URL('.', target), { recursive: true });
  await copyFile(new URL('../' + file, import.meta.url), target);
}
await cp(new URL('../assets/audio/', import.meta.url),new URL('assets/audio/',out),{recursive:true,filter:path=>!path.split('/').includes('announcer')});
await mkdir(new URL('vendor/vision/', out), { recursive: true });
await copyFile(new URL('../node_modules/@mediapipe/tasks-vision/vision_bundle.mjs', import.meta.url), new URL('vendor/vision/vision_bundle.mjs', out));
await cp(new URL('../node_modules/@mediapipe/tasks-vision/wasm/', import.meta.url), new URL('vendor/vision/wasm/', out), { recursive: true });
const model = new URL('../.android-tools/hand_landmarker.task', import.meta.url);
const modelBytes = await readFile(model);
if (createHash('sha256').update(modelBytes).digest('hex') !== 'fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1') throw new Error('Hand model checksum mismatch');
await copyFile(model, new URL('vendor/vision/hand_landmarker.task', out));
const hands = new URL('js/hands.js', out);
await writeFile(hands, (await readFile(hands, 'utf8'))
  .replace("'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'", "new URL('../vendor/vision', import.meta.url).href")
  .replace("'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'", "new URL('../vendor/vision/hand_landmarker.task', import.meta.url).href"));
// Developer controls are available in the prototype, disabled in Play bundles.
const staging=process.env.FF_ANDROID_STAGING==='1';
if(staging){
  await configureStagingClient(out);
  await cp(new URL('../assets/tracking-preview/',import.meta.url),new URL('tracking-preview/',out),{recursive:true});
  const commit=execFileSync('git',['rev-parse','--short','HEAD'],{encoding:'utf8'}).trim();
  await writeFile(new URL('tracking-preview/build.json',out),JSON.stringify({commit,platform:'android'}));
}
const release=staging||process.env.FF_ANDROID_RELEASE==='1';
if (release) await disableDevelopmentTools(out);
else await writeFile(new URL('js/dev-tools.js',out),
  'export const DEVELOPMENT_TOOLS = true;\nexport const PLAYTEST_UNLOCKS = true;\n');
const main = new URL('js/main.js', out);
await writeFile(main, (await readFile(main, 'utf8')).replace("if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator", "if (false && typeof navigator !== 'undefined' && 'serviceWorker' in navigator"));
console.log('Android web shell assembled; local hand model; no service worker.');

await copyFile(new URL('../node_modules/@capacitor/core/dist/capacitor.js', import.meta.url), new URL('vendor/capacitor.js', out));
let pushConfigured=false;if(!staging)try{await access(new URL('../android/app/google-services.json',import.meta.url));pushConfigured=true;}catch{}
await writeFile(new URL('js/android-runtime.js',out),'window.FF_ANDROID_PUSH_CONFIGURED = '+pushConfigured+';\n'+await readFile(new URL('android-runtime.js',import.meta.url),'utf8'));
const index = new URL('index.html', out);
await writeFile(index, (await readFile(index, 'utf8')).replace('</body>', '<script src="vendor/capacitor.js"></script><script type="module" src="js/android-runtime.js"></script></body>'));

// Capacitor SystemBars supplies CSS custom properties for Android edge-to-edge.
const css = new URL('css/style.css', out);
await writeFile(css, (await readFile(css, 'utf8')).replace(/env\(safe-area-inset-(top|right|bottom|left)(?:,\s*0px)?\)/g, 'var(--safe-area-inset-$1, 0px)'));
