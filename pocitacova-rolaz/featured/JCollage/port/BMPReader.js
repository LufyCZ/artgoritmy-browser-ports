import { BufferedImage, TYPE_INT_ARGB, TYPE_INT_RGB, javaError } from './BufferedImage.js';
import { bmpIndexedPalette, bmpPaletteBlack, bmpRgbMasks, bmpUncompressedRows, bmpUsesRawRows } from '../../../../_runtime/java-imageio-bmp/Baseline.mjs';
import { toJavaGetRgb } from '../../../../_runtime/java-imageio-icc/JavaIcc.mjs';

export function embeddedBMP(bytes) {
  if (bytes.length < 54) return null;
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u32 = offset => view.getUint32(offset,true);
  const compression = u32(30), header = u32(14);
  if (![40,108,124].includes(header) || (compression !== 4 && compression !== 5)) return null;
  const width=view.getInt32(18,true), height=Math.abs(view.getInt32(22,true));
  if(width<=0 || !height)throw javaError('IllegalArgumentException','Empty region!');
  const offset=u32(10), length=view.getInt32(34,true);
  if(length<0)throw javaError('NegativeArraySizeException','');
  // ImageIO reads into one zero-initialized array with the declared
  // imageSize. A short physical read can leave a zero-filled suffix.
  let data=bytes.subarray(offset,offset+length);
  if(data.length!==length) {
    const padded=new Uint8Array(length);
    padded.set(data);
    data=padded;
  }
  return {format:compression===4?'jpeg':'png', data, width, height};
}

export function copyEmbeddedRaster(src, sw, sh, dest, dw, dh, channels=1) {
  const width=Math.min(sw,dw)*channels, height=Math.min(sh,dh);
  for(let y=0;y<height;y++) {
    const row=y*sw*channels;
    dest.set(src.subarray(row,row+width),y*dw*channels);
  }
}

export function fitEmbeddedImage(source,{width,height},empty=source.zeroPixel??0) {
  if(width===source.width&&height===source.height)return source;
  const target=new BufferedImage(width,height,source.type);
  if(empty)target.data.fill(empty);
  copyEmbeddedRaster(source.data,source.width,source.height,target.data,width,height);
  return target;
}

export function decodeRleBMP(bytes, {preservePaletteAlpha = false} = {}) {
  if (bytes.length < 54) return null;
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u32 = offset => view.getUint32(offset,true);
  const bits = view.getUint16(28,true), compression = u32(30), header = u32(14);
  if (![40,108,124].includes(header) || !(bits === 4 && compression === 2 || bits === 8 && compression === 1)) return null;
  const width = view.getInt32(18,true), signedHeight = view.getInt32(22,true), height = Math.abs(signedHeight);
  const start = u32(10), declared = view.getInt32(34,true);
  const paletteStart = 14 + header;
  if (width <= 0 || !height || width * height > 0x7fffffff || start < paletteStart || start > bytes.length)
    throw Error('Invalid compressed BMP header');
  const colors = bmpIndexedPalette(view,header,bits,start);
  // Java narrows the compressed byte count to a signed int. A zero
  // fallback count reads no RLE commands, leaving all indices at zero.
  const byteCount = declared || ((u32(2) - start) | 0);
  if (byteCount < 0) throw javaError('NegativeArraySizeException','');
  const end = start + byteCount;
  if (end > bytes.length) throw Error('Incomplete compressed BMP raster');
  const palette = new Int32Array(1 << bits);
  const alpha = colors.length < palette.length && (bits === 4 || preservePaletteAlpha);
  for (let i=0;i<colors.length;i++) palette[i] = alpha ? colors[i] : colors[i] & 0xffffff;
  const result = new BufferedImage(width,height,alpha ? TYPE_INT_ARGB : TYPE_INT_RGB);
  if (alpha && bits === 4) result.bmpMirrorBlack = bmpPaletteBlack(colors);
  result.data.fill(palette[0]);
  // The Java 8 ImageIO reader keeps its working samples between rows and
  // only copies a row to the output on EOL. EOB does not copy the work area.
  const row = new Uint8Array(bits === 4 ? width : width * height);
  let p = start, x = 0, line = signedHeight > 0 ? height - 1 : 0;
  const bounds = index => javaError('ArrayIndexOutOfBoundsException',String(index));
  const read = () => {
    if (p >= end) throw bounds(p - start);
    return bytes[p++];
  };
  const put = sample => {
    if (x >= row.length) throw bounds(x);
    row[x++] = sample;
  };
  while (p !== end) {
    const count = read(), op = read();
    if (count) {
      for (let i = 0; i < count && (bits !== 4 || x < width); i++)
        put(bits === 8 ? op : i % 2 ? op & 15 : op >> 4);
    } else if (op === 0) {
      if (line >= 0 && line < height) {
        const base = line * width;
        for (let i = 0; i < width; ++i) result.data[base + i] = palette[row[i]];
      }
      x = 0;
      line += signedHeight > 0 ? -1 : 1;
    } else if (op === 1) {
      break;
    } else if (op === 2) {
      // The Java reader moves its write index linearly but leaves dy to be
      // read again as the next opcode. This can make legal deltas fail.
      const dx = read();
      if (p >= end) throw bounds(p - start);
      x += dx + bytes[p] * width;
    } else {
      if (bits === 8) {
        for (let i = 0; i < op; ++i) put(read());
        p += op & 1;
      } else {
        for (let i = 0; i < op; i += 2) {
          const pair = read();
          put(pair >> 4);
          if (i + 1 < op) put(pair & 15);
        }
        // ImageIO calculates its pad from integer division before ceiling.
        p += (op >> 1) & 1;
      }
    }
  }
  return result;
}

function decodePacked(bytes, drawing, profile) {
  if(bytes.length<54) return null;
  const source=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const u32=offset=>source.getUint32(offset,true);
  const bits=source.getUint16(28,true),header=u32(14),compression=u32(30);
  if(![40,108,124].includes(header)||compression===4||compression===5) return null;
  const extended=header!==40,packed=bits===16||bits===32;
  if(!(packed||drawing&&bits===24&&compression===0)) return null;
  if(!bmpUsesRawRows(header,bits,compression))throw Error('Invalid compression specified in BMP stream.');
  const minimum=14+header+(!extended&&compression===3?12:0);
  if(bytes.length<minimum) throw Error('Invalid packed BMP header');
  const width=source.getInt32(18,true),signedHeight=source.getInt32(22,true);
  const height=Math.abs(signedHeight),offset=u32(10);
  const bytesPerPixel=bits/8,{stride,end:rasterEnd}=bmpUncompressedRows(width,height,bits,offset);
  if(width<1||height<1||offset<minimum||rasterEnd>bytes.length)
    throw Error('Incomplete packed BMP raster');
  const masks=bmpRgbMasks(source,header,bits,compression);
  // ImageIO reads the V4/V5 alpha mask for 32-bit rasters only. In
  // particular, a 16-bit V5 source with an alpha nibble still draws opaque.
  const alphaMask=extended&&bits===32?u32(66):0;
  if(alphaMask)masks.push(alphaMask);
  // Java2D's built-in Ushort565Rgb/Ushort555Rgb rendering loops replicate bits.
  // Other DirectColorModel layouts normalize then round each channel.
  const nativeShort=bits===16&&masks[2]===0x1f&&
    ((masks[0]===0xf800&&masks[1]===0x7e0)||(masks[0]===0x7c00&&masks[1]===0x3e0));
  const nativeInt=bits===32&&masks[1]===0xff00&&(
    masks[0]===0xff0000&&masks[2]===0xff&&(!alphaMask||alphaMask===0xff000000)||
    masks[0]===0xff&&masks[2]===0xff0000&&!alphaMask);
  // Java2D's built-in surface loops draw stored samples. Custom color
  // models use ICC conversion with the full packed channel precision.
  const convert=profile&&bits!==24&&!nativeShort&&!nativeInt;
  const channel=(mask,limit)=>{
    // A zero mask contributes zero. The packed color model also reads
    // contiguous overlapping masks independently from the same word.
    if(!mask)return ()=>0;
    if(bits===16&&mask>0xffff) throw Error('Invalid BMP mask');
    const shift=31-Math.clz32(mask&-mask),max=mask>>>shift;
    if(max&(max+1)) throw Error('Noncontiguous BMP mask');
    const size=32-Math.clz32(max);
    if(nativeShort&&limit===255) return pixel=>{
      const sample=(pixel&mask)>>>shift;
      return (sample<<(8-size))|(sample>>>(2*size-8));
    };
    const scale=Math.fround(limit/max);
    return pixel=>Math.trunc(Math.fround(Math.fround(((pixel&mask)>>>shift)*scale)+0.5));
  };
  const channels=masks.map(mask=>channel(mask,255));
  const rgb16=convert?masks.slice(0,3).map(mask=>channel(mask,65535)):null;
  const result=new BufferedImage(width,height,alphaMask?TYPE_INT_ARGB:TYPE_INT_RGB);
  if(drawing&&profile&&nativeInt)result.profiledBmpMirrorUnsupported=true;

  function readPixels(data, keepBits) {
    const samples=convert?new Uint16Array(data.length*3):null;
    for(let y=0,i=0;y<height;y++) {
      const row=offset+(signedHeight<0?y:height-y-1)*stride;
      for(let x=0;x<width;x++,i++) {
        const p=row+x*bytesPerPixel;
        const packed=bits===16?source.getUint16(p,true):bits===24?bytes[p]|bytes[p+1]<<8|bytes[p+2]<<16:u32(p);
        const pixel=packed&keepBits;
        data[i]=(alphaMask?channels[3](pixel)<<24:0)|(channels[0](pixel)<<16)|(channels[1](pixel)<<8)|channels[2](pixel);
        if(samples) {
          samples[i*3]=rgb16[0](pixel);
          samples[i*3+1]=rgb16[1](pixel);
          samples[i*3+2]=rgb16[2](pixel);
        }
      }
    }
    if(samples) return toJavaGetRgb(data,profile,samples).then(rgb=>data.set(rgb));
  }

  const conversion=readPixels(result.data,-1);
  if(!drawing) return conversion?conversion.then(()=>result):result;

  // AffineTransformOp mirrors custom packed channels through eight-bit
  // samples and clears the low bits before Java2D converts the colors.
  let keepBits=-1;
  for(const mask of masks) {
    if(!mask)continue;
    const shift=31-Math.clz32(mask&-mask);
    const excess=32-Math.clz32(mask>>>shift)-8;
    if(excess>0) keepBits&=~(((1<<excess)-1)<<shift);
  }
  const prepareMirror=()=>{
    if(keepBits===-1) return result;
    result.affinePixels=new Int32Array(result.data.length);
    const mirrorConversion=readPixels(result.affinePixels,keepBits);
    return mirrorConversion?mirrorConversion.then(()=>result):result;
  };
  return conversion?conversion.then(prepareMirror):prepareMirror();
}

export function decodePackedBMP(bytes, profile) { return decodePacked(bytes,false,profile); }

export function decodeDrawingBMP(bytes, profile) { return decodePacked(bytes,true,profile); }
