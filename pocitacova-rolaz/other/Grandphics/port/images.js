import { FXRGB, allocatePixels, extension } from './functions.js';
import { decodePNG,encodePNG } from './png.js';
import { colors } from './fox-colors.js';
import { decodeFax } from './fax.js';
import { encodeJpeg } from '../../../../_runtime/ijg/Jpeg.mjs';
import { jpegFrame, jpegHeaderSegments, usesVerticalChromaOnly } from '../../../../_runtime/libjpeg/header.mjs';
import { decodeJpegWithEofRecovery } from '../../../../_runtime/libjpeg/recovery.mjs';
import { makeTiffYcbcr } from './tiff-ycbcr.js';
import { putSgiLog } from './tiff-sgilog.js';
import { decodeNextTiff, decodeThunderTiff } from './tiff-legacy.js';
export { decodePNG,encodePNG } from './png.js';
const text=new TextDecoder();
const bytes=s=>new TextEncoder().encode(s);
const bad=()=>{throw new Error('Negative or zero image width.');};
function need(a,p,n=1){if(!Number.isInteger(p)||p<0||n<0||p+n>a.length)bad();}
function reverseByte(b){
 b=(b&0x55)<<1|(b>>>1)&0x55;
 b=(b&0x33)<<2|(b>>>2)&0x33;
 return (b&15)<<4|b>>>4;
}
function image(width,height){if(!(width>0)||!Number.isInteger(width))bad();if(!(height>0)||!Number.isInteger(height))throw new Error('Negative or zero image height.');return {width,height,data:allocatePixels(width*height)};}
const rgba=(r,g,b,a=255)=>(r|(g<<8)|(b<<16)|(a<<24))>>>0;
const view=a=>new DataView(a.buffer,a.byteOffset,a.byteLength);
export function decodeBMP(a,ico=false,offset=0){
 const d=view(a),base=ico?offset:14;need(a,base,12);
 if(!ico&&(a[0]!==66||a[1]!==77))bad();
 const hsize=d.getUint32(base,true),core=hsize===12;
 if(![12,40,64].includes(hsize))bad();need(a,base,hsize);
 const w=core?d.getUint16(base+4,true):d.getInt32(base+4,true),signedH=core?d.getUint16(base+6,true):d.getInt32(base+8,true),h=ico?signedH/2:signedH;
 const planes=d.getUint16(base+(core?8:12),true),bpp=d.getUint16(base+(core?10:14),true),comp=core?0:d.getUint32(base+16,true);
 if(planes!==1||![1,4,8,16,24,32].includes(bpp)||![0,1,2].includes(comp)||ico&&(hsize!==40||![1,4,8,24].includes(bpp)||comp!==0))bad();
 const out=image(w,h),palette=[];let p=base+hsize;
 if(bpp<=8){const count=core?1<<bpp:d.getUint32(base+32,true)||1<<bpp;need(a,p,count*(core?3:4));for(let i=0;i<count;i++,p+=core?3:4)palette.push(FXRGB(a[p+2],a[p+1],a[p]));}
 const start=ico?p:d.getUint32(10,true),stride=Math.ceil(w*bpp/32)*4;
 const indexed=(x,y,index)=>{if(x<0||x>=w||y<0||y>=h||palette[index]===undefined)bad();out.data[(h-1-y)*w+x]=palette[index];};
 if(comp){
  if(comp===1&&bpp!==8||comp===2&&bpp!==4)bad();
  out.data.fill(palette[0]);p=start;let x=0,y=0,ended=false;
  while(p<a.length){need(a,p,2);const count=a[p++],value=a[p++];
   if(count){for(let i=0;i<count;i++)indexed(x++,y,bpp===8?value:(value>>>(i%2?0:4))&15);}
   else if(value===0){x=0;y++;}
   else if(value===1){ended=true;break;}
   else if(value===2){need(a,p,2);x+=a[p++];y+=a[p++];}
   else{const bytes=bpp===8?value:Math.ceil(value/2);need(a,p,bytes+(bytes&1));for(let i=0;i<value;i++)indexed(x++,y,bpp===8?a[p+i]:(a[p+(i>>>1)]>>>(i%2?0:4))&15);p+=bytes+(bytes&1);}
  }
  if(!ended)bad();return out;
 }
 need(a,start,stride*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const j=start+(h-1-y)*stride;let c;
  if(bpp===24||bpp===32){const k=j+x*(bpp/8);c=rgba(a[k+2],a[k+1],a[k],ico&&bpp===32?a[k+3]:255);}
  else if(bpp===16){const k=d.getUint16(j+x*2,true);c=FXRGB((k>>>10&31)<<3,(k>>>5&31)<<3,(k&31)<<3);}
  else {const bit=x*bpp,idx=(a[j+(bit>>>3)]>>>(8-bpp-(bit&7)))&((1<<bpp)-1);if(palette[idx]===undefined)bad();c=palette[idx];}
  out.data[y*w+x]=c;
 }
 if(ico){const mask=start+stride*h,ms=Math.ceil(w/32)*4;need(a,mask,ms*h);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;if(a[mask+(h-1-y)*ms+(x>>>3)]&(128>>>(x&7)))out.data[i]=0xfffefdfc;}}
 return out;
}
export function encodeBMP(im){
 const {width:w,height:h,data}=im,stride=(w*3+3)&~3,a=new Uint8Array(54+stride*h),d=view(a);a.set([66,77]);d.setUint32(2,a.length,true);d.setUint32(10,54,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,h,true);d.setUint16(26,1,true);d.setUint16(28,24,true);d.setUint32(34,stride*h,true);d.setUint32(38,2925,true);d.setUint32(42,2925,true);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=data[y*w+x],i=54+(h-1-y)*stride+x*3;a[i]=c>>>16;a[i+1]=c>>>8;a[i+2]=c;}
 return a;
}
export function decodeTGA(a){
 need(a,0,18);const d=view(a),type=a[2],w=d.getUint16(12,true),h=d.getUint16(14,true),bpp=a[16],descriptor=a[17],layout=type%8;
 if(![1,2,3,9,10,11].includes(type))bad();
 if(!(layout===1?bpp===8:layout===3?[1,8,16,24,32].includes(bpp):[16,24,32].includes(bpp)))
  throw new Error('Unsupported TGA pixel layout');
 if(type===10&&bpp===32)throw new Error('Unsupported 32-bit RLE TGA');
 const out=image(w,h),palette=[];let p=18+a[0];
 const readColor=bits=>{need(a,p,Math.ceil(bits/8));if(bits===15||bits===16){const c=a[p++]|(a[p++]<<8);return FXRGB((c>>>10&31)<<3,(c>>>5&31)<<3,(c&31)<<3);}const b=a[p++],g=a[p++],r=a[p++];return rgba(r,g,b);};
 const mapLength=d.getUint16(5,true),mapBits=a[7];
 if(mapLength){
  // The bundled FOX reader discards the color-map origin. Check that
  // each index actually addresses a loaded entry rather than undefined data.
  if(mapBits===32){
   // FOX consumes four BGRA groups per declared entry, advancing the
   // destination by only one byte per group. Later blues overwrite
   // earlier reds/greens. Only reproduce reads that stay in bounds.
   if(mapLength>191||p+16*mapLength>a.length)throw new Error('Unsupported 32-bit TGA color map');
   for(let i=0;i<mapLength;i++){
    const j=p+12*i;palette.push(rgba(a[j+8],a[j+4],a[j]));
   }
   p+=16*mapLength;
  }else{
   if(![15,16,24].includes(mapBits)||mapLength>256)bad();
   for(let i=0;i<mapLength;i++)palette.push(readColor(mapBits));
  }
 }
 if(type===2&&bpp===32){
  need(a,p,w*h*4);
  // FOX flips whole 32-bit rows and exchanges B/R. Grandphics then reads
  // the exposed RGBA bytes as one packed RGB stream, not per-pixel RGBA.
  const byte=i=>{
   const word=i>>>2,channel=i&3,x=word%w,y=Math.floor(word/w);
   const row=descriptor&32?y:h-1-y;
   return a[p+(row*w+x)*4+(channel===0?2:channel===2?0:channel)];
  };
  for(let i=0;i<w*h;i++){const j=i*3;out.data[i]=rgba(byte(j),byte(j+1),byte(j+2));}
  return out;
 }
 const pixel=()=>{
  if(layout===1){need(a,p);const idx=a[p++];if(palette[idx]===undefined)throw new Error('TGA color map index out of range');return palette[idx];}
  // Grayscale always consumes one byte, including images tagged as 16 bit.
  if(layout===3){need(a,p);const g=a[p++];return rgba(g,g,g);}
  return readColor(bpp);
 };
 // FOX honors the vertical origin but ignores horizontal origin and interleave flags.
 let i=0;const put=c=>{const x=i%w,y=Math.floor(i/w);out.data[((descriptor&32)?y:h-1-y)*w+x]=c;i++;};
 while(i<w*h){if(type>=9){need(a,p);const head=a[p++],count=(head&127)+1;
  if(count>w-i%w)throw new Error('TGA RLE packet crosses a scanline');
  if(head&128){const c=pixel();for(let n=0;n<count;n++)put(c);}else for(let n=0;n<count;n++)put(pixel());
 }else put(pixel());}
 return out;
}
export function encodeTGA({width:w,height:h,data}){const a=new Uint8Array(18+w*h*3),d=view(a);a[2]=2;d.setUint16(12,w,true);d.setUint16(14,h,true);a[16]=24;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=data[(h-1-y)*w+x],i=18+(y*w+x)*3;a[i]=c>>>16;a[i+1]=c>>>8;a[i+2]=c;}return a;}
export function decodePCX(a){
 need(a,0,128);const d=view(a),w=d.getUint16(8,true)-d.getUint16(4,true)+1,h=d.getUint16(10,true)-d.getUint16(6,true)+1,bits=a[3],planes=a[65],line=d.getUint16(66,true);
 if(a[0]!==10||a[2]>1||line<Math.ceil(w*bits/8))bad();
 // The bundled FOX supports packed 1/4-bit, indexed 8-bit, and 24-bit RGB.
 // Its other planar layouts can crash or return unwritten RGB samples.
 if(!(planes===1&&[1,4,8].includes(bits))&&!(bits===8&&planes===3))
  throw new Error('Unsupported PCX pixel layout.');
 const out=image(w,h);
 let p=128,j=0;const raw=new Uint8Array(line*planes*h);
 while(j<raw.length){need(a,p);let b=a[p++],n=1;if(a[2]===1&&(b&192)===192){n=b&63;if(!n)bad();need(a,p);b=a[p++];}if(j+n>raw.length)bad();raw.fill(b,j,j+n);j+=n;}
 let pal=16;
 if(bits===8&&planes===1){
  // FOX reads the marker immediately after the last scanline, not 769
  // bytes from EOF. Trailing application data is not part of the palette.
  if(a[p]!==0x0c||p+1+768>a.length)throw new Error('Missing PCX 256-color palette.');
  pal=p+1;
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let r,g,b;const k=y*line*planes;
  if(bits===8&&planes===3){r=raw[k+x];g=raw[k+line+x];b=raw[k+2*line+x];}
  else{const bit=x*bits,idx=(raw[k+(bit>>>3)]>>>(8-bits-(bit&7)))&((1<<bits)-1);
   r=a[pal+idx*3];g=a[pal+idx*3+1];b=a[pal+idx*3+2];}
  out.data[y*w+x]=FXRGB(r,g,b);
 }
 return out;
}
export function encodePCX({width:w,height:h,data}){
 const line=w,header=new Uint8Array(128),d=view(header),result=[...header];result[0]=10;result[1]=5;result[2]=1;result[3]=8;d.setUint16(8,w-1,true);d.setUint16(10,h-1,true);d.setUint16(12,75,true);d.setUint16(14,75,true);header[65]=3;d.setUint16(66,line,true);d.setUint16(68,1,true);result.splice(0,128,...header);result[0]=10;result[1]=5;result[2]=1;result[3]=8;
 for(let y=0;y<h;y++)for(let c=0;c<3;c++)for(let x=0;x<line;){const val=x<w?(data[y*w+x]>>>(c*8))&255:0;let n=1;while(n<63&&x+n<line&&((x+n<w?(data[y*w+x+n]>>>(c*8))&255:0)===val))n++;if(n>1||val>=192)result.push(192|n);result.push(val);x+=n;}
 return Uint8Array.from(result);
}
export function decodeRGB(a){
 need(a,0,512);const d=view(a);if(d.getUint16(0)!==474)bad();
 if(a[3]!==1||d.getUint16(10)!==3)throw new Error('Unsupported SGI RGB pixel layout');
 const w=d.getUint16(6),h=d.getUint16(8),out=image(w,h);out.data.fill(FXRGB(0,0,0));
 const perPlane=h*w,rows=3*h,tableEnd=512+8*rows;
 let streamEnd=0;
 // FOX reads one buffer spanning all compressed rows, then decodes
 // each from its offset until a zero-length packet, not its table size.
 if(a[2]){
  need(a,512,rows*8);
  for(let i=0;i<rows;i++){
   const offset=d.getUint32(512+4*i),length=d.getUint32(512+4*(rows+i));
   if(offset<tableEnd)throw new Error('Invalid SGI RGB scanline offset');
   need(a,offset,length);streamEnd=Math.max(streamEnd,offset+length);
  }
 }else need(a,512,3*perPlane);
 for(let z=0;z<3;z++)for(let y=0;y<h;y++){
  let row;
  if(!a[2]){const p=512+z*perPlane+y*w;row=a.subarray(p,p+w);}
  else{
   row=new Uint8Array(w);
   let p=d.getUint32(512+(z*h+y)*4),x=0;
   for(;;){
    if(p>=streamEnd)throw new Error('Unterminated SGI RGB scanline');
    const c=a[p++],n=c&127;
    if(!n)break;
    const literal=c&128,length=literal?n:1;
    if(x+n>w||p+length>streamEnd)throw new Error('Invalid SGI RGB scanline packet');
    if(literal)row.set(a.subarray(p,p+n),x);else row.fill(a[p],x,x+n);
    x+=n;p+=length;
   }
   if(x!==w)throw new Error('Incomplete SGI RGB scanline');
  }
  for(let x=0;x<w;x++){const i=(h-1-y)*w+x;out.data[i]=((out.data[i]&~(255<<(8*z)))|(row[x]<<(8*z)))>>>0;}
 }
 return out;
}
export function encodeRGB({width:w,height:h,data}){const a=new Uint8Array(512+3*w*h),d=view(a);d.setUint16(0,474);a[3]=1;d.setUint16(4,3);d.setUint16(6,w);d.setUint16(8,h);d.setUint16(10,3);d.setUint32(16,255);a.set(bytes('Name'),24);for(let z=0;z<3;z++)for(let y=0;y<h;y++)for(let x=0;x<w;x++)a[512+z*w*h+y*w+x]=(data[(h-1-y)*w+x]>>>(8*z))&255;return a;}
export function decodeXPM(a){
 const lines=[...text.decode(a).matchAll(/"([^"\n]*)"/g)].map(m=>m[1]);if(!lines.length)bad();
 const [w,h,n,cpp]=lines[0].trim().split(/\s+/).map(Number),pal=new Map();
 if(![1,2].includes(cpp)||!Number.isInteger(n)||n<1||lines.length<n+h+1)bad();
 for(let i=0;i<n;i++){
  const l=lines[i+1];
  // FOX scans one key/value pair. Unless the first key begins with c,
  // a complete second pair replaces its value. Names are single tokens.
  const [kind,primary,,alternate]=l.slice(cpp).match(/[^ \t\r\n\v\f]+/g)??[];
  const s=(kind?.startsWith('c')?primary:alternate??primary)??'';
  let c=0;
  if(s.startsWith('#')){
   const count=s.length-1,alpha=[4,8,16].includes(count),channels=alpha?4:3,digits=count/channels;
   if([1,2,3,4].includes(digits)&&/^[\da-f]+$/i.test(s.slice(1,1+3*digits))){
    const values=[];
    for(let k=0;k<channels;k++){
     const v=parseInt(s.slice(1+k*digits,1+(k+1)*digits),16)||0;
     values.push(digits===1?v*17:digits===2?v:Math.trunc(v/(digits===3?16:257)));
    }
    c=rgba(...values);
   }
  }else{
   const name=s.toLowerCase();
   c=Object.hasOwn(colors,name)?colors[name]:0;
  }
  // The legacy image loader expands its RGB transparency marker to an
  // opaque pixel when Grandphics reads or exports the imported image.
  pal.set(l.slice(0,cpp),((c||0x00fefdfc)|0xff000000)>>>0);
 }
 const out=image(w,h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=lines[n+1+y].slice(x*cpp,(x+1)*cpp);if(!pal.has(k))bad();out.data[y*w+x]=pal.get(k);}
 return out;
}
export function encodeXPM(im){
 const {width:w,height:h}=im,{palette,index}=quantize(im),cpp=palette.length>92?2:1,alphabet=" .XoO+@#$%&*=-;:>,<1234567890qwertyuipasdfghjklzxcvbnmMNBVCZASDFGHJKLPIUYTREWQ!~^/()_`'][{}|",key=i=>alphabet[i%92]+(cpp===2?alphabet[Math.trunc(i/92)]:'');
 let out='/* XPM */\nstatic char * image[] = {\n'+`"${w} ${h} ${palette.length} ${cpp}",\n`;
 for(let i=0;i<palette.length;i++){const c=palette[i],name=alphabet[i%92]+alphabet[Math.trunc(i/92)];out+='"'+name+' c '+(c===0xc0c0c0?'None':'#'+[c&255,c>>>8&255,c>>>16&255].map(v=>v.toString(16).padStart(2,'0')).join(''))+'",\n';}
 for(let y=0;y<h;y++){out+='"';for(let x=0;x<w;x++)out+=key(index[y*w+x]);out+='"'+(y+1<h?',\n':'');}
 return bytes(out+'};\n');
}
function appendPackBits(raw,out){
 // These packet boundaries match the FOX/libtiff saves: a pair is a repeat
 // unless it can join an existing literal and a following singleton.
 let literal=-1;
 const appendLiteral=value=>{
  if(literal<0){literal=out.length;out.push(0,value);}
  else{out.push(value);if(++out[literal]===127)literal=-1;}
 };
 for(let i=0;i<raw.length;){
  const value=raw[i];let end=i+1;
  while(end<raw.length&&raw[end]===value)end++;
  let n=end-i;i=end;
  if(n===2&&literal>=0&&out[literal]<126&&end<raw.length&&
    (end+1===raw.length||raw[end]!==raw[end+1])){
   appendLiteral(value);appendLiteral(value);continue;
  }
  if(n===1){appendLiteral(value);continue;}
  literal=-1;
  while(n>=2){
   const count=Math.min(128,n);
   out.push(257-count,value);n-=count;
  }
  if(n===1)appendLiteral(value);
 }
}
export function encodeTIF({width:w,height:h,data}){
 const rows=Math.max(1,Math.trunc(16384/w)),strips=[],raw=new Uint8Array(w*4);
 for(let y=0;y<h;y+=rows){
  const encoded=[];
  for(let row=y;row<Math.min(h,y+rows);row++){
   for(let x=0;x<w;x++){
    const c=data[row*w+x];for(let k=0;k<4;k++)raw[x*4+k]=c>>>(k*8);
   }
   appendPackBits(raw,encoded);
  }
  strips.push(Uint8Array.from(encoded));
 }
 // Historical libtiff writes strip data first, then aligns the IFD on an
 // even byte. The directory's ancillary arrays follow in tag order.
 const count=strips.length,tags=11,starts=[];
 let pixelEnd=8;
 for(const strip of strips){starts.push(pixelEnd);pixelEnd+=strip.length;}
 const directory=pixelEnd+pixelEnd%2,bits=directory+2+tags*12+4;
 const offsets=bits+8,counts=offsets+(count>1?count*4:0);
 const a=new Uint8Array(counts+(count>1?count*4:0)),d=view(a);
 a.set([73,73,42,0]);d.setUint32(4,directory,true);d.setUint16(directory,tags,true);
 for(let i=0;i<4;i++)d.setUint16(bits+i*2,8,true);
 strips.forEach((s,i)=>{
  a.set(s,starts[i]);
  if(count>1){
   d.setUint32(offsets+i*4,starts[i],true);
   d.setUint32(counts+i*4,s.length,true);
  }
 });
 const integerType=n=>n<=65535?3:4;
 const entries=[[256,integerType(w),1,w],[257,integerType(h),1,h],[258,3,4,bits],[259,3,1,32773],
  [262,3,1,2],[273,4,count,count>1?offsets:starts[0]],[274,3,1,1],[277,3,1,4],
  [278,integerType(rows),1,rows],[279,4,count,count>1?counts:strips[0].length],[284,3,1,1]];
 entries.forEach(([tag,type,n,value],i)=>{
  const p=directory+2+i*12;
  d.setUint16(p,tag,true);d.setUint16(p+2,type,true);d.setUint32(p+4,n,true);
  if(type===3&&n===1)d.setUint16(p+8,value,true);else d.setUint32(p+8,value,true);
 });
 return a;
}

function lzw(a,minimum,gif=false){
 let size=minimum+1,clear=1<<minimum,end=clear+1,next=end+1,p=0,old=null,dict=[];const output=[];
 const reset=()=>{dict=Array.from({length:clear},(_,i)=>[i]);size=minimum+1;next=end+1;old=null;};reset();
 const read=()=>{let code=0;for(let i=0;i<size;i++,p++){const bit=gif?(a[p>>>3]>>>(p&7))&1:(a[p>>>3]>>>(7-(p&7)))&1;code=gif?code|(bit<<i):(code<<1)|bit;}return code;};
 while(p+size<=a.length*8){const code=read();if(code===clear){reset();continue;}if(code===end)break;const entry=dict[code]||(code===next&&old?[...old,old[0]]:null);if(!entry)throw new Error('Invalid LZW stream');output.push(...entry);if(old){dict[next++]=[...old,entry[0]];if(next===(1<<size)-(gif?0:1)&&size<12)size++;}old=entry;}
 return Uint8Array.from(output);
}
function putFox42Strip(out,raw,firstRow,rows,ycbcr){
 const {width:w,height:h,data}=out,groups=Math.floor(w/4),tail=w%4;
 // The archived even-width fast path consumes only full groups. After
 // each pair it advances two full raster rows from a shortened write.
 // Address that packed bottom-up raster explicitly so drift into a
 // neighboring row matches FOX, with no reads or writes outside a buffer.
 for(let row=0;row<rows;row+=2){
  const pair=row/2,first=(h-1-firstRow-row)*w-pair*tail;
  for(let group=0;group<groups;group++){
   const p=(pair*groups+group)*10;
   const cb=raw[p+8],cr=raw[p+9];
   for(let v=0;v<2;v++)for(let u=0;u<4;u++){
    const dst=first-v*w+group*4+u;
    if(dst<0||dst>=data.length)continue;
    const y=h-1-Math.floor(dst/w),x=dst%w;
    data[y*w+x]=ycbcr(raw[p+4*v+u],cb,cr);
   }
  }
 }
 // The old application can export uninitialized colors where it wrote
 // no pixels. The port leaves these positions at the allocated zero.
}
export async function decodeTIF(a){
 need(a,0,8);const d=view(a),le=a[0]===73,u16=p=>d.getUint16(p,le),u32=p=>d.getUint32(p,le),dir=u32(4),tags={};
 if(!((a[0]===73&&a[1]===73)||(a[0]===77&&a[1]===77))||u16(2)!==42)bad();need(a,dir,2);need(a,dir+2,u16(dir)*12+4);
 for(let i=0;i<u16(dir);i++){
  const p=dir+2+i*12,tag=u16(p),type=u16(p+2),n=u32(p+4),bytesPer={1:1,2:1,3:2,4:4,5:8,6:1,7:1,8:2,9:4,10:8,11:4,12:8}[type];if(!bytesPer)continue;
  const start=n*bytesPer<=4?p+8:u32(p+8);need(a,start,n*bytesPer);
  tags[tag]=Array.from({length:n},(_,j)=>type===3?u16(start+j*2):type===4?u32(start+j*4):type===5?u32(start+j*8)/u32(start+j*8+4):a[start+j*bytesPer]);
 }
 const get=(t,v)=>tags[t]?.[0]??v,w=get(256),h=get(257),channels=get(277,1),photo=get(262,1),depth=get(258,1),compression=get(259,1),rows=get(278,h),planar=get(284,1),orientation=get(274,1);
 if(compression===6)throw new Error('error: in tiff: Old-style JPEG compression support is not configured');
 if(compression===7)throw new Error('JPEG compression support is not configured');
 if(compression===8||compression===32946)
  throw new Error(`error: in tiff: ${compression===8?'AdobeDeflate':'Deflate'} compression support is not configured`);
 if(compression===32909)throw new Error('error: in tiff: PixarLog compression support is not configured');
 const logGray=photo===32844,logColor=photo===32845,sgiLog=logGray||logColor,logPacked=compression===34677;
 const next=compression===32766,thunder=compression===32809,legacyGray=next||thunder;
 const sampleFormat=get(339,1);
 const validLog=planar===1&&depth===16&&channels===(logGray?1:3)&&
  (compression===34676||logColor&&logPacked)&&[1,2].includes(sampleFormat);
 if(!sgiLog&&photo===8)throw new Error('Unsupported TIFF photometric interpretation: CIELab (8).');
 if(!sgiLog&&depth===32)throw new Error('Unsupported TIFF sample depth: 32 bits.');
 // The archived TIFF RGBA reader treats these packed samples as raw
 // unsigned bits even if the directory marks them signed, IEEE, void
 // or complex integer. The separate SGILog path has its own formats.
 if(![1,2,4,8,16].includes(depth)||tags[258]?.some(n=>n!==depth)||!rows||
  (sgiLog?!validLog:![1,2].includes(planar)||![0,1,2,3,5,6].includes(photo)||![1,2,3,4,5].includes(sampleFormat)))
  throw new Error('Unsupported TIFF sample layout.');
 const out=image(w,h);
 // The archived executable crashes on separate-plane YCbCr, including
 // unsubsampled input. Leave open documents intact instead.
 if(photo===6&&planar===2)throw new Error('Unsupported separate-plane YCbCr TIFF');
 const ycbcr=photo===6?makeTiffYcbcr(tags[529]):null,[sx,sy]=tags[530]??[2,2],chunky=!!ycbcr;
 if(chunky&&sy>sx)throw new Error('error: in tiff: No "put" routine setup; probably can not handle image format');
 if(ycbcr&&(channels!==3||depth!==8||![1,2,4].includes(sx)||![1,2,4].includes(sy)||get(317,1)!==1))
  throw new Error('Unsupported TIFF YCbCr sample layout.');
 const planes=chunky||sgiLog?null:Array.from({length:channels},()=>new Uint16Array(w*h)),tiled=!!tags[324],tw=tiled?get(322):w,th=tiled?get(323):rows,across=Math.ceil(w/tw),down=Math.ceil(h/th),perPlane=across*down,offsets=tags[tiled?324:273],lengths=tags[tiled?325:279];if(!offsets||!lengths||!tw||!th)bad();
 if(legacyGray){
  if(thunder&&tiled)throw new Error('error: in tiff: ThunderScan tile decoding is not implemented');
  if(channels!==1||depth!==(next?2:4)||![0,1,3].includes(photo)||get(317,1)!==1)
   throw new Error('Unsupported TIFF legacy grayscale sample layout.');
  if(offsets.length!==perPlane||lengths.length!==perPlane)throw new Error('Invalid TIFF strip or tile directory.');
 }
 if(sgiLog){
  // The archived libtiff sizes an SGILog work buffer using RowsPerStrip
  // even when tiled. With the default unsigned -1, Windows rejects it.
  if(tiled&&(!tags[278]||rows===0xffffffff))
   throw new Error(`error: in ${logGray?'LogL16':'LogLuv'}InitState: tiff: No space for SGILog translation buffer`);
  if(offsets.length!==perPlane||lengths.length!==perPlane)throw new Error('Invalid TIFF SGILog strip or tile directory.');
 }
 const fillOrder=get(266,1),fax=[2,3,4,32771].includes(compression),faxWarnings=[];
 for(let part=0;part<offsets.length;part++){
  const plane=planar===2?Math.floor(part/perPlane):0,tile=part%perPlane,tx=(tile%across)*tw,ty=Math.floor(tile/across)*th,nrows=tiled?th:Math.min(rows,h-ty),samples=planar===2?1:channels,stride=Math.ceil(tw*samples*depth/8);
  need(a,offsets[part],lengths[part]);let raw=a.slice(offsets[part],offsets[part]+lengths[part]);
  // LibTIFF normalizes the stored strip/tile bytes before passing them
  // to the codec, including byte-aligned samples and compressed streams.
  // Fax instead reads its bits in the declared order itself.
  if(fillOrder===2&&!fax)raw=raw.map(reverseByte);
  if(sgiLog){
   putSgiLog(out,raw,{x:tx,y:ty,width:tw,height:nrows,gray:logGray,packed:logPacked});
   continue;
  }
  if(legacyGray){
   raw=next?decodeNextTiff(raw,w,nrows,tw):decodeThunderTiff(raw,tw,nrows);
  }
  else if(fax){
   if(depth!==1||samples!==1)bad();
   // The old TIFFStartTile derives its diagnostic row from the column.
   const firstRow=tiled?tile%across*th:ty;
   raw=decodeFax(raw,tw,nrows,compression,get(compression===4?293:292,0),fillOrder,firstRow,faxWarnings);
  }
  else if(compression===5)raw=lzw(raw,8);
  else if(compression===32773){const r=[];for(let p=0;p<raw.length;){const n=raw[p++];if(n<128){need(raw,p,n+1);for(let j=0;j<=n;j++)r.push(raw[p++]);}else if(n>128){need(raw,p);const v=raw[p++];for(let j=0;j<257-n;j++)r.push(v);}}raw=Uint8Array.from(r);}
  else if(compression!==1)throw new Error('Unsupported TIFF compression: '+compression+'.');
  if(chunky){
   const area=sx*sy,span=area+2;
   const vw=Math.min(tw,w-tx),vh=Math.min(nrows,h-ty),packedRow=Math.ceil(tw/sx)*span;
   need(raw,0,packedRow*Math.ceil(nrows/sy));
   if(vw<=0||vh<=0)continue;
   if(!tiled&&orientation===1&&sx===4&&sy===2&&vw>=4&&vw%4===2&&vh%4===0){
    putFox42Strip(out,raw,ty,vh,ycbcr);
    continue;
   }
   // At the right edge the old tiled decoder scales the omitted pixels
   // into bytes before truncating, rather than skipping whole groups.
   const visibleBytes=Math.ceil(vw/sx)*span;
   const foxRow=visibleBytes+Math.floor((tw-vw)*span/sx);
   const rowBytes=tiled&&(Math.ceil(vh/sy)-1)*foxRow+visibleBytes<=raw.length?foxRow:packedRow;
   for(let y=0;y<vh;y+=sy)for(let x=0;x<vw;x+=sx){
    const p=(y/sy)*rowBytes+(x/sx)*span;
    const cb=raw[p+area],cr=raw[p+area+1];
    for(let v=0;v<sy&&y+v<vh;v++)for(let u=0;u<sx&&x+u<vw;u++)
     out.data[(ty+y+v)*w+tx+x+u]=ycbcr(raw[p+v*sx+u],cb,cr);
   }
   continue;
  }
  need(raw,0,stride*nrows);
  for(let y=0;y<nrows;y++){
   const prev=Array(samples).fill(0);
   for(let x=0;x<tw;x++)for(let c=0;c<samples;c++){
    const i=x*samples+c,bit=i*depth,p=y*stride+(bit>>>3);let v=depth===16?new DataView(raw.buffer,raw.byteOffset,raw.byteLength).getUint16(p,le):depth===8?raw[p]:(raw[p]>>>(8-depth-(bit&7)))&((1<<depth)-1);
    if(get(317,1)===2){v=(v+prev[c])&((1<<depth)-1);prev[c]=v;}
    if(tx+x<w&&ty+y<h){const channel=planar===2?plane:c;if(!planes[channel])bad();planes[channel][(ty+y)*w+tx+x]=v;}
   }
  }
 }
 const max=(1<<depth)-1,scale=v=>depth===16?v>>>8:Math.trunc(v*255/max),extra=tags[338]?.[0];
 const paletteSize=1<<depth,palette=photo===3?tags[320]:null,warnings=[];
 let paletteShift=8;
 if(photo===3){
  if(!palette||palette.length<paletteSize*3)bad();
  // Old TIFFs stored 8-bit values in SHORT entries. LibTIFF tests
  // the complete color map before deciding whether to shift any values.
  if(!palette.slice(0,paletteSize*3).some(value=>value>=256)){
   paletteShift=0;warnings.push('warning: in tiff: Assuming 8-bit colormap');
  }
 }
 if(planes)for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,v=planes.map(p=>p[i]);let r,g,b,alpha=255;
  if(photo===2){[r,g,b]=v.map(scale);if(channels>3)alpha=scale(v[3]);}
  else if(photo===5){const [c,m,yy,k]=v.map(scale);r=Math.trunc((255-c)*(255-k)/255);g=Math.trunc((255-m)*(255-k)/255);b=Math.trunc((255-yy)*(255-k)/255);}
  else if(photo===3){r=palette[v[0]]>>>paletteShift;g=palette[paletteSize+v[0]]>>>paletteShift;b=palette[2*paletteSize+v[0]]>>>paletteShift;}
  else{r=g=b=photo===0?255-scale(v[0]):scale(v[0]);if(channels>1)alpha=scale(v[1]);}
  // This TIFFReadRGBAImage build floors unassociated alpha products.
  if(extra===2){r=Math.trunc(r*alpha/255);g=Math.trunc(g*alpha/255);b=Math.trunc(b*alpha/255);}
  out.data[y*w+x]=rgba(r,g,b,alpha);
 }
 // The archived FOX app keeps the stored scanlines for all eight tags.
 // Its libtiff still displays a fallback warning for unsupported origins.
 if([2,5,6].includes(orientation))warnings.push('warning: in tiff: using top-left orientation');
 else if([3,7,8].includes(orientation))warnings.push('warning: in tiff: using bottom-left orientation');
 for(const warning of faxWarnings)warnings.push(warning);
 if(warnings.length)out.warnings=warnings;
 return out;
}
export function decodeGIF(a){
 need(a,0,13);
 if(!/^GIF8[79]a$/.test(text.decode(a.subarray(0,6))))bad();
 const d=view(a),screenFlags=a[10],screenColors=2<<(screenFlags&7);
 // The native reader masks pixel indices with the logical screen's table
 // size, even if its global table is absent or the local table is larger.
 const indexMask=screenColors-1;
 let p=13,transparent=-1;
 const readPalette=count=>{
  need(a,p,count*3);
  const palette=[];
  for(let i=0;i<count;i++){palette.push(FXRGB(a[p],a[p+1],a[p+2]));p+=3;}
  return palette;
 };
 const global=screenFlags&128?readPalette(screenColors):null;
 const blocks=()=>{
  const data=[];
  for(;;){
   need(a,p);
   const length=a[p++];
   if(!length)return Uint8Array.from(data);
   need(a,p,length);
   for(let i=0;i<length;i++)data.push(a[p++]);
  }
 };
 while(p<a.length){
  const tag=a[p++];
  if(tag===59)break;
  if(tag===33){
   need(a,p);
   const label=a[p++],data=blocks();
   if(label===249){
    if(data.length!==4)bad();
    transparent=(data[0]&1)?data[3]:-1;
   }
   continue;
  }
  if(tag!==44)throw new Error('Invalid GIF image');
  // FOX opens the first image at its own descriptor size, not the offset
  // or logical screen dimensions.
  need(a,p,9);
  const width=d.getUint16(p+4,true),height=d.getUint16(p+6,true),flags=a[p+8];
  p+=9;
  const local=(flags&128)!==0,palette=local?readPalette(2<<(flags&7)):global;
  if(!palette)bad();
  if(!local&&transparent>=0){
   if(transparent>=palette.length)bad();
   // Only the global table gets the distinct opaque RGB marker. A local
   // palette replaces it, so even a local-only transparency index is valid.
   let color=palette[transparent]&0xffffff;
   while(palette.some((v,i)=>i!==transparent&&(v&0xffffff)===color))color=(color+1)&0xffffff;
   palette[transparent]=(color|0xff000000)>>>0;
  }
  const minimum=a[p++],raw=lzw(blocks(),minimum,true);
  if(raw.length<width*height)bad();
  const out=image(width,height),rows=[];
  const passes=flags&64?[[0,8],[4,8],[2,4],[1,2]]:[[0,1]];
  for(const [start,step] of passes)for(let y=start;y<height;y+=step)rows.push(y);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const index=raw[y*width+x]&indexMask;
   if(palette[index]===undefined)bad();
   out.data[rows[y]*width+x]=palette[index];
  }
  return out;
 }
 bad();
}
// FOX's exact palette first, then its RGB332 Floyd–Steinberg fallback (0x482811).
export function quantize({width:w,height:h,data}){
 const colors=[...new Set(Array.from(data,c=>c&0xffffff))];
 if(colors.length<=256){const map=new Map(colors.map((c,i)=>[c,i]));return {palette:colors,index:Array.from(data,c=>map.get(c&0xffffff))};}
 const palette=Array.from({length:256},(_,i)=>FXRGB(Math.trunc(((i&224)*255+112)/224),Math.trunc(((i&28)*2040+112)/224),Math.trunc(((i&3)*16320+96)/192))&0xffffff),index=[];
 let row=new Int32Array(w*3),next=new Int32Array(w*3);
 const load=(target,y)=>{for(let x=0;x<w;x++){const c=data[y*w+x];for(let z=0;z<3;z++)target[x*3+z]=(c>>>(z*8))&255;}};
 load(row,0);
 for(let y=0;y<h;y++){
  if(y+1<h)load(next,y+1);
  for(let x=0;x<w;x++){
   const k=x*3,r=Math.max(0,Math.min(255,row[k])),g=Math.max(0,Math.min(255,row[k+1])),b=Math.max(0,Math.min(255,row[k+2])),i=(r&224)|((g&224)>>>3)|(b>>>6),c=palette[i];index.push(i);
   for(let z=0;z<3;z++){
    const error=[r,g,b][z]-((c>>>(8*z))&255);
    if(x+1<w)row[k+3+z]+=Math.trunc(error*7/16);
    if(y+1<h){next[k+z]+=Math.trunc(error*5/16);if(x>0)next[k-3+z]+=Math.trunc(error*3/16);if(x+1<w)next[k+3+z]+=Math.trunc(error/16);}
   }
  }
  [row,next]=[next,row];
 }
 return {palette,index};
}
export function encodeGIF(im){
 const {width:w,height:h}=im,{palette,index}=quantize(im),n=Math.max(2,2**Math.ceil(Math.log2(palette.length))),bits=Math.log2(n),minimum=Math.max(2,bits),out=[...bytes('GIF89a'),w&255,w>>>8,h&255,h>>>8,((((bits+15)<<4)|(bits-1)|128)&255),0,0];
 for(let i=0;i<n;i++){const c=palette[i]||0;out.push(c&255,c>>>8&255,c>>>16&255);}
 out.push(44,0,0,0,0,w&255,w>>>8,h&255,h>>>8,0,minimum);
 // FOX emits literals at fixed code width, clearing before its dictionary grows.
 const clear=1<<minimum,end=clear+1,size=minimum+1,limit=(1<<size)-1,encoded=[];let acc=0,count=0,next=clear+2;
 const put=code=>{acc|=code<<count;count+=size;while(count>=8){encoded.push(acc&255);acc>>>=8;count-=8;}};
 put(clear);for(const idx of index){put(idx);if(next<limit)next++;else{put(clear);next=clear+2;}}put(end);if(count)encoded.push(acc&255);
 for(let i=0;i<encoded.length;i+=255){const chunk=encoded.slice(i,i+255);out.push(chunk.length,...chunk);}out.push(0,59);return Uint8Array.from(out);
}
function foxJpegHeaderError(bytes){
 const last=Array.from(jpegHeaderSegments(bytes)).at(-1)?.[1];
 if(!last)return null;
 const start=last.byteOffset+last.length-bytes.byteOffset;
 if(start===bytes.length)return 'FXJPEG: Invalid JPEG file structure: missing SOS marker';
 if(bytes[start]!==255||bytes[start+1]!==218)return null;
 const size=(bytes[start+2]<<8)|bytes[start+3];
 const count=bytes[start+4],available=bytes.length-(start+5);
 // libjpeg reads the synthetic EOI prefix as the first missing selector.
 if(count>=1&&count<=4&&size===6+count*2&&available>=0&&available<count*2&&available%2===0)
  return 'FXJPEG: Invalid component ID 255 in SOS';
 return null;
}
async function decodeFoxJpeg(bytes){
 const frame=jpegFrame(bytes);
 const boxUpsampling=usesVerticalChromaOnly(frame);
 const {width,height,mode,data}=await decodeJpegWithEofRecovery(bytes,{boxUpsampling}).catch(error=>{
  if(frame&&error.message==='image file is truncated'){
   const detail=foxJpegHeaderError(bytes);
   if(detail)throw new Error(detail);
  }
  throw error;
 });
 // FOX requests RGB from libjpeg, which rejects CMYK rather than converting it.
 if(mode==='CMYK')throw new Error('FXJPEG: Unsupported color conversion request');
 const out=image(width,height);
 for(let i=0;i<out.data.length;i++){
  const p=mode==='L'?i:3*i;
  out.data[i]=mode==='L'?rgba(data[p],data[p],data[p],255):rgba(data[p],data[p+1],data[p+2],255);
 }
 return out;
}
export async function decodeImage(file){
 const a=new Uint8Array(await file.arrayBuffer()),ext=extension(file.name);
 try{
  switch(ext){case 'bmp':return decodeBMP(a);case 'tga':return decodeTGA(a);case 'pcx':return decodePCX(a);case 'rgb':return decodeRGB(a);case 'xpm':return decodeXPM(a);case 'tif':case 'tiff':return await decodeTIF(a);case 'gif':return decodeGIF(a);case 'ico':{need(a,0,22);const d=view(a);if(d.getUint16(0,true)!==0||d.getUint16(2,true)!==1)bad();const p=d.getUint32(18,true);return decodeBMP(a,true,p);}case 'png':return await decodePNG(a);case 'jpg':case 'jpeg':break;default:throw new Error('Unsupported type: '+ext);}
  return await decodeFoxJpeg(a);
 }catch(e){if(e instanceof RangeError)bad();throw e;}
}
export async function encodeImage(im,ext){
 const codecs={bmp:encodeBMP,tga:encodeTGA,pcx:encodePCX,rgb:encodeRGB,xpm:encodeXPM,tif:encodeTIF,tiff:encodeTIF,gif:encodeGIF};if(codecs[ext])return new Blob([codecs[ext](im)],{type:'application/octet-stream'});
 if(ext==='png')return new Blob([await encodePNG(im)],{type:'image/png'});
 if(!['jpg','jpeg'].includes(ext))throw new Error('Unsupported type: '+ext);
 const {width,height,data}=im,rgba=new Uint8Array(data.length*4);
 for(let i=0;i<data.length;i++){const c=data[i],p=i*4;rgba[p]=c;rgba[p+1]=c>>>8;rgba[p+2]=c>>>16;rgba[p+3]=255;}
 return new Blob([encodeJpeg({width,height,data:rgba},75)],{type:'image/jpeg'});
}
export function download(blob,name){const a=document.createElement('a'),url=URL.createObjectURL(blob);a.href=url;a.download=name.split(/[\\/]/).pop();a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
