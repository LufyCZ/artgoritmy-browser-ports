import {Inflate} from '../../../../../_runtime/pako/inflate.mjs';
import {encodeBitmapTexturePng,encodePng} from './imagewriter.mjs';

const passes = [[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]];
const invalid = () => { throw Error('QDataStream: Invalid texture PNG'); };
const paeth = (a,b,c) => {
  const x = Math.abs(b-c), y = Math.abs(a-c), z = Math.abs(a+b-2*c);
  return x<=y&&x<=z ? a : y<=z ? b : c;
};

export function readTexture(stream) {
  if (stream.u32() !== 0x89504e47 || stream.u32() !== 0x0d0a1a0a) invalid();
  let width, height, depth, type, interlace, palette, key, physical;
  const compressed = [];
  let ended = false;
  while (stream.pos + 12 <= stream.bytes.length) {
    const n = stream.u32(), tag = stream.u32(), at = stream.pos;
    const end = at + n;
    if (end + 4 > stream.bytes.length) invalid();
    const bytes = stream.bytes.subarray(at, end), v = new DataView(bytes.buffer, bytes.byteOffset, n);
    stream.pos = end + 4;
    if (tag === 0x49484452) {
      if (n !== 13 || width !== undefined) invalid();
      width = v.getUint32(0); height = v.getUint32(4);
      depth = bytes[8]; type = bytes[9]; interlace = bytes[12];
      if (bytes[10] || bytes[11] || interlace > 1) invalid();
    } else if (tag === 0x504c5445) palette = bytes;
    else if (tag === 0x74524e53) key = bytes;
    else if (tag === 0x70485973 && n===9 && bytes[8]===1) physical=[v.getUint32(0),v.getUint32(4)];
    else if (tag === 0x49444154) compressed.push(bytes);
    else if (tag === 0x49454e44) { ended = n === 0; break; }
  }
  const channels = {0:1,2:3,3:1,4:2,6:4}[type];
  const depths = type === 0 ? [1,2,4,8,16] : type === 3 ? [1,2,4,8] : [8,16];
  if (!ended || !width || !height || !channels || width*height > 0x1fffffff || !depths.includes(depth) ||
      !compressed.length || (type === 3 && (!palette?.length || palette.length%3))) invalid();
  const geometry = (interlace ? passes : [[0,0,1,1]]).map(([x,y,dx,dy]) => {
    const w = Math.ceil((width-x)/dx), h = Math.ceil((height-y)/dy);
    return {x,y,dx,dy,w,h,stride:Math.ceil(w*channels*depth/8)};
  }).filter(({w,h}) => w>0&&h>0);
  const buffer = new Uint8Array(geometry.reduce((n,{stride,h}) => n+(stride+1)*h,0));
  const z = new Inflate();
  let offset = 0;
  z.onData = chunk => {
    if (offset+chunk.length > buffer.length) invalid();
    buffer.set(chunk,offset); offset += chunk.length;
  };
  compressed.forEach((chunk,i) => {if(!(z.ended&&!chunk.length)&&!z.push(chunk,i===compressed.length-1))invalid();});
  if (!z.ended || z.err || offset !== buffer.length) invalid();

  const pixels = new Uint8Array(width*height*4), max = (1<<depth)-1;
  const mask=depth===1?new Uint8Array(width*height):null;
  const monoPalette=type===3?palette:Uint8Array.of(0,0,0,255,255,255);
  const opacity=type===3?[key?.[0]??255,key?.[1]??255]:[255,255];
  const invert=mask&&opacity.every(a=>a===255)&&monoPalette.length>=6&&
    monoPalette.subarray(0,6).every((v,i)=>v===(i<3?0:255));
  const paddingMask=width%8?(1<<(8-width%8))-1:0;
  const padding=mask?new Uint8Array(height).fill(invert?paddingMask:0):null;
  const sample8 = v => depth === 16 ? v >>> 8 : v*255/max;
  const readKey = i => key && i+1<key.length ? (key[i]<<8)|key[i+1] : -1;
  const step = Math.ceil(channels*depth/8);
  let p = 0;
  for (const {x,y,dx,dy,w,h,stride} of geometry) {
    let above = new Uint8Array(stride), row = new Uint8Array(stride);
    for (let j=0;j<h;j++) {
      const mode=buffer[p++];
      if(mode>4) invalid();
      for (let b=0;b<stride;b++) {
        const a=b<step?0:row[b-step], c=b<step?0:above[b-step], u=above[b];
        row[b]=buffer[p++]+(mode===1?a:mode===2?u:mode===3?(a+u)>>1:mode===4?paeth(a,u,c):0);
      }
      if(padding&&!interlace)padding[j]=(row[stride-1]^(invert?255:0))&paddingMask;
      const read = n => depth===16 ? (row[n*2]<<8)|row[n*2+1] :
        depth===8 ? row[n] : (row[(n*depth)>>3]>>(8-depth-(n*depth&7)))&max;
      for(let i=0;i<w;i++){
        const out=((y+j*dy)*width+x+i*dx)*4, index=i*channels, a=read(index);
        if(mask)mask[out/4]=invert?a^1:a;
        if(type===3){
          const from=a*3;
          if(from+2>=palette.length) invalid();
          pixels[out]=palette[from];pixels[out+1]=palette[from+1];pixels[out+2]=palette[from+2];pixels[out+3]=key?.[a]??255;
        }else if(type===0||type===4){
          pixels[out]=pixels[out+1]=pixels[out+2]=sample8(a);
          pixels[out+3]=type===4?sample8(read(index+1)):a===readKey(0)?0:255;
        }else{
          const b=read(index+1),c=read(index+2);
          pixels[out]=sample8(a);pixels[out+1]=sample8(b);pixels[out+2]=sample8(c);
          pixels[out+3]=type===6?sample8(read(index+3)):a===readKey(0)&&b===readKey(2)&&c===readKey(4)?0:255;
        }
      }
      [above,row]=[row,above];
    }
  }
  return {width,height,pixels,mask,physical,padding,
    palette:mask?(invert?Uint8Array.of(255,255,255,0,0,0):monoPalette.slice(0,6)):null,
    opacity:mask?Uint8Array.from(opacity):null};
}

export function serializeTexture(texture) {
  if(texture.encoded)return texture.encoded; // used by the fixture builder
  if(texture.mask)return encodeBitmapTexturePng(texture);
  // QPixmap::toImage writes straight bytes obtained from the native
  // premultiplied storage, using integer (truncating) unpremultiplication.
  const output=texture.pixels.slice();
  for(let i=0;i<output.length;i+=4){
    const a=output[i+3];
    for(let k=0;k<3;k++){
      const n=output[i+k]*a+128, p=(n+(n>>>8))>>>8;
      output[i+k]=a?Math.trunc(p*255/a):0;
    }
  }
  return encodePng(output,texture.width,texture.height,{physical:texture.physical});
}
