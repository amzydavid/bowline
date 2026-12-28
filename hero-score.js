// Visual transcription of the supplied image. The crop has no clef or key
// signature, so these are staff positions, not inferred pitch names.
export const SCORE_NOTES = [
  [80,123], [99,116], [118,109], [138,103],
  [167,96], [186,103], [205,109], [225,116],
  [244,123], [263,116], [282,109], [301,103],
  [329,96], [349,103], [368,109], [388,116],
  [407,123], [426,116], [446,109], [465,103],
  [493,96], [512,103], [531,109], [551,116],
  [570,120], [589,113], [609,106], [628,99],
  [668,93], [687,100], [706,107], [725,113],
];
export const TEMPO = 85;
// Decorative travel speed is independent of the printed musical tempo.
export const VISUAL_SPEED = 2.5;

export function setupHeroScore(container) {
  const ns = 'http://www.w3.org/2000/svg';
  const element = (name, attributes, parent, text) => {
    const node = document.createElementNS(ns, name);
    Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
    if (text) node.textContent = text;
    parent.append(node); return node;
  };
  const flow = document.createElement('div');
  flow.className = 'score-flow';
  flow.style.setProperty('--score-duration',`${36 * 60 / TEMPO / VISUAL_SPEED}s`);
  container.append(flow);
  const svg = element('svg', {viewBox:'62 6 676 102', 'aria-hidden':'true'}, flow);
  const staff = element('g', {class:'score-staff'}, svg);
  [50,57,64,71,78].forEach(y => element('line', {x1:0, x2:780, y1:y, y2:y}, staff));
  [67,153,238,316,400,484,567,645,735,738].forEach(x => element('line', {x1:x,x2:x,y1:50,y2:78}, staff));
  element('text', {x:13,y:61,class:'score-time'}, svg, '4');
  element('text', {x:13,y:75,class:'score-time'}, svg, '4');
  const tempo = element('g', {class:'score-tempo'}, svg);
  element('ellipse', {cx:79,cy:24,rx:3.2,ry:2.2,transform:'rotate(-20 79 24)'}, tempo);
  element('line', {x1:82,x2:82,y1:11,y2:24}, tempo);
  element('text', {x:89,y:27}, tempo, '= 85');
  // Opening whole-measure rest, then eight measures of four quarter notes.
  element('rect', {x:38,y:57,width:10,height:4,class:'score-rest'}, svg);
  SCORE_NOTES.forEach(([x, originalY], index) => {
    const y = originalY - 29;
    const group = element('g', {class:'score-note'}, svg);
    group.style.setProperty('--note-delay',`${(index+4)*60/TEMPO/VISUAL_SPEED}s`);
    for (let ledger = 85; ledger <= y + 2; ledger += 7) {
      element('line', {x1:x-7,x2:x+7,y1:ledger,y2:ledger,class:'score-ledger'}, group);
    }
    element('line', {x1:x+3.6,x2:x+3.6,y1:y-26,y2:y}, group);
    element('ellipse', {cx:x,cy:y,rx:4.5,ry:3,transform:`rotate(-20 ${x} ${y})`}, group);
  });
  // Crop the opening/rest margin visually, keeping every supplied note's
  // vertical placement. Four tight tiles fill a wide viewport during travel.
  // Advancing exactly one tile makes the wrap seamless.
  for (let index = 0; index < 3; index++) {
    const copy = svg.cloneNode(true);
    copy.classList.add('score-copy'); flow.append(copy);
  }
}
