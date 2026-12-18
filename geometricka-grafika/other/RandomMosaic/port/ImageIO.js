import { decodeJavaJpegRaster, jpegImageIOInput } from '../../../../_runtime/libjpeg/java-imageio.mjs';
import { jpegProfile } from './JpegProfile.js';
import { toJavaGetRgb, toJavaSrgb } from '../../../../_runtime/java-imageio-icc/JavaIcc.mjs';
import { bmpIndexedPalette, bmpRawRaster, bmpRgbMasks, bmpUsesMonoRowsForBitfields, bmpUsesRawRows, javaBmpHeader } from '../../../../_runtime/java-imageio-bmp/Baseline.mjs';
import { checkBmpDrawingProfile } from '../../../../_runtime/java-imageio-bmp/Profile.mjs';
import { readImageIoPngRaster } from '../../../../_runtime/java-imageio-png/RasterData.mjs';
import { readJavaWbmp } from '../../../../_runtime/java-imageio-wbmp/Header.mjs';
import { copyEmbeddedRaster, decodeRleBMP, embeddedBMP } from '../../../../pocitacova-rolaz/featured/JCollage/port/BMPReader.js';
import { decodeGIFFrame, hasGIFHeader } from '../../../../pocitacova-rolaz/featured/JCollage/port/GIFReader.js';
import { BufferedImage, grayToRGB } from './pixels.js';
const ioerror = () => { throw new Error('javax.imageio.IIOException: Error reading image'); };
const argb = (r,g,b,a=255) => (a << 24 | r << 16 | g << 8 | b) >>> 0;
const pngSignature = [137,80,78,71,13,10,26,10];
function image(w,h,type,palette) { return new BufferedImage(w,h,type === 'CUSTOM' ? 'ARGB' : type,palette); }
function custom(bi,type) { bi.type = type; return bi; }

async function decodeEmbeddedBMP({format,data,width,height}) {
 const png = format === 'png';
 const recognized = png ? pngSignature.every((v,i)=>data[i]===v) : data[0]===255 && data[1]===216;
 if (!recognized) ioerror();
 const source = await (png ? decodePNG(data) : decodeJPEG(data));
 if (source.w===width && source.h===height) return source;
 const target = custom(image(width,height,source.type,source.palette),source.type);
 if (source.zeroPixel !== undefined) target.data.fill(source.zeroPixel);
 copyEmbeddedRaster(source.data,source.w,source.h,target.data,width,height);
 if (source.graySamples)
  copyEmbeddedRaster(source.graySamples,source.w,source.h,target.graySamples,width,height);
 return target;
}

export function decodeBMP(bytes, d = javaBmpHeader(bytes), profile) {
 const offset = d.getUint32(10,true), header = d.getUint32(14,true), core = header === 12;
 const w = core ? d.getUint16(18,true) : d.getInt32(18,true), signedH = core ? d.getUint16(20,true) : d.getInt32(22,true);
 const h = Math.abs(signedH), bits = d.getUint16(core ? 24 : 28,true), compression = core ? 0 : d.getUint32(30,true);
 if (compression === 4 || compression === 5) {
  const embedded = embeddedBMP(bytes);
  if (!embedded) ioerror();
  return decodeEmbeddedBMP(embedded);
 }
 const monoRows = bmpUsesMonoRowsForBitfields(header,bits,compression);
 const packed = bits === 16 || bits === 32;
 const minimum = 14 + header + (header === 40 && packed && compression === 3 ? 12 : 0);
 if ((!monoRows && offset < minimum) || offset > bytes.length) ioerror();
 const raw = monoRows || bmpUsesRawRows(header,bits,compression);
 if (!raw && !(bits === 8 && compression === 1 || bits === 4 && compression === 2)) ioerror();
 const palette = bits <= 8 ? bmpIndexedPalette(d,header,bits,offset,monoRows) : [];
 // A full identity palette is not indexed in Java ImageIO. It exposes
 // the samples as BYTE_GRAY, including for BI_RLE8, so getRGB applies
 // the linear-gray to sRGB curve and rotations retain the gray type.
 const gray = bits === 8 && palette.length === 256
  && palette.every((entry,index) => entry === argb(index,index,index));
 const masks = packed ? bmpRgbMasks(d,header,bits,compression) : [];
 // Java only applies the V4/V5 alpha mask to 32-bit pixels.
 const alpha = bits === 32 && header >= 108 ? d.getUint32(66,true) : 0;
 let direct = 'BGR';
 if (bits === 16 && masks[2] === 0x1f) {
  if (masks[0] === 0x7c00 && masks[1] === 0x3e0) direct = 'USHORT_555';
  if (masks[0] === 0xf800 && masks[1] === 0x7e0) direct = 'USHORT_565';
 }
 // ImageIO allows other bitfields to be displayed but does not assign a
 // predefined BufferedImage type. The original transforms cannot clone it.
 if (bits === 16 && direct === 'BGR') direct = 'CUSTOM';
 if (bits === 32) {
  const rgb = masks[0] === 0xff0000 && masks[1] === 0xff00 && masks[2] === 0xff;
  const bgr = masks[2] === 0xff0000 && masks[1] === 0xff00 && masks[0] === 0xff;
  if (rgb && alpha === 0xff000000) direct = 'ARGB';
  else if (alpha || !(rgb || bgr)) direct = 'CUSTOM';
  if (alpha) masks.push(alpha);
 }
 const type = gray ? 'GRAY' : bits <= 4 ? 'BINARY' : bits === 8 ? 'INDEXED' : direct;
 const bi = image(w,h,type,!gray && palette.length ? palette : null);
 if (type === 'INDEXED' && palette.length < 256) bi.opaquePaletteDrawing = true;
 const setPaletteSample = (index,sample) => {
  if(gray) bi.setGraySample(index,sample);
  else bi.data[index]=palette[sample];
 };
 const component = (mask,limit) => {
  if(!mask) return ()=>0;
  const shift=31-Math.clz32(mask&-mask), max=mask>>>shift;
  if (max & (max+1) || bits === 16 && mask > 0xffff) ioerror();
  const scale=Math.fround(limit/max);
  return value=>Math.trunc(Math.fround(Math.fround(((value&mask)>>>shift)*scale)+.5));
 };
 if (!raw) {
  const decoded=decodeRleBMP(bytes,{preservePaletteAlpha:true});
  if(!decoded)ioerror(); // The RLE compression must agree with the bit depth.
  // Convert the shared decoder's palette colors to this app's typed image.
  // An identity palette describes BYTE_GRAY samples, not sRGB intensities.
  for(let i=0;i<bi.data.length;i++) {
   const rgb=decoded.getRGB(i%w,Math.floor(i/w));
   if(gray) bi.setGraySample(i,rgb&255);
   else bi.data[i]=rgb;
  }
  return bi;
 }
 const raster=bmpRawRaster(bytes,w,signedH,bits,offset,monoRows);
 const channels=masks.map(mask=>component(mask,255));
 const rgb16=profile&&(bits===16||bits===32)?masks.slice(0,3).map(mask=>component(mask,65535)):null;
 const samples=rgb16?new Uint16Array(w*h*3):null;
 for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
  const p=raster.row(y);
  const index=y*w+x;
  let rgb;
  if(bits<=8) {
   const shift=8-bits-(x*bits%8), sample=raster.data[p+Math.floor(x*bits/8)]>>>shift & (1<<bits)-1;
   setPaletteSample(index,sample);
   continue;
  } else if(bits===24) rgb=argb(raster.data[p+x*3+2],raster.data[p+x*3+1],raster.data[p+x*3]);
  else if(bits===16 || bits===32) {
   const v=bits===16 ? d.getUint16(p+x*2,true) : d.getUint32(p+x*4,true);
   rgb=argb(...channels.map(read=>read(v)));
   if(samples) {
    samples[index*3]=rgb16[0](v);
    samples[index*3+1]=rgb16[1](v);
    samples[index*3+2]=rgb16[2](v);
   }
  } else ioerror();
  bi.data[index]=rgb;
 }
 custom(bi,type);
 if(!samples) return bi;
 return toJavaGetRgb(bi.data,profile,samples).then(rgb=>{
  // Custom surfaces convert when drawing too. Built-in surfaces keep
  // the source samples for the preview and use ICC for getRGB.
  if(type==='CUSTOM') bi.data.set(rgb);
  else bi.rgbSamples=rgb;
  return bi;
 });
}

export async function decodePNG(bytes) {
 let raster;
 try { raster=readImageIoPngRaster(bytes); }
 catch(error) {
  if(error.name==='IIOException')ioerror();
  throw error;
 }
 const {w,h,depth,color,channels,colors,passes,raw}=raster;
 let palette=colors;
 const type=color===3 ? depth<=4?'BINARY':'INDEXED' : color===0 ? depth<8?'BINARY':depth===16?'GRAY16':'GRAY' : color===4 || depth===16?'CUSTOM' : color===6?'ARGB':'BGR';
 if (color===0 && depth<8) palette=Array.from({length:1<<depth},(_,i)=>{const v=Math.floor(i*255/((1<<depth)-1));return argb(v,v,v);});
 const bi=image(w,h,type,palette);
 // Java2D uses the affine transform even when all custom PNG samples are opaque.
 if (type==='CUSTOM') bi.previewAffine=true;
 // RGB16 has a custom layout but its unused samples are opaque.
 if (type==='CUSTOM' && color===2) bi.zeroPixel=0xff000000;
 let p=0;
 const max=(1<<Math.min(depth,16))-1;
 const read=(row,i)=>depth===16 ? row[i*2]*256+row[i*2+1] : depth===8 ? row[i] : row[Math.floor(i*depth/8)] >>> (8-depth-i*depth%8) & max;
 for(const {sx:x0,sy:y0,dx,dy,pw,ph,stride} of passes) {
  const bpp=Math.max(1,Math.ceil(channels*depth/8));
  let prev=new Uint8Array(stride);
  for(let y=0;y<ph;y++) {
   if(p+stride+1>raw.length) ioerror();
   const filter=raw[p++], row=raw.slice(p,p+stride); p+=stride;
   for(let i=0;i<stride;i++) {
    const a=i>=bpp?row[i-bpp]:0,b=prev[i],c=i>=bpp?prev[i-bpp]:0;
    let prediction=0;
    if(filter===1) prediction=a;
    else if(filter===2) prediction=b;
    else if(filter===3) prediction=Math.floor((a+b)/2);
    else if(filter===4) {
     const t=a+b-c,pa=Math.abs(t-a),pb=Math.abs(t-b),pc=Math.abs(t-c);
     prediction=pa<=pb && pa<=pc?a:pb<=pc?b:c;
    } else if(filter!==0) ioerror();
    row[i]=(row[i]+prediction)&255;
   }
   for(let x=0;x<pw;x++) {
    const samples=Array.from({length:channels},(_,i)=>read(row,x*channels+i));
    const index=(y0+y*dy)*w+x0+x*dx;
    if(bi.graySamples) {bi.setGraySample(index,samples[0]);continue;}
    let rgb;
    if(color===3) rgb=palette[samples[0]];
    else {
     const cv=v=>Math.floor(v*255/max+.5);
     let r,g,b,a=255;
     if(color===0 || color===4) r=g=b=depth<8?Math.floor(samples[0]*255/max+.5):grayToRGB(samples[0],max);
     else [r,g,b]=samples.slice(0,3).map(cv);
     if(color===4 || color===6) a=cv(samples[channels-1]);
     rgb=argb(r,g,b,a);
    }
    bi.data[index]=rgb;
   }
   prev=row;
  }
 }
 return custom(bi,type);
}

export function decodeGIF(bytes) {
 let frame;
 try { frame=decodeGIFFrame(bytes); }
 catch(error) {
  if(error.name==='IndexOutOfBoundsException') {
   error.message='java.lang.IndexOutOfBoundsException'+(error.message?': '+error.message:'');
   throw error;
  }
  if(error.name==='IIOException')ioerror();
  throw error;
 }
 if(!frame)return null;
 const {image:source,palette,binary}=frame;
 // A transform allocates a fresh image of the input's Java type with the
 // default palette, so keep the binary versus indexed distinction.
 const result=image(source.width,source.height,binary?'BINARY':'INDEXED',Uint32Array.from(palette));
 result.data.set(source.data);
 return result;
}

export async function decodeImage(blob) {
 const bytes=new Uint8Array(await blob.arrayBuffer());
 if(bytes[0]===66 && bytes[1]===77) {
  const header = javaBmpHeader(bytes);
  const profile = checkBmpDrawingProfile(header);
  const bi = await decodeBMP(bytes,header,profile);
  const bits = header.getUint16(header.getUint32(14,true)===12?24:28,true);
  if(profile && bits===24 && bi.type==='BGR')
   bi.rgbSamples = await toJavaGetRgb(bi.data,profile);
  return bi;
 }
 if(bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71) return decodePNG(bytes);
 if(hasGIFHeader(bytes)) return decodeGIF(bytes);
 // The Java 5 ImageIO registry has no TIFF reader, despite the chooser's TIFF filter.
 if(bytes[0]===0 && bytes[1]===0) {
  const wbmp=readJavaWbmp(bytes);
  if(!wbmp) return null;
  const {width:w,height:h,stride,raster}=wbmp;
  const bi=image(w,h,'BINARY');
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)bi.data[y*w+x]=raster[y*stride+(x>>3)]>>>(7-x%8)&1?0xffffffff:0xff000000;
  return bi;
 }
 if(bytes[0]!==255 || bytes[1]!==216) return null;
 return decodeJPEG(bytes);
}

async function decodeJPEG(bytes) {
 // The original Java 8 reader does not autorotate EXIF. Use libjpeg's raw
 // RGB and grayscale output instead of the browser's image pipeline.
 const {bytes:decoderInput,boxUpsampling}=jpegImageIOInput(bytes);
 let decoded;
 try { decoded = await decodeJavaJpegRaster(decoderInput, {boxUpsampling}); }
 catch { ioerror(); }
 const {width, height, mode, data} = decoded;
 const profile = jpegProfile(bytes);
 if (mode === 'CMYK') throw new Error('javax.imageio.IIOException: Unsupported Image Type');
 const gray = mode === 'L';
 // OpenJDK's JPEG reader ignores embedded grayscale profiles but converts
 // valid embedded RGB color profiles into its normal sRGB BGR destination.
 if (!gray && profile) {
  try { await toJavaSrgb(data, profile); }
  catch (error) {
   if (error instanceof RangeError && error.message === 'Profile channel count differs from RGB')
    throw new Error('java.lang.IllegalArgumentException: Numbers of source Raster bands and source color space components do not match');
   ioerror();
  }
 }
 const bi = image(width,height,gray?'GRAY':'BGR');
 for(let i=0;i<bi.data.length;i++) {
  if(gray) bi.setGraySample(i,data[i]);
  else bi.data[i]=argb(data[i*3],data[i*3+1],data[i*3+2]);
 }
 return bi;
}
