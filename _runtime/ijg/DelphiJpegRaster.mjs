import {decodeIjg6a} from './ijg6a.mjs';

// VCL COLORREF stores RGB in the low bytes of a little-endian word.
const rgb=(r,g,b)=>r|(g<<8)|(b<<16);

const grayMax=235;
const grayValues=Uint8Array.from({length:grayMax+1},(_,i)=>Math.round(i*255/grayMax));
const grayIndices=new Uint8Array(256);
// IJG's integer midpoint still belongs to the lower index.
for(let value=0,index=0;value<grayIndices.length;value++){
  while(value>Math.trunc(((2*index+1)*255+grayMax)/(2*grayMax)))index++;
  grayIndices[value]=index;
}
// VCL replaces the first 236 slots. The remaining twenty device-palette
// entries are stable in the two grayscale fixtures and the fresh Windows repeat.
const grayPalette=Uint32Array.from([...grayValues,...[134,150,203,178,215,221,227,234,241,248]].map(v=>rgb(v,v,v))
  .concat([[255,251,240],[160,160,164],[128,128,128],[255,0,0],[0,255,0],[255,255,0],
    [0,0,255],[255,0,255],[0,255,255],[255,255,255]].map(color=>rgb(...color))));

function quantizeGrayJpeg({width,height,data}){
  const indices=new Uint8Array(width*height),pixels=new Uint32Array(indices.length);
  let errors=new Int16Array(width+2),next=new Int16Array(width+2);
  for(let y=0;y<height;y++){
    const dir=y%2?-1:1;
    let carry=0;
    for(let x=dir===1?0:width-1;x>=0&&x<width;x+=dir){
      const pos=y*width+x,c=x+1;
      const level=Math.min(255,Math.max(0,data[pos]+((errors[c]+carry+8)>>4)));
      const index=grayIndices[level],error=level-grayValues[index];
      indices[pos]=index;pixels[pos]=grayPalette[index];
      carry=7*error;
      next[c-dir]+=3*error;next[c]+=5*error;next[c+dir]+=error;
    }
    [errors,next]=[next,errors];next.fill(0);
  }
  return {width,height,pixels,indices,palette:grayPalette.slice()};
}

function cmykDib({width,height,data}){
  const stride=(width*3+3)&~3,rowBytes=width*4,spill=rowBytes-stride;
  const pixels=new Uint32Array(width*height),pad=stride-width*3,padding=new Uint8Array(height*pad);
  for(let y=0;y<height;y++){
    // VCL sends the codec's four-byte scanlines to a bottom-up RGB24 DIB.
    // The following line's spill covers the start of this one. Compute only
    // the bytes inside the DIB, and undo the shared decoder's CMYK inversion.
    const row=y*rowBytes;
    const byte=x=>data[y+1<height&&x<spill?row+rowBytes+stride+x:row+x]^255;
    for(let x=0;x<width;x++)pixels[y*width+x]=rgb(byte(x*3+2),byte(x*3+1),byte(x*3));
    for(let j=0;j<pad;j++)padding[y*pad+j]=byte(width*3+j);
  }
  return {width,height,pixels,padding};
}

export async function decodeVclJpeg(buffer,options){
  const bytes=buffer instanceof Uint8Array?buffer:new Uint8Array(buffer);
  const decoded=await decodeIjg6a(bytes,options);
  if(decoded.mode==='L')return quantizeGrayJpeg(decoded);
  if(decoded.mode==='CMYK')return cmykDib(decoded);
  const {width,height,data}=decoded,pixels=new Uint32Array(width*height);
  for(let i=0;i<pixels.length;i++)pixels[i]=rgb(data[i*3],data[i*3+1],data[i*3+2]);
  return {width,height,pixels};
}
