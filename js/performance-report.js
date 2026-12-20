// The upload schema contains only finite aggregates and fixed enums.
export const LAB_SCHEMA=1;
export const LAB_STORAGE='ff-performance-lab-v1';
export const LAB_VERSION='0.3.06';
const metricNames=new Set(('fps activeFps activeInferenceP50 activeInferenceP95 selectionAgeP95 inferenceP50 inferenceP95 inferenceP99 bitmapP95 transferP95 ageP95 rafP50 rafP95 rafP99 modelMs cameraMs firstInferenceMs stalls50 stalls100 stalls250 stalls500 observations rpsCorrect countCorrect labelled reacquisitions longTasks longTaskMs puppetP95 sparringP95 rounds accepted menuMs gameplayMs frames streams workers trackers firstPaintMs announcements announcementP95 audioEvents results').split(' '));
const codes=new Set(['B01','B02','B03','B04','B05','B06','B07','B08','B12','B13','B14','B15','GAME-F','GAME-R','GAME-REF','GAME-REPEAT','GAME-256','GAME-192','GAME-30','GAME-NOPUP','GAME-MIN','GAME-STATIC','GAME-NATIVE-GPU','GAME-NATIVE-CPU']);
const status=new Set(['ok','fallback','failed','unsupported']);
export function validateLabReport(report){
  const shape=(object,keys)=>object&&typeof object==='object'&&!Array.isArray(object)&&
    Object.keys(object).length===keys.length&&keys.every(key=>Object.hasOwn(object,key));
  return !!(shape(report,['schema','id','version','source','platform','cameraMs','runs'])&&report.schema===LAB_SCHEMA&&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(report.id)&&
    /^\d\.\d\.\d{2}$/.test(report.version)&&/^[0-9a-f]{7,40}$/.test(report.source)&&
    ['android','desktop'].includes(report.platform)&&(report.cameraMs===null||
    Number.isFinite(report.cameraMs)&&report.cameraMs>=0&&report.cameraMs<=600000)&&
    Array.isArray(report.runs)&&report.runs.length>0&&report.runs.length<=14&&report.runs.every(run=>
      shape(run,['code','requested','actual','delegate','actualDelegate','status','metrics'])&&codes.has(run.code)&&
      ['sync','worker','native'].includes(run.requested)&&[null,'sync','worker','native'].includes(run.actual)&&
      ['CPU','GPU'].includes(run.delegate)&&[null,'CPU','GPU','CPU+GPU'].includes(run.actualDelegate)&&status.has(run.status)&&
      run.metrics&&typeof run.metrics==='object'&&!Array.isArray(run.metrics)&&Object.entries(run.metrics).every(([key,value])=>
        metricNames.has(key)&&Number.isFinite(value)&&value>=0&&value<=1e9)));
}

export function labState(){
  try{return JSON.parse(localStorage.getItem(LAB_STORAGE))??{};}catch{return {};}
}
export function saveLab(state){localStorage.setItem(LAB_STORAGE,JSON.stringify(state));}
export async function uploadLab(api,state){
  if(!state.token||!state.report?.runs.length||!state.finished)return false;
  const response=await fetch(api+'/performance-lab',{method:'POST',headers:{
    Authorization:'Bearer '+state.token,'Content-Type':'application/json',
  },body:JSON.stringify(state.report),signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw Error('Upload pending (HTTP '+response.status+')');
  const latest=labState();
  if(latest.report?.id===state.report.id)saveLab({...latest,token:null,uploaded:true});
  return true;
}
