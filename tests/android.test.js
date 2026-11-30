import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('Android lifecycle closes camera on background and Back preserves game confirmation', () => {
  const listeners = {}, events = [];
  let back = 0, exits = 0;
  const App = { addListener: (name, fn) => { listeners[name] = fn; }, exitApp: () => exits++ };
  const history = { state: { ff: 1 }, back: () => back++ };
  vm.runInNewContext(read('tools/android-runtime.js'), {
    window: { Capacitor: { registerPlugin: name => { assert.equal(name, 'App'); return App; } }, dispatchEvent: e => events.push(e.type) },
    history, Event: class { constructor(type) { this.type = type; } }
  });
  listeners.appStateChange({ isActive: false });
  listeners.appStateChange({ isActive: true });
  assert.deepEqual(events, ['ff-native-ready', 'ff-native-background', 'ff-native-foreground']);
  listeners.backButton(); assert.equal(back, 1); assert.equal(exits, 0);
  history.state = null; listeners.backButton(); assert.equal(exits, 1);
});
test('Android uses bundled secure origin and requests camera without microphone', () => {
  const config = JSON.parse(read('capacitor.config.json'));
  assert.equal(config.server.hostname, 'localhost');
  assert.equal(config.server.androidScheme, 'https');
  assert.equal(config.server.cleartext, false);
  assert.equal(config.server.url, undefined);
  const manifest = read('android/app/src/main/AndroidManifest.xml');
  assert.match(manifest, /android.permission.CAMERA/);
  assert.doesNotMatch(manifest, /RECORD_AUDIO/);
});
test('debug signing stays within FingerFight', () => {
  const gradle = read('android/app/build.gradle');
  assert.match(gradle, /storeFile file\("\.\.\/\.\.\/\.android-tools\/debug.keystore"\)/);
  assert.doesNotMatch(gradle, /\.\.\/\.\.\/\.\.\/\.android-tools/);
});
test('startup title stays with the centered hand on all Android versions, with no bottom branding',()=>{
 const styles=new Map();
 const overlay=path=>{for(const m of read(path).matchAll(/<style name="([^"]+)" parent="([^"]+)"\s*(?:\/>|>([\s\S]*?)<\/style>)/g))styles.set(m[1],{parent:m[2],items:Object.fromEntries([...(m[3]||'').matchAll(/<item name="([^"]+)">([^<]+)<\/item>/g)].map(x=>[x[1],x[2]]))});};
 const resolve=(name,seen=new Set())=>{if(!styles.has(name))return{};assert.ok(!seen.has(name),'theme parent cycle');seen.add(name);const s=styles.get(name);return{...resolve(s.parent,seen),...s.items};};
 overlay('android/app/src/main/res/values/styles.xml');let theme=resolve('AppTheme.NoActionBarLaunch');assert.equal(theme.windowSplashScreenAnimatedIcon,'@drawable/startup_mark');assert.equal(theme.postSplashScreenTheme,'@style/AppTheme.NoActionBar');
 overlay('android/app/src/main/res/values-v31/styles.xml');theme=resolve('AppTheme.NoActionBarLaunch');assert.equal(theme.windowSplashScreenAnimatedIcon,'@drawable/startup_roulette');assert.equal(theme['android:windowSplashScreenAnimatedIcon'],'@drawable/startup_roulette');assert.equal(theme['android:windowSplashScreenBrandingImage'],'@null');
 overlay('android/app/src/main/res/values-v33/styles.xml');theme=resolve('AppTheme.NoActionBarLaunch');assert.equal(theme['android:windowSplashScreenBehavior'],'icon_preferred');assert.equal(theme['android:windowSplashScreenBrandingImage'],'@null');
 for(const path of ['android/app/src/main/res/drawable/startup_mark.xml']){const art=read(path);assert.match(art,/Finger Fight startup artwork/);assert.match(art,/android:pathData=/);}
 assert.doesNotMatch(read('android/app/src/main/res/values/styles.xml'),/@drawable\/fingerfight/);
});

test('startup uses the native roulette and original puppet paths',()=>{
  const html=read('index.html');
  assert.doesNotMatch(html,/id="startupSplash"|js\/splash\.js/);
  const art=read('android/app/src/main/res/drawable-v31/startup_roulette.xml');
  assert.match(art,/<animated-vector/);
  const poses=['cartoon_5','robot_2','frog_4','goldhand_3','neon_1','paw_5','dragon_2','duck_4'];
  for(const [i,id] of poses.entries()){
    const puppet=read('android/app/src/main/res/drawable/puppet_'+id+'.xml');
    const path=puppet.match(/android:pathData="([^"]+)"/)[1];
    assert.ok(art.includes(path));
    assert.ok(art.includes('@animator/startup_pose_'+i));
    assert.match(read('android/app/src/main/res/animator/startup_pose_'+i+'.xml'),/android:duration="2240"/);
  }
  const activity=read('android/app/src/main/java/io/github/ppatsis/fingerfight/MainActivity.java');
  assert.match(activity,/SplashScreen.installSplashScreen/);
  assert.match(activity,/splash.setKeepOnScreenCondition/);
});

test('splash and title screen use the same gradient and letter outlines',()=>{
 const title=read('assets/title.svg');
 const art=read('android/app/src/main/res/drawable-v31/startup_roulette.xml');
 assert.match(read('index.html'),/src="assets\/title.svg" alt="Finger Fight"/);
 for(const color of ['#fde047','#f97316','#dc2626']){
  assert.ok(title.includes(color));
  assert.ok(art.includes(color));
 }
 for(const [,path] of title.matchAll(/ d="([^"]+)"/g))assert.ok(art.includes(path));
 assert.match(art,/name="splash_logo" android:animation="@animator\/startup_logo_motion"/);
 const last=read('android/app/src/main/res/animator/startup_pose_7.xml');
 assert.match(last,/android:fraction="1" android:value="1"/);
});
