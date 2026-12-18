import {rasterizeAgg} from './agg-wasm.js';

function circleCubics(box){
  // Matplotlib Path.unit_circle's eight Lancaster cubics. Keep the
  // control points so the original AGG conv_curve flattens them.
  const c=Math.SQRT1_2,m=.2652031,k=Math.sqrt(m*m/2);
  const quarter=[[0,-1],[m,-1],[c-k,-c-k],[c,-c],[c+k,-c+k],[1,-m],[1,0]];
  const cx=box.left+box.width/2,cy=box.top+box.height/2;
  const px=box.width/2,py=box.height/2;
  const rotate=(x,y,n)=>n===0?[x,y]:n===1?[-y,x]:n===2?[-x,-y]:[y,-x];
  const vertices=[[cx,cy+py]];
  for(let turn=0;turn<4;turn++)for(const [x,y] of quarter.slice(1)){
    const [u,v]=rotate(x,y,turn);
    vertices.push([cx+u*px,cy-v*py]);
  }
  return vertices;
}
export function polarClipMask(w,h,box,clip){
  const mask=new Uint8Array(w*h);
  const span=(y,start,end,cover)=>{
    if(y<0||y>=h)return;
    // The original draws white through the gray8 blender over a black mask.
    const alpha=cover===255?255:255*cover>>8;
    const lo=Math.max(0,start),hi=Math.min(w,end);
    if(lo<hi)mask.fill(alpha,y*w+lo,y*w+hi);
  };
  rasterizeAgg([circleCubics(box)],clip,span,0,false,{cubic:true});
  return mask;
}
export function paintAggPolygons(out,polygons,color,opacity,clip,{mask=null,binary=false,stroke=0,square=false,originalVertices=0,collection=false}={}){
  const rgba=out.data,w=out.width,alpha=Math.round(opacity*255);
  if(!alpha)return;
  const paint=(y,start,end,coverage)=>{
    if(y<0||y>=out.height)return;
    for(let x=Math.max(0,start);x<Math.min(w,end);x++){
      const cov=mask?(255+coverage*mask[y*w+x])>>8:coverage;
      const a=binary?(cov?alpha:0):alpha*(cov+1)>>8;
      if(!a)continue;
      const i=(y*w+x)*4;
      if(a===255){
        rgba[i]=color[0];rgba[i+1]=color[1];rgba[i+2]=color[2];
        continue;
      }
      const weighted=65280+a;
      for(let c=0;c<3;c++){
        const base=rgba[i+c]*255;
        rgba[i+c]=Math.floor(((color[c]*256-base)*a+base*256)/weighted);
      }
    }
  };
  rasterizeAgg(polygons,clip,paint,stroke,square,{originalVertices,canvasWidth:out.width,canvasHeight:out.height,collection});
}
