// Auto holds the previously successful synchronous GPU path until device
// measurements justify a new choice. Experiments are explicit and transient.
export const TRACKING_MODES={
  auto:{worker:false,delegate:'GPU',width:0},
  original:{worker:false,delegate:'GPU',width:0},
  accelerated:{worker:true,delegate:'GPU',width:320},
  'cpu-worker':{worker:true,delegate:'CPU',width:320},
  'lite-gpu':{worker:true,delegate:'GPU',width:256,model:'lite'},
  'lite-cpu':{worker:true,delegate:'CPU',width:256,model:'lite'},
  staggered:{worker:true,delegate:'GPU',width:320,secondary:'GPU'},
  'staggered-mixed':{worker:true,delegate:'GPU',width:320,secondary:'CPU'},
};
export function trackingProfile({mode='auto',width}={}){
  const config=Object.hasOwn(TRACKING_MODES,mode)?TRACKING_MODES[mode]:TRACKING_MODES.auto;
  return {...config,hands:1,strictDelegate:true,width:[0,192,256,320].includes(width)?width:config.width};
}
export function clearTrackingProfile(){
  try{localStorage.removeItem('ff-tracking-compat-v1');}catch{/* Storage unavailable. */}
}
