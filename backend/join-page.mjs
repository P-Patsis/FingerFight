export const JOIN_PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Join a Finger Fight match</title>
<style>
body{margin:0;padding:2rem 1rem;background:#0b1020;color:#f8fafc;font:1rem/1.5 system-ui}
main{max-width:26rem;margin:auto}a{display:block;margin:1rem 0;padding:.75rem;border-radius:.6rem;background:#1e293b;color:#f8fafc;text-align:center}
[hidden]{display:none}#app{background:#fbbf24;color:#111;font-weight:bold}
</style>
<main>
<h1>Join a Finger Fight match</h1>
<p id="status" role="status">Checking invitation…</p>
<p id="friendCode" hidden>Friend code <strong id="code"></strong></p>
<a id="app" hidden>Open Finger Fight</a>
<a id="web" hidden>Play in your browser</a>
<p id="help" hidden>For the Android playtest app, ask the host for the latest APK. You can also play in your browser now.</p>
</main>
<script src="/join.js" defer></script>
</html>`;

export const JOIN_SCRIPT = `(()=>{
 const params=new URLSearchParams(location.hash.slice(1));
 const room=params.get('room'),friend=params.get('friend'),turn=params.get('turn');
 const status=document.getElementById('status');
 const friendLink=/^[A-Z0-9_-]{12}$/.test(friend||'');
 const turnLink=/^T[A-HJ-NP-Z2-9]{16}$/.test(turn||'');
 if(!turnLink&&!friendLink&&!/^[A-HJ-NP-Z2-9]{16}$/.test(room||'')){status.textContent='This invitation is missing a valid code.';return;}
 const query=turnLink?'turn='+turn:friendLink?'friend='+friend:'room='+room;
 if(friendLink){
  document.querySelector('h1').textContent='Add a friend in Finger Fight';
  document.getElementById('code').textContent=friend;
  document.getElementById('friendCode').hidden=false;
 }

 const app=document.getElementById('app'),web=document.getElementById('web');
 web.href='https://p-patsis.github.io/FingerFight/#'+query;
 if(friendLink)web.textContent='Open the web game';
 app.href='fingerfight://join?'+query;
 const android=/Android/i.test(navigator.userAgent);
 if(android&&/Chrome/i.test(navigator.userAgent)){
  const fallback=new URL(location.href);
  fallback.searchParams.set('app','unavailable');
  app.href='intent://join?'+query+'#Intent;scheme=fingerfight;S.browser_fallback_url='+encodeURIComponent(fallback.href)+';end';
 }
 app.hidden=!android;
 web.hidden=false;
 document.getElementById('help').hidden=!android;
 status.textContent=turnLink?'Play when you are ready. Each turn has a seven-day deadline.':friendLink?'Open the app to review the request, or enter the friend code in Friends on the web.':new URLSearchParams(location.search).has('app')?'The Android app could not be opened. Join in your browser below.':'The host needs to keep their room open while you join.';
})();`;

// The locally distributed Android playtest package uses this public signing certificate.
export const JOIN_APP_LINKS = [{
 relation:['delegate_permission/common.handle_all_urls'],
 target:{namespace:'android_app',package_name:'io.github.ppatsis.fingerfight.debug',
  sha256_cert_fingerprints:['FF:A6:4E:13:94:34:83:6A:F9:EA:AB:65:7D:95:87:30:AF:C8:AE:DA:2C:BC:70:0E:43:5B:A4:39:12:AE:C7:C6']},
}];
