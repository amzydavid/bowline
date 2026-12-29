import {pointIsUsable} from './pose-quality.js';
import {armMetrics} from './arm-metrics.js';

// These are sampling/noise guards, not validated violin technique thresholds.
export const MOTION_PARAMETERS=Object.freeze({
  maxGapSeconds:.5,
  minShoulderPixels:8,
  minArmSegmentPixels:4,
  smoothingRadius:1,
  reversalProminence:.08,
  minReversalIntervalSeconds:.18,
  minCycleSpanSeconds:.8,
});
const finite=n=>typeof n==='number'&&Number.isFinite(n);
const distance=(a,b,w,h)=>Math.hypot((a.x-b.x)*w,(a.y-b.y)*h);

function segments(rows,property){
 const groups=[];let current=[],previous=null;
 for(const row of rows){
  if(!row[property]){if(current.length)groups.push(current);current=[];previous=null;continue;}
  if(previous&&(row.time<=previous.time||row.time-previous.time>MOTION_PARAMETERS.maxGapSeconds)){
   if(current.length)groups.push(current);current=[];
  }
  current.push(row);previous=row;
 }
 if(current.length)groups.push(current);
 return groups;
}
function smoothed(group,key,index){
 // Symmetric three-sample filtering stays inside the same valid segment.
 // Endpoints stay unchanged, avoiding invented pre/post-passage motion.
 if(index===0||index===group.length-1)return group[index][key];
 const previous=group[index-1],current=group[index],next=group[index+1];
 const fraction=(current.time-previous.time)/(next.time-previous.time);
 const interpolated=previous[key]+fraction*(next[key]-previous[key]);
 return (current[key]+interpolated)/2;
}
function principalAxis(group){
 const meanX=group.reduce((s,p)=>s+p.pathX,0)/group.length;
 const meanY=group.reduce((s,p)=>s+p.pathY,0)/group.length;
 let xx=0,xy=0,yy=0;
 for(const p of group){const x=p.pathX-meanX,y=p.pathY-meanY;xx+=x*x;xy+=x*y;yy+=y*y;}
 if(xx+yy<1e-10)return null;
 const angle=.5*Math.atan2(2*xy,xx-yy);
 return {x:Math.cos(angle),y:Math.sin(angle)};
}
function reversals(group){
 if(group.length<5||group.at(-1).time-group[0].time<MOTION_PARAMETERS.minCycleSpanSeconds)return [];
 const axis=principalAxis(group);if(!axis)return [];
 const projection=p=>p.pathX*axis.x+p.pathY*axis.y;
 const threshold=MOTION_PARAMETERS.reversalProminence,events=[];
 let anchor=group[0],extreme=group[0],direction=0;
 for(let i=1;i<group.length;i++){
  const point=group[i],value=projection(point),a=projection(anchor),e=projection(extreme);
  if(direction===0){if(Math.abs(value-a)>=threshold){direction=value>a?1:-1;extreme=point;}continue;}
  if((direction>0&&value>e)||(direction<0&&value<e)){extreme=point;continue;}
  const retraced=direction>0?e-value:value-e;
  if(retraced<threshold)continue;
  const previous=events.at(-1);
  // A confirmed reversal needs both sufficient travel and elapsed time.
  // The event is attached to the observed extremum, not the later confirmation.
  if(!previous||extreme.time-previous.time>=MOTION_PARAMETERS.minReversalIntervalSeconds){
   events.push({time:extreme.time,pathX:extreme.pathX,pathY:extreme.pathY,segment:extreme.segment});
  }
  anchor=extreme;extreme=point;direction*=-1;
 }
 return events;
}

export function analyzeMotion(samples,width,height){
 const input=Array.isArray(samples)?samples:[];
 const dimensions=finite(width)&&finite(height)&&width>0&&height>0;
 const counts=new Map();
 for(const sample of input)if(finite(sample?.timestampSeconds)&&sample.timestampSeconds>=0)counts.set(sample.timestampSeconds,(counts.get(sample.timestampSeconds)||0)+1);
 const rows=input.map(sample=>{
  const time=finite(sample?.timestampSeconds)&&sample.timestampSeconds>=0?sample.timestampSeconds:null;
  const timestampOK=time!==null&&counts.get(time)===1;
  const personOK=sample?.personCount===undefined||sample.personCount===1;
  const points=Array.isArray(sample?.points)?sample.points:[];
  const reliable=dimensions&&timestampOK&&personOK;
  const arm=reliable?armMetrics(points,width,height):{elbowAngle:null,visibleCount:0};
  const armLengthOK=arm.visibleCount===3&&distance(points[12],points[14],width,height)>=MOTION_PARAMETERS.minArmSegmentPixels&&distance(points[14],points[16],width,height)>=MOTION_PARAMETERS.minArmSegmentPixels;
  const normalized=reliable&&[11,12,16].every(i=>pointIsUsable(points[i]))&&distance(points[11],points[12],width,height)>=MOTION_PARAMETERS.minShoulderPixels;
  const scale=normalized?distance(points[11],points[12],width,height):null;
  return {time,angle:armLengthOK?arm.elbowAngle:null,speed:null,pathX:null,pathY:null,usable:!!armLengthOK,normalized:!!normalized,segment:null,
   rawX:normalized?(points[16].x-points[12].x)*width/scale:null,
   rawY:normalized?(points[16].y-points[12].y)*height/scale:null};
 });
 // Angle smoothing is independent of whether a second shoulder was visible.
 for(const group of segments(rows,'usable')){
  const values=group.map((p,i)=>smoothed(group,'angle',i));
  group.forEach((p,i)=>p.angle=values[i]);
 }
 const groups=segments(rows,'normalized');
 const events=[];let distanceTravelled=0,measuredSeconds=0;
 groups.forEach((group,segment)=>{
  group.forEach((p,i)=>{p.segment=segment;p.pathX=smoothed(group,'rawX',i);p.pathY=smoothed(group,'rawY',i);});
  for(let i=1;i<group.length;i++){
   const a=group[i-1],b=group[i],dt=b.time-a.time;
   const travel=Math.hypot(b.pathX-a.pathX,b.pathY-a.pathY);
   b.speed=travel/dt;distanceTravelled+=travel;measuredSeconds+=dt;
  }
  events.push(...reversals(group));
 });
 const normalizedFrames=rows.filter(r=>r.normalized).length,usable=rows.filter(r=>r.usable).length;
 const speeds=rows.map(r=>r.speed).filter(finite);
 const angles=rows.map(r=>r.angle).filter(finite);
 const fullCycles=groups.reduce((total,group)=>total+Math.max(0,Math.floor((events.filter(e=>e.segment===group[0].segment).length-1)/2)),0);
 const timeline=rows.map(({rawX,rawY,...row})=>row);
 return {
  version:1,
  timeline,
  cycles:{directionChanges:events.length,estimatedCycles:fullCycles,events,label:'Estimated hand-direction changes'},
  quality:{usable,total:rows.length,normalizedFrames,coverage:rows.length?usable/rows.length:0,segments:groups.length,duplicateFrames:rows.filter(r=>r.time!==null&&counts.get(r.time)>1).length},
  summary:{
   elbowRangeDegrees:angles.length?{min:Math.min(...angles),max:Math.max(...angles)}:null,
   averageSpeed:measuredSeconds>0?distanceTravelled/measuredSeconds:null,
   peakSpeed:speeds.length?Math.max(...speeds):null,
   speedUnit:'shoulder widths / second',
   pathUnit:'shoulder widths',
   cycleScope:'Image-space wrist reversals; not confirmed bow strokes or a technique grade.',
  },
  parameters:MOTION_PARAMETERS,
 };
}
