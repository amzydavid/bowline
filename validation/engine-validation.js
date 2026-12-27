import {gradeAgainstReference,angleSensitivity} from '../reference-grading.js';
import {assessTechnique} from '../technique-judge.js';

// Mathematical fixtures have known geometry. They are NOT labeled performances.
export function runEngineValidation(){
 const results=[];
 const check=(id,ok)=>results.push({id,passed:!!ok});
 const context={string:'D',exercise:'open-string',dynamic:'medium',bowRegion:'middle'};
 const reference={title:'Synthetic validation fixture, not teaching data',reviewer:'Automated fixture',teacherAttested:true,samePlayerCamera:true,slowExerciseConfirmed:true,minDegrees:80,maxDegrees:100,positionTolerancePixels:2,context:{...context}};
 const ctx={...context,reference};
 function frame(t,angle=90){const points=[];points[11]={x:.25,y:.25,visibility:.99};points[12]={x:.5,y:.25,visibility:.99};points[14]={x:.5,y:.5,visibility:.99};points[16]={x:.5+.25*Math.sin(angle*Math.PI/180),y:.5-.25*Math.cos(angle*Math.PI/180),visibility:.99};return {timestampSeconds:t,personCount:1,points};}
 const samples=Array.from({length:61},(_,i)=>frame(i/12));
 const grade=(data=samples,c=ctx,w=1000,h=1000)=>gradeAgainstReference(data,w,h,c).status;
 check('known-within-range',grade()==='within-reference');
 check('known-sustained-high',grade(samples.map((s,i)=>frame(i/12,120)))==='outside-reference');
 check('known-sustained-low',grade(samples.map((s,i)=>frame(i/12,60)))==='outside-reference');
 check('lower-boundary-uncertain',grade(samples.map((s,i)=>frame(i/12,80)))==='review-needed');
 check('upper-boundary-uncertain',grade(samples.map((s,i)=>frame(i/12,100)))==='review-needed');
 check('one-outlier-is-not-sustained',grade(samples.map((s,i)=>i===25?frame(i/12,120):s))==='review-needed');
 check('alternating-sides-is-not-sustained',grade(samples.map((s,i)=>frame(i/12,i%2?120:60)))==='review-needed');
 check('no-rubric-no-grade',grade(samples,context)==='not-configured');
 for(const [key,value] of [['teacherAttested',false],['samePlayerCamera',false],['slowExerciseConfirmed',false],['reviewer',''],['minDegrees',null],['maxDegrees',181],['positionTolerancePixels',0]])check('withhold-'+key,grade(samples,{...ctx,reference:{...reference,[key]:value}})==='not-assessed');
 for(const [key,value] of [['exercise','scale'],['string','E'],['dynamic','soft'],['bowRegion','whole']])check('context-mismatch-'+key,grade(samples,{...ctx,[key]:value})==='not-assessed');
 check('sparse-evidence',grade(samples.filter((s,i)=>i%3===0))==='not-assessed');
 check('missing-evidence',grade(samples.map((s,i)=>i<10?{...s,points:[]}:s))==='not-assessed');
 check('ambiguous-person',grade(samples.map((s,i)=>i===5?{...s,personCount:2}:s))==='not-assessed');
 check('unknown-person',grade(samples.map(({personCount,...s})=>s))==='not-assessed');
 check('conflicting-timestamp',grade([...samples,frame(1,120)])==='not-assessed');
 check('malformed-timestamp',grade([...samples,{timestampSeconds:-1}])==='not-assessed');
 check('invalid-dimensions',grade(samples,ctx,Infinity,1000)==='not-assessed');
 check('empty-evidence',grade([])==='not-assessed');
 const transform=fn=>samples.map(s=>({...s,points:s.points.map(p=>p?fn(p):p)}));
 check('translation-invariance',grade(transform(p=>({...p,x:p.x-.1,y:p.y+.1})))==='within-reference');
 check('mirror-invariance',grade(transform(p=>({...p,x:1-p.x})))==='within-reference');
 check('scale-and-tolerance-invariance',grade(samples,{...ctx,reference:{...reference,positionTolerancePixels:4}},2000,2000)==='within-reference');
 let perturbations=0,contained=true;
 for(const degrees of [5,30,60,80,90,100,120,150,175]){
  const s=frame(0,degrees),interval=angleSensitivity(s.points,1000,1000,2);
  for(let mask=0;mask<64;mask++){
   const points=s.points.map(p=>p?{...p}:p);let bit=0;
   for(const joint of [12,14,16])for(const axis of ['x','y'])points[joint][axis]+=((mask>>bit++)&1?2:-2)/1000;
   const value=angleSensitivity(points,1000,1000,2).angle;contained&&=value>=interval.lower-1e-8&&value<=interval.upper+1e-8;perturbations++;
  }
 }
 check('sensitivity-encloses-576-corner-perturbations',contained);
 const verdict=assessTechnique(samples,1000,1000,ctx);
 check('within-reference-does-not-become-overall-pass',verdict.verdict==='review-needed');
 check('contact-is-unassessed',verdict.checks.find(c=>c.id==='contact').status==='not-assessed');
 check('tone-is-unassessed',verdict.checks.find(c=>c.id==='tone').status==='not-assessed');
 return {schemaVersion:1,kind:'synthetic-engine-validation',status:results.every(r=>r.passed)?'passed':'failed',caseCount:results.length,passed:results.filter(r=>r.passed).length,coordinatePerturbations:perturbations,results,limitation:'Validates rule behavior on synthetic geometry only. It does not validate pose accuracy or violin-teacher agreement.'};
}
