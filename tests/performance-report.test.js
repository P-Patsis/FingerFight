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
