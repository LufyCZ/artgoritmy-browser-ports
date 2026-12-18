import {bitmap} from './common.mjs';

const depths=[8,16,24,32];
const expand5 = value => (value<<3)|(value>>2);

// Model wxWidgets 2.8.10, whose reader ignores horizontal orientation,
// subtracts the origin from the dimensions and inverts 16-bit alpha.
export function decodeWxTarga(bytes) {
  if (bytes.length < 18 || bytes[1] > 1 || !depths.includes(bytes[16]) ||
      [0,32,33].includes(bytes[2])) return null;
  const fail=() => { throw new Error('TGA: image format unsupported.'); };
  if (![1,2,3,9,10,11].includes(bytes[2])) fail();
  const fields=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const word = i => fields.getUint16(i,true);
  const width=word(12)-word(8),height=word(14)-word(10);
  const type=bytes[2],kind=type>8 ? type-8 : type,depth=bytes[16];
  const indexed=kind===1, color=kind===2, rle=type>8;
  const mapped=bytes[1]===1, colors=mapped ? word(5) : 0;
  if (width<1 || height<1 || width*height*4 > 0x7fffffff ||
      (indexed && (!colors || depth>16)) || (color && depth<16) ||
      (kind===3 && depth>16)) fail();

  const step=depth/8, count=width*height, top=Boolean(bytes[17]&32);
  const paletteOffset=18+bytes[0];
  let position=paletteOffset+colors*3;
  if (position>bytes.length || (!rle && position+count*step>bytes.length)) fail();
  const alpha=depth===16 || depth===32 ? new Uint8Array(count) : undefined;
  const image=bitmap(width,height,new Uint8Array(count*3),alpha);
  let packetLeft=0,repeated=false,pixel=position;
  for (let i=0; i<count; i++) {
    if (rle && packetLeft===0) {
      if (position>=bytes.length) fail();
      const code=bytes[position++];
      packetLeft=(code&127)+1;
      repeated=code>=128;
      if (packetLeft>count-i || position+step*(repeated ? 1 : packetLeft)>bytes.length) fail();
      pixel=position;
      if (repeated) position+=step;
    }
    if (!rle || !repeated) {
      pixel=position;
      position+=step;
    }
    if (rle) packetLeft--;
    const row=(i/width)|0;
    const dst=(top ? row : height-1-row)*width+i%width;
    const out=dst*3;
    const first=bytes[pixel],second=bytes[pixel+1];
    if (indexed) {
      if (first>=colors) fail();
      // Old wx always reads 24-bit entries and ignores the palette origin.
      const p=paletteOffset+first*3;
      image.pixels[out]=bytes[p+2];
      image.pixels[out+1]=bytes[p+1];
      image.pixels[out+2]=bytes[p];
      if (alpha) alpha[dst]=(second&128) ? 0 : 255;
    } else if (color && depth===16) {
      const packed=first|(second<<8);
      image.pixels[out]=expand5((packed>>10)&31);
      image.pixels[out+1]=expand5((packed>>5)&31);
      image.pixels[out+2]=expand5(packed&31);
      alpha[dst]=(second&128) ? 0 : 255;
    } else if (color) {
      image.pixels[out]=bytes[pixel+2];
      image.pixels[out+1]=second;
      image.pixels[out+2]=first;
      if (alpha) alpha[dst]=bytes[pixel+3];
    } else {
      image.pixels.fill(first,out,out+3);
      if (alpha) alpha[dst]=second;
    }
  }
  return image;
}
