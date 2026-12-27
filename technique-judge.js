import {buildTeacherCoaching} from './teacher-coaching.js';
import {collectPoseEvidence} from './pose-evidence.js';
import {gradeAgainstReference} from './reference-grading.js';
import {summarizePassage} from './passage-analysis.js';
import {armMetrics} from './arm-metrics.js';
import {pointIsUsable} from './pose-quality.js';

// This assesses available evidence, not universal violin technique correctness.
export function assessTechnique(samples,width,height,context={}) {
  const summary=summarizePassage(samples,width,height,context);
  const checks=[];
  const add=(id,title,status,evidence,explanation,nextStep)=>checks.push({id,title,status,evidence,explanation,nextStep});
  const evidence=collectPoseEvidence(samples,width,height),{frames,valid}=evidence;
  const validTimes=new Set(valid.map(s=>s.timestampSeconds));
  const missing=frames.filter(s=>!validTimes.has(s.timestampSeconds));
  if(evidence.ambiguousTimestamps.length)add('multiple-people','More than one person detected','insufficient-evidence',{timestampsSeconds:evidence.ambiguousTimestamps},'The model cannot reliably assign this passage to one player.','Record one player at a time; no reference grade is produced.');
  if(evidence.conflictingTimestamps.length)add('conflicting-evidence','Conflicting estimates for the same frame','insufficient-evidence',{timestampsSeconds:evidence.conflictingTimestamps},'Duplicate timestamps contain different landmark evidence.','Analyze the original clip again.');
  add('tracking','Can the arm be assessed?',summary.status==='measured'?(missing.length?'review':'observed'):'insufficient-evidence',
    {usableFrames:summary.quality.usableArmFrames,totalFrames:summary.quality.sampledFrames,unit:'sampled frames',timestampsSeconds:missing.map(s=>s.timestampSeconds)},
    missing.length?'Some arm estimates are missing or uncertain. This is a tracking issue, not a playing fault.':'Coverage describes visible model estimates, not their verified accuracy.',
    summary.status==='measured'?'Inspect the overlay at the listed gaps before relying on the passage.':'Record at least a few seconds with the complete bowing arm unobstructed.');
  const gaps=[];for(let i=1;i<valid.length;i++)if(valid[i].timestampSeconds-valid[i-1].timestampSeconds>.5)gaps.push([valid[i-1].timestampSeconds,valid[i].timestampSeconds]);
  if(gaps.length)add('temporal-gaps','Unobserved movement between samples','review',{intervalsSeconds:gaps,unit:'seconds'},'Movement across these gaps was not assessed; no trajectory is reconstructed.','Inspect these intervals in playback or record a clearer passage.');
  if(summary.status==='measured'){
    const angles=valid.map(s=>({time:s.timestampSeconds,value:armMetrics(s.points,width,height).elbowAngle})).filter(s=>Number.isFinite(s.value));
    const low=angles.reduce((a,b)=>a.value<b.value?a:b),high=angles.reduce((a,b)=>a.value>b.value?a:b);
    add('elbow-motion','Elbow movement through this passage','observed',{min:low.value,max:high.value,unit:'projected degrees',timestampsSeconds:[low.time,high.time]},'These frames show the smallest and largest estimated elbow angles. The appropriate bend depends on the bow region, player, and camera.','Compare the two moments in playback. Check bow direction with a teacher; neither extreme is automatically a fault.');
  }
  add('string-context','String and exercise context',context.string?'observed':'insufficient-evidence',{string:context.string||null,exercise:context.exercise||null,origin:'user-selected',timestampsSeconds:[]},'The pose model does not identify which string is sounding. G/D/A/E arm-level advice is general guidance, not a detected mistake.','Choose the intended string and exercise; use audio and the visible bow to verify them.');
  for(const [id,title] of [['contact','Bow alignment and string contact'],['tone','Tone, pressure, and tension']])add(id,title,'not-assessed',{timestampsSeconds:[]},id==='contact'?'Body landmarks do not locate bow hair, bridge, or strings.':'Body landmark positions do not measure force, muscle tension, or sound quality.',id==='contact'?'Use a clear instrument close-up and reviewed instrument marks before assessing contact.':'Listen to the recording and obtain teacher feedback; no judgment is inferred from arm position alone.');
  return {version:3,teacherCoaching:buildTeacherCoaching(samples,width,height,context,summary),referenceAssessment:gradeAgainstReference(samples,width,height,context),scope:'Evidence-based video review; not a validated technique correctness classifier',verdict:summary.status!=='measured'?'insufficient-evidence':'review-needed',checks,limits:['A review request does not mean a playing fault was detected; the available model cannot assess most violin faults.','Twelve samples per second can still miss rapid events. Perspective and localization errors affect every measurement.','No teacher-labeled violin technique model has been trained or validated.'],sources:summary.sources};
}
