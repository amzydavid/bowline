import {pointIsUsable} from './pose-quality.js';
export function collectPoseEvidence(samples,width,height){
  const dimensions=Number.isFinite(width)&&Number.isFinite(height)&&width>0&&height>0;
  const byTime=new Map(),conflicts=new Set();let invalidSamples=0;
  for(const sample of Array.isArray(samples)?samples:[]){
    if(!sample||!Number.isFinite(sample.timestampSeconds)||sample.timestampSeconds<0){invalidSamples++;continue;}
    const prior=byTime.get(sample.timestampSeconds);
    if(prior&&JSON.stringify([prior.personCount,prior.points])!==JSON.stringify([sample.personCount,sample.points]))conflicts.add(sample.timestampSeconds);
    else if(!prior)byTime.set(sample.timestampSeconds,sample);
  }
  const frames=[...byTime.values()].sort((a,b)=>a.timestampSeconds-b.timestampSeconds);
  const ambiguous=frames.filter(s=>s.personCount>1);
  const valid=dimensions?frames.filter(s=>!conflicts.has(s.timestampSeconds)&&s.personCount!==0&&!(s.personCount>1)&&[12,14,16].every(i=>pointIsUsable(s.points?.[i]))&&[[12,14],[14,16]].every(([a,b])=>Math.hypot((s.points[a].x-s.points[b].x)*width,(s.points[a].y-s.points[b].y)*height)>=4)):[];
  return {frames,valid,invalidSamples,ambiguousTimestamps:ambiguous.map(s=>s.timestampSeconds),conflictingTimestamps:[...conflicts]};
}
