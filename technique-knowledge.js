// Teaching summaries are reference material, not training labels or measured facts about a clip.
export const TEACHING_SOURCES = Object.freeze([
  {id:'arm-level',title:'Heather Kaye — bow-arm levels',url:'https://heatherkayeviolin.com/proper-violin-bow-arm-elbow-levels-elbow-elevator/'},
  {id:'contact',title:'Hidersine — point of contact',url:'https://www.hidersine.com/education/technique-videos/violin-technique-videos/item/19-point-of-contact'},
  {id:'tone',title:'Anne Mischakoff / The Instrumentalist — Improving String Tone',url:'https://theinstrumentalist.com/april-may-2023/string-clinic-improving-string-tone/'},
]);
export const STRING_GUIDANCE = Object.freeze({
  G:'G generally uses the highest bow-arm level of the four strings. Move the arm as a coordinated unit rather than lifting only the elbow.',
  D:'D generally uses an arm level below G and above A. Find the plane that lets the bow isolate D without brushing its neighbors.',
  A:'A generally uses an arm level below D and above E. Check the arm together with the bow at the intended bow region.',
  E:'E generally uses the lowest bow-arm level. Let the arm change level rather than forcing the shoulder upward.',
});
export function practiceChecks(context={}) {
  const checks=[];
  if (STRING_GUIDANCE[context.string]) checks.push({text:STRING_GUIDANCE[context.string],source:'arm-level'});
  checks.push({text:'There is no single optimal contact position for this string alone. Match contact point, bow speed, and weight to the intended sound; listen as well as watch.',source:'contact'});
  checks.push({text:'Inspect whether bow travel stays approximately across the string. Elbow opening and closing helps guide the stroke; the required motion changes along the bow.',source:'tone'});
  if(context.exercise==='open-string')checks.push({text:'For this single-string exercise, watch for unintended neighboring-string contact and listen for an even tone. These checks are not established by the arm markers.',source:'arm-level'});
  if(context.exercise==='string-crossings')checks.push({text:'During intentional crossings the arm level should change with the target string; variation alone is not evidence of a mistake.',source:'arm-level'});
  return checks;
}
