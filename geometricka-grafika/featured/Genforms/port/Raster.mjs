// 32-bit GDI+ rounds multiplication by alpha and truncates its 16.16 reciprocal.
const mul255=(value,alpha)=>Math.floor((value*alpha+127)/255);
const inverseAlpha=Array.from({length:256},(_,alpha)=>alpha?Math.floor(255*65536/alpha):0);
const unpremultiply=(value,alpha)=>Math.floor(value*inverseAlpha[alpha]/65536);

export class Raster {
  constructor(width,height) {
    if(!Number.isInteger(width) || !Number.isInteger(height) || width<=0 || height<=0) throw new Error("Parameter is not valid.");
    this.width=width; this.height=height;
    try { this.data=new Uint8Array(width*height*4); } catch { throw new Error("Out of memory."); }
  }
  clear(color=[255,255,255,255]) { this.fillRectangle(0,0,this.width,this.height,color); }
  setPixel(x,y,color) { if(x<0 || y<0 || x>=this.width || y>=this.height) return; this.data.set(color,(y*this.width+x)*4); }
  fillRectangle(x,y,w,h,color) {
    for(let j=Math.max(0,y);j<Math.min(this.height,y+h);j++) for(let i=Math.max(0,x);i<Math.min(this.width,x+w);i++) this.setPixel(i,j,color);
  }
  rectangle(x,y,w,h,color) {
    this.fillRectangle(x,y,w+1,1,color); this.fillRectangle(x,y+h,w+1,1,color);
    this.fillRectangle(x,y,1,h+1,color); this.fillRectangle(x+w,y,1,h+1,color);
  }
  polygon(points,color) {
    const minY=Math.max(0,Math.ceil(Math.min(...points.map(p=>p[1])))), maxY=Math.min(this.height-1,Math.floor(Math.max(...points.map(p=>p[1]))));
    for(let y=minY;y<=maxY;y++) {
      const crosses=[];
      for(let i=0;i<points.length;i++) {
        const a=points[i], b=points[(i+1)%points.length];
        if((a[1]<=y && b[1]>y) || (b[1]<=y && a[1]>y)) crosses.push(a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]));
      }
      crosses.sort((a,b)=>a-b);
      for(let i=0;i+1<crosses.length;i+=2) this.fillRectangle(Math.ceil(crosses[i]),y,Math.ceil(crosses[i+1])-Math.ceil(crosses[i]),1,color);
    }
  }
  arrow(x1,y1,x2,y2,color,dotted=false) {
    const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy); if(!len) return;
    const width=3, half=width/2, ux=dx/len,uy=dy/len;
    // The GDI+ edge grid advances to the next sixteenth once a vertex
    // reaches 1/512 of a pixel above the current grid point.
    const snap=value=>Math.floor(value*16+31/32)/16;
    const draw=vertices=>this.polygon(vertices.map(([along,across])=>[
      snap(x1+ux*along-uy*across),snap(y1+uy*along+ux*across),
    ]),color);
    const segment=(a,b)=>draw([[a,half],[b,half],[b,-half],[a,-half]]);
    const shaft=Math.max(0,len-width);
    if(dotted) for(let i=0;i<shaft;i+=2*width) segment(i,Math.min(i+width,shaft));
    else if(shaft>0) segment(0,shaft);
    const base=len-width*Math.sqrt(3);
    draw([[len,0],[base,width],[base,-width]]);
  }
  drawImage(image,d) {
    // The destination Graphics uses nearest-neighbor sampling. A rounded
    // coordinate past the last texel leaves the existing destination visible.
    for(let y=0;y<d.Height;y++) {
      const iy=Math.round(y*image.height/d.Height), ty=d.Y+y;
      if(iy>=image.height || ty<0 || ty>=this.height) continue;
      for(let x=0;x<d.Width;x++) {
        const ix=Math.round(x*image.width/d.Width), tx=d.X+x;
        if(ix>=image.width || tx<0 || tx>=this.width) continue;
        const s=(iy*image.width+ix)*4,t=(ty*this.width+tx)*4;
        const a=image.data[s+3], da=this.data[t+3], remaining=255-a;
        if(a===0) continue;
        if(a===255) {this.data.set(image.data.subarray(s,s+4),t);continue;}
        const out=a+mul255(da,remaining);
        for(let c=0;c<3;c++) {
          const channel=mul255(image.data[s+c],a)+mul255(mul255(this.data[t+c],da),remaining);
          this.data[t+c]=unpremultiply(channel,out);
        }
        this.data[t+3]=out;
      }
    }
  }
}
const fixedOne=65536;

function areaKernel(from,to) {
  // GDI+ truncates the source step and its reciprocal independently.
  // Keep the 16.16 overlap unnormalized until after accumulating a full
  // pixel. Applying the reciprocal to each tap loses the x86 rounding.
  const step=Math.floor(from*fixedOne/to);
  const reciprocal=Math.floor(to*fixedOne/from);
  const spans=Array.from({length:to},(_,i)=>{
    const start=i*step,end=start+step;
    const first=Math.floor(start/fixedOne),last=Math.ceil(end/fixedOne);
    const weights=new Uint32Array(last-first);
    for(let n=first;n<last;n++)
      weights[n-first]=Math.min(end,(n+1)*fixedOne)-Math.max(start,n*fixedOne);
    return {first,weights};
  });
  return {spans,quantize:sum=>Math.floor(sum*reciprocal/(fixedOne*fixedOne)+0.5)};
}
function resizeArea({width,height,data},size) {
  const horizontal=areaKernel(width,size),vertical=areaKernel(height,size);
  const mid=new Uint8Array(size*height*4), result=new Raster(size,size);
  for(let y=0;y<height;y++)for(let x=0;x<size;x++) {
    const {first,weights}=horizontal.spans[x];
    let r=0,g=0,b=0,a=0;
    for(let n=0;n<weights.length;n++) {
      const p=(y*width+first+n)*4,w=weights[n],alpha=data[p+3];
      r+=mul255(data[p],alpha)*w;g+=mul255(data[p+1],alpha)*w;b+=mul255(data[p+2],alpha)*w;a+=alpha*w;
    }
    const p=(y*size+x)*4;
    const quant=horizontal.quantize;
    mid[p]=quant(r);mid[p+1]=quant(g);mid[p+2]=quant(b);mid[p+3]=quant(a);
  }
  for(let y=0;y<size;y++) {
    const {first,weights}=vertical.spans[y];
    const quant=vertical.quantize;
    for(let x=0;x<size;x++) {
      let r=0,g=0,b=0,a=0;
      for(let n=0;n<weights.length;n++) {
        const p=((first+n)*size+x)*4,w=weights[n];
        r+=mid[p]*w;g+=mid[p+1]*w;b+=mid[p+2]*w;a+=mid[p+3]*w;
      }
      const p=(y*size+x)*4,alpha=quant(a);
      result.data[p]=unpremultiply(quant(r),alpha);result.data[p+1]=unpremultiply(quant(g),alpha);
      result.data[p+2]=unpremultiply(quant(b),alpha);result.data[p+3]=alpha;
    }
  }
  return result;
}

export function resizeBitmap(image,size) {
  const {width,height}=image;
  if(width===size && height===size)return image;
  // In the sampled Windows x86 GDI+ DrawImage path, minification switches to
  // separable pixel-area weights at a 420px major source dimension. Check
  // source dimensions rather than opacity or integer scale divisibility.
  if(Math.max(width,height)>=420) {
    if(width>=size && height>=size)return resizeArea(image,size);
    if(Math.max(width,height)>size && Math.min(width,height)<size)return resizeMixed(image,size);
  }
  return resizeBilinear(image,size);
}

function resizeMixed({width,height,data},size) {
  const horizontal=width>height, shorter=Math.min(width,height);
  const {spans,quantize}=areaKernel(Math.max(width,height),size);
  const mid=new Uint8Array(size*shorter*4), result=new Raster(size,size);
  // Reduce the longer axis first and keep premultiplied bytes between passes.
  for(let v=0;v<shorter;v++)for(let u=0;u<size;u++) {
    const {first,weights:kernel}=spans[u];
    let r=0,g=0,b=0,a=0;
    for(let n=0;n<kernel.length;n++) {
      const major=first+n,p=(horizontal?v*width+major:major*width+v)*4;
      const w=kernel[n],alpha=data[p+3];
      r+=mul255(data[p],alpha)*w;g+=mul255(data[p+1],alpha)*w;b+=mul255(data[p+2],alpha)*w;a+=alpha*w;
    }
    const p=(v*size+u)*4;
    mid[p]=quantize(r);mid[p+1]=quantize(g);mid[p+2]=quantize(b);mid[p+3]=quantize(a);
  }
  const step=Math.floor(shorter*65536/size);
  for(let v=0;v<size;v++) {
    const pos=v*step,first=Math.floor(pos/65536),f=Math.floor(pos/256)%256;
    for(let u=0;u<size;u++) {
      const p=(first*size+u)*4,t=(horizontal?v*size+u:u*size+v)*4;
      const channel=c=>lerp(mid[p+c],mid[p+size*4+c]??0,f);
      const a=channel(3);
      for(let c=0;c<3;c++)result.data[t+c]=unpremultiply(channel(c),a);
      result.data[t+3]=a;
    }
  }
  return result;
}

const lerp=(a,b,f)=>(a*(256-f)+b*f+128)>>8;

function bilinearStart(from,to) {
  // The transformed endpoint is rounded to a float before it is expressed
  // back in source units. A tiny underrun can become a negative 16.16
  // origin, crossing the boundary of the eight bits used by the filter.
  const end=Math.fround(Math.fround(to/from)*from);
  return Math.round((end-to)*from*fixedOne/to);
}

// Native x86 GDI+ resize uses 16.16 source steps and the high eight
// fractional bits for interpolation, rounding each premultiplied pass.
export function resizeBilinear(image,size) {
  if(image.width===size && image.height===size) return image;
  const {width,height,data}=image, result=new Raster(size,size);
  const stepX=Math.round(width*fixedOne/size), stepY=Math.round(height*fixedOne/size);
  const startX=bilinearStart(width,size), startY=bilinearStart(height,size);
  const pixel=(x,y,c)=>{
    if(x<0 || y<0 || x>=width || y>=height) return 0;
    const i=(y*width+x)*4, a=data[i+3];
    return c===3?a:mul255(data[i+c],a);
  };
  for(let y=0;y<size;y++) {
    const sy=startY+y*stepY, iy=Math.floor(sy/65536), fy=Math.floor(sy/256)&255;
    for(let x=0;x<size;x++) {
      const sx=startX+x*stepX, ix=Math.floor(sx/65536), fx=Math.floor(sx/256)&255;
      const channel=c=>lerp(lerp(pixel(ix,iy,c),pixel(ix+1,iy,c),fx),lerp(pixel(ix,iy+1,c),pixel(ix+1,iy+1,c),fx),fy);
      const t=(y*size+x)*4, a=channel(3);
      if(a)for(let c=0;c<3;c++) result.data[t+c]=unpremultiply(channel(c),a);
      result.data[t+3]=a;
    }
  }
  return result;
}
