import { ovalContour } from './metafile-oval.mjs';

const snapRadius = (r,round) => round(r*16-1e-10)/16;
const half = n => Math.sign(n)*Math.round(Math.abs(n)*2)/2;
const same = (a,b) => a[0]===b[0] && a[1]===b[1];
const direction = (a,b) => [b[0]-a[0],b[1]-a[1]];
const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
const snap = n => Math.round(n*16)/16;

export function wideStroke(points,closed,xRadius,yRadius,{cap=0,join=0,limit=10,extended=false,dotDirection=null}={}) {
  const rx = snapRadius(xRadius,Math.ceil), ry = snapRadius(yRadius,Math.round);
  if (!rx || !ry) return [];
  const path = points.filter((p,i)=>!i || !same(p,points[i-1]));
  if (closed && path.length>1 && same(path[0],path.at(-1))) path.pop();
  if (path.length<2 && (!dotDirection || !path.length || cap===2)) return [];
  const tiny = Math.max(rx,ry)<0.75;
  const pen = ovalContour(-rx,-ry,rx,ry).slice(0,-1).reverse()
    .map(p=>tiny?p.map(half):p);
  const count = pen.length;
  const offsets = pen.map(([x,y])=>[half(x),half(y)]);
  const custom = extended && (cap!==0 || join!==0);
  const opposite = ({index,vector}) => ({index:(index+count/2)%count,vector:vector.map(n=>-n)});
  // Straight sides use half-pixel support points. Resolve an exact tie
  // against the finer cap polygon before walking the round join.
  const support = ([dx,dy]) => {
    let best = 0, score = -Infinity, fineScore = -Infinity;
    for (let i=0;i<count;i++) {
      const [x,y] = pen[i], [u,v] = pen[best];
      const [ox,oy] = offsets[i];
      const dot = ox*dy-oy*dx, fine = x*dy-y*dx;
      if (dot>score || (dot===score && (fine>fineScore ||
          (fine===fineScore && (x>u || (x===u && y>v)))))) {
        best = i;
        score = dot;
        fineScore = fine;
      }
    }
    if (!custom) return {index:best,vector:offsets[best]};
    // Non-round geometric pen variants quantize the perpendicular
    // offsets rather than always taking a vertex of the round nib.
    const length = Math.hypot(dx/xRadius,dy/yRadius);
    const ideal = [xRadius*(dy/yRadius)/length,-yRadius*(dx/xRadius)/length];
    const vector = ideal.map((n,i)=>{
      const radius = i ? yRadius : xRadius, q = Math.abs(n)/radius;
      const inset = q<0.25 ? 1/8 : q<0.95 ? 1/16 : 0;
      return half(Math.sign(n)*Math.max(0,Math.abs(n)-inset));
    });
    return {index:best,vector};
  };
  const add = (out,[x,y],[dx,dy]) => out.push([x+dx,y+dy]);
  const bend = (out,p,from,to) => {
    if (from.index===to.index) {
      add(out,p,to.vector);
      return;
    }
    if (custom) add(out,p,pen[from.index]);
    for (let i=(from.index+count-1)%count;i!==to.index;i=(i+count-1)%count) add(out,p,pen[i]);
    if (custom) add(out,p,pen[to.index]);
    add(out,p,to.vector);
  };
  const offsetEnd = ([x,y],[dx,dy],sign) => {
    const length = Math.hypot(dx/xRadius,dy/yRadius);
    return [snap(x+sign*dx/length),snap(y+sign*dy/length)];
  };
  if (dotDirection) {
    const center=path[0];
    if (!cap) return [pen.map(([x,y])=>[center[0]+x,center[1]+y])];
    const a=offsetEnd(center,dotDirection,-1), b=offsetEnd(center,dotDirection,1);
    const [x,y]=support(dotDirection).vector;
    return [[[a[0]+x,a[1]+y],[a[0]-x,a[1]-y],[b[0]-x,b[1]-y],[b[0]+x,b[1]+y]]];
  }
  function miter(p,a,b,incoming,outgoing) {
    const det = cross(incoming,outgoing);
    if (!det) return null;
    const lenA = Math.hypot(incoming[0]/xRadius,incoming[1]/yRadius);
    const lenB = Math.hypot(outgoing[0]/xRadius,outgoing[1]/yRadius);
    const cos = ((incoming[0]/xRadius)*(outgoing[0]/xRadius) +
                 (incoming[1]/yRadius)*(outgoing[1]/yRadius))/(lenA*lenB);
    if (2 > limit*limit*(1+cos)) return null;
    const d = cross(direction(a.vector,b.vector),outgoing)/det;
    return [snap(p[0]+a.vector[0]+d*incoming[0]),snap(p[1]+a.vector[1]+d*incoming[1])];
  }
  function side(seq,dirs,supports,out) {
    if (!closed) {
      const start = cap===1 ? offsetEnd(seq[0],dirs[0],-1) : seq[0];
      add(out,start,supports[0].vector);
      if (!cap) bend(out,start,supports[0],opposite(supports[0]));
      else add(out,start,opposite(supports[0]).vector);
    }
    for (let i=closed?0:1;i<seq.length;i++) {
      const previous = (i+dirs.length-1)%dirs.length;
      const a = opposite(supports[previous]);
      const p = !closed && cap===1 && i===dirs.length ? offsetEnd(seq[i],dirs[previous],1) : seq[i];
      add(out,p,a.vector);
      if (!closed && i===dirs.length) continue;
      const b = opposite(supports[i]);
      if (a.index===b.index && same(a.vector,b.vector)) continue;
      if (cross(dirs[previous],dirs[i])<=0) {
        if (!join) bend(out,p,a,b);
        else {
          const point = join===2 ? miter(p,a,b,dirs[previous],dirs[i]) : null;
          if (point) out.push(point);
          add(out,p,b.vector);
        }
      } else {out.push(p);add(out,p,b.vector);}
    }
  }
  function strokeSide(seq,out) {
    const n = closed?seq.length:seq.length-1;
    const dirs = Array.from({length:n},(_,i)=>direction(seq[i],seq[(i+1)%seq.length]));
    side(seq,dirs,dirs.map(support),out);
  }
  const out=[], back=closed?[]:out;
  strokeSide(path,out);
  strokeSide(path.slice().reverse(),back);
  return closed?[out,back]:[out];
}
