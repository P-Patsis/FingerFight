import assert from 'node:assert/strict';
import test from 'node:test';
import {validateLabReport} from '../js/performance-report.js';

const report=()=>({schema:1,id:crypto.randomUUID(),version:'0.3.03',source:'123abcd',platform:'android',cameraMs:3000,
  runs:[{code:'B04',requested:'worker',actual:'worker',delegate:'GPU',actualDelegate:'GPU',status:'ok',metrics:{fps:15}}]});
test('performance report accepts compact aggregates and rejects private data or malformed measurements',()=>{
  assert.equal(validateLabReport(report()),true);
  assert.equal(validateLabReport({...report(),token:'secret'}),false);
  const sample=report();
  sample.runs[0].metrics.landmarks=[[1,2]];
  assert.equal(validateLabReport(sample),false);
  delete sample.runs[0].metrics.landmarks;
  sample.runs[0].metrics.fps=Infinity;
  assert.equal(validateLabReport(sample),false);
});

test('versioned isolation reports require an asset digest and a matching APK variant',()=>{
  const current={...report(),schema:2,version:'0.3.07',source:'a'.repeat(40),assetRevision:'b'.repeat(64),variant:'android-native'};
  current.runs[0].code='ISO-F';
  current.runs[0].metrics.durationMs=15002;
  assert.equal(validateLabReport(current),true);
  assert.equal(validateLabReport({...current,assetRevision:'0000000'}),false);
  assert.equal(validateLabReport({...current,variant:'web'}),false);
  assert.equal(validateLabReport({...current,source:'0000000'}),false);
});
