import assert from 'node:assert/strict';
import {gradeAgainstReference,angleSensitivity} from '../reference-grading.js';
import {collectPoseEvidence} from '../pose-evidence.js';
const context={string:'D',exercise:'open-string',dynamic:'medium',bowRegion:'middle'};
const reference={title:'Synthetic test rubric, not violin teaching data',reviewer:'Automated test',teacherAttested:true,samePlayerCamera:true,slowExerciseConfirmed:true,minDegrees:80,maxDegrees:100,positionTolerancePixels:2,context:{...context}};
const ctx={...context,reference};
function frame(time,angle=90){const points=[];points[11]={x:.25,y:.25,visibility:.99};points[12]={x:.5,y:.25,visibility:.99};points[14]={x:.5,y:.5,visibility:.99};points[16]={x:.5+.25*Math.sin(angle*Math.PI/180),y:.5-.25*Math.cos(angle*Math.PI/180),visibility:.99};return {timestampSeconds:time,personCount:1,points};}
const samples=Array.from({length:61},(_,i)=>frame(i/12));
assert.equal(gradeAgainstReference(samples,1000,1000,context).status,'not-configured');
assert.equal(gradeAgainstReference(samples,1000,1000,ctx).status,'within-reference');
const outside=samples.map((s,i)=>frame(i/12,120));
assert.equal(gradeAgainstReference(outside,1000,1000,ctx).status,'outside-reference');
assert.ok(gradeAgainstReference(outside,1000,1000,ctx).evidence.timestampsSeconds.length>4);
const brief=samples.map((s,i)=>i===25?frame(i/12,120):s);
assert.equal(gradeAgainstReference(brief,1000,1000,ctx).status,'review-needed','single outlier does not produce an outside-reference finding');
const alternating=samples.map((s,i)=>frame(i/12,i%2?120:60));
assert.equal(gradeAgainstReference(alternating,1000,1000,ctx).status,'review-needed','alternating sides do not imply sustained deviation on one side');
assert.equal(gradeAgainstReference(samples,1000,1000,{...ctx,reference:{...reference,slowExerciseConfirmed:false}}).status,'not-assessed');
const borderline=samples.map((s,i)=>frame(i/12,80));
assert.equal(gradeAgainstReference(borderline,1000,1000,ctx).status,'review-needed','uncertainty interval crosses the threshold');
assert.equal(gradeAgainstReference(samples,1000,1000,{...ctx,exercise:'scale'}).status,'not-assessed');
assert.equal(gradeAgainstReference(samples,1000,1000,{...ctx,reference:{...reference,teacherAttested:false}}).status,'not-assessed');
assert.equal(gradeAgainstReference(samples,1000,1000,{...ctx,reference:{...reference,samePlayerCamera:false}}).status,'not-assessed');
assert.equal(gradeAgainstReference(samples,1000,1000,{...ctx,reference:{...reference,context:{...context,string:'G'}}}).status,'not-assessed');
for(const bad of [{minDegrees:null},{maxDegrees:190},{minDegrees:110},{positionTolerancePixels:0},{reviewer:12}])assert.equal(gradeAgainstReference(samples,1000,1000,{...ctx,reference:{...reference,...bad}}).status,'not-assessed');
assert.equal(gradeAgainstReference(samples.filter((s,i)=>i%3===0),1000,1000,ctx).status,'not-assessed','old sparse sampling cannot be graded');
assert.equal(gradeAgainstReference(samples.map((s,i)=>i<10?{...s,points:[]}:s),1000,1000,ctx).status,'not-assessed');
assert.equal(gradeAgainstReference(samples.map((s,i)=>i===5?{...s,personCount:2}:s),1000,1000,ctx).status,'not-assessed');
assert.equal(gradeAgainstReference(samples.map(({personCount,...s})=>s),1000,1000,ctx).status,'not-assessed','legacy unknown person count withheld');
assert.equal(gradeAgainstReference([...samples,frame(1,120)],1000,1000,ctx).status,'not-assessed','conflicting duplicate frame withheld');
assert.equal(collectPoseEvidence([...samples,frame(1,120)],1000,1000).conflictingTimestamps[0],1);
assert.equal(collectPoseEvidence([null,{timestampSeconds:-1}],1000,1000).invalidSamples,2);
const rotating=samples.map((s,i)=>i===30?{...s,points:s.points.map((p,j)=>j===12?{...p,y:.4}:p)}:s);
assert.equal(gradeAgainstReference(rotating,1000,1000,ctx).status,'not-assessed','large segment-scale changes withheld');
const wide=angleSensitivity(samples[0].points,1000,1000,10),narrow=angleSensitivity(samples[0].points,1000,1000,1);
assert.ok(wide.margin>narrow.margin);
assert.ok(narrow.lower<90&&narrow.upper>90);
// Exhaustively perturb six coordinates by +/- the declared tolerance. Intervals
// must enclose each perturbed angle; this checks numerical sensitivity, not AI accuracy.
for(const angle of [5,30,80,90,120,175]){
 const s=frame(0,angle),interval=angleSensitivity(s.points,1000,1000,2);
 for(let mask=0;mask<64;mask++){
  const points=s.points.map(p=>p?{...p}:p);let bit=0;
  for(const index of [12,14,16])for(const axis of ['x','y'])points[index][axis]+=((mask>>bit++)&1?2:-2)/1000;
  const a=angleSensitivity(points,1000,1000,2).angle;
  assert.ok(a>=interval.lower-1e-8&&a<=interval.upper+1e-8,'declared coordinate perturbation stays within sensitivity interval');
 }
}
console.log('PASS reference grading: within/outside/borderline, persistent evidence, context and reviewer gates, sparse/ambiguous/conflicting/unstable evidence, coordinate sensitivity enclosure');
