import {collectPoseEvidence} from './pose-evidence.js';
import {armMetrics} from './arm-metrics.js';
// This is a conditional image-measurement comparison, never a whole-technique grade.
export const REFERENCE_POLICY=Object.freeze({minFrames:24,minCoverage:.9,minSpanSeconds:2,minEffectiveHz:8,maxGapSeconds:.25,maxRunGapSeconds:.13,minOutsideFrames:4,minOutsideSpanSeconds:.25,maxSegmentRatio:1.6});
export function angleSensitivity(points,width,height,pixels){
  const angle=armMetrics(points,width,height).elbowAngle;
  if(!Number.isFinite(angle)||!Number.isFinite(pixels)||pixels<=0)return null;
  const lengths=[[12,14],[14,16]].map(([a,b])=>Math.hypot((points[a].x-points[b].x)*width,(points[a].y-points[b].y)*height));
  const vectorError=2*Math.SQRT2*pixels;
  if(lengths.some(length=>length<=vectorError))return {angle,lower:0,upper:180,margin:180};
  const margin=lengths.reduce((sum,length)=>sum+Math.asin(vectorError/length),0)*180/Math.PI;
  return {angle,lower:Math.max(0,angle-margin),upper:Math.min(180,angle+margin),margin};
}
export function gradeAgainstReference(samples,width,height,context={}){
  const rubric=context.reference;
  const result={version:1,status:'not-configured',scope:'Projected elbow angle for slow single-string middle-bow practice only; not an overall technique grade',reason:'No teacher-supplied reference range. Overall technique is not graded.',policy:REFERENCE_POLICY,evidence:{timestampsSeconds:[]},reference:null};
  if(!rubric)return result;
  result.status='not-assessed';result.reference=rubric;
  const fail=reason=>({...result,reason});
  if(typeof rubric.reviewer!=='string'||!rubric.reviewer.trim()||typeof rubric.title!=='string'||!rubric.title.trim()||rubric.teacherAttested!==true||rubric.samePlayerCamera!==true)return fail('Name the teacher/reference and confirm teacher review plus the same player and fixed camera. These confirmations are self-reported.');
  if(context.exercise!=='open-string'||context.bowRegion!=='middle'||!['G','D','A','E'].includes(context.string)||!['soft','medium','loud'].includes(context.dynamic))return fail('Reference grading is restricted to a selected open string, middle-bow practice, and an explicit dynamic.');
  if(rubric.slowExerciseConfirmed!==true)return fail('Confirm that this passage contains slow separate strokes on one open string. Fast or mixed techniques are outside this comparison.');
  if(!rubric.context||['string','exercise','dynamic','bowRegion'].some(key=>rubric.context[key]!==context[key]))return fail('The supplied reference does not match this string, exercise, dynamic, and bow region.');
  if(!Number.isFinite(rubric.minDegrees)||!Number.isFinite(rubric.maxDegrees)||rubric.minDegrees<0||rubric.maxDegrees>180||rubric.minDegrees>=rubric.maxDegrees)return fail('Supply an ordered teacher-provided angle range between 0 and 180 degrees. Bowline does not invent a correct range.');
  if(!Number.isFinite(rubric.positionTolerancePixels)||rubric.positionTolerancePixels<=0||rubric.positionTolerancePixels>20)return fail('Supply a coordinate tolerance greater than 0 and at most 20 original-image pixels. It is an assumption to test sensitivity, not a measured error bound.');
  const evidence=collectPoseEvidence(samples,width,height),{frames,valid}=evidence;
  if(evidence.invalidSamples||evidence.conflictingTimestamps.length||evidence.ambiguousTimestamps.length)return fail('Malformed, conflicting, or multiple-person evidence prevents a reliable reference comparison.');
  if(frames.some(s=>s.personCount!==1))return fail('This report has no explicit single-person detection evidence. Analyze the clip again with the current model configuration.');
  const span=valid.length>1?valid.at(-1).timestampSeconds-valid[0].timestampSeconds:0;
  const gaps=valid.slice(1).map((s,i)=>s.timestampSeconds-valid[i].timestampSeconds),maxGap=Math.max(0,...gaps),rate=span?(valid.length-1)/span:0;
  if(valid.length<REFERENCE_POLICY.minFrames||valid.length/frames.length<REFERENCE_POLICY.minCoverage||span<REFERENCE_POLICY.minSpanSeconds||rate<REFERENCE_POLICY.minEffectiveHz||maxGap>REFERENCE_POLICY.maxGapSeconds)return fail('Not enough dense, continuous single-person tracking for reference grading. Re-record a clear passage; gaps are not filled in.');
  const lengths=pair=>valid.map(s=>Math.hypot((s.points[pair[0]].x-s.points[pair[1]].x)*width,(s.points[pair[0]].y-s.points[pair[1]].y)*height));
  if([[12,14],[14,16]].some(pair=>{const values=lengths(pair);return Math.max(...values)/Math.min(...values)>REFERENCE_POLICY.maxSegmentRatio;}))return fail('Projected arm lengths change substantially. Camera/body rotation or tracking errors make this comparison unreliable.');
  const rows=valid.map(s=>{
    const sensitivity=angleSensitivity(s.points,width,height,rubric.positionTolerancePixels);
    const status=sensitivity.lower>=rubric.minDegrees&&sensitivity.upper<=rubric.maxDegrees?'within':sensitivity.upper<rubric.minDegrees||sensitivity.lower>rubric.maxDegrees?'outside':'borderline';
    return {timestampSeconds:s.timestampSeconds,...sensitivity,status,direction:status==='outside'?(sensitivity.upper<rubric.minDegrees?'below':'above'):null};
  });
  let run=[],sustained=[];
  for(const row of rows){
    if(row.status==='outside'&&(!run.length||row.direction===run.at(-1).direction&&row.timestampSeconds-run.at(-1).timestampSeconds<=REFERENCE_POLICY.maxRunGapSeconds))run.push(row);
    else run=row.status==='outside'?[row]:[];
    if(run.length>=REFERENCE_POLICY.minOutsideFrames&&run.at(-1).timestampSeconds-run[0].timestampSeconds>=REFERENCE_POLICY.minOutsideSpanSeconds-1e-9)sustained=[...sustained,...run];
  }
  const outside=rows.filter(r=>r.status==='outside'),borderline=rows.filter(r=>r.status==='borderline');
  const status=sustained.length?'outside-reference':outside.length||borderline.length?'review-needed':'within-reference';
  return {...result,status,reason:status==='outside-reference'?'A sustained projected elbow-angle difference remains outside the supplied range under the assumed coordinate tolerance. Review it; this does not prove improper technique.':status==='within-reference'?'The assessed elbow angles stay inside the supplied range under the assumed coordinate tolerance. Other technique criteria remain unassessed.':'Brief differences or sensitivity intervals overlap the supplied limits. A reliable pass/fail comparison is withheld.',evidence:{timestampsSeconds:[...new Set((sustained.length?sustained:rows.filter(r=>r.status!=='within')).map(r=>r.timestampSeconds))],usableFrames:valid.length,assessedFrames:rows.length,outsideFrames:outside.length,borderlineFrames:borderline.length,effectiveHz:rate,maxGapSeconds:maxGap,maxSensitivityDegrees:Math.max(...rows.map(r=>r.margin)),rows},assumptions:['Teacher identity/approval and matching player/camera are user-attested, not independently verified.','The pixel tolerance is an explicit sensitivity assumption, not model confidence or a validated localization bound.','A supplied range can be inappropriate. This comparison is not teacher-validated correctness grading.']};
}
