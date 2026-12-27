import {TEACHERS,TEACHING_SOURCES,STRING_GUIDANCE} from './technique-knowledge.js';
import {collectPoseEvidence} from './pose-evidence.js';
import {pointIsUsable} from './pose-quality.js';
import {armMetrics} from './arm-metrics.js';
import {PASSAGE_POLICY,summarizePassage} from './passage-analysis.js';

const sources=ids=>ids.map(id=>TEACHING_SOURCES.find(s=>s.id===id));
export function buildTeacherCoaching(samples,width,height,context={},summary=summarizePassage(samples,width,height,context)){
  const collected=collectPoseEvidence(samples,width,height),{valid}=collected,checks=[];
  const add=(id,title,status,principle,explanation,nextStep,evidence,ids)=>checks.push({id,title,status,principle,explanation,nextStep,evidence,sources:sources(ids)});
  const measured=summary.status==='measured'&&!collected.ambiguousTimestamps.length&&!collected.conflictingTimestamps.length&&!collected.invalidSamples;
  const angles=measured?valid.map(s=>({time:s.timestampSeconds,value:armMetrics(s.points,width,height).elbowAngle})).filter(p=>Number.isFinite(p.value)):[];
  if(angles.length){
    const low=angles.reduce((a,b)=>a.value<b.value?a:b),high=angles.reduce((a,b)=>a.value>b.value?a:b);
    const exercise=context.bowRegion==='lower'?'Near the frog, inspect coordinated arm, wrist, and finger motion; do not lock the upper arm in place.':context.bowRegion==='whole'?'Try a slow open-string stroke through the whole bow. Watch elbow action and the bow path together, allowing movement near bow changes.':'Try a few slow strokes on the intended open string. Compare elbow action with the visible bow path.';
    add('teacher-elbow','Coordinate the bowing arm','observed','Use elbow action with coordinated hand motion; mechanics change across the stroke.',`Your estimated image-space elbow angle spans ${low.value.toFixed(1)}°–${high.value.toFixed(1)}°. These two moments are observations, not correct/incorrect angles.`,exercise,{min:low.value,max:high.value,unit:'projected degrees',timestampsSeconds:[low.time,high.time]},['arm-motion','tone']);
  }else add('teacher-elbow','Coordinate the bowing arm','insufficient-evidence','Use elbow action with coordinated hand motion.','The clip does not contain enough usable arm evidence to apply a movement observation.','Record a clear passage with one player and the complete bowing arm visible.',{timestampsSeconds:[]},['arm-motion','tone']);
  const levels=measured?valid.flatMap(s=>{
    const p=s.points;if(!pointIsUsable(p[11]))return [];
    const x=(p[11].x-p[12].x)*width,y=(p[11].y-p[12].y)*height,length=Math.hypot(x,y);
    if(length<5)return [];
    // Shoulder-aligned down axis removes in-plane camera roll; it does not recover 3D.
    let dx=-y/length,dy=x/length;if(dy<0){dx=-dx;dy=-dy;}
    if(dy<.25)return []; // nearly vertical shoulder line makes image-down ambiguous
    return [{time:s.timestampSeconds,value:((p[14].x-p[12].x)*width*dx+(p[14].y-p[12].y)*height*dy)/length}];
  }):[];
  const canCompare=levels.length>=PASSAGE_POLICY.minFrames&&levels.at(-1).time-levels[0].time>=PASSAGE_POLICY.minSpanSeconds&&levels.length/Math.max(summary.quality.sampledFrames,1)>=PASSAGE_POLICY.minCoverage;
  const guidance=STRING_GUIDANCE[context.string]||'Choose the intended string before reviewing its arm level.';
  if(canCompare){
    const low=levels.reduce((a,b)=>a.value<b.value?a:b),high=levels.reduce((a,b)=>a.value>b.value?a:b);
    const action=context.exercise==='string-crossings'?'Compare the marked moments with your intended string changes. Arm-level changes are expected during crossings.':context.exercise==='open-string'?`On ${context.string||'one'} string, compare the highest and lowest tracked elbow positions and listen for unintended neighboring strings. A level change is a review cue, not a detected fault.`:'Review the intended string at each moment; the pose model cannot identify it from the arm alone.';
    add('teacher-string-level','Match arm level to the intended string','self-check',guidance,`The projected elbow level varies by ${(high.value-low.value).toFixed(2)} shoulder widths relative to the tracked shoulders. Perspective and body motion can affect this.`,action,{min:low.value,max:high.value,unit:'projected shoulder widths',timestampsSeconds:[low.time,high.time]},['arm-level']);
  }else add('teacher-string-level','Match arm level to the intended string','self-check',guidance,'Both shoulders are not sufficiently visible for a body-relative elbow-level comparison. The selected string is your input, not a detection.','Use a clear view of both shoulders and inspect the bow on the intended string; no elbow-level conclusion is made.',{timestampsSeconds:[]},['arm-level']);
  const sound=context.dynamic==='soft'?'For a soft passage, explore a controlled sounding lane and listen to the result.':context.dynamic==='loud'?'For a stronger sound, explore sounding point and bow use together rather than treating contact position alone as a score.':'Choose the intended tone before deciding whether a sounding-point change is unwanted.';
  add('teacher-bow-path','Control the bow path and sounding lane','not-assessed','Basic straight-bow practice develops control; musical phrasing can deliberately vary the path.','The body model has not measured the bow hair, bridge, strings, bow force, or tone. Arm movement alone cannot prove straight bowing or physical contact.',`${sound} Use the manual instrument review for image geometry. Contact-point changes can be intentional.`,{timestampsSeconds:[]},['tone','contact','intentional-variation']);
  return {version:1,kind:'published-lesson-coaching',teachers:TEACHERS,independentValidation:false,endorsement:false,checks,scope:'Rule-based practice guidance linked to public written lessons. Model observations and self-checks are not teacher grades.'};
}
export function instrumentTeachingFeedback(measurement,context={}){
  const measured=measurement?.status==='measured'&&Number.isFinite(measurement.bowBridgeAngleDegrees)&&Number.isFinite(measurement.contactFraction)&&measurement.contactFraction>=0&&measurement.contactFraction<=1;
  return {kind:'manual-geometry-teaching-feedback',sources:sources(['arm-motion','tone','contact']),
    observation:measured?`Your manual marks give a projected bow/bridge angle of ${measurement.bowBridgeAngleDegrees.toFixed(1)}° and an apparent crossing ${(measurement.contactFraction*100).toFixed(1)}% from bridge toward the marked fingerboard end.`:'Mark the visible bow, bridge, and selected string clearly before discussing their image geometry.',
    principle:'Use the bridge/string as a visual guide during basic straight-bow practice; choose a sounding lane for the intended phrase.',
    nextStep:'Check the camera view and listen to the recording. No universal angle tolerance or optimal crossing percentage is supplied by these lessons, and visible overlap does not establish physical contact.',
    independentlyValidated:false};
}
