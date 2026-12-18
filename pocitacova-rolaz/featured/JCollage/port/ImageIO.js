// ImageIO bridge. PNG samples stay unpremultiplied, including RGB at zero alpha.
import { decodeJavaJpegRaster, jpegImageIOInput } from '../../../../_runtime/libjpeg/java-imageio.mjs';
import { toJavaSrgb } from '../../../../_runtime/java-imageio-icc/JavaIcc.mjs';
import { decodeBaselineBmp, javaBmpHeader } from '../../../../_runtime/java-imageio-bmp/Baseline.mjs';
import { checkBmpDrawingProfile } from '../../../../_runtime/java-imageio-bmp/Profile.mjs';
import { readImageIoPngRaster } from '../../../../_runtime/java-imageio-png/RasterData.mjs';
import { readJavaWbmp } from '../../../../_runtime/java-imageio-wbmp/Header.mjs';
import { jpegProfile } from './JpegProfile.js';
import { decodeDrawingBMP, decodeRleBMP, embeddedBMP, fitEmbeddedImage } from './BMPReader.js';
import { deflate } from './3rdparty/pako/deflate.mjs';
import { BufferedImage, TYPE_INT_ARGB, TYPE_INT_RGB, imageRequired, javaError } from './BufferedImage.js';
import { decodeGIF, hasGIFHeader } from './GIFReader.js';
const signature = [137,80,78,71,13,10,26,10];
const crcTable = Uint32Array.from({length:256},(_,n)=>{
  for(let k=0;k<8;k++) n=(n&1)?0xedb88320^(n>>>1):n>>>1;
  return n>>>0;
});
export function crc32(bytes) {
  let c=0xffffffff;
  for(const b of bytes) c=crcTable[(c^b)&255]^(c>>>8);
  return (c^0xffffffff)>>>0;
}
function concat(parts) {
  const result=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let i=0; for(const p of parts) { result.set(p,i); i+=p.length; }
  return result;
}
function chunk(name,data) {
  const result=new Uint8Array(data.length+12), view=new DataView(result.buffer);
  view.setUint32(0,data.length);
  result.set([...name].map(c=>c.charCodeAt(0)),4); result.set(data,8);
  view.setUint32(data.length+8,crc32(result.subarray(4,data.length+8)));
  return result;
}
export function encodePNG(img) {
  const header=new Uint8Array(13), hv=new DataView(header.buffer);
  hv.setUint32(0,img.width); hv.setUint32(4,img.height); header[8]=8; header[9]=2;
  const raw=new Uint8Array(img.height*(img.width*3+1));
  let n=0;
  for(let y=0;y<img.height;y++) {
    raw[n++]=0;
    for(let x=0;x<img.width;x++) { const p=img.getRGB(x,y); raw[n++]=(p>>>16)&255; raw[n++]=(p>>>8)&255; raw[n++]=p&255; }
  }
  // Java 8 ImageIO writes nonindexed RGB with filter None, zlib level 9 and 32 KiB IDAT chunks.
  const compressed=deflate(raw,{level:9});
  const chunks=[new Uint8Array(signature),chunk('IHDR',header)];
  for(let i=0;i<compressed.length;i+=32768) chunks.push(chunk('IDAT',compressed.subarray(i,i+32768)));
  chunks.push(chunk('IEND',new Uint8Array()));
  return concat(chunks);
}
function invalid(message='Error reading PNG image data') { return javaError('IIOException',message); }
function paeth(a,b,c) { const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c); return pa<=pb&&pa<=pc?a:pb<=pc?b:c; }
export async function decodePNG(bytes) {
  const {w,h,depth,color,channels,colors,passes,raw}=readImageIoPngRaster(bytes);
  const img=new BufferedImage(w,h,TYPE_INT_ARGB);
  img.zeroPixel=colors?colors[0]:color===0||color===2?0xff000000:0;
  let offset=0;
  for(const {sx,sy,dx,dy,pw,ph,stride} of passes) {
    const bpp=Math.max(1,Math.ceil(depth*channels/8));
    let previous=new Uint8Array(stride);
    for(let y=0;y<ph;y++) {
      const filter=raw[offset++],row=new Uint8Array(stride);
      if(filter>4||offset+stride>raw.length) throw invalid();
      for(let x=0;x<stride;x++) {
        const a=x>=bpp?row[x-bpp]:0,b=previous[x],c=x>=bpp?previous[x-bpp]:0;
        row[x]=(raw[offset++]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;
      }
      const sample=(n)=>depth===16?(row[n*2]<<8)|row[n*2+1]:depth===8?row[n]:(row[Math.floor(n*depth/8)]>>>(8-depth-(n*depth%8)))&((1<<depth)-1);
      const byte=(v)=>depth===16?Math.floor(Math.fround(Math.fround(v/65535)*255)+0.5):Math.floor(v*255/((1<<depth)-1));
      for(let x=0;x<pw;x++) {
        let r,g,b,a=255; const n=x*channels;
        if(color===3) {
          img.setRGB(sx+x*dx,sy+y*dy,colors[sample(n)]);
          continue;
        } else if(color===0||color===4) {
          if(color===4) {
            // ComponentColorModel's linear-gray lookup, before alpha composition.
            const gray=sample(n)/(depth===16?65535:255);
            const srgb=gray<=0.0031308?gray*12.92:1.055*Math.pow(gray,1/2.4)-0.055;
            r=g=b=Math.floor(srgb*255+0.5);a=byte(sample(n+1));
          } else r=g=b=depth===16?sample(n)>>>8:byte(sample(n));
          // Java 7/8 ImageIO ignores non-palette tRNS when reading the default image type.
        } else {
          r=byte(sample(n));g=byte(sample(n+1));b=byte(sample(n+2));
          if(color===6) a=byte(sample(n+3));
        }
        img.setRGB(sx+x*dx,sy+y*dy,(a<<24)|(r<<16)|(g<<8)|b);
      }
      previous=row;
    }
  }
  return img;
}
async function decodeJavaJPEG(bytes, profile, boxUpsampling) {
  const {width,height,mode,data}=await decodeJavaJpegRaster(bytes,{boxUpsampling});
  if(mode==='RGB') {
    if(profile) await toJavaSrgb(data,profile);
  } else if(mode!=='L') throw Error('Unsupported JPEG color model');
  const img=new BufferedImage(width,height,TYPE_INT_ARGB);
  for(let i=0,j=0;i<img.data.length;i++) {
    const r=data[j++],g=mode==='L'?r:data[j++],b=mode==='L'?r:data[j++];
    // Java2D's BYTE_GRAY drawing path uses the raw sample rather than
    // BufferedImage.getRGB's linear-gray transfer. ImageIO ignores the profile.
    img.data[i]=0xff000000|(r<<16)|(g<<8)|b;
  }
  return img;
}
function decodeWBMP(bytes) {
  const wbmp=readJavaWbmp(bytes);
  if(!wbmp) return null;
  const {width,height,stride,raster}=wbmp;
  const image=new BufferedImage(width,height,TYPE_INT_ARGB);
  for(let y=0;y<height;y++) {
    for(let x=0;x<width;x++) {
      const blackOrWhite=raster[y*stride+(x>>>3)] & (128>>>(x&7));
      image.data[y*width+x]=blackOrWhite ? -1 : 0xff000000;
    }
  }
  return image;
}
export async function readImage(file) {
  const bytes=new Uint8Array(await file.arrayBuffer());
  if(signature.every((v,i)=>bytes[i]===v)) return decodePNG(bytes);
  if(hasGIFHeader(bytes)) return decodeGIF(bytes);
  if(bytes[0]===0&&bytes[1]===0) return decodeWBMP(bytes);
  // ImageIO returns null when no registered reader recognizes a stream.
  if(!((bytes[0]===0xff&&bytes[1]===0xd8)||(bytes[0]===0x42&&bytes[1]===0x4d))) return null;
  let bitmap;
  try {
    let payload=bytes,embedded=null;
    if(bytes[0]===0x42) {
      const header=javaBmpHeader(bytes);
      const profile=checkBmpDrawingProfile(header);
      embedded=embeddedBMP(bytes);
      if(embedded) {
        payload=embedded.data;
        if(embedded.format==='png') {
          if(!signature.every((v,i)=>payload[i]===v)) throw Error('Embedded PNG signature mismatch');
          return fitEmbeddedImage(await decodePNG(payload),embedded);
        }
        if(payload[0]!==0xff||payload[1]!==0xd8) throw Error('Embedded JPEG signature mismatch');
      } else {
        const baseline=decodeBaselineBmp(bytes,header);
        if(baseline) {
          const {width,height,data,opacity,mirrorBlack}=baseline;
          const image=new BufferedImage(width,height,opacity?TYPE_INT_ARGB:TYPE_INT_RGB);
          if (opacity) image.bmpMirrorBlack = mirrorBlack;
          for(let i=0,j=0;i<image.data.length;i++,j+=3)
            image.data[i]=(opacity?.[i]??0)<<24 | data[j]<<16 | data[j+1]<<8 | data[j+2];
          return image;
        }
        const packed=decodeRleBMP(bytes)||await decodeDrawingBMP(bytes,profile);
        if(packed) return packed;
      }
    }
    if(payload[0]===255&&payload[1]===216) {
      const {bytes:decoderInput,boxUpsampling}=jpegImageIOInput(payload);
      const decoded=await decodeJavaJPEG(decoderInput,jpegProfile(payload),boxUpsampling);
      return embedded?fitEmbeddedImage(decoded,embedded,0xff000000):decoded;
    }
    // Other BMP layouts still use the browser decoder.
    bitmap=await createImageBitmap(new Blob([payload]),{premultiplyAlpha:'none',colorSpaceConversion:'none'});
  } catch (error) {
    if (['ArrayIndexOutOfBoundsException','IndexOutOfBoundsException','NullPointerException',
      'NegativeArraySizeException','IllegalArgumentException'].includes(error.name)) throw error;
    throw javaError('IIOException','Cant read miniature image!');
  }
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
  const g=canvas.getContext('2d',{willReadFrequently:true});g.drawImage(bitmap,0,0);bitmap.close();
  const img=new BufferedImage(canvas.width,canvas.height,TYPE_INT_ARGB),pixels=g.getImageData(0,0,canvas.width,canvas.height).data;
  for(let i=0;i<img.data.length;i++) img.data[i]=(pixels[i*4+3]<<24)|(pixels[i*4]<<16)|(pixels[i*4+1]<<8)|pixels[i*4+2];
  return imageRequired(img);
}
