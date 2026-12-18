import {Picture} from './filter/graphics/Picture.js';
import {f,jint} from './Java.js';
export function convertKernel(data) {
  let pos=0,neg=0,max=-Infinity;
  for(const v of data){max=Math.max(max,v);if(v>0)pos+=v;else neg-=v;}
  const sum=Math.max(pos,neg);
  const bits=new DataView(new ArrayBuffer(8));bits.setFloat64(0,sum);let exponent=((bits.getUint32(0)>>>20)&2047)-1023;
  if(exponent===-1023&&sum!==0){bits.setFloat64(0,sum*2**52);exponent=((bits.getUint32(0)>>>20)&2047)-1023-52;}
  const scale=Math.min(31,30-exponent);
  if(scale<=16||!Number.isFinite(sum)||max>65536)throw Error('Unable to convolve src image');
  const shift=2**scale,integerPath=data.length*32768/shift<=8;
  if(!integerPath)return {scale,data:data.map(v=>jint(v*shift)),integerPath};
  let rounded=data.map(v=>Math.trunc(v*shift/256+(v>0?.5:-.5)));
  let positive=0,negative=0;for(const v of rounded)if(v>0)positive+=v;else negative-=v;
  if(Math.max(positive,negative)>=8388608)rounded=data.map(v=>Math.trunc(v*shift/256));
  return {scale,data:rounded.map(v=>(v*256)|0),integerPath};
}
export function convolve(pic,kernel) {
  const {width:kw,height:kh}=kernel;
  const w=kw+(1-kw%2),h=kh+(1-kh%2),ox=(w-1)/2,oy=(h-1)/2;
  const flipped=Array(w*h).fill(0);
  for(let y=0;y<kh;y++)for(let x=0;x<kw;x++)flipped[y*w+x]=kernel.data[kw*kh-1-y*kw-x];
  const cv=convertKernel(flipped),k=cv.integerPath?cv.data.map(v=>v/256):cv.data,div=2**(cv.scale-(cv.integerPath?8:0));
  const out=new Picture(pic.width,pic.height);
  for(let y=0;y<pic.height;y++)for(let x=0;x<pic.width;x++)for(let c=0;c<3;c++) {
    let sum=0;
    for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++) {
      const sx=x+xx-ox,sy=y+yy-oy;
      sum+=(sx<0||sy<0||sx>=pic.width||sy>=pic.height?128:pic.data[(sy*pic.width+sx)*3+c])*k[yy*w+xx];
    }
    out.data[(y*pic.width+x)*3+c]=cv.integerPath?Math.max(0,Math.min(255,Math.floor(sum/div))):((jint(sum/div*16777216-2147483648)>>24)^128);
  }
  return out;
}
export function thumbnail(pic,size=160) {
  const scale=Math.min(size/pic.width,size/pic.height);
  if(jint(pic.width*scale)===0||jint(pic.height*scale)===0)throw Error(`Width (${jint(pic.width*scale)}) and height (${jint(pic.height*scale)}) cannot be <= 0`);
  const out=new Picture(Math.ceil(pic.width*scale),Math.ceil(pic.height*scale));
  for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++) {
    const sx=Math.floor((x+.5)/scale),sy=Math.floor((y+.5)/scale);
    if(sx<pic.width&&sy<pic.height)out.setRGB(x,y,pic.getRGB(sx,sy));
  }
  return out;
}
// Graphics2D.drawImage(image, AffineTransformOp, x, y) uses DrawImage/TransformHelper,
// not AffineTransformOp.filter: negative transformed bounds must remain visible.
export function affineTile(src,x,y,w,h,scale,angle,target,dx,dy) {
  if(scale===0)throw Error('Unable to invert transform');
  const co=Math.cos(angle),si=Math.sin(angle),cx=Math.trunc(w/2),cy=Math.trunc(h/2);
  const a=scale*co,b=scale*si,c=-scale*si,d=scale*co;
  const tx=scale*(cx-co*cx+si*cy)+dx,ty=scale*(cy-si*cx-co*cy)+dy;
  const corners=[[0,0],[w,0],[0,h],[w,h]].map(([u,v])=>[a*u+c*v+tx,b*u+d*v+ty]);
  const x1=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[0])))),y1=Math.max(0,Math.floor(Math.min(...corners.map(p=>p[1]))));
  const x2=Math.min(target.width,Math.ceil(Math.max(...corners.map(p=>p[0])))),y2=Math.min(target.height,Math.ceil(Math.max(...corners.map(p=>p[1]))));
  if(x2<=x1||y2<=y1)return;
  const det=a*d-c*b,ia=d/det,ib=-b/det,ic=-c/det,id=a/det,itx=(c*ty-d*tx)/det,ity=(b*tx-a*ty)/det;
  const unit=4294967296,stepX=Math.trunc(ia*unit),stepY=Math.trunc(ib*unit),rowX=Math.trunc(ic*unit),rowY=Math.trunc(id*unit);
  let baseX=Math.trunc((ia*(x1+.5)+ic*(y1+.5)+itx)*unit),baseY=Math.trunc((ib*(x1+.5)+id*(y1+.5)+ity)*unit);
  const pixel=(px,py,ch)=>src.data[((y+Math.max(0,Math.min(h-1,py)))*src.width+x+Math.max(0,Math.min(w-1,px)))*3+ch];
  for(let yy=y1;yy<y2;yy++,baseX+=rowX,baseY+=rowY) {
    let u=baseX,v=baseY;
    for(let xx=x1;xx<x2;xx++,u+=stepX,v+=stepY) {
      if(u<0||v<0||u>=w*unit||v>=h*unit)continue;
      const sx=u-unit/2,sy=v-unit/2,ix=Math.floor(sx/unit),iy=Math.floor(sy/unit),fx=Math.floor((sx-ix*unit)/16777216),fy=Math.floor((sy-iy*unit)/16777216);
      for(let ch=0;ch<3;ch++)target.data[(yy*target.width+xx)*3+ch]=Math.floor((pixel(ix,iy,ch)*(256-fx)*(256-fy)+pixel(ix+1,iy,ch)*fx*(256-fy)+pixel(ix,iy+1,ch)*(256-fx)*fy+pixel(ix+1,iy+1,ch)*fx*fy+32768)/65536);
    }
  }
}
