import {crc32} from './Archive.js';
import {deflate} from './3rdparty/pako/deflate.mjs';

// Image.Save(filename) re-encodes file-backed indexed tiles as BMP rather
// than copying the original file. Width/height are the validated tile size.
export function saveTileBmp({bytes,width,height}) {
  const stride = Math.ceil(width / 32) * 4, used = Math.ceil(width / 8);
  const result = new Uint8Array(62 + stride * height);
  const src = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const dst = new DataView(result.buffer);
  dst.setUint16(0,0x4d42,true);
  dst.setUint32(2,result.length,true);
  dst.setUint32(10,62,true);
  dst.setUint32(14,40,true);
  dst.setInt32(18,width,true);
  dst.setInt32(22,height,true);
  dst.setUint16(26,1,true);
  dst.setUint16(28,1,true);
  dst.setInt32(38,src.getInt32(38,true),true);
  dst.setInt32(42,src.getInt32(42,true),true);
  dst.setUint32(46,2,true);
  dst.setUint32(50,2,true);
  const palette = 14 + src.getUint32(14,true);
  for(let i=0;i<2;i++){
    result.set(bytes.subarray(palette+4*i,palette+4*i+3),54+4*i);
    result[57+4*i]=255;
  }
  const offset=src.getUint32(10,true);
  const topDown=src.getInt32(22,true)<0;
  for(let y=0;y<height;y++){
    const row=offset+(topDown?height-1-y:y)*stride;
    const target=62+y*stride;
    result.set(bytes.subarray(row,row+used),target);
    if(width%8)result[target+used-1]&=255<<(8-width%8);
  }
  return result;
}

// Reordering makes a MemoryBmp. Image.Save uses the GDI+ PNG encoder for it
// even though Astrid retains the .bmp tag. The original copies opaque RGBA,
// emits unfiltered rows, and uses zlib level 4.
export function saveTilePng({width,height,pixels}) {
  const header=new Uint8Array(13), view=new DataView(header.buffer);
  view.setUint32(0,width);view.setUint32(4,height);
  header.set([8,6],8);
  const stride=width*4, scanlines=new Uint8Array((1+stride)*height);
  for(let y=0;y<height;y++)scanlines.set(pixels.subarray(y*stride,(y+1)*stride),y*(1+stride)+1);
  const chunks=[
    ['IHDR',header],['sRGB',[0]],['gAMA',[0,0,177,143]],
    ['pHYs',[0,0,14,195,0,0,14,195,1]],
    ['IDAT',deflate(scanlines,{level:4})],['IEND',[]],
  ];
  const result=new Uint8Array(8+chunks.reduce((n,[,data])=>n+12+data.length,0));
  result.set([137,80,78,71,13,10,26,10]);
  const output=new DataView(result.buffer);
  let offset=8;
  for(const [type,data] of chunks){
    output.setUint32(offset,data.length);
    result.set(Array.from(type,c=>c.charCodeAt(0)),offset+4);
    result.set(data,offset+8);
    output.setUint32(offset+8+data.length,crc32(result.subarray(offset+4,offset+8+data.length)));
    offset+=12+data.length;
  }
  return result;
}
