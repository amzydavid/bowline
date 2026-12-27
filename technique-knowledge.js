// Original short teaching summaries, not copied lessons or independent labels.
export const TEACHERS=Object.freeze([
  {id:'heather-kaye',name:'Heather Kaye',profile:'https://heatherkayeviolin.com/proper-violin-bow-arm-elbow-levels-elbow-elevator/'},
  {id:'zlata-brouwer',name:'Zlata Brouwer',profile:'https://iclassical-academy.com/course-violin/zlata-brouwer/upgrade-your-bow-technique/'},
]);
export const TEACHING_SOURCES = Object.freeze([
  {id:'arm-level',teacher:'heather-kaye',title:'Heather Kaye — bow-arm levels',url:'https://heatherkayeviolin.com/proper-violin-bow-arm-elbow-levels-elbow-elevator/'},
  {id:'arm-motion',teacher:'heather-kaye',title:'Heather Kaye — bow-arm mechanics and straight bows',url:'https://heatherkayeviolin.com/how-to-make-the-best-tone-sound-on-the-violin/'},
  {id:'tone',teacher:'zlata-brouwer',title:'Zlata Brouwer — straight-bow practice',url:'https://www.violinlounge.com/blog/how-to-bow-straight-on-the-violin-without-looking'},
  {id:'contact',teacher:'zlata-brouwer',title:'Zlata Brouwer — contact points and intended sound',url:'https://www.violinlounge.com/blog/color-your-sound-by-bowing-on-different-contact-points'},
  {id:'intentional-variation',teacher:'zlata-brouwer',title:'Zlata Brouwer — intentional variations in bow path',url:'https://www.violinlounge.com/blog/you-dont-have-to-bow-straight-says-itzhak-perlman'},
]);
export const STRING_GUIDANCE = Object.freeze({
  G:'G generally uses the highest bow-arm level of the four strings. Coordinate the whole bowing arm.',
  D:'D generally uses an arm level below G and above A. Find a plane that isolates the intended string.',
  A:'A generally uses an arm level below D and above E. Consider the whole arm, not one joint alone.',
  E:'E generally uses the lowest bow-arm level. Compare the arm as a coordinated unit.',
});
export function practiceChecks(context={}) {
  const checks=[];
  if (STRING_GUIDANCE[context.string]) checks.push({text:STRING_GUIDANCE[context.string],source:'arm-level'});
  checks.push({text:'Choose a sounding lane for the phrase, duration, and dynamic. Contact changes can be intentional; a moving contact point is not automatically wrong.',source:'contact'});
  checks.push({text:'For basic straight-bow practice, inspect the bow against the string/bridge while the arm, wrist, and fingers coordinate. A static arm shape is not the objective.',source:'tone'});
  if(context.exercise==='open-string')checks.push({text:'Use slow open-string strokes as a control exercise; check the bow path in a mirror or recording.',source:'tone'});
  if(context.exercise==='string-crossings')checks.push({text:'Let the arm change level with the intended string. Variation alone is not a mistake.',source:'arm-level'});
  return checks;
}
