import { ARENA_AUDIO } from '../js/arena-catalog.js';
// Inspect the built APK with standard zip tools; run after assembleDebug.
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const apk = process.argv[2] || 'artifacts/FingerFight-debug.apk';
const entries = execFileSync('unzip', ['-Z1', apk], { encoding: 'utf8', maxBuffer: 4_000_000 }).split('\n');
for (const path of ['assets/public/index.html', 'assets/public/THIRD_PARTY_NOTICES.txt', 'assets/public/js/android-runtime.js', 'assets/public/vendor/vision/hand_landmarker.task', 'assets/public/vendor/vision/wasm/vision_wasm_internal.wasm', 'classes.dex', 'AndroidManifest.xml']) assert.ok(entries.includes(path), `Missing APK file: ${path}`);
for(const file of ARENA_AUDIO)assert.ok(entries.includes('assets/public/assets/audio/'+file+'.ogg'),'Missing APK music: '+file);
assert.ok(!entries.some(path => /(?:^|\/)(?:backend|node_modules|\.git|\.android-tools)\//.test(path)), 'Unexpected private files');
const main = execFileSync('unzip', ['-p', apk, 'assets/public/js/main.js'], { encoding: 'utf8' });
assert.match(main, /if \(false && typeof navigator/);
const config = execFileSync('unzip', ['-p', apk, 'assets/public/js/service-config.js'], { encoding: 'utf8' });
if (/STAGING = true/.test(config)) {
  assert.match(config,/fingerfight-stage\.fingerfight-ppatsis\.workers\.dev/);
  assert.ok(!entries.includes('assets/public/js/debug.js'), 'Staging must exclude the camera debug module');
  assert.ok(!main.includes('SimCam'), 'Staging must exclude the simulator');
  assert.match(main,/function traceSelectedTransport/);
}
const hands = execFileSync('unzip', ['-p', apk, 'assets/public/js/hands.js'], { encoding: 'utf8' });
assert.match(hands, /new URL\('\.\.\/vendor\/vision'/);
const launcherCatalog = readFileSync(new URL('../android/app/src/main/java/io/github/ppatsis/fingerfight/LauncherIconCatalog.java', import.meta.url), 'utf8');
const launcherNames = [...launcherCatalog.matchAll(/"([a-z]+_[0-5])"/g)].map(m => m[1]);
assert.equal(launcherNames.length, 48, 'Launcher variant catalog');
for (const name of launcherNames) for (const file of ['res/drawable/puppet_' + name + '.xml', 'res/mipmap-anydpi-v21/launcher_' + name + '.xml', 'res/mipmap-anydpi-v26/launcher_' + name + '.xml']) assert.ok(entries.includes(file), 'Missing launcher resource: ' + file);
for (const name of ['startup_mark']) assert.ok(entries.includes('res/drawable/'+name+'.xml'), 'Missing startup artwork: '+name);
console.log('APK contents verified.');
