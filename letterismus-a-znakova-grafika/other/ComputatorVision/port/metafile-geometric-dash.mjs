const stock = [null,[3,1],[1,1],[3,1,1,1],[3,1,1,1,1,1]];
const snap = n => Math.round(n*16)/16;
const EPSILON = 1e-8;
const MAX_DASH_STEPS = 250_000;
const same = (a,b) => a[0]===b[0] && a[1]===b[1];

export function geometricDashPattern(kind,width,cap,custom) {
  // Standard styles express the whole visible dash in pen widths.
  // Custom styles instead describe the centerline, before caps are added.
  const steps = custom ?? stock[kind].map((n,i)=>width*(n+(cap===2 ? 0 : i%2 ? 1 : -1)));
  const ends = [], dots = [];
  let length = 0;
  for (const n of steps) {
    if (!n) dots.push(length);
    ends.push(length+=n);
  }
  return {ends,dots,period:steps.length%2 ? 2*length : length,length};
}

function dashAt({ends,period,length},distance) {
  let phase = distance%period;
  if (period-phase<=EPSILON) phase=0;
  const oddCycle = phase>=length-EPSILON;
  if (oddCycle) phase=Math.max(0,phase-length);
  let lo=0, hi=ends.length;
  while (lo<hi) {
    const m=(lo+hi)>>1;
    if (ends[m]<=phase+EPSILON) lo=m+1;
    else hi=m;
  }
  return {paint:!(lo%2)!==oddCycle, remaining:ends[lo]-phase};
}

// Determine the part of a chord near the output. The skipped section still
// advances the phase. This avoids walking billions of tiny dashes offscreen.
function visibleInterval(a,b,width,height,pad) {
  let first=0, last=1;
  for (let i=0;i<2;i++) {
    const d=b[i]-a[i], min=-pad, max=(i?height:width)+pad;
    if (!d) {
      if (a[i]<min || a[i]>max) return null;
      continue;
    }
    const l=(min-a[i])/d, r=(max-a[i])/d;
    first=Math.max(first,Math.min(l,r));
    last=Math.min(last,Math.max(l,r));
    if (last<=first) return null;
  }
  return [first,last];
}

export function geometricDashRuns(points,closed,pattern,sx,sy,width,height,pad) {
  const runs=[], dots=[];
  let run=null;
  let distance=0, steps=0;
  for (let i=0;i<(closed?points.length:points.length-1);i++) {
    const a=points[i], b=points[(i+1)%points.length];
    const dx=b[0]-a[0], dy=b[1]-a[1];
    const length=Math.hypot(dx/sx,dy/sy);
    if (!length) continue;
    if (!Number.isFinite(length)) return null;
    const interval=visibleInterval(a,b,width,height,pad);
    if (!interval) {
      run=null;
      distance=(distance+length)%pattern.period;
      continue;
    }
    const [first,last]=interval.map(t=>t*length);
    // If an extreme affine scale projects more dashes than we can
    // represent, reject the drawing instead of hanging on a tiny step.
    if ((last-first)/pattern.period > MAX_DASH_STEPS) return null;
    if (first) run=null;
    const point = at => at===0?a:at===length?b:[snap(a[0]+dx*at/length),snap(a[1]+dy*at/length)];
    for (const offset of pattern.dots) {
      const initial=offset+Math.ceil((distance+first-offset-EPSILON)/pattern.period)*pattern.period-distance;
      for (let at=initial;at<last-EPSILON;at+=pattern.period) {
        if (++steps>MAX_DASH_STEPS) return null;
        dots.push({point:point(Math.max(first,at)),direction:[dx,dy]});
        if (at+pattern.period===at) break;
      }
    }
    for (let at=first;at<last;) {
      if (++steps>MAX_DASH_STEPS) return null;
      const dash=dashAt(pattern,distance+at);
      const boundary=at+dash.remaining;
      const end=Math.min(last,boundary);
      if (end<=at) break;
      if (dash.paint) {
        if (!run) {
          run={points:[point(at)],closed:false};
          runs.push(run);
        }
        run.points.push(point(end));
      }
      if (boundary<=last || last<length) run=null;
      at=end;
    }
    distance=(distance+length)%pattern.period;
  }
  if (closed && runs.length && same(runs[0].points[0],points[0]) &&
      same(runs.at(-1).points.at(-1),points[0])) {
    if (runs.length===1) runs[0].closed=true;
    else {
      const tail=runs.pop();
      runs[0].points=tail.points.concat(runs[0].points.slice(1));
    }
  }
  return {runs,dots};
}
