import {pointIsUsable,POSE_QUALITY} from './pose-quality.js';
import {armMetrics} from './arm-metrics.js';
import {practiceChecks,TEACHING_SOURCES} from './technique-knowledge.js';

// Sampling adequacy is an engineering policy, not a clinically/teacher-validated threshold.
export const PASSAGE_POLICY=Object.freeze({seconds:5,samplesPerSecond:4,minFrames:8,minCoverage:.7,minSpanSeconds:2});
export function summarizePassage(samples,width,height,context={}) {
  const dimensions=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0;
  const seen=new Set();
  const frames=samples.filter(s=>Number.isFinite(s.timestampSeconds)&&!seen.has(s.timestampSeconds)&&(seen.add(s.timestampSeconds),true)).sort((a,b)=>a.timestampSeconds-b.timestampSeconds);
  const good=dimensions?frames.filter(s=>{
    if(![12,14,16].every(i=>pointIsUsable(s.points?.[i])))return false;
    return [[12,14],[14,16]].every(([a,b])=>Math.hypot((s.points[a].x-s.points[b].x)*width,(s.points[a].y-s.points[b].y)*height)>=4);
  }):[];
  const coverage=frames.length?good.length/frames.length:0;
  const span=good.length>1?good.at(-1).timestampSeconds-good[0].timestampSeconds:0;
  const enough=dimensions&&good.length>=PASSAGE_POLICY.minFrames&&coverage>=PASSAGE_POLICY.minCoverage&&span>=PASSAGE_POLICY.minSpanSeconds;
  const quality={sampledFrames:frames.length,usableArmFrames:good.length,usableArmFraction:coverage,usableSpanSeconds:span,policy:PASSAGE_POLICY,confidencePolicy:POSE_QUALITY};
  const base={status:enough?'measured':'insufficient-evidence',assessment:'Motion observations only; automatic proper-technique grading is not validated.',context:{...context,stringOrigin:'user-selected; not inferred by AI'},quality,measurements:null,observations:[],practiceChecks:practiceChecks(context),sources:TEACHING_SOURCES,
    notAssessed:['Bow/bridge alignment and physical string contact: instrument landmarks are not detected automatically.','Actual string, bow region, bow speed, force, finger/wrist flexibility, tension, intonation, and tone quality are not established by these body landmarks.','No correct/incorrect verdict or numerical technique score is produced.']};
  if(!enough){base.observations.push('Too little usable evidence for a motion summary. Try a longer, clearer view with one player and the complete bowing arm visible.');return base;}
  const angles=good.map(s=>armMetrics(s.points,width,height).elbowAngle).filter(Number.isFinite);
  if(angles.length>=PASSAGE_POLICY.minFrames){base.measurements={elbowAngle:{min:Math.min(...angles),max:Math.max(...angles),unit:'image degrees'}};base.observations.push(`The projected elbow angle ranges from ${Math.min(...angles).toFixed(1)}° to ${Math.max(...angles).toFixed(1)}°. This describes bending in the camera image, not an ideal angle.`);}
  else {base.status='insufficient-evidence';base.observations.push('Arm segments are too short or degenerate to measure reliably.');return base;}
  const relative=good.flatMap(s=>{
    const p=s.points;if(!pointIsUsable(p[11]))return [];
    const shoulderWidth=Math.hypot((p[11].x-p[12].x)*width,(p[11].y-p[12].y)*height);
    if(shoulderWidth<5)return [];
    return [{x:(p[16].x-p[12].x)*width/shoulderWidth,y:(p[16].y-p[12].y)*height/shoulderWidth}];
  });
  if(relative.length>=PASSAGE_POLICY.minFrames && relative.length/frames.length>=PASSAGE_POLICY.minCoverage){
    const xs=relative.map(p=>p.x),ys=relative.map(p=>p.y);
    base.measurements.wristSpread={horizontal:Math.max(...xs)-Math.min(...xs),vertical:Math.max(...ys)-Math.min(...ys),unit:'projected shoulder widths',usableFrames:relative.length};
    base.observations.push(`Relative to the right shoulder, the wrist spans ${base.measurements.wristSpread.horizontal.toFixed(2)} shoulder widths horizontally and ${base.measurements.wristSpread.vertical.toFixed(2)} vertically. Body rotation and camera perspective affect this measure; it is not bow speed.`);
  } else base.observations.push('Both shoulders are not sufficiently visible for a body-relative wrist-motion summary.');
  if(coverage<1)base.observations.push(`${frames.length-good.length} sampled frame(s) have uncertain arm points and are excluded. Gaps are not filled with invented coordinates.`);
  return base;
}
