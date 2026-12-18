const fixed=x=>Math.floor(x*16+.5)/16;

// Microsoft's hybrid forward differencing criterion (US5367617A) uses the
// largest component of the two second differences at the ends. Apply it
// directly during subdivision, which yields the same dyadic intervals as
// the patent's hybrid stepping. Windows uses a slightly tighter bound
// while both control-point extents fit below 1024 pixels. The two
// thresholds are compared in the six-times second-difference basis.
export function bezierChords(coords) {
  const p=[0,2,4,6].map(i=>[coords[i],coords[i+1]]), out=[p[0].map(fixed)];
  const xs=p.map(([x])=>x),ys=p.map(([,y])=>y);
  const small=Math.max(...xs)-Math.min(...xs)<1024&&Math.max(...ys)-Math.min(...ys)<1024;
  const bound=small ? 4-1/256 : 4;
  const mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2];
  function split(a,b,c,d,depth) {
    const error=Math.max(
      Math.abs(a[0]-2*b[0]+c[0]),Math.abs(a[1]-2*b[1]+c[1]),
      Math.abs(d[0]-2*c[0]+b[0]),Math.abs(d[1]-2*c[1]+b[1]));
    if(depth===16||6*error<=bound){out.push(d.map(fixed));return;}
    const ab=mid(a,b),bc=mid(b,c),cd=mid(c,d),abc=mid(ab,bc),bcd=mid(bc,cd),center=mid(abc,bcd);
    split(a,ab,abc,center,depth+1);
    split(center,bcd,cd,d,depth+1);
  }
  split(...p,0);
  return out;
}

// GDI's small-curve path walks the endpoints in fixed-point instead of
// reevaluating the exact polynomial. In 28.4 coordinates the initial
// search retains 10 fractional bits and defers the curvature shifts.
// The walking phase adds three fractional bits, but cannot undo the
// earlier truncations.
//
// The fixed-point representation follows the independently documented
// pillow-wmf model and is checked against this repo's Win32 captures.
export function deviceBezierChords(coords) {
  const fix=coords.map(x=>Math.floor(x*16+.5));
  for(let i=0;i<2;i++){
    const axis=[fix[i],fix[i+2],fix[i+4],fix[i+6]];
    if(Math.max(...axis)-Math.min(...axis)>=16384)return largeDeviceChords(fix);
  }
  const channels=[0,1].map(i=>{
    const a=fix[i],b=fix[i+2],c=fix[i+4],d=fix[i+6];
    return {position:a*1024,step:(d-a)*1024,back:(a-2*b+c)*6144,front:(b-2*c+d)*6144};
  });
  const tolerance=0xffc0;
  let intervals=1,scale=1;
  const error=()=>Math.max(
    Math.abs(channels[0].front),Math.abs(channels[0].back),
    Math.abs(channels[1].front),Math.abs(channels[1].back));
  while(error()>tolerance*scale){
    scale*=4;
    intervals*=2;
    for(const a of channels){
      a.front=Math.floor((a.front+a.back)/2);
      a.step=Math.floor((a.step-Math.floor(a.front/scale))/2);
    }
  }
  for(const a of channels){
    a.position*=8;
    a.step*=8;
    a.front=Math.floor(a.front*8/scale);
    a.back=Math.floor(a.back*8/scale);
  }
  const points=[fix.slice(0,2).map(p=>p/16)];
  while(intervals){
    for(const a of channels){
      a.position+=a.step;
      a.step+=a.front;
      [a.front,a.back]=[2*a.front-a.back,a.front];
    }
    points.push(channels.map(({position})=>Math.floor((position+4096)/8192)/16));
    if(--intervals===0)break;
    if(error()>tolerance*8){
      intervals*=2;
      for(const a of channels){
        a.front=Math.floor((a.front+a.back)/8);
        a.back=Math.floor(a.back/4);
        a.step=Math.floor((a.step-a.front)/2);
      }
    }
    while(intervals%2===0&&channels.every(({front,back})=>Math.max(Math.abs(back),Math.abs(2*front-back))<=2*tolerance)){
      intervals/=2;
      for(const a of channels){
        a.step=2*a.step+a.front;
        a.back*=4;
        a.front=8*a.front-a.back;
      }
    }
  }
  return points;
}

// Large curves use a second walk at a coarser tolerance. Its intervals
// are converted back to 28.4 control points before the fine subdivision.
// Preserve the extra 28 bits without dropping them on large coordinates.
function largeDeviceChords(fix) {
  const unit=1n<<28n;
  const from=([a,b,c,d])=>{
    a=BigInt(a);b=BigInt(b);c=BigInt(c);d=BigInt(d);
    return {p:a*unit,v:(d-a)*unit,r:6n*(b-2n*c+d)*unit,l:6n*(a-2n*b+c)*unit};
  };
  const abs=x=>x<0n?-x:x;
  const within=(a,limit)=>abs(a.r)<=limit&&abs(a.l)<=limit;
  function half(axes) {
    for(const a of axes){
      a.r=(a.r+a.l)>>3n;
      a.l>>=2n;
      a.v=(a.v-a.r)>>1n;
    }
  }
  function prepare(axes,limit) {
    let count=1;
    while(!axes.every(a=>within(a,limit))){
      half(axes);
      count*=2;
    }
    return count;
  }
  function advance(axes,count,limit) {
    for(const a of axes){
      a.p+=a.v;
      a.v+=a.r;
      [a.r,a.l]=[2n*a.r-a.l,a.r];
    }
    if(--count===0)return 0;
    if(!axes.every(a=>within(a,limit))){
      half(axes);
      count*=2;
    }
    const parent=limit/4n;
    while(count%2===0&&axes.every(a=>abs(a.l)<=parent&&abs(2n*a.r-a.l)<=parent)){
      count/=2;
      for(const a of axes){
        a.v=2n*a.v+a.r;
        a.l*=4n;
        a.r=8n*a.r-a.l;
      }
    }
    return count;
  }
  const round=x=>(x+unit/2n)>>28n;
  const outer=[0,1].map(i=>from([fix[i],fix[i+2],fix[i+4],fix[i+6]]));
  const coarseLimit=196608n*unit,fineLimit=64n*unit;
  let left=prepare(outer,coarseLimit);
  const pts=[fix.slice(0,2).map(p=>p/16)];
  while(left){
    const inner=outer.map(({p,v,r,l})=>{
      const u=6n*v-r;
      // Inverse hybrid basis. BigInt division truncates toward zero.
      const b=(u-2n*l)/18n,c=(2n*u-l)/18n;
      return from([p,p+b,p+c,p+v].map(round));
    });
    let count=prepare(inner,fineLimit);
    while(count){
      count=advance(inner,count,fineLimit);
      pts.push(inner.map(({p})=>Number(round(p))/16));
    }
    left=advance(outer,left,coarseLimit);
  }
  return pts;
}
