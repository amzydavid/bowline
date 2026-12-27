import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
const source=(await Promise.all(['pose-quality.js','pose-evidence.js','arm-metrics.js','technique-knowledge.js','passage-analysis.js'].map(p=>readFile(new URL('../'+p,import.meta.url),'utf8')))).join('\n').replace(/^import .*;$/gm,'').replaceAll('export ','');
const checks=`
function sample(time){const points=[];points[11]={x:.3,y:.2,visibility:.99};points[12]={x:.5,y:.2,visibility:.99};points[14]={x:.5,y:.5,visibility:.99};points[16]={x:.6+time*.02,y:.6,visibility:.99};return {timestampSeconds:time,points};}
const samples=Array.from({length:21},(_,i)=>sample(i/4));
const context={string:'D',exercise:'open-string'};
let result=summarizePassage(samples,1000,500,context);
assert.equal(result.status,'measured');assert.equal(result.quality.sampledFrames,21);assert.equal(result.quality.usableArmFraction,1);
assert.ok(result.measurements.elbowAngle.max>result.measurements.elbowAngle.min);
assert.ok(Math.abs(result.measurements.wristSpread.horizontal-.5)<1e-6);
assert.equal(result.context.stringOrigin,'user-selected; not inferred by AI');
assert.ok(!('score' in result)&&!('correct' in result));
assert.ok(result.notAssessed.some(t=>t.includes('physical string contact')));
assert.ok(result.practiceChecks.some(c=>c.source==='contact'));
for(const string of ['G','D','A','E']){const c=practiceChecks({string});assert.ok(c[0].text.startsWith(string));assert.equal(c[0].source,'arm-level');}
assert.ok(practiceChecks({exercise:'string-crossings'}).some(c=>c.text.toLowerCase().includes('variation alone')));
assert.equal(summarizePassage([],1000,500,context).status,'insufficient-evidence');
assert.equal(summarizePassage(samples,Infinity,500,context).measurements,null);
assert.equal(summarizePassage(samples.slice(0,6),1000,500,context).measurements,null);
assert.equal(summarizePassage(Array(21).fill(samples[0]),1000,500,context).measurements,null,'duplicate decoded timestamps cannot inflate evidence');
const low=samples.map((s,i)=>i<10?{...s,points:[]}:s);
assert.equal(summarizePassage(low,1000,500,context).measurements,null,'low coverage withholds conclusions');
const gaps=samples.map((s,i)=>i===5?{...s,points:[]}:s);
assert.equal(summarizePassage(gaps,1000,500,context).quality.usableArmFrames,20);
assert.ok(summarizePassage(gaps,1000,500,context).observations.some(t=>t.includes('1 sampled')));
const degenerate=samples.map(s=>({...s,points:s.points.map((p,i)=>i===16?s.points[14]:p)}));
assert.equal(summarizePassage(degenerate,1000,500,context).status,'insufficient-evidence');
const noLeft=samples.map(s=>({...s,points:s.points.map((p,i)=>i===11?null:p)}));
assert.equal(summarizePassage(noLeft,1000,500,context).measurements.wristSpread,undefined);
console.log('PASS: passage geometry, actual-evidence gates, string guidance, sparse tracking, duplicate/short/degenerate evidence, no fabricated grading');
`;
runInNewContext(source+checks,{assert,console});
