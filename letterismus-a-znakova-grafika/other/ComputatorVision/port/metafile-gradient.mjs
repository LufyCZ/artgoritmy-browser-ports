import { paintPolygonFill } from './metafile-poly.mjs';

const malformed=()=>new Error('Metafile is not valid.');
const unsupported=()=>new Error('This metafile uses an unsupported drawing operation (gradient mode).');
const clamp=n=>Math.min(255,Math.max(0,Math.floor(n/256)));
const rgb=channels=>clamp(channels[0]) | (clamp(channels[1])<<8) | (clamp(channels[2])<<16);

export function readMetafileGradient(args) {
  if (args.byteLength<28) throw malformed();
  const u=at=>args.getUint32(at,true), i=at=>args.getInt32(at,true);
  const count=u(16), meshCount=u(20), mode=u(24);
  if (mode>2) throw unsupported();
  const faces=mode===2?3:2, offset=28+16*count;
  if (offset+4*faces*meshCount>args.byteLength) throw malformed();
  const vertices=Array.from({length:count},(_,n)=>{
    const at=28+16*n;
    return {x:i(at),y:i(at+4),color:[8,10,12].map(k=>args.getUint16(at+k,true))};
  });
  const meshes=Array.from({length:meshCount},(_,n)=>Array.from({length:faces},(_,j)=>{
    const v=u(offset+4*(faces*n+j));
    if (v>=count) throw malformed();
    return vertices[v];
  }));
  return {mode,meshes};
}

const channelStep=(a,b,length)=>Math.trunc((b-a)*256/length)/256;

function paintRectangle(raster,a,b,vertical,map) {
  const p=map(a.x,a.y), q=map(b.x,a.y), r=map(b.x,b.y), s=map(a.x,b.y);
  const c0=a.color,c1=b.color, cQ=vertical?c0:c1, cS=vertical?c1:c0;
  if (p[1]!==q[1] || p[0]!==s[0]) {
    // The independently rounded corners form two device triangles,
    // which need not preserve an exact parallelogram.
    paintTriangleDevice(raster,[p,q,s],[c0,cQ,cS]);
    paintTriangleDevice(raster,[q,r,s],[cQ,c1,cS]);
    return;
  }
  const axis=vertical?1:0, length=Math.abs(r[axis]-p[axis]);
  if (!length || p[1-axis]===r[1-axis]) return;
  const forward=r[axis]>p[axis], start=Math.min(p[axis],r[axis]);
  const first=forward?c0:c1, last=forward?c1:c0;
  const step=first.map((n,k)=>channelStep(n,last[k],length));
  const sample=(x,y)=>rgb(first.map((n,k)=>n+step[k]*((vertical?y:x)-start)));
  paintPolygonFill(raster,[[p,q,r,s]],0,true,undefined,sample,null);
}

function paintTriangleDevice(raster,[p,q,r],[a,b,c]) {
  const u=[q[0]-p[0],q[1]-p[1]],v=[r[0]-p[0],r[1]-p[1]];
  const area=u[0]*v[1]-u[1]*v[0];
  if (!area) return;
  const flat=[{point:p,color:a},{point:q,color:b},{point:r,color:c}]
    .filter(({point})=>point[1]===Math.min(p[1],q[1],r[1])).sort((v,w)=>v.point[0]-w.point[0]);
  const topEdge=flat.length===2?flat:null;
  let edgeColor;
  if (topEdge) {
    const [left,right]=topEdge, x0=left.point[0],x1=right.point[0],length=x1-x0;
    const steps=left.color.map((v,k)=>Math.abs(channelStep(v,right.color[k],length)));
    // A flat top row uses truncated edge ramps starting from the low
    // channel value. Interior pixels round the interpolated COLOR16.
    edgeColor=x=>x===x0?rgb(left.color):rgb(left.color.map((v,k)=>v<=right.color[k]
      ? v+steps[k]*(x-x0) : right.color[k]+steps[k]*(x1-x)));
  }
  const sample=(x,y)=>{
    if (topEdge && y===topEdge[0].point[1]) return edgeColor(x);
    const dx=x-p[0],dy=y-p[1];
    const wB=(dx*v[1]-dy*v[0])/area,wC=(u[0]*dy-u[1]*dx)/area;
    return rgb(a.map((n,i)=>n+(b[i]-n)*wB+(c[i]-n)*wC+0.5));
  };
  paintPolygonFill(raster,[[p,q,r]],0,true,undefined,sample,null);
}

export function paintMetafileGradient(raster,{mode,meshes},map) {
  for (const mesh of meshes) {
    if (mode===2) paintTriangleDevice(raster,mesh.map(v=>map(v.x,v.y)),mesh.map(v=>v.color));
    else paintRectangle(raster,...mesh,mode===1,map);
  }
}
