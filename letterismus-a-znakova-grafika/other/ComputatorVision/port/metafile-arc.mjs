import { deviceBezierChords } from '../../../../_runtime/gdi-cubic.mjs';

const quarter = Math.PI/2, cycle = 4*quarter;
const snap = n => Math.round(n*16)/16;

export function arcContour(l,t,r,b,from,to,clockwise,project) {
  // GDI constructs arcs around a snapped center, with the half-width
  // rounded up and the half-height rounded down on the device grid.
  const rx = Math.ceil((r-l)*8)/16, ry = Math.floor((b-t)*8)/16;
  const x = snap((l+r)/2), y = snap((t+b)/2);
  if (!ry) return {points:[],center:[x,y]};
  const angle = ([u,v]) => Math.atan2((y-v)/ry,(u-x)/rx);
  const a = angle(from);
  let end = angle(to);
  const step = clockwise ? -1 : 1;
  if ((end-a)*step <= 1e-10) end += step*cycle;
  return {points:walkArc(x,y,rx,ry,a,end,step,project),center:project?project(x,y):[x,y]};
}

export function angleArcContour(l,t,r,b,start,sweep,project) {
  const x = snap((l+r)/2), y = snap((t+b)/2);
  const rx = Math.ceil((r-l)*8)/16, ry = Math.floor((b-t)*8)/16;
  const a = (start%360)*Math.PI/180;
  const step = Math.sign(sweep)||1;
  const points = [];
  // Windows emits each full turn back to the original start angle
  // before beginning any remaining sweep. This also splits the
  // Bézier at a non-cardinal start on repeated rotations.
  for (let remaining=Math.abs(sweep);remaining>=0;remaining-=360) {
    const turn=walkArc(x,y,rx,ry,a,a+step*Math.min(360,remaining)*Math.PI/180,step,project);
    for (let i=points.length?1:0;i<turn.length;i++) points.push(turn[i]);
    if (remaining<=360) break;
  }
  return points;
}

function walkArc(x,y,rx,ry,a,end,step,project=(x,y)=>[snap(x),snap(y)]) {
  const clockwise = step < 0;
  const point = q => [x+rx*Math.cos(q),y-ry*Math.sin(q)];
  const points = [project(...point(a))];
  while ((end-a)*step > 1e-10) {
    const boundary = (clockwise ? Math.ceil(a/quarter-1e-10)-1 : Math.floor(a/quarter+1e-10)+1)*quarter;
    const next = clockwise ? Math.max(boundary,end) : Math.min(boundary,end);
    const k = 4/3*Math.tan((next-a)/4);
    const start = point(a), finish = point(next);
    const c1 = [start[0]-k*rx*Math.sin(a),start[1]-k*ry*Math.cos(a)];
    const c2 = [finish[0]+k*rx*Math.sin(next),finish[1]+k*ry*Math.cos(next)];
    const chords = deviceBezierChords([...points.at(-1),...project(...c1),...project(...c2),...project(...finish)]);
    for (let i=1;i<chords.length;i++) points.push(chords[i]);
    a = next;
  }
  return points;
}
