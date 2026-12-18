import { decodeImageIoLzw } from './GIFImageIoLzw.js';
import { BufferedImage, TYPE_INT_ARGB, javaError } from './BufferedImage.js';

const malformed=()=>javaError('IIOException','Cant read miniature image!');
export const hasGIFHeader=bytes=>bytes[0]===71&&bytes[1]===73&&bytes[2]===70&&bytes[3]===56&&
  (bytes[4]===55||bytes[4]===57)&&bytes[5]===97;
const opaque=(r,g,b)=>0xff000000|(r<<16)|(g<<8)|b;

function fallbackPalette(){
  // TYPE_BYTE_INDEXED's default color cube and grayscale ramp.
  return Int32Array.from({length:256},(_,i)=>{
    if(i<216)return opaque(Math.floor(i/36)*51,(Math.floor(i/6)%6)*51,(i%6)*51);
    const gray=18+(i-216)*6;
    return opaque(gray,gray,gray);
  });
}

// ImageIO.read selects image index zero and exposes its indexed raster,
// without applying the logical screen placement or compositing later frames.
export const decodeGIF=bytes=>decodeGIFFrame(bytes)?.image??null;

export function decodeGIFFrame(bytes){
  if(!hasGIFHeader(bytes))return null;
  let p=6;
  const slice=n=>{
    if(p+n>bytes.length)throw malformed();
    const out=bytes.subarray(p,p+n);p+=n;
    return out;
  };
  const byte=()=>slice(1)[0], word=()=>byte()|(byte()<<8);
  const palette=size=>{
    const values=slice(size*3);
    return Int32Array.from({length:size},(_,i)=>opaque(...values.subarray(i*3,i*3+3)));
  };
  const imageBlock=()=>{
    const n=byte();
    // The native read loop distinguishes an absent length from a short
    // payload at the point where it actually requests that sub-block.
    if(p+n>bytes.length)throw javaError('IndexOutOfBoundsException');
    return slice(n);
  };
  slice(4); // Logical screen size is not the first image's dimensions.
  const globalFlags=byte();
  slice(2); // Background index and aspect ratio are screen metadata.
  const global=(globalFlags&128)?palette(2<<(globalFlags&7)):null;
  let transparent=-1;
  while(p<bytes.length){
    const tag=byte();
    if(tag===0x3b)throw javaError('IndexOutOfBoundsException','Attempt to read past end of image sequence!');
    if(tag===0x21){
      if(byte()===0xf9){
        // ImageIO consumes the fixed fields even when the declared size
        // or terminator value is wrong. The next tag must still align.
        byte();
        const flags=byte();slice(2);
        const index=byte();transparent=(flags&1)?index:-1;
        byte();
      }else for(let n;(n=byte())!==0;)slice(n);
      continue;
    }
    if(tag!==0x2c)throw malformed();
    slice(4); // Frame offset, not used by ImageIO's read(0).
    const width=word(),height=word(),flags=byte();
    const framePalette=flags&128?palette(2<<(flags&7)):global??fallbackPalette();
    // Java rounds 3-bit tables to 4 bits and 5–7-bit tables to 8 bits.
    const size=framePalette.length<=4?framePalette.length:framePalette.length<=16?16:256;
    const colors=new Int32Array(size).fill(opaque(0,0,0));
    colors.set(framePalette);
    if(transparent>=0)colors[Math.min(transparent,size-1)]&=0xffffff;
    if(width===0||height===0)throw javaError('IllegalArgumentException','Empty region!');
    const minSize=byte();
    if(minSize<1||minSize>8)throw malformed();
    const image=new BufferedImage(width,height,TYPE_INT_ARGB);
    // ImageIO initializes the indexed raster to index zero and publishes only
    // complete scanlines, even when a terminated stream ends inside a row.
    image.data.fill(colors[0]);
    const scanline=new Int32Array(width);
    const passes=flags&64?[[0,8],[4,8],[2,4],[1,2]]:[[0,1]];
    const rows=[];
    // The native reader advances one pass at a time. Even an out-of-range
    // interlace offset consumes a scanline before it moves to the next pass.
    for(const [start,step] of passes){
      let y=start;
      do {rows.push(y);y+=step;} while(y<height);
    }
    let x=0, row=0;
    decodeImageIoLzw(imageBlock,minSize,(indices,count)=>{
      for(let i=0;i<count&&row<rows.length;i++){
        scanline[x++]=colors[indices[i]&(size-1)];
        if(x===width){
          const y=rows[row++];
          if(y<height)image.data.set(scanline,y*width);
          x=0;
        }
      }
    });
    return {image,palette:colors,binary:size<=16};
  }
  throw malformed();
}
