// Keep renderer information local and retain only a working execution profile.
export const TRACKING_CACHE='ff-tracking-compat-v1';
export function trackingProfile({mobile=false}={}){
  const worker=typeof globalThis.Worker==='function'&&typeof globalThis.OffscreenCanvas==='function'&&
    typeof globalThis.createImageBitmap==='function';
  let software=false;
  try{
    const gl=document.createElement('canvas').getContext('webgl');
    const info=gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'';
    software=/warp|microsoft basic render|swiftshader|llvmpipe|softpipe|software raster/i.test(renderer);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }catch{/* Renderer details are optional. */}
  let saved;
  try{saved=JSON.parse(localStorage.getItem(TRACKING_CACHE));}catch{/* Storage unavailable. */}
  const usable=saved?.ua===navigator.userAgent&&saved?.mobile===mobile&&Date.now()-saved.at<7*86400000;
  return {worker:worker&&(!usable||saved.worker!==false),hands:2,width:mobile?320:0,
    delegate:software||usable&&saved.delegate==='CPU'?'CPU':'GPU',mobile,software};
}
export function storeTrackingProfile(profile,worker,delegate){
  try{localStorage.setItem(TRACKING_CACHE,JSON.stringify({ua:navigator.userAgent,mobile:profile.mobile,
    at:Date.now(),worker,delegate}));}catch{/* Storage unavailable. */}
}
export function clearTrackingProfile(){
  try{localStorage.removeItem(TRACKING_CACHE);}catch{/* Storage unavailable. */}
}
