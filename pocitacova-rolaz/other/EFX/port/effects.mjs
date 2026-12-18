import { EfxImage, stretch, shrink } from './image.mjs';
import {directionField,directionField5,licInteger,licFloat} from './lic.mjs';
import {sharpen,shear} from './sharpen.mjs';
import { div, Round, gray, clamp, matrixChannel, valueMatrix, contrastTable,
  add, extended, fromNumber, integer, mul, toNumber } from './numeric.mjs';
const eachPixel = (img, fn) => {
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) fn(y * img.stride + x * 3, x, y);
};
export function grayscale(img) {
  const values = new Uint8Array(img.width * img.height);
  eachPixel(img, (p, x, y) => { values[y * img.width + x] = gray(img.data[p], img.data[p + 1], img.data[p + 2]); });
  return values;
}
// 0044b5f4 (3x3) and 0044df08 (NxN); untouched border; integer division, byte coefficient and bias.
export function filter(img, { size, coefficient, weights, bias, general = false }) {
  if (!(size & 1)) throw Error('Read source code!');
  const out = img.clone(), radius = size >> 1;
  coefficient &= 255; bias &= 255;
  for (let y = radius; y < img.height - radius; y++) for (let x = radius; x < img.width - radius; x++) {
    for (let c = 0; c < 3; c++) {
      let sum = 0, i = 0;
      for (let dy = -radius; dy <= radius; dy++) for (let dx = -radius; dx <= radius; dx++)
        sum = (sum + Math.imul(weights[i++], img.get(x + dx, y + dy, c))) | 0;
      if (size === 3 && !general ? coefficient > 1 : coefficient !== 1) sum = div(sum, coefficient);
      out.data[y * out.stride + x * 3 + c] = clamp((sum + bias) | 0);
    }
  }
  return out;
}
export function pixelize(img, size, id) {
  size &= 65535;
  const rows = div(img.height, size), cols = div(img.width, size);
  for (let by = 0; by < rows; by++) for (let bx = 0; bx < cols; bx++) {
    const values = [id === 511 ? 255 : 0, id === 511 ? 255 : 0, id === 511 ? 255 : 0];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 3; c++) {
      const v = img.get(bx * size + x, by * size + y, c);
      values[c] = id === 511 ? Math.min(values[c], v) : id === 513 ? Math.max(values[c], v) : (values[c] + v) | 0;
    }
    if (id === 512) for (let c = 0; c < 3; c++) values[c] = div(values[c], Math.imul(size, size));
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) for (let c = 0; c < 3; c++)
      img.data[(by * size + y) * img.stride + (bx * size + x) * 3 + c] = values[c] & 255;
  }
  return img;
}
export function colorMatrix(img, coefficients) {
  const [blue,green,red] = [0,4,8].map(i => coefficients.slice(i,i+4));
  eachPixel(img, p => {
    const b=img.data[p], g=img.data[p+1], r=img.data[p+2];
    const outB=matrixChannel(b,g,r,blue), outG=matrixChannel(b,g,r,green), outR=matrixChannel(b,g,r,red);
    // The original writes none of this pixel if any channel fails conversion.
    img.data[p]=outB; img.data[p+1]=outG; img.data[p+2]=outR;
  });
  return img;
}
// The UI says horizontal, but the recovered routines operate on bottom-up DIB rows.
export function flip(img, horizontal) {
  const out = img.clone();
  if (horizontal) {
    // 00449a7c includes the middle pair twice for even heights: preserve that bug.
    for (let y = 0; y <= div(img.height, 2); y++) {
      const other = img.height - 1 - y;
      if (other < 0) break;
      const row = out.data.slice(y * img.stride, (y + 1) * img.stride);
      out.data.copyWithin(y * img.stride, other * img.stride, (other + 1) * img.stride);
      out.data.set(row, other * img.stride);
    }
  } else eachPixel(img, (p,x,y) => out.copyPixel(img, y * img.stride + (img.width - x - 1) * 3,p));
  return out;
}
export function mirror(img, horizontal) {
  const out = new EfxImage(img.width * (horizontal ? 1 : 2), img.height * (horizontal ? 2 : 1));
  eachPixel(out, (p,x,y) => {
    const sx = x < img.width ? x : out.width - 1 - x;
    const sy = horizontal ? y < img.height ? img.height - y - 1 : y - img.height : y;
    out.copyPixel(img, sy * img.stride + sx * 3, p);
  }); return out;
}
export function rotate90(img, clockwise) {
  const out = new EfxImage(img.height, img.width);
  eachPixel(img, (p,x,y) => {
    const dx = clockwise ? y : img.height - y - 1, dy = clockwise ? img.width - x - 1 : x;
    out.copyPixel(img,p,dy * out.stride + dx * 3);
  }); return out;
}
export function interpolate2x(img) {
  if (img.height <= 1) return img;
  const width = (img.width - 3) * 2, height = (img.height - 3) * 2;
  if (width < 0 || height < 0) throw Error('Out of memory');
  const out = new EfxImage(width,height), rows = [];
  for (let y = 0; y < img.height; y++) {
    const row = new Uint8Array(width * 3); let q = 0;
    for (let x = 1; x < img.width - 2; x++) {
      for (let c = 0; c < 3; c++) row[q++] = img.get(x,y,c);
      for (let c = 0; c < 3; c++) row[q++] = Math.max(16,clamp(div((img.get(x,y,c) + img.get(x+1,y,c))*9 - img.get(x-1,y,c)-img.get(x+2,y,c),16)));
    }
    rows.push(row);
  }
  for (let y = 0; y < img.height - 3; y++) {
    out.data.set(rows[y+1],y*2*out.stride);
    for (let i=0;i<width*3;i++) out.data[(y*2+1)*out.stride+i] = Math.max(16,clamp(div((rows[y+1][i]+rows[y+2][i])*9-rows[y][i]-rows[y+3][i],16)));
  }
  return out;
}
const rotationPi=extended(0xc90fdaa22168c235n,-62);
const reciprocal180=extended(0xb60b60b60b60b60bn,-71);
const radiansForAngle=angle=>toNumber(mul(mul(fromNumber(angle),rotationPi),reciprocal180));
function roundProjection(x,y,a,b){
  const first=x*a,second=y*b,total=first+second;
  // Replay the x87 products and sum when the Double result is close
  // enough to a half-pixel boundary to affect nearest-even rounding.
  if(Math.abs(total-Math.floor(total)-.5)>Number.EPSILON*(Math.abs(first)+Math.abs(second)))return Round(total);
  return integer(add(mul(extended(x),fromNumber(a)),mul(extended(y),fromNumber(b))),true);
}
export function rotate(img, angle) {
  angle = (angle % 360 + 360) % 360;
  const radians=radiansForAngle(angle);
  const s=Math.sin(radians),c=Math.cos(radians),cx=div(img.width,2),cy=div(img.height,2);
  const sin=fromNumber(s),cos=fromNumber(c);
  const subtract = div(angle,90) % 2 === 0;
  // The Delphi bounds use extended products and sums before Trunc.
  // Small nonzero sine or cosine terms can change the integer extent.
  const horizontal=extended(-cx),vertical=extended(subtract?-cy:cy);
  const h=2*Math.abs(integer(add(mul(horizontal,sin),mul(vertical,cos))));
  const w=2*Math.abs(integer(add(mul(horizontal,cos),mul(vertical,sin))));
  const out = new EfxImage(w,h,255), ox = div(w,2), oy = div(h,2);
  eachPixel(out,(p,x,y) => {
    const sx=roundProjection(x-ox,y-oy,c,-s)+cx;
    const sy=roundProjection(x-ox,y-oy,s,c)+cy;
    if(sx>=0 && sx<img.width && sy>=0 && sy<img.height-1) out.copyPixel(img,sy*img.stride+sx*3,p);
  });return out;
}
export function whirl(img, angle, positive) {
  const cx=div(img.width,2), cy=div(img.height,2), radius=Math.sqrt((img.width*.5)**2+(img.height*.5)**2);
  const factor=radiansForAngle(angle)/radius,out=new EfxImage(img.width,img.height,255);
  eachPixel(out,(p,x,y)=>{
    const dx=x-cx,dy=y-cy,r=Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
    // The native Positive menu twists toward the center, leaving the
    // outer radius fixed. Negative uses the distance from the center.
    const a=(positive?radius-r:r)*factor,s=Math.sin(a),c=Math.cos(a);
    const sx=roundProjection(dx,dy,c,-s)+cx,sy=roundProjection(dx,dy,s,c)+cy;
    if(sx>=0&&sx<img.width&&sy>=0&&sy<img.height-1)out.copyPixel(img,sy*img.stride+sx*3,p);
  });return out;
}
const spherizeUnit=extended(0x83126e978d4fdf3bn,-73);
export function spherize(img, factor, positive) {
  const cx=div(img.width,2),cy=div(img.height,2),out=new EfxImage(img.width,img.height,255);
  const scale=positive?toNumber(mul(fromNumber(factor),spherizeUnit)):factor;
  eachPixel(out,(p,x,y)=>{
    const dx=x-cx,dy=y-cy,r=Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);
    const f=positive?scale*r:r===0?1:Math.sqrt(r)*scale/r;
    const sx=roundProjection(dx,0,f,0)+cx,sy=roundProjection(dy,0,f,0)+cy;
    if(sx>=0&&sx<img.width&&sy>=0&&sy<img.height-1)out.copyPixel(img,sy*img.stride+sx*3,p);
  });return out;
}
export function oilPaint(img, fx, fy) {
  const values=grayscale(img), out=new EfxImage(img.width,img.height);
  const counts=new Uint8Array(256), xs=new Uint8Array(256),ys=new Uint8Array(256);
  eachPixel(img,(p,x,y)=>{
    counts.fill(0);let chosen=0,best=0;
    for(let dy=0;dy<Math.min(fy,img.height-y);dy++)for(let dx=0;dx<Math.min(fx,img.width-x);dx++){
      const g=values[(y+dy)*img.width+x+dx];counts[g]++;xs[g]=dx;ys[g]=dy;
    }
    for(let g=1;g<256;g++)if(best<counts[g]){chosen=g;best=counts[g];}
    out.copyPixel(img,(y+ys[chosen])*img.stride+(x+xs[chosen])*3,p);
  });
  const rows=fy>>1, start=(rows+1)*img.stride;
  for(let p=0;p<rows*img.stride;p++)out.write(p,out.read(start+p));
  return out;
}
export function slice(img,rng) {
  rng.Randomize();
  const xs=new Int32Array(img.width),ys=new Int32Array(img.height);let n=0,offset=0;
  for(let x=0;x<img.width;x++){if(n===0){offset=rng.Random(64)-32;n=rng.Random(32)+8;}else n--;xs[x]=offset;}
  n=0;
  for(let y=0;y<img.height;y++){if(n===0){offset=rng.Random(64)-32;n=rng.Random(32)+8;}else n--;ys[y]=offset;}
  const out=new EfxImage(img.width,img.height);
  eachPixel(out,(p,x,y)=>out.copyPixel(img,Math.max(0,Math.min(img.height-1,y+xs[x]))*img.stride+Math.max(0,Math.min(img.width-1,x+ys[y]))*3,p));
  return out;
}
// First white gray value for each byte-valued Matte strength. The x87
// probe reproduces Delphi Exp and its strict comparison against three.
const matteCutoff = [
  1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 4, 5, 7, 9, 11, 14,
  16, 19, 22, 25, 28, 31, 34, 37, 41, 44, 47, 50, 53, 56, 58, 61,
  64, 67, 70, 72, 75, 77, 80, 82, 84, 87, 89, 91, 93, 96, 98, 100,
  102, 103, 105, 107, 109, 111, 113, 114, 116, 117, 119, 121, 122, 124, 125, 126,
  128, 129, 131, 132, 133, 134, 136, 137, 138, 139, 140, 142, 143, 144, 145, 146,
  147, 148, 149, 150, 151, 152, 153, 154, 154, 155, 156, 157, 158, 159, 159, 160,
  161, 162, 163, 163, 164, 165, 165, 166, 167, 168, 168, 169, 170, 170, 171, 171,
  172, 173, 173, 174, 174, 175, 175, 176, 177, 177, 178, 178, 179, 179, 180, 180,
  181, 181, 182, 182, 183, 183, 184, 184, 184, 185, 185, 186, 186, 187, 187, 187,
  188, 188, 189, 189, 189, 190, 190, 191, 191, 191, 192, 192, 192, 193, 193, 193,
  194, 194, 194, 195, 195, 195, 196, 196, 196, 197, 197, 197, 197, 198, 198, 198,
  199, 199, 199, 199, 200, 200, 200, 201, 201, 201, 201, 202, 202, 202, 202, 203,
  203, 203, 203, 204, 204, 204, 204, 204, 205, 205, 205, 205, 206, 206, 206, 206,
  206, 207, 207, 207, 207, 207, 208, 208, 208, 208, 208, 209, 209, 209, 209, 209,
  210, 210, 210, 210, 210, 211, 211, 211, 211, 211, 211, 212, 212, 212, 212, 212,
  212, 213, 213, 213, 213, 213, 213, 214, 214, 214, 214, 214, 214, 214, 215, 215,
];
export function applyEffect(img,id,params,resources,rng,extra={}) {
  const [a=0,b=0,c=0]=params;
  if(resources.kernels[id])return filter(img,resources.kernels[id]);
  switch(id){
    case 100:return stretch(img,2,2);
    case 101:return interpolate2x(img);
    case 102:return stretch(img,a,a);
    case 110:return shrink(img,2,2);
    case 111:return shrink(img,a,a);
    case 210:return flip(img,true);
    case 211:return flip(img,false);
    case 220:return mirror(img,true);
    case 221:return mirror(img,false);
    case 230:return rotate90(img,true);
    case 231:return rotate90(img,false);
    case 232:return rotate(img,a);
    case 240:return stretch(img,a,b);
    case 250:return shrink(img,a,b);
    case 310:return whirl(img,a,true);
    case 320:return whirl(img,a,false);
    case 511:case 512:case 513:return pixelize(img,a,id);
    case 521:return spherize(img,a,true);
    case 522:return spherize(img,a,false);
    case 530:case 531:case 532:case 533:{
      const g=grayscale(img);
      eachPixel(img,(p,x,y)=>{const threshold=id===530?div((img.width-x)*128,img.width):id===531?div((img.height-y)*128,img.height):id===532?div(x*128,img.width):div(y*128,img.height);
        if(threshold>g[y*img.width+x])for(let i=0;i<3;i++)img.data[p+i]^=255;
      });return img;
    }
    case 580:case 582:{
      const out=new EfxImage(img.width,img.height);
      eachPixel(out,(p,x,y)=>{
        let sx,sy;
        if(id===580){sx=x+x%a-(x<16?0:a>>1);if(x>img.width-16)sx=x+x%a-a;sy=y;}
        else{sx=x+x%a-(a>>1);sy=y+y%a-(a>>1);if(sx<0)sx=a-sx;if(sy<0)sy=a-sy;sx=Math.min(sx,img.width-1);sy=Math.min(sy,img.height-1);}
        out.copyPixel(img,sy*img.stride+sx*3,p);
      });return out;
    }
    case 581:{
      const sums=Array.from({length:3},()=>new Int32Array(img.width)),counts=new Int32Array(img.width),quarter=a>>2;
      let input=0,output=-quarter*img.stride;
      for(let y=0;y<img.height-1+quarter;y++){
        if(y<img.height){for(let x=0;x<img.width;x++){
          const color=[img.read(input++),img.read(input++),img.read(input++)];
          for(let k=Math.max(0,x-a);k<=Math.min(img.width-1,x+a);k++){for(let c=0;c<3;c++)sums[c][k]+=color[c];counts[k]++;}
        }}else input+=img.width*3;
        if(y-quarter<0)output+=img.width*3;
        else{for(let x=0;x<img.width;x++){
          const color=[img.read(output++),img.read(output++),img.read(output++)];
          for(let k=Math.max(0,x-a);k<=Math.min(img.width-1,x+a);k++){for(let c=0;c<3;c++)sums[c][k]-=color[c];counts[k]--;}
        }}
        if(y-quarter>0){output-=img.width*3;for(let x=0;x<img.width;x++)for(let c=0;c<3;c++)img.write(output++,sums[c][x]<0?0:clamp(div(sums[c][x],counts[x])));}
        input+=img.stride-img.width*3;output+=img.stride-img.width*3;
      }return img;
    }
    case 583:{
      const g=grayscale(img),cutoff=matteCutoff[a&255];
      eachPixel(img,(p,x,y)=>img.data.fill(g[y*img.width+x]>=cutoff?255:0,p,p+3));return img;
    }
    case 585:return oilPaint(img,a,b);
    case 587:return sharpen(img,a);
    case 588:return shear(img,rng);
    case 589:return slice(img,rng);
    case 590:{
      for(let y=0;y<img.height-b;y++)for(let x=0;x<img.width-a;x++){
        const dy=rng.Random(b),dx=rng.Random(a),p=y*img.stride+x*3,q=p+dy*img.stride+dx*3;
        const temp=img.data.slice(p,p+3);img.copyPixel(img,q,p);img.data.set(temp,q);
      }return img;
    }
    case 591:{
      // On a one-row image the original also fills a row immediately
      // before the pixels. Only the resolution fields survive its BMP writer.
      if(img.height===1&&img.stride>8){
        img.resolutionBytes??=new Uint8Array(8);
        img.resolutionBytes.fill(a,Math.max(0,16-img.stride));
      }
      const g=grayscale(img);
      eachPixel(img,(p,x,y)=>{const v=y<img.height-2&&x<img.width-2?clamp(g[y*img.width+x]+a-g[(y+2)*img.width+x+2]):a;img.data.fill(v,p,p+3);});return img;
    }
    case 592:{
      const out=new EfxImage(img.width,img.height),half=b>>1,limit=div(half,a);
      for(let by=0;by<div(img.height,a);by++)for(let bx=0;bx<div(img.width,a);bx++){
        const dx=bx>limit?rng.Random(b)-half:rng.Random(half),dy=by>limit?rng.Random(b)-half:rng.Random(half);
        const w=Math.min(a,img.width-(bx*a+dx)),h=Math.min(a,img.height-(by*a+dy));
        for(let y=0;y<h;y++)for(let x=0;x<w;x++)out.copyPixel(img,(by*a+y)*img.stride+(bx*a+x)*3,(by*a+dy+y)*out.stride+(bx*a+dx+x)*3);
      }return out;
    }
    case 593:eachPixel(img,p=>{for(let k=0;k<3;k++)img.data[p+k]=img.data[p+k]>params[k]?255:0;});return img;
    case 594:eachPixel(img,p=>{for(let k=0;k<3;k++){const step=div(255,params[k]);img.data[p+k]=div(img.data[p+k],step)*step&255;}});return img;
    case 595:
      rng.Randomize();eachPixel(img,p=>{for(let k=0;k<3;k++)if(rng.Random(100)<a)img.data[p+k]=clamp(rng.Random(b*2)+img.data[p+k]-b);});return img;
    case 610:{const d=a;return colorMatrix(img,[1,0,0,d,0,1,0,d,0,0,1,d]);}
    case 620:{
      // 0044c0d8 replaces each channel with Trunc((old-128)*(1.01+a/100))+128.
      const table=contrastTable(a);eachPixel(img,p=>{for(let k=0;k<3;k++)img.data[p+k]=table[img.data[p+k]];});return img;
    }
    case 640:return colorMatrix(img,valueMatrix(a));
    case 650:return colorMatrix(img,[0,0,1,0,1,0,0,0,0,1,0,0]);
    case 720:case 730:case 750:{
      const g=grayscale(img),field=directionField5(img.width,img.height,g,resources.recovered.kernels5[id===720?4:12],extra.resetAtSingularities??true);
      if(id===750)eachPixel(img,(p,x,y)=>img.data.fill(rng.Random(255)<g[y*img.width+x]+b?255:0,p,p+3));
      return id===720?licInteger(img,field,a,g,extra.fixed??true):licFloat(img,field,a,resources.recovered.floatSteps);
    }
    case 710:case 740:case 760:case 770:case 780:case 790:{
      const reset=extra.resetAtSingularities??true;
      const g=grayscale(img),field=directionField(img.width,img.height,id,b,g,resources.gradientKernels['4'],rng,reset);
      if(id===740)eachPixel(img,(p,x,y)=>img.data.fill(rng.Random(255)<g[y*img.width+x]+b?255:0,p,p+3));
      // The Panels dispatcher (004508ff) passes flag 0 instead of flag 1.
      // Its length therefore follows the singularity flag, not Fixed Length.
      return licInteger(img,field,a,g,id===790?reset:(extra.fixed??true));
    }
    case 800:{const g=grayscale(img);eachPixel(img,(p,x,y)=>img.data.fill(g[y*img.width+x],p,p+3));return img;}
    case 900:{const g=grayscale(img);eachPixel(img,(p,x,y)=>img.data.fill(rng.Random(255)<g[y*img.width+x]+a?255:0,p,p+3));return img;}
    case 1000:rng.Randomize();eachPixel(img,p=>img.data.fill(rng.Random(255)>a?255:0,p,p+3));return img;
    case 1100:eachPixel(img,p=>{for(let k=0;k<3;k++)if(params[k]===1)img.data[p+k]^=255;});return img;
    case 2495:return filter(img,{...extra.filter,general:true});
    case 2630:return colorMatrix(img,extra.matrix);
    default:throw Error('Unknown effect');
  }
}
