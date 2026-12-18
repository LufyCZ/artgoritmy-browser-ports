import {clamp,productError,qRound,sumError} from '../core/utils.mjs';
import {rgba} from './color.mjs';
import {strokeCubic,strokePolyline,controlPointRect} from './qstroker.mjs';
import {pathSpans} from './qrasterizer.mjs';
import {QCosmeticStroker} from './qcosmeticstroker.mjs';
import {dashPattern,dashSubpaths} from './qdashstroker.mjs';
export function div255(n){n+=128;return (n+(n>>>8))>>>8;}
export function sourceOver(dst,i,c){
  const a=c[3],ia=255-a;
  for(let k=0;k<3;k++)dst[i+k]=Math.min(255,(c.premultiplied?c[k]:div255(c[k]*a))+div255(dst[i+k]*ia));
  dst[i+3]=Math.min(255,a+div255(dst[i+3]*ia));
}
// QGradientCache::generateGradientColorTable, Qt 4.8 qpaintengine_raster.cpp.
const tableSize=1024;
// QGradient::stops exposes these Qt defaults when its stop list is empty.
export const defaultGradientStops=Object.freeze([
  Object.freeze({pos:0,color:Object.freeze([0,0,0,65535])}),
  Object.freeze({pos:1,color:Object.freeze([65535,65535,65535,65535])}),
]);
const premultiply=c=>c.map((v,k)=>k===3?v:div255(v*c[3]));
const straight=c=>c.map((v,k)=>k===3?v:c[3]?Math.min(255,Math.trunc(v*255/c[3])):0);
export function gradientTable(stops,colorInterpolation=true){
  if(!stops.length)stops=defaultGradientStops;
  const table=[],color=i=>rgba(stops[i].color),store=c=>{const p=colorInterpolation?c:premultiply(c);p.premultiplied=true;table.push(p);};
  if(stops.length===1){const c=premultiply(color(0));c.premultiplied=true;return Array(tableSize).fill(c);}
  if(stops.length===2){
    let a=color(0),b=color(1),first=qRound(stops[0].pos*(tableSize-1)),last=qRound(stops[1].pos*(tableSize-1));
    if(last<first){[a,b]=[b,a];[first,last]=[last,first];}
    if(colorInterpolation){a=premultiply(a);b=premultiply(b);}
    while(table.length<=first&&table.length<tableSize)store(a.slice());
    const delta=a.map((v,k)=>qRound(((b[k]-v)*65536)/(last-first))),acc=a.map(v=>v*65536+32768);
    while(table.length<last&&table.length<tableSize){for(let k=0;k<4;k++)acc[k]+=delta[k];store(acc.map(v=>v>>>16));}
    while(table.length<tableSize)store(b.slice());
    return table;
  }
  let current=0,dpos=1.5/tableSize;
  const a=premultiply(color(0));a.premultiplied=true;table.push(a);
  while(dpos<=stops[0].pos&&table.length<tableSize){table.push(a);dpos+=1/tableSize;}
  let left,right,t,increment;
  const segment=()=>{left=color(current);right=color(current+1);if(colorInterpolation){left=premultiply(left);right=premultiply(right);}const diff=stops[current+1].pos-stops[current].pos,c=diff===0?0:256/diff;t=(dpos-stops[current].pos)*c;increment=c/tableSize;};
  if(dpos<stops.at(-1).pos){
    while(dpos>stops[current+1].pos)current++;
    segment();
    while(table.length<tableSize){
      const dist=qRound(t);store(left.map((v,k)=>(v*(256-dist)+right[k]*dist)>>>8));
      dpos+=1/tableSize;if(dpos>=stops.at(-1).pos)break;
      t+=increment;
      const old=current;while(dpos>stops[current+1].pos)current++;
      if(current!==old)segment();
    }
  }
  const end=premultiply(color(stops.length-1));end.premultiplied=true;
  while(table.length<tableSize)table.push(end);table[tableSize-1]=end;
  return table;
}
function gradientIndex(index,spread){
  if(spread===2)return ((index%tableSize)+tableSize)%tableSize;
  if(spread===1){index=((index%(2*tableSize))+2*tableSize)%(2*tableSize);return index>=tableSize?2*tableSize-1-index:index;}
  return clamp(index,0,tableSize-1);
}
export function gradientColor(stops,t,premultiplied=true){return straight(gradientTable(stops,premultiplied)[gradientIndex(Math.trunc(t*(tableSize-1)+.5),0)]);}
// Qt's RGB32 vertical-gradient span path quantizes the row step and
// first pixel separately before looking up the premultiplied color.
export function verticalGradientSampler(stops,start,end){
  const table=gradientTable(stops),dy=1/(end-start);
  const slope=dy*(tableSize-1),scaled=slope*256;
  // The Windows x87 path can truncate a product just below an integer
  // where a double-precision multiply has rounded up to that integer.
  const step=Math.trunc(scaled)-(Number.isInteger(scaled)&&productError(dy,tableSize-1,slope)<0?1:0);
  const first=Math.trunc((dy*.5-dy*start)*(tableSize-1)*256);
  return row=>table[gradientIndex((first+step*row+128)>>8,0)];
}
function inverse(m){
  const [a,b,c,d,e,f,g,h,i]=m,det=a*(e*i-f*h)-b*(d*i-f*g)+c*(d*h-e*g);
  if(Math.abs(det)<=1e-12)return [1,0,0,0,1,0,0,0,1];
  return [e*i-f*h,c*h-b*i,b*f-c*e,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d].map(v=>v/det);
}
// 8x8 MonoLSB paper masks recovered from the isolated Qt 4.8.1 raster
// capture, in Qt::Dense1Pattern ... Qt::DiagCrossPattern order.
const patternMasks=[
  [255,187,255,255,255,187,255,255], [119,255,221,255,119,255,221,255],
  [85,187,85,238,85,187,85,238], [170,85,170,85,170,85,170,85],
  [170,68,170,17,170,68,170,17], [136,0,34,0,136,0,34,0], [0,68,0,0,0,68,0,0],
  [0,0,0,255,0,0,0,0], [16,16,16,16,16,16,16,16], [16,16,16,255,16,16,16,16],
  [128,64,32,16,8,4,2,1], [1,2,4,8,16,32,64,128], [129,66,36,24,24,36,66,129],
];
const identity=[1,0,0,0,1,0,0,0,1];
const transparent=[0,0,0,0];
const matrix=(sx,sy,tx=0,ty=0)=>[sx,0,0,0,sy,0,tx,ty,1];
function multiply(a,b){
  return a.map((_,i)=>{
    const row=i-i%3,col=i%3;
    return a[row]*b[col]+a[row+1]*b[col+3]+a[row+2]*b[col+6];
  });
}
function gradientMatrix(brush,width,height,offset,bounds){
  const scale=offset.scale??1,paint=matrix(scale,scale,offset.x,offset.y);
  let transform=brush.transform??identity;
  const mode=brush.gradient.coordinateMode;
  // QEmulationPaintEngine changes the brush before QRasterPaintEngine
  // composes it with the world matrix. Both operate on Qt row vectors.
  if(mode===1)transform=multiply(matrix(width,height),transform);
  else if(mode===2&&bounds)transform=multiply(matrix(bounds.width,bounds.height,bounds.x,bounds.y),transform);
  if(scale===1&&transform.every((v,i)=>v===identity[i]))return matrix(1,1,-offset.x,-offset.y);
  const delta=1/65536;
  return inverse(multiply(matrix(1,1,delta,delta),multiply(transform,paint)));
}
function affineRadialSampler(g,inv,fx,fy,table,premultiplied){
  const cx=g.center.x-fx,cy=g.center.y-fy,a=g.radius*g.radius-cx*cx-cy*cy;
  const clear=premultiplied?Object.assign([0,0,0,0],{premultiplied:true}):transparent;
  if(Math.abs(a)<=1e-12)return ()=>clear;
  const f=Math.fround,inv2a=1/(2*a),inv2a2=inv2a*inv2a;
  const sx=inv[0],sy=inv[1],stepLength=sx*sx+sy*sy;
  const bStep=2*(sx*cx+sy*cy);
  const deltaDelta=(2*bStep*bStep+4*a*(2*stepLength))*inv2a2;
  const d16=f(16*deltaDelta),d6=f(6*deltaDelta),b4=f(4*bStep*inv2a),radius=f(g.radius);
  const det=new Float32Array(4),delta=new Float32Array(4),b=new Float32Array(4);
  let lane=0,lastX=NaN,lastY=NaN;
  return (x,y,spanStart=false)=>{
    if(spanStart||y!==lastY||x!==lastX+1){
      const rx=inv[3]*y+inv[6]+sx*x-fx,ry=inv[4]*y+inv[7]+sy*x-fy;
      const base=2*(rx*cx+ry*cy);
      let determinant=(base*base+4*a*(rx*rx+ry*ry))*inv2a2;
      let detStep=(2*base*bStep+bStep*bStep+4*a*(2*(rx*sx+ry*sy)+stepLength))*inv2a2;
      let shift=base*inv2a;
      // The bundled Qt's SSE2 fetch seeds four lanes from qreal values,
      // then advances each lane with single-precision additions.
      for(let i=0;i<4;i++){
        det[i]=determinant;delta[i]=4*detStep;b[i]=shift;
        determinant+=detStep;detStep+=deltaDelta;shift+=bStep*inv2a;
      }
      lane=0;
    }
    const t=f(f(Math.sqrt(Math.max(0,det[lane])))-b[lane]);
    const index=Math.trunc(f(f(t*(tableSize-1))+.5));
    const color=a<=0&&(det[lane]<0||f(radius*t)<0)?clear:table[gradientIndex(index,g.spread)];
    if(++lane===4){
      for(let i=0;i<4;i++){det[i]=f(f(det[i]+delta[i])+d6);delta[i]+=d16;b[i]+=b4;}
      lane=0;
    }
    lastX=x;lastY=y;
    return color;
  };
}
function projectiveGradientSampler(g,inv,fx,fy,lx,ly,linearOffset,table,opaque){
  const [xx,yx,wx,xy,yy,wy,x0,y0,w0]=inv;
  const radial=g.type===1,conical=g.type===2;
  const cx=radial?g.center.x-fx:0,cy=radial?g.center.y-fy:0;
  const a=radial?g.radius*g.radius-cx*cx-cy*cy:0,inv2a=1/(2*a);
  // On the RGB32 target Qt uses Source rather than SourceOver for an opaque
  // gradient. A zero fetched by the radial routine then writes black.
  const missing=opaque?[0,0,0,255]:transparent;
  if(radial&&Math.abs(a)<=1e-12)return ()=>missing;
  const angleOffset=conical?g.angle*Math.PI/180:0;
  const spread=conical?2:g.spread;
  let lastX=NaN,lastY=NaN,rx,ry,rw,n;
  return (x,y,spanStart=false)=>{
    // Qt fetches at most 2,048 contiguous pixels at once. In particular a
    // new fetch on W=0 is not the same as stepping onto W=0 mid-fetch.
    if(spanStart||y!==lastY||x!==lastX+1||n===2048){
      rx=g.type===0?xy*y+xx*x+x0:xy*y+x0+xx*x;
      ry=g.type===0?yy*y+yx*x+y0:yy*y+y0+yx*x;
      rw=g.type===0?wy*y+wx*x+w0:wy*y+w0+wx*x;
      if(conical&&rw===0)rw=1;
      n=0;
    }else{
      rx+=xx;ry+=yx;rw+=wx;
      // Linear and conical fetchers skip W=0 without advancing either
      // numerator. Radial leaves the singular pixel transparent instead.
      if(!radial&&rw===0)rw+=wx;
    }
    lastX=x;lastY=y;n++;
    let t,px,py,mx,my,dot;
    if(radial){
      if(rw===0)return missing;
      const invW=1/rw,vx=rx*invW-fx,vy=ry*invW-fy;
      const b=2*(vx*cx+vy*cy),det=b*b+4*a*(vx*vx+vy*vy);
      if(!(det>=0))return missing;
      const root=Math.sqrt(det);
      t=(-b+(a>0?root:-root))*inv2a;
      if(!(g.radius*t>=0))return missing;
    }else if(conical){
      const angle=Math.atan2(ry/rw-g.center.x,rx/rw-g.center.y);
      t=1-(angle+angleOffset)/(2*Math.PI);
    }else{
      px=rx/rw;py=ry/rw;
      mx=lx*px;my=ly*py;dot=mx+my;t=dot+linearOffset;
    }
    // The Windows x86 float-to-int conversion yields INT_MIN for NaN,
    // infinities, and out-of-range values before Qt applies the spread.
    const tablePos=t*(tableSize-1),scaled=tablePos+.5;
    let index=scaled>=-2147483648&&scaled<2147483648?Math.trunc(scaled):-2147483648;
    if(g.type===0&&index===scaled&&index!==0){
      // The x87 path keeps extra bits through the projection and table
      // conversion. Resolve an integer tie rounded by the JS operations.
      const rxHead=px*rw,ryHead=py*rw;
      const pxTail=(rx-rxHead-productError(px,rw,rxHead))/rw;
      const pyTail=(ry-ryHead-productError(py,rw,ryHead))/rw;
      const coordTail=lx*pxTail+ly*pyTail+productError(lx,px,mx)+productError(ly,py,my)
        +sumError(mx,my,dot)+sumError(dot,linearOffset,t);
      const tableTail=coordTail*(tableSize-1)+productError(t,tableSize-1,tablePos)+sumError(tablePos,.5,scaled);
      if(index*tableTail<0)index-=Math.sign(index);
    }
    return table[gradientIndex(index,spread)];
  };
}
function fixedTextureStart(y,a,x,b,translation){
  const p=y*a,q=x*b,pq=p+q,s=pq+translation,scaled=s*65536;
  if(!Number.isInteger(scaled)||scaled===0)return Math.trunc(scaled);
  // On the x86 build the intermediate multiply/add stays in an x87
  // register before the integer conversion. Resolve an exact JS integer
  // tie using the low parts instead of rounding across the boundary.
  const tail=productError(y,a,p)+productError(x,b,q)+sumError(p,q,pq)+sumError(pq,translation,s);
  return scaled*tail<0 ? scaled-Math.sign(scaled) : scaled;
}
function textureSampler(tex, color, premultiplied, inv, offset, scale, adjust) {
  const tile=(v,n)=>(v%n+n)%n;
  // Qt narrows each affine span's start and horizontal step separately to
  // signed 16.16. Restarting at every pixel gives a different texture phase.
  const unit=65536, m11=inv[0]/scale, m12=inv[1]/scale, m21=inv[3]/scale, m22=inv[4]/scale;
  const dx=inv[6]-offset.x*m11-offset.y*m21-adjust, dy=inv[7]-offset.x*m12-offset.y*m22-adjust;
  const fast=inv[2]===0&&inv[5]===0&&m11*m11+m21*m21<1e4&&m12*m12+m22*m22<1e4&&Math.abs(dx)<1e4&&Math.abs(dy)<1e4;
  const sx=Math.trunc(m11*unit), sy=Math.trunc(m12*unit);
  const wStep=inv[2]/scale, wRow=inv[5]/scale, wStart=inv[8]-offset.x*wStep-offset.y*wRow;
  // The subpixel correction subtracts from projected coordinates, so it
  // subtracts adjust × W from each numerator before the homogeneous divide.
  const xStep=m11-adjust*wStep, xRow=m21-adjust*wRow, xStart=inv[6]-offset.x*m11-offset.y*m21-adjust*wStart;
  const yStep=m12-adjust*wStep, yRow=m22-adjust*wRow, yStart=inv[7]-offset.x*m12-offset.y*m22-adjust*wStart;
  let lastX=NaN,lastY=NaN,fx,fy,fw;
  return (deviceX,deviceY,spanStart=false)=>{
    let ix,iy;
    const restart=spanStart||deviceY!==lastY||deviceX!==lastX+1;
    if(fast){
      if(restart){
        fx=fixedTextureStart(deviceY,m21,deviceX,m11,dx);
        fy=fixedTextureStart(deviceY,m22,deviceX,m12,dy);
      }else{fx+=sx;fy+=sy;}
      ix=fx>>16;iy=fy>>16;
    }else{
      // Start over at the raster span boundary. Qt skips an exactly
      // zero divisor reached by the horizontal step, without moving
      // either texture numerator. A span starting at zero uses 1.
      if(restart){
        fx=xRow*deviceY+xStep*deviceX+xStart;
        fy=yRow*deviceY+yStep*deviceX+yStart;
        fw=wRow*deviceY+wStep*deviceX+wStart;
      }else{
        fx+=xStep;fy+=yStep;fw+=wStep;
        if(!fw)fw+=wStep;
      }
      const reciprocal=fw===0?1:1/fw,tx=fx*reciprocal,ty=fy*reciprocal;
      // Qt's truncation-and-subtraction also steps back at negative integers.
      ix=Math.trunc(tx)-(tx<0);iy=Math.trunc(ty)-(ty<0);
    }
    lastX=deviceX;lastY=deviceY;
    const at=(tile(iy,tex.height)*tex.width+tile(ix,tex.width))*4;
    if(tex.mask)return tex.mask[at/4]?color:transparent;
    const pixel=Array.from(tex.pixels.subarray(at,at+4));
    return premultiplied?Object.assign(premultiply(pixel),{premultiplied:true}):pixel;
  };
}
export function brushSampler(brush,deviceWidth,deviceHeight,offset={x:0,y:0,scale:1},bounds=null,premultiplied=false,cache=null){
  if(!brush.gradient){
    if(!brush.style)return ()=>transparent;
    const c=rgba(brush.color),mask=patternMasks[brush.style-2];
    const tex=brush.texture;
    if(!mask&&!tex)return ()=>c;
    const transform=brush.transform??identity,inv=inverse(transform),scale=offset.scale??1;
    const adjust=scale!==1||transform.some((v,i)=>v!==identity[i])?1/65536:0;
    const color=premultiplied?Object.assign(premultiply(c),{premultiplied:true}):c;
    if(tex)return textureSampler(tex, color, premultiplied, inv, offset, scale, adjust);
    return (deviceX,deviceY)=>{
      const x=(deviceX-offset.x)/scale,y=(deviceY-offset.y)/scale,w=inv[2]*x+inv[5]*y+inv[8];
      const ix=Math.floor((inv[0]*x+inv[3]*y+inv[6])/w-adjust)&7,iy=Math.floor((inv[1]*x+inv[4]*y+inv[7])/w-adjust)&7;
      return (mask[iy]&(1<<ix))?color:transparent;
    };
  }
  const g=brush.gradient,stops=g.stops.length?g.stops:defaultGradientStops;
  const createTable=()=>gradientTable(stops,g.interpolationMode!==1);
  const cached=cache?cache.get(stops,g.interpolationMode??0,createTable):createTable();
  const table=premultiplied?cached:cached.map(straight),inv=gradientMatrix(brush,deviceWidth,deviceHeight,offset,bounds);
  const dx=g.type===0?g.end.x-g.start.x:0,dy=g.type===0?g.end.y-g.start.y:0,length=dx*dx+dy*dy;
  if(g.type===0&&!length)return ()=>table[0];
  const lx=length?dx/length:0,ly=length?dy/length:0,linearOffset=length?-lx*g.start.x-ly*g.start.y:0;
  const linear=(x,y)=>lx*x+ly*y+linearOffset;
  const affine=inv[2]===0&&inv[5]===0;
  let lastX=NaN,lastY=NaN,fixed=0;
  const inc=(lx*inv[0]+ly*inv[1])*(tableSize-1),incFixed=Math.trunc(inc*256);
  let fx=g.focal?.x,fy=g.focal?.y;
  if(g.type===1){const vx=fx-g.center.x,vy=fy-g.center.y,d=Math.hypot(vx,vy),limit=g.radius*.999;if(d>limit){fx=g.center.x+vx*limit/d;fy=g.center.y+vy*limit/d;}}
  if(!affine)return projectiveGradientSampler(g,inv,fx,fy,lx,ly,linearOffset,table,g.type===1&&stops.every(({color})=>rgba(color)[3]===255));
  if(g.type===1)return affineRadialSampler(g,inv,fx,fy,table,premultiplied);
  return (deviceX,deviceY,spanStart=false)=>{
    const x=(inv[3]*deviceY+inv[0]*deviceX+inv[6])/inv[8],y=(inv[4]*deviceY+inv[1]*deviceX+inv[7])/inv[8];let t=0;
    if(g.type===0){
      t=linear(x,y);
      if(Math.abs(t+inc)<4194304){
        if(!spanStart&&deviceY===lastY&&deviceX===lastX+1)fixed+=incFixed;else fixed=Math.trunc(t*(tableSize-1)*256);
        lastX=deviceX;lastY=deviceY;return table[gradientIndex((fixed+128)>>8,g.spread)];
      }
    }else {
      const angle=Math.atan2(y-g.center.y,x-g.center.x);
      t=1-(angle+g.angle*Math.PI/180)/(2*Math.PI);
    }
    if(!Number.isFinite(t))t=0;
    return table[gradientIndex(Math.trunc(t*(tableSize-1)+.5),g.type===2?2:g.spread)];
  };
}
export function paintCurve(pixels,width,height,curve,transform={scale:1,x:0,y:0},cache=null){
  const pen=curve.pen;if(!(pen.flags&15))return;
  const pattern=dashPattern(pen);
  const cosmetic=pen.width===0||pen.cosmetic,sw=pen.width===0?1:Math.abs(pen.width),map=p=>({x:(p.x+curve.pos.x)*transform.scale+transform.x,y:(p.y+curve.pos.y)*transform.scale+transform.y});
  const bounds=curve.boundingRect();
  if(cache&&pen.brush.gradient){
    const first=map(bounds),last=map({x:bounds.x+bounds.width,y:bounds.y+bounds.height});
    const margin=cosmetic?sw*Math.max(1,pen.miterLimit):1;
    if(Math.max(first.x,last.x)+margin<0||Math.min(first.x,last.x)-margin>width
      ||Math.max(first.y,last.y)+margin<0||Math.min(first.y,last.y)-margin>height)cache=null;
  }
  const penBounds=pen.brush.gradient?.coordinateMode===2?controlPointRect(curve.path):bounds;
  const sample=brushSampler(pen.brush,width,height,{x:transform.x+curve.pos.x*transform.scale,y:transform.y+curve.pos.y*transform.scale,scale:transform.scale},penBounds,true,cache);
  if((cosmetic?sw:sw*transform.scale)<=1){
    const opacity=pen.width===0?256:clamp(Math.trunc(256*sw*(cosmetic?1:transform.scale)),0,256);
    const stroker=new QCosmeticStroker(width,height,(x,y)=>{
      // Cosmetic brush spans have length one; gradients restart their fixed-point fetch per pixel.
      const c=sample(x+.5,y+.5,true),color=opacity===256?c:Object.assign((c.premultiplied?c:premultiply(c)).map(v=>pen.brush.gradient?div255(v*(255*opacity>>8)):v*opacity>>8),{premultiplied:true});
      sourceOver(pixels,(y*width+x)*4,color);
    },pattern,pen.dashOffset);
    stroker.drawPath(curve.path.map(map),!!(pen.flags&0x30));return;
  }
  const points=cosmetic?curve.path.map(map):curve.path;
  const pad=sw*Math.max(1,pen.miterLimit)+(sw*Math.max(0,...(pattern?.slice(0,32)??[]))),scale=cosmetic?1:transform.scale;
  const {x:ox,y:oy}=cosmetic?{x:0,y:0}:map({x:0,y:0});
  const clip={left:-ox/scale-pad,top:-oy/scale-pad,right:(width-ox)/scale+pad,bottom:(height-oy)/scale+pad};
  // QStrokerOps sets the dash flattening tolerance in device pixels.
  const dashThreshold=scale===0?.5:.5/Math.abs(scale);
  let contours=pattern
    ?dashSubpaths(points,pattern,sw,pen.dashOffset,clip,dashThreshold).flatMap(path=>strokePolyline(path,sw,pen.flags&0x30,pen.flags&0x1c0,pen.miterLimit))
    :strokeCubic(points,sw,pen.flags&0x30,null,pen.flags&0x1c0,pen.miterLimit);
  if(!cosmetic)contours=contours.map(c=>c.map(segment=>segment.map(map)));
  for(const [y,spans]of pathSpans(contours,width,height))for(const [l,r]of spans)for(let x=l;x<r;x++)sourceOver(pixels,(y*width+x)*4,sample(x+.5,y+.5,x===l));
}
function paintSelection(pixels,width,height,curve,transform){
  const bounds=curve.boundingRect(),scale=transform.scale;
  if(Math.min(bounds.width,bounds.height)*Math.abs(scale)<1)return;
  // QGraphicsPathItem's selected state paints two cosmetic rectangle strokes
  // inside the pen-expanded bounding rectangle. This port uses black window text.
  const pad=curve.pen.width/2;
  const left=(bounds.x+curve.pos.x+pad)*scale+transform.x;
  const top=(bounds.y+curve.pos.y+pad)*scale+transform.y;
  const right=left+(bounds.width-2*pad)*scale;
  const bottom=top+(bounds.height-2*pad)*scale;
  const corners=[[left,top],[right,top],[right,bottom],[left,bottom]];
  for(const [color,pattern]of [[[255,255,255,255],null],[[0,0,0,255],[4,2]]]){
    const stroker=new QCosmeticStroker(width,height,(x,y)=>sourceOver(pixels,(y*width+x)*4,color),pattern);
    // Qt seeds closed contours with the closing edge's last pixel,
    // even before drawing the first edge, to avoid a doubled corner.
    stroker.stroke(...corners[3],...corners[0],0,true);
    for(let i=0;i<4;i++)stroker.stroke(...corners[i],...corners[(i+1)%4],0);
  }
}
export function paintRubberBand(pixels,width,height,rect) {
  const left=Math.round(rect.x),top=Math.round(rect.y);
  const right=left+Math.round(rect.width)-1,bottom=top+Math.round(rect.height)-1;
  // Qt's themed Windows style darkens the system highlight for the pen
  // and tints the interior with alpha 127. Use the measured Windows
  // highlight palette, with the tint's bytes already premultiplied.
  const border=[0,100,179,255],tint=[55,85,108,127];
  tint.premultiplied=true;
  for(let y=Math.max(top,0);y<Math.min(bottom,height);y++) {
    for(let x=Math.max(left,0);x<Math.min(right,width);x++) {
      sourceOver(pixels,(y*width+x)*4,tint);
    }
  }
  const pen=new QCosmeticStroker(width,height,(x,y)=>pixels.set(border,(y*width+x)*4));
  const corners=[[left,top],[right,top],[right,bottom],[left,bottom]];
  pen.stroke(...corners[3],...corners[0],0,true);
  for(let i=0;i<4;i++)pen.stroke(...corners[i],...corners[(i+1)%4],0);
}
export function renderScene(scene,width,height,transform={scale:1,x:0,y:0},includeSelection=false){
  const pixels=new Uint8Array(width*height*4),sample=brushSampler(scene.background,width,height,transform,scene.rect,true,scene.gradientCache);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)sourceOver(pixels,(y*width+x)*4,sample(x+.5,y+.5,x===0));
  for(const curve of scene.items().reverse()){
    paintCurve(pixels,width,height,curve,transform,scene.gradientCache);
    if(includeSelection&&curve.selected)paintSelection(pixels,width,height,curve,transform);
  }
  return pixels;
}
