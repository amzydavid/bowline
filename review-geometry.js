export const REVIEW_POINTS = [
  ['bow1','Bow hair: first visible point'], ['bow2','Bow hair: second visible point'],
  ['bridge1','Bridge: first end'], ['bridge2','Bridge: second end'],
  ['stringBridge','Selected string at the bridge'], ['stringFingerboard','Same string at the fingerboard end'],
  ['rightShoulder','Right shoulder reference (optional)'], ['rightElbow','Right elbow reference (optional)'],
  ['rightWrist','Right wrist reference (optional)'],
];

export function inImage(p) {
  return !!p && Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1;
}
export function pointFromClient(clientX,clientY,rectangle) {
  if (!(rectangle.width > 0 && rectangle.height > 0)) return null;
  const point={x:(clientX-rectangle.left)/rectangle.width,y:(clientY-rectangle.top)/rectangle.height};
  return inImage(point) ? point : null;
}
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const subtract=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const length=a=>Math.hypot(a.x,a.y);

export function measureInstrument(points,width,height) {
  const result={status:'incomplete',issues:[],bowBridgeAngleDegrees:null,contactFraction:null,crossing:null};
  const missing=REVIEW_POINTS.slice(0,6).filter(([key])=>!inImage(points?.[key]));
  if (missing.length) {result.issues.push(`Mark all six instrument points (${6-missing.length}/6 placed).`);return result;}
  if (!(Number.isFinite(width) && Number.isFinite(height) && width>0 && height>0)) {result.status='invalid';result.issues.push('Video dimensions are unavailable.');return result;}
  const pixel=p=>({x:p.x*width,y:p.y*height});
  const b1=pixel(points.bow1),b2=pixel(points.bow2),g1=pixel(points.bridge1),g2=pixel(points.bridge2);
  const s1=pixel(points.stringBridge),s2=pixel(points.stringFingerboard);
  const bow=subtract(b2,b1),bridge=subtract(g2,g1),string=subtract(s2,s1);
  if ([bow,bridge,string].some(v=>length(v)<4)) {
    result.status='invalid';result.issues.push('A marked line is too short. Separate its two points by at least four video pixels.');return result;
  }
  const bridgeDistance=Math.abs(cross(subtract(s1,g1),bridge))/length(bridge);
  const bridgePosition=((s1.x-g1.x)*bridge.x+(s1.y-g1.y)*bridge.y)/(length(bridge)**2);
  if (bridgeDistance>Math.max(4,Math.hypot(width,height)*.015) || bridgePosition<-.15 || bridgePosition>1.15) {
    result.status='invalid';result.issues.push('The string’s bridge point is too far from the marked bridge line. Check those marks.');return result;
  }
  const dot=bow.x*bridge.x+bow.y*bridge.y;
  result.bowBridgeAngleDegrees=Math.acos(Math.max(0,Math.min(1,Math.abs(dot)/(length(bow)*length(bridge)))))*180/Math.PI;
  const denominator=cross(bow,string);
  if (Math.abs(denominator)/(length(bow)*length(string))<.05) {
    result.status='invalid';result.issues.push('The bow and string lines are nearly parallel in this view; the apparent crossing is unstable.');return result;
  }
  const offset=subtract(s1,b1),alongBow=cross(offset,string)/denominator,alongString=cross(offset,bow)/denominator;
  if (alongBow<-1e-8 || alongBow>1+1e-8 || alongString<-1e-8 || alongString>1+1e-8) {
    result.status='invalid';result.issues.push('The two marked segments do not cross between bridge and fingerboard. Check the marks or use a clearer frame.');return result;
  }
  result.status='measured';result.contactFraction=Math.max(0,Math.min(1,alongString));
  result.crossing={x:(b1.x+alongBow*bow.x)/width,y:(b1.y+alongBow*bow.y)/height};
  return result;
}

export function compareToTargets(measurement,targets,context) {
  const checks=[];
  const configured=targets.maxAngleDegrees !== null || targets.contactMin !== null || targets.contactMax !== null;
  if (!configured) return {status:'not-compared',reason:'No exercise-specific targets supplied.',checks};
  if (!context.exercise?.trim() || !context.string || !targets.source?.trim() || !targets.sameView) {
    return {status:'not-compared',reason:'Supply an exercise, selected string, reference source, and confirmation that the targets use the same camera view.',checks};
  }
  if (targets.maxAngleDegrees!==null && (!Number.isFinite(targets.maxAngleDegrees) || targets.maxAngleDegrees<0 || targets.maxAngleDegrees>90)) {
    return {status:'invalid-target',reason:'Alignment target must be between 0 and 90 degrees.',checks};
  }
  const hasContact=targets.contactMin!==null || targets.contactMax!==null;
  if (hasContact && (!Number.isFinite(targets.contactMin) || !Number.isFinite(targets.contactMax) || targets.contactMin<0 || targets.contactMax>1 || targets.contactMin>targets.contactMax)) {
    return {status:'invalid-target',reason:'Supply both contact limits in order, between 0% and 100%.',checks};
  }
  if (measurement.status!=='measured') return {status:'not-compared',reason:'Instrument geometry needs checking before target comparison.',checks};
  if (targets.maxAngleDegrees!==null) checks.push({name:'Projected bow/bridge alignment',value:measurement.bowBridgeAngleDegrees,status:measurement.bowBridgeAngleDegrees<=targets.maxAngleDegrees?'within':'outside'});
  if (hasContact) checks.push({name:'Apparent crossing band',value:measurement.contactFraction,status:measurement.contactFraction>=targets.contactMin && measurement.contactFraction<=targets.contactMax?'within':'outside'});
  return {status:checks.every(c=>c.status==='within')?'within-supplied-targets':'outside-supplied-targets',reason:'Comparison to supplied image-space targets only; this is not an automatic technique grade.',checks};
}

export function armReferenceErrors(points,ai,width,height) {
  if (!(Number.isFinite(width) && Number.isFinite(height) && width>0 && height>0))return [];
  return ['rightShoulder','rightElbow','rightWrist'].flatMap(joint=>{
    const manual=points?.[joint],prediction=ai?.joints?.[joint];
    if (!inImage(manual) || !inImage(prediction) || !prediction.passesOverlayThreshold) return [];
    const errorPixels=Math.hypot((manual.x-prediction.x)*width,(manual.y-prediction.y)*height);
    return [{joint,errorPixels,diagonalFraction:errorPixels/Math.hypot(width,height)}];
  });
}
