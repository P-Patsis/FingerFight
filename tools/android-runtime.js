// Loaded only in the packaged Android shell.
const App = window.Capacitor.registerPlugin('App');
App.addListener('appStateChange', ({ isActive }) => {
  if (!isActive) window.dispatchEvent(new Event('pagehide'));
  else window.dispatchEvent(new Event('online'));
});
App.addListener('backButton', () => {
  if (history.state?.ff) history.back();
  else App.exitApp();
});

const appUrl=url=>{if(typeof url==='string')window.dispatchEvent(new CustomEvent('ff-app-url',{detail:{url}}));};
App.addListener('appUrlOpen',({url})=>appUrl(url));
Promise.resolve(App.getLaunchUrl?.()).then(result=>{
  appUrl(result?.url);
  if(!result?.url)window.dispatchEvent(new Event('ff-native-resume-room'));
}).catch(()=>window.dispatchEvent(new Event('ff-native-resume-room')));

window.dispatchEvent(new Event('ff-native-ready'));
