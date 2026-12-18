// Collage reads with ImageIO, then draws into an opaque black TYPE_INT_RGB image.
// Reuse the sibling Java Swing port's ImageIO readers for the same Java 8 formats.
import { decodePNG } from '../../../../../featured/JCollage/port/ImageIO.js';
import { copyEmbeddedRaster, decodePackedBMP, decodeRleBMP, embeddedBMP, fitEmbeddedImage } from '../../../../../featured/JCollage/port/BMPReader.js';
import { decodeGIF, hasGIFHeader } from '../../../../../featured/JCollage/port/GIFReader.js';
import { jpegProfile } from '../../../../../featured/JCollage/port/JpegProfile.js';
import { decodeJavaJpegRaster, jpegImageIOInput } from '../../../../../../_runtime/libjpeg/java-imageio.mjs';
import { toJavaSrgb } from '../../../../../../_runtime/java-imageio-icc/JavaIcc.mjs';
import { decodeBaselineBmp, javaBmpHeader } from '../../../../../../_runtime/java-imageio-bmp/Baseline.mjs';
import { checkBmpDrawingProfile } from '../../../../../../_runtime/java-imageio-bmp/Profile.mjs';
import { readJavaWbmp } from '../../../../../../_runtime/java-imageio-wbmp/Header.mjs';
import { Picture } from '../graphics/Picture.js';

const png = bytes => [137,80,78,71,13,10,26,10].every((v,i) => bytes[i]===v);
const jpeg = bytes => bytes[0]===255 && bytes[1]===216;

function opaquePicture(image) {
  const data = new Uint8Array(image.width*image.height*3);
  for (let y=0, i=0; y<image.height; y++) {
    for (let x=0; x<image.width; x++) {
      const argb=image.getRGB(x,y), alpha=argb>>>24;
      data[i++]=Math.floor((((argb>>>16)&255)*alpha+127)/255);
      data[i++]=Math.floor((((argb>>>8)&255)*alpha+127)/255);
      data[i++]=Math.floor(((argb&255)*alpha+127)/255);
    }
  }
  return new Picture(image.width,image.height,null,data);
}

async function jpegPicture(bytes) {
  const {bytes:decoderInput,boxUpsampling}=jpegImageIOInput(bytes);
  const {width,height,mode,data}=await decodeJavaJpegRaster(decoderInput,{boxUpsampling});
  if (mode==='RGB') {
    const profile=jpegProfile(bytes);
    if (profile) await toJavaSrgb(data,profile);
    return new Picture(width,height,null,data);
  }
  if (mode!=='L') throw Error('Unsupported JPEG color model');
  const rgb=new Uint8Array(width*height*3);
  // Java2D's ByteGray-to-IntRgb copy uses the samples as-is, not getRGB's gamma.
  for(let i=0,j=0;i<data.length;i++,j+=3) rgb.fill(data[i],j,j+3);
  return new Picture(width,height,null,rgb);
}

async function browserBmp(blob) {
  const image=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'default'});
  try {
    const canvas=document.createElement('canvas');
    canvas.width=image.width;
    canvas.height=image.height;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#000';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0);
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    const data=new Uint8Array(canvas.width*canvas.height*3);
    for(let i=0,j=0;i<rgba.length;i+=4,j+=3) data.set(rgba.subarray(i,i+3),j);
    return new Picture(canvas.width,canvas.height,null,data);
  } finally { image.close(); }
}

function wbmp({width:w,height:h,stride,raster}) {
  const pic=new Picture(w,h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const v=(raster[y*stride+(x>>3)]>>(7-(x&7))&1)*255;
    pic.setRGB(x,y,[v,v,v]);
  }
  return pic;
}

export async function decodeImage(blob) {
  const bytes=new Uint8Array(await blob.arrayBuffer());
  if (png(bytes)) return opaquePicture(await decodePNG(bytes));
  if (jpeg(bytes)) return jpegPicture(bytes);
  if (hasGIFHeader(bytes)) {
    const frame=decodeGIF(bytes);
    if (frame) return opaquePicture(frame);
  }
  if (bytes[0]===66&&bytes[1]===77) {
    const header=javaBmpHeader(bytes);
    const profile=checkBmpDrawingProfile(header);
    const baseline=decodeBaselineBmp(bytes,header);
    if(baseline) return new Picture(baseline.width,baseline.height,null,baseline.data);
    const embedded=embeddedBMP(bytes);
    if (embedded) {
      if (embedded.format==='jpeg' && jpeg(embedded.data)) {
        const source=await jpegPicture(embedded.data);
        const {width,height}=embedded;
        if(source.width===width&&source.height===height)return source;
        const target=new Picture(width,height);
        copyEmbeddedRaster(source.data,source.width,source.height,target.data,width,height,3);
        return target;
      }
      if (embedded.format==='png' && png(embedded.data)) return opaquePicture(fitEmbeddedImage(await decodePNG(embedded.data),embedded));
      throw Error('Invalid embedded BMP payload');
    }
    const decoded=decodeRleBMP(bytes)||await decodePackedBMP(bytes,profile);
    return decoded?opaquePicture(decoded):browserBmp(blob);
  }
  const monochrome=readJavaWbmp(bytes);
  if (monochrome) return wbmp(monochrome);
  // ImageIO returns null rather than throwing IOException if no reader
  // recognizes the file. The original Picture constructor dereferences it.
  throw Object.assign(new Error('java.lang.NullPointerException'),{name:'NullPointerException'});
}
