import { paintContours } from './PolygonFill.js';

const f=Math.fround;
const add=(a,b)=>f(a+b), sub=(a,b)=>f(a-b), mul=(a,b)=>f(a*b), div=(a,b)=>f(a/b);
const dot=(a,b)=>add(mul(a[0],b[0]),mul(a[1],b[1]));
const cross=(a,b)=>sub(mul(a[0],b[1]),mul(a[1],b[0]));
const plus=(a,b)=>[add(a[0],b[0]),add(a[1],b[1])];
const minus=(a,b)=>[sub(a[0],b[0]),sub(a[1],b[1])];
const scale=(v,n)=>[mul(v[0],n),mul(v[1],n)];
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];

export function normalizeStrokeCoordinate(coordinate, inputOffset=0, outputOffset=0.5) {
  const target=add(Math.floor(add(coordinate,inputOffset)),outputOffset);
  // Pisces computes a float adjustment and adds it to the old endpoint.
  // Coordinates that snap to the same point can still differ by one ulp.
  return add(coordinate,sub(target,coordinate));
}

function miter(point, incoming, outgoing, inOffset, outOffset, limitSquared) {
  if(same(inOffset,outOffset))return;
  const start=plus(minus(point,incoming),inOffset);
  const end=plus(plus(point,outgoing),outOffset);
  const a=minus(plus(point,inOffset),start), b=minus(plus(point,outOffset),end);
  const t=div(cross(minus(end,start),b),cross(a,b));
  const result=plus(start,scale(a,t)), delta=minus(result,point);
  if(dot(delta,delta)<limitSquared)return result;
}

// Forward differences flatten the round cap in the same 8×8 sample space as the scan.
function appendCubic(path,p0,p1,p2,p3){
  const first=scale(p0,8), last=scale(p3,8);
  const diffs=[0,1].map(i=>{
    const a=first[i], b=mul(p1[i],8), c=mul(p2[i],8), d=last[i];
    const c1=mul(3,sub(b,a)), c2=mul(3,sub(sub(c,b),sub(b,a)));
    const c3=sub(sub(sub(d,a),c1),c2), step3=div(mul(6,c3),512);
    return [add(add(div(c3,512),div(c2,64)),div(c1,8)),add(step3,div(mul(2,c2),64)),step3];
  });
  let current=first, steps=8;
  while(steps>0){
    while(diffs.some(d=>Math.abs(d[1])>20)){
      for(const d of diffs){d[2]=div(d[2],8);d[1]=sub(div(d[1],4),d[2]);d[0]=div(sub(d[0],d[1]),2);}
      steps*=2;
    }
    while(steps%2===0&&diffs.every(d=>Math.abs(d[0])<=8)){
      for(const d of diffs){d[0]=add(mul(2,d[0]),d[1]);d[1]=mul(4,add(d[1],d[2]));d[2]=mul(8,d[2]);}
      steps/=2;
    }
    current=--steps?plus(current,diffs.map(d=>d[0])):last;
    path.push(scale(current,0.125));
    for(const d of diffs){d[0]=add(d[0],d[1]);d[1]=add(d[1],d[2]);}
  }
}

function roundPoint(point,r){
  const inset=mul(f(0.5522847498307933),r);
  const rotate=(a,i)=>i===0?a:i===1?[-a[1],a[0]]:i===2?[-a[0],-a[1]]:[a[1],-a[0]];
  const path=[plus(point,[0,-r])];
  for(let i=0;i<4;i++){
    const [a,b,c,d]=[[0,-r],[inset,-r],[r,-inset],[r,0]].map(p=>plus(point,rotate(p,i)));
    appendCubic(path,a,b,c,d);
  }
  return path;
}

// Processing submits a closed GeneralPath with miter joins and round caps.
// Compute the two offset contours in binary32; indent the inside of a turn
// through the centerline so the nonzero rule resolves short and crossing edges.
export function strokeContours(vertices, weight, normalize=normalizeStrokeCoordinate) {
  const v=vertices.map(p=>p.map(coordinate=>normalize(coordinate)));
  const r=(weight||0.5)/2, limitSquared=mul(mul(10,r),mul(10,r));
  if(v.length===1)return [roundPoint(v[0],r)];
  // Pisces emits the closing line only if the normalized last point is
  // different from the first. Explicit zero-length lines still get its
  // synthetic [1, 0] direction. An extra closing one changes the miter.
  const count=v.length-Number(same(v[0],v.at(-1)));
  const directions=Array.from({length:count},(_,i)=>{
    const d=minus(v[(i+1)%v.length],v[i]);
    return same(d,[0,0])?[1,0]:d;
  });
  const offsets=directions.map(d=>{
    const len=f(Math.sqrt(dot(d,d)));
    return [div(mul(d[1],r),len),div(mul(-d[0],r),len)];
  });
  const positive=[plus(v[0],offsets[0])], negative=[minus(v[0],offsets[0])];
  for(let i=0;i<count;i++){
    const j=(i+1)%count, p=v[(i+1)%v.length], a=directions[i], b=directions[j], na=offsets[i], nb=offsets[j];
    positive.push(plus(p,na));negative.push(minus(p,na));
    const turn=cross(a,b), side=turn>0?1:-1;
    const corner=miter(p,a,b,scale(na,side),scale(nb,side),limitSquared);
    if(side>0){if(corner)positive.push(corner);negative.push(p);}
    else{if(corner)negative.push(corner);positive.push(p);}
    positive.push(plus(p,nb));negative.push(minus(p,nb));
  }
  return [positive,negative.reverse()];
}

export function paintStroke(pixels,width,height,vertices,weight,color) {
  paintContours(pixels,width,height,strokeContours(vertices,weight),color);
}
