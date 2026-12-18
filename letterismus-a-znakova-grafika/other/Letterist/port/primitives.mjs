export function Round(x) {
  if (!Number.isFinite(x)) throw Error('Invalid floating point operation');
  const lo = Math.floor(x), f = x - lo;
  return f < .5 ? lo : f > .5 ? lo + 1 : lo % 2 === 0 ? lo : lo + 1;
}
export function div(a,b) { if (!b) throw Error('Division by zero'); return Math.trunc(a/b); }
export const clamp = x => Math.min(255, Math.max(0,x));
export function StrToInt(s) {
  s=String(s).trim(); let value;
  if (/^[+-]?\d+$/.test(s)) value=Number(s);
  else if (/^[+-]?\$[\da-f]+$/i.test(s)) value=parseInt(s.replace('$',''),16);
  else throw Error(`'${s}' is not a valid integer value`);
  if(value < -2147483648 || value > 2147483647) throw Error(`'${s}' is not a valid integer value`);
  return value|0;
}
export function SpinEditValue(text,min=0) {
  text=String(text).replace(/^[\t ]+/,'');
  const hex=/^([+-]?)(?:\$|0x)([\da-f]+)$/i.exec(text);
  if(hex){
    const value=Number.parseInt(hex[2],16);
    return value>0xffffffff?min:(hex[1]==='-'?-value:value)|0;
  }
  if(!/^[+-]?\d+$/.test(text))return min;
  const value=Number(text);
  return value>=-2147483648&&value<=2147483647?value:min;
}
export class BorlandRandom {
  constructor(seed=0) { this.seed=seed>>>0; }
  Random(n) { this.seed=(Math.imul(this.seed,134775813)+1)>>>0; return n===undefined?this.seed/4294967296:Number(BigInt(this.seed)*BigInt(n>>>0)>>32n); }
  Randomize() { this.seed=Math.trunc(performance.now()*1000)>>>0; }
}
export const cp1250 = new TextDecoder('windows-1250');
export function ansiBytes(text) {
  const table=new Map(Array.from({length:256},(_,i)=>[cp1250.decode(Uint8Array.of(i)),i]));
  return Uint8Array.from(text,c=>table.get(c)??63);
}
export class Bitmap {
  constructor(width,height,color=0xffffff) {
    if (!Number.isInteger(width)||!Number.isInteger(height)||width<0||height<0) throw Error('Invalid bitmap size');
    this.width=width;this.height=height;this.pixels=new Uint32Array(width*height).fill(color>>>0);
  }
  get(x,y) { return x<0||y<0||x>=this.width||y>=this.height?0xffffffff:this.pixels[y*this.width+x]; }
  set(x,y,color) { if(x>=0&&y>=0&&x<this.width&&y<this.height)this.pixels[y*this.width+x]=color&0xffffff; }
  clone() {
    const copy=new Bitmap(this.width,this.height);
    copy.pixels.set(this.pixels);
    copy.bmpPalette=this.bmpPalette?.slice();
    if(this.bmpDensity)copy.bmpDensity=this.bmpDensity.slice();
    if(this.bmpTopDownRows)copy.bmpTopDownRows=true;
    if(this.bmpPaletteDoubleCount)copy.bmpPaletteDoubleCount=true;
    if(this.bmpRlePalette)copy.bmpRlePalette=true;
    if(this.bmpPadding)copy.bmpPadding=this.bmpPadding.slice();
    return copy;
  }
  discardDibStorage() {
    delete this.bmpDensity;
    delete this.bmpTopDownRows;
    delete this.bmpPaletteDoubleCount;
    delete this.bmpPadding;
  }
  rectangle(l,t,r,b,color) {for(let y=Math.max(0,t);y<Math.min(this.height,b);y++)for(let x=Math.max(0,l);x<Math.min(this.width,r);x++)this.set(x,y,color);}
  ellipse(l,t,r,b,color) {
    // shortcut: integer midpoint ellipse substitutes for GDI; compare native boundary pixels when a reference runner is available.
    let x0=l,y0=t,x1=r-1,y1=b-1,a=Math.abs(x1-x0),bb=Math.abs(y1-y0),odd=bb&1;
    if(a<0||bb<0||r<=l||b<=t)return;
    let dx=4*(1-a)*bb*bb,dy=4*(odd+1)*a*a,err=dx+dy+odd*a*a;
    if(x0>x1){x0=x1;x1+=a;} if(y0>y1)y0=y1;
    y0+=Math.trunc((bb+1)/2);y1=y0-odd;a=8*a*a;odd=8*bb*bb;
    do {
      this.rectangle(x0,y0,x1+1,y0+1,color);this.rectangle(x0,y1,x1+1,y1+1,color);
      const e2=2*err;
      if(e2<=dy){y0++;y1--;dy+=a;err+=dy;}
      if(e2>=dx||2*err>dy){x0++;x1--;dx+=odd;err+=dx;}
    } while(x0<=x1);
    while(y0-y1<bb){this.rectangle(x0-1,y0,x1+2,y0+1,color);y0++;this.rectangle(x0-1,y1,x1+2,y1+1,color);y1--;}
  }
}
export function line(bitmap,x0,y0,x1,y1,color,includeEnd=false) {
  let dx=Math.abs(x1-x0),dy=-Math.abs(y1-y0),sx=x0<x1?1:-1,sy=y0<y1?1:-1,e=dx+dy;
  while(x0!==x1||y0!==y1){bitmap.set(x0,y0,color);const e2=2*e;if(e2>=dy){e+=dy;x0+=sx;}if(e2<=dx){e+=dx;y0+=sy;}}
  if(includeEnd)bitmap.set(x1,y1,color);
}
export function encodeBMP(bitmap) {
  const palette=bitmap.bmpPalette,paletteSize=palette?.length??0,offset=54+paletteSize*4;
  const stride=(bitmap.width*3+3)&~3,bytes=new Uint8Array(offset+stride*bitmap.height),v=new DataView(bytes.buffer);
  // The archived VCL adds the optional truecolor palette twice when
  // declaring file and pixel offsets, but writes the table only once.
  const declaredExtra=bitmap.bmpPaletteDoubleCount?paletteSize*4:0;
  bytes.set([66,77]);v.setUint32(2,bytes.length+declaredExtra,true);v.setUint32(10,offset+declaredExtra,true);v.setUint32(14,40,true);
  v.setInt32(18,bitmap.width,true);v.setInt32(22,bitmap.height,true);v.setUint16(26,1,true);v.setUint16(28,24,true);v.setUint32(34,stride*bitmap.height,true);
  if(bitmap.bmpDensity){v.setInt32(38,bitmap.bmpDensity[0],true);v.setInt32(42,bitmap.bmpDensity[1],true);}
  v.setUint32(46,paletteSize,true);
  for(let i=0;i<paletteSize;i++){const c=palette[i],p=54+i*4;bytes[p]=c>>>16&255;bytes[p+1]=c>>>8&255;bytes[p+2]=c&255;}
  for(let y=0;y<bitmap.height;y++)for(let x=0;x<bitmap.width;x++){
    // The VCL writer makes the header height positive even when it still
    // has the direct 24-bit input's untouched top-down DIB storage.
    const c=bitmap.get(x,y),p=offset+(bitmap.bmpTopDownRows?y:bitmap.height-1-y)*stride+x*3;
    bytes[p]=c>>>16&255;bytes[p+1]=c>>>8&255;bytes[p+2]=c&255;
  }
  if(bitmap.bmpPadding){
    const rowBytes=bitmap.width*3,padSize=stride-rowBytes;
    for(let row=0;row<bitmap.height;row++){
      bytes.set(bitmap.bmpPadding.subarray(row*padSize,(row+1)*padSize),offset+row*stride+rowBytes);
    }
  }
  return bytes;
}
export function decodeBMP(bytes) {
  const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const invalid=()=>{throw Error('Bitmap image is not valid');};
  const requireBytes=(p,n)=>{if(p<0||p+n>bytes.length)throw Error('Stream read error');};
  requireBytes(0,26);if(v.getUint16(0,true)!==19778)invalid();
  const declaredOffset=v.getUint32(10,true),header=v.getUint32(14,true),core=header===12;
  if(!core&&header<40)invalid();requireBytes(14,header);
  const w=core?v.getUint16(18,true):v.getInt32(18,true),h=core?v.getUint16(20,true):v.getInt32(22,true);
  const planes=v.getUint16(core?22:26,true),bpp=v.getUint16(core?24:28,true),compression=core?0:v.getUint32(30,true);
  if(w<=0||!h||planes!==1||![1,4,8,16,24,32].includes(bpp)||![0,1,2,3].includes(compression))invalid();
  if(compression===1&&bpp!==8||compression===2&&bpp!==4||compression===3&&bpp!==16&&bpp!==32||h<0&&(compression===1||compression===2))invalid();
  let palette=14+header,masks=bpp===16?[0x7c00,0x03e0,0x001f]:[0xff0000,0xff00,0xff];
  if(compression===3){const p=header>=52?54:palette;requireBytes(p,12);masks=[0,1,2].map(i=>v.getUint32(p+i*4,true));if(header===40)palette+=12;
    if(masks.some(m=>!m||(bpp===16&&m>65535))||(masks[0]&masks[1])||(masks[0]&masks[2])||(masks[1]&masks[2]))invalid();
  }
  const optionalCount=!core&&bpp===24?v.getUint32(46,true):0;
  if(optionalCount>256)invalid();
  const count=bpp<=8?(core?2**bpp:v.getUint32(46,true)||2**bpp):optionalCount,entry=core?3:4;
  const pixelStart=palette+count*entry;
  const rle=compression===1||compression===2;
  const indexedGap=header===40&&bpp<=8&&!compression&&declaredOffset>pixelStart;
  // These VCL paths read immediately after the header, masks and palette.
  const sequential=indexedGap||optionalCount>0||(header===40&&bpp>=16&&v.getUint32(46,true)===0);
  const offset=sequential?pixelStart:declaredOffset;
  if(count>2**bpp||offset<pixelStart)invalid();requireBytes(palette,count*entry);requireBytes(offset,0);
  const colors=Array.from({length:count},(_,i)=>{const p=palette+i*entry;return bytes[p+2]|bytes[p+1]<<8|bytes[p]<<16;});
  const color=index=>{
    if(index>=colors.length){
      if(indexedGap)return 0;
      invalid();
    }
    return colors[index];
  };
  const absH=Math.abs(h),stride=Math.ceil(w*bpp/32)*4;
  if(compression===0||compression===3)requireBytes(offset,stride*absH);
  // RLE commands only color the pixels they write. Skipped pixels stay black.
  const bitmap=new Bitmap(w,absH,0);
  // The host keeps the original DIB densities only on the direct 24-bit
  // path. Promotion/conversion from other bit depths creates a fresh DIB.
  if(!core&&bpp===24){
    const density=[v.getInt32(38,true),v.getInt32(42,true)];
    if(density.some(x=>x!==0))bitmap.bmpDensity=density;
    if(h<0)bitmap.bmpTopDownRows=true;
    const rowBytes=w*3,padSize=stride-rowBytes;
    if(padSize){
      // These bytes are in native storage order, including top-down DIBs.
      const padding=new Uint8Array(absH*padSize);
      for(let row=0;row<absH;row++){
        const start=offset+row*stride+rowBytes;
        padding.set(bytes.subarray(start,start+padSize),row*padSize);
      }
      if(padding.some(Boolean))bitmap.bmpPadding=padding;
    }
  }
  // The host promotes an indexed bitmap to 24-bit but keeps its logical
  // palette. Raw indexed DIBs allocate a full table; RLE retains its count.
  if(count&&!indexedGap){
    bitmap.bmpPalette=new Uint32Array(optionalCount||rle?count:2**bpp);
    bitmap.bmpPalette.set(colors);
    if(optionalCount)bitmap.bmpPaletteDoubleCount=true;
    if(rle)bitmap.bmpRlePalette=true;
  }
  if(rle){
    let p=offset,x=0,y=absH-1;
    const read=()=>{requireBytes(p,1);return bytes[p++];};
    const put=index=>{if(x>=w||y<0)invalid();bitmap.set(x++,y,color(index));};
    for(;;){const n=read(),value=read();
      if(n){for(let i=0;i<n;i++)put(bpp===8?value:(value>>((1-(i&1))*4))&15);}
      else if(value===0){x=0;y--;}
      else if(value===1)break;
      else if(value===2){x+=read();y-=read();if(x>w||y<0)invalid();}
      else {const length=bpp===8?value:Math.ceil(value/2);requireBytes(p,length+(length&1));for(let i=0;i<value;i++)put(bpp===8?bytes[p+i]:(bytes[p+(i>>1)]>>((1-(i&1))*4))&15);p+=length+(length&1);}
    }
    return bitmap;
  }
  const fields=masks.map(mask=>{let shift=0;while(((mask>>>shift)&1)===0)shift++;const max=mask>>>shift;if((max&(max+1))!==0)invalid();return {mask,shift,bits:32-Math.clz32(max)};});
  const channel=(raw,{mask,shift,bits})=>{
    const sample=(raw&mask)>>>shift;
    if(bits>=8)return sample>>>(bits-8);
    // GDI copies the high bits once. Narrow channels keep the remaining low bits zero.
    const high=sample<<(8-bits);
    return high|(high>>>bits);
  };
  for(let y=0;y<absH;y++)for(let x=0;x<w;x++){
    const row=offset+(h>0?absH-1-y:y)*stride;let c;
    if(bpp===16||bpp===32&&compression===3){const p=row+x*bpp/8,raw=bpp===16?v.getUint16(p,true):v.getUint32(p,true),rgb=fields.map(f=>channel(raw,f));c=rgb[0]|rgb[1]<<8|rgb[2]<<16;}
    else if(bpp>=24){const p=row+x*bpp/8;c=bytes[p+2]|bytes[p+1]<<8|bytes[p]<<16;}
    else {const index=bpp===8?bytes[row+x]:bpp===4?(bytes[row+(x>>1)]>>((1-(x&1))*4))&15:(bytes[row+(x>>3)]>>(7-(x&7)))&1;c=color(index);}
    bitmap.set(x,y,c);
  }return bitmap;
}
export function blendByte(a,b,numerator,denominator=255) {
  const n=a*numerator+b*(denominator-numerator),q=div(n,denominator),rem=n-q*denominator;
  return rem*2<denominator?q:rem*2>denominator?q+1:q%2===0?q:q+1;
}
