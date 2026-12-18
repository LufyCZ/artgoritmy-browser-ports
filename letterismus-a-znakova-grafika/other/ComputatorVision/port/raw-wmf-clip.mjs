const nonempty = ([l,t,r,b]) => r>l&&b>t;
const intersect = (a,b) => [Math.max(a[0],b[0]),Math.max(a[1],b[1]),Math.min(a[2],b[2]),Math.min(a[3],b[3])];
const shift = ([l,t,r,b],dx,dy) => [l+dx,t+dy,r+dx,b+dy];

function subtract(box,hole) {
  const cut=intersect(box,hole);
  if(!nonempty(cut))return [box];
  const [l,t,r,b]=box,[x0,y0,x1,y1]=cut;
  return [[l,t,r,y0],[l,y1,r,b],[l,y0,x0,y1],[x1,y0,r,y1]].filter(nonempty);
}

// Keep clips in the converter's device coordinates, before the final
// bitmap frame is known. The copied state can be saved and restored.
export function rawClipSelect(boxes) {
  return boxes.length?{included:boxes,excluded:[]}:null;
}
export function rawClipRect(state,box,exclude) {
  const {included=null,excluded=[]}=state??{};
  if(exclude)return nonempty(box)?{included,excluded:[...excluded,box]}:state;
  return {included:included?included.map(q=>intersect(q,box)).filter(nonempty):[box].filter(nonempty),excluded};
}
export function rawClipOffset(state,dx,dy,exactX=dx,exactY=dy) {
  if(!state)return null;
  const [x,y]=state.displayAdjust??[0,0];
  return {included:state.included?.map(box=>shift(box,dx,dy))??null,
    excluded:state.excluded.map(box=>shift(box,dx,dy)),
    displayAdjust:[x+exactX-dx,y+exactY-dy]};
}
export function rawClipDisplayOffset(state) {
  const boxes=state?.included??state?.excluded;
  if(!state?.displayAdjust||!boxes?.length)return [0,0];
  // The recorder bounds count each rounded offset. Playback quantizes
  // the moved clip's accumulated fractional origin and keeps its size.
  return state.displayAdjust.map((delta,i)=>{
    const origin=boxes.reduce((min,box)=>Math.min(min,box[i]),Infinity);
    const exact=origin+delta, lower=Math.floor(exact);
    const rounded=exact-lower===0.5?lower+(lower&1):Math.round(exact);
    return rounded-origin;
  });
}
export function rawClipBounds(state,box) {
  if(!state)return box;
  let visible=state.included?state.included.map(q=>intersect(q,box)).filter(nonempty):[box];
  for(const hole of state.excluded){
    visible=visible.flatMap(q=>subtract(q,hole));
    if(visible.length>65536)throw Error('Raw WMF clip is too complex.');
  }
  if(!visible.length)return null;
  const union=visible[0].slice();
  for(const q of visible)for(let i=0;i<4;i++)union[i]=(i<2?Math.min:Math.max)(union[i],q[i]);
  return union;
}
