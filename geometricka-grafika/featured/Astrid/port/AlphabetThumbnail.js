import {gdiImageSample,gdiImageTransform,gdiLerp} from './Bitmap.js';

export const thumbnailSize=16;
const latticeSize=32**3*3;

export async function loadThumbnailColors() {
  const response=await fetch(new URL('./alphabet-colors.bin.gz',import.meta.url));
  if(!response.ok||!response.body)throw Error('Unable to load native alphabet color table.');
  const data=new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  if(data.length!==latticeSize)throw Error('Invalid alphabet color table.');
  return data;
}

export function scaleThumbnail(source) {
  const size=thumbnailSize,{dx,dy}=gdiImageTransform(source,0,0,size,size);
  const pixels=new Uint8ClampedArray(size*size*4),data=source.pixels;
  function sample(x,y,c) {
    if(x>=source.width||y>=source.height)return 0;
    const i=(y*source.width+x)*4,alpha=data[i+3];
    return c===3?alpha:Math.round(data[i+c]*alpha/255);
  }
  for(let y=0;y<size;y++) {
    const [sy,fy]=gdiImageSample(y,dy,0);
    for(let x=0;x<size;x++) {
      const [sx,fx]=gdiImageSample(x,dx,0);
      const pixel=c=>gdiLerp(
        gdiLerp(sample(sx,sy,c),sample(sx+1,sy,c),fx),
        gdiLerp(sample(sx,sy+1,c),sample(sx+1,sy+1,c),fx),fy);
      const alpha=pixel(3);
      if(!alpha)continue;
      const i=(y*size+x)*4;
      // GDI+ unpremultiplies the resized bitmap with a truncated
      // reciprocal. The WinForms color mask mattes it onto LightGray
      // before ImageList applies the alpha again over white.
      const reciprocal=Math.floor(255*65536/alpha);
      const matte=Math.round(211*(255-alpha)/255);
      for(let c=0;c<3;c++) {
        const straight=(pixel(c)*reciprocal)>>>16;
        const color=Math.round(straight*alpha/255)+matte;
        pixels[i+c]=Math.round(color*alpha/255)+255-alpha;
      }
      pixels[i+3]=255;
    }
  }
  return pixels;
}

export function alphabetThumbnail(source, colors) {
  const pixels=scaleThumbnail(source);
  for(let i=0;i<pixels.length;i+=4) {
    if(!pixels[i+3])continue;
    const key=((pixels[i]>>3)<<10)|((pixels[i+1]>>3)<<5)|(pixels[i+2]>>3);
    pixels.set(colors.subarray(key*3,key*3+3),i);
  }
  return pixels;
}
