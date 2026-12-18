import {ellipsePath,penBoundary,polygonFootprint,sweptContour,unit} from '../../../../_runtime/gdi-ellipse-path.mjs';

export function drawGdiEllipse(bitmap,l,t,r,b,color) {
  if(r<=l||b<=t)return;
  if(r-l===1&&b-t===1)return;
  if(r-l===1||b-t===1){bitmap.rectangle(l,t,r,b,color);return;}
  const points=ellipsePath(l,t,r,b);

  {
    const first=Math.max(0,t),last=Math.min(bitmap.height,b-1);
    const starts=new Float64Array(Math.max(0,last-first)).fill(Infinity);
    const ends=new Float64Array(starts.length).fill(-Infinity);
    for(let i=1;i<points.length;i++){
      const [x0,y0]=points[i-1],[x1,y1]=points[i];
      if(y0===y1)continue;
      for(let row=Math.max(first,Math.ceil(Math.min(y0,y1)/unit));row<Math.min(last,Math.ceil(Math.max(y0,y1)/unit));row++){
        const at=(x0+(x1-x0)*(row*unit-y0)/(y1-y0))/unit;
        const j=row-first;
        if(at<starts[j])starts[j]=at;
        if(at>ends[j])ends[j]=at;
      }
    }
    for(let i=0;i<starts.length;i++)if(starts[i]<ends[i]){
      bitmap.rectangle(Math.ceil(starts[i]),first+i,Math.ceil(ends[i]),first+i+1,color);
    }
  }

  visitCosmeticEllipsePath(points,bitmap.width,bitmap.height,(x,y)=>bitmap.set(x,y,color));
}

function visitCosmeticEllipsePath(points,width,height,visit){
  for(let i=1;i<points.length;i++){
    visitCosmeticSegment(points[i-1],points[i],width,height,visit);
  }
}

// A cosmetic pen hits when its path exits the half-pixel diamond,
// regardless of whether the caller paints or inverts the hit.
function visitCosmeticSegment(a,b,width,height,visit){
  const [x0,y0]=a,dx=b[0]-x0,dy=b[1]-y0;
  if(!dx&&!dy)return;
  const diagonal=Math.abs(dx)===Math.abs(dy),steep=Math.abs(dy)>Math.abs(dx);
  const major0=steep?y0:x0,majorDelta=steep?dy:dx;
  const minor0=steep?x0:y0,minorDelta=steep?dx:dy;
  const major1=major0+majorDelta,limit=steep?height:width;
  const left=8,right=2,top=1,bottom=4;
  // Fractional path probes distinguish the vertex ties by direction.
  let corners;
  if(diagonal)corners=dy>0?bottom:dx>0?right:left;
  else if(steep)corners=right|(dy>0?bottom:0);
  else corners=bottom|(dx>0?right:0);
  const radius=unit/2,epsilon=1e-8; // Only absorbs interpolation round-off in 1/16 px coordinates.
  const du=dx+dy,dv=dx-dy;
  for(let major=Math.max(0,Math.floor(Math.min(major0,major1)/unit));
      major<=Math.min(limit-1,Math.ceil(Math.max(major0,major1)/unit));major++){
    const atMajor=(major*unit-major0)/majorDelta;
    const atMinor=(minor0+minorDelta*atMajor)/unit;
    for(let minor=Math.floor(atMinor-epsilon);minor<=Math.ceil(atMinor+epsilon);minor++){
      const x=steep?minor:major,y=steep?major:minor;
      if(x<0||y<0||x>=width||y>=height)continue;
      const rx=x0-x*unit,ry=y0-y*unit;
      // |x|+|y| <= radius is the intersection of two slabs,
      // one in x+y and one in x-y.
      let enter=-Infinity,exit=Infinity,miss=false;
      for(const [offset,delta] of [[rx+ry,du],[rx-ry,dv]]){
        if(!delta){if(Math.abs(offset)>radius)miss=true;continue;}
        const t0=(-radius-offset)/delta,t1=(radius-offset)/delta;
        enter=Math.max(enter,Math.min(t0,t1));exit=Math.min(exit,Math.max(t0,t1));
      }
      if(miss||enter>exit||exit<0||exit>1)continue;
      const inside=t=>{
        const x=rx+dx*t,y=ry+dy*t,distance=Math.abs(x)+Math.abs(y);
        if(distance<radius-epsilon)return true;
        if(distance>radius+epsilon)return false;
        if(Math.abs(x)<epsilon)return Boolean(corners&(y<0?top:bottom));
        if(Math.abs(y)<epsilon)return Boolean(corners&(x>0?right:left));
        // A diagonal can travel along a lower edge rather than merely
        // crossing it. Only its parallel lower edge is inclusive.
        return diagonal&&y>0&&(dx===dy?x<0:x>0);
      };
      // Start on an included vertex or finish on an excluded edge to
      // count a boundary exit. A shared path vertex is not an extra hit.
      if((exit===0&&!inside(0))||(exit===1&&inside(1)))continue;
      if(inside((enter+exit)/2))visit(x,y);
    }
  }
}

export function drawGdiEllipseOutline(bitmap,l,t,r,b,color){
  if(r<=l||b<=t)return;
  if(r-l===1||b-t===1){
    // The XOR pen traverses the coincident sides in opposing directions.
    // Their interiors cancel, leaving only the two endpoints.
    if(r-l>1||b-t>1){bitmap.set(l,t,color);bitmap.set(r-1,b-1,color);}
    return;
  }
  const points=ellipsePath(l,t,r,b),pixels=new Set(),{width,height}=bitmap;
  const toggle=(x,y)=>{const i=y*width+x;if(pixels.has(i))pixels.delete(i);else pixels.add(i);};
  visitCosmeticEllipsePath(points,width,height,toggle);
  for(const i of pixels)bitmap.set(i%width,Math.floor(i/width),color);
}

// Each painted feather contour includes its interior. A wide contour
// can collapse to one axis before the next contour is laid down.
export function drawWideEllipseFootprint(bitmap,l,t,r,b,color,width){
  if(r<=l||b<=t)return;
  const boundary=penBoundary(width);
  if(r-l===1||b-t===1){
    // The collapsed wide ellipse paints an axis-aligned pen band
    // between inset round caps. A single point paints just the cap.
    const lo=Math.floor(width/2),hi=width-lo;
    // Broad horizontal bands stop at the right cap's tangent. Narrow
    // pens still cover the final column with the band itself.
    if(r-l>1)bitmap.rectangle(l,t-lo,width<=6?r:r-1,t+hi,color);
    if(b-t>1)bitmap.rectangle(l-lo,t,l+hi,b,color);
    const radius=width*unit/2,vertical=r-l===1&&b-t>1;
    const cap=(x,y)=>{
      const points=boundary.caps.map(([dx,dy])=>{
        // The widened path reaches the full radius perpendicular to
        // the band. The upper cap keeps its inset left tip.
        if(vertical&&dy===0&&(dx>0||y!==t))dx=Math.sign(dx)*radius;
        if(!vertical&&dx===0)dy=Math.sign(dy)*radius;
        return [x*unit+dx,y*unit+dy];
      });
      polygonFootprint(bitmap,points,color);
    };
    cap(l,t);
    if(r-l>1||b-t>1)cap(r-1,b-1);
    return;
  }
  const points=ellipsePath(l,t,r,b,true).slice(0,-1);
  polygonFootprint(bitmap,sweptContour(points,boundary),color);
}
