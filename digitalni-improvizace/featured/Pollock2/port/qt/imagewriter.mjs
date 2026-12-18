import {encodeBmp,encodePnm,encodeXbm} from '../../../../../_runtime/qt-image-formats.mjs';
export {encodeBmp,encodePnm,encodeXbm,monoPixels} from '../../../../../_runtime/qt-image-formats.mjs';
import {displayPixels} from '../gui/graphicsview.mjs';
import {deflate,constants} from '../3rdparty/pako/deflate.mjs';
export const formats=['bmp','png','ppm','xbm','xpm'];
// The shipped app drops two characters from the final "*.xpm " filter.
export const exportFilterSuffixes=[...formats.slice(0,-1),'xp'];
export function resolveWindowsExportName(entered){
  let filename=entered.trim();
  if(!filename)return null;
  const quoted=filename.startsWith('"')&&filename.endsWith('"');
  if(quoted)filename=filename.slice(1,-1);
  if(!filename)return null;
  const basename=()=>filename.split(/[\\/]/).at(-1);
  const suffix=()=>basename().includes('.')?basename().split('.').at(-1):'';
  // The Windows common save dialog appends the first filter extension unless
  // the user quotes the name. The Windows 11 runner also preserves .jpg as a
  // registered extension; the browser cannot query the host's associations.
  const inputExtension=suffix().toLowerCase();
  if(!quoted&&!exportFilterSuffixes.includes(inputExtension)&&inputExtension!=='jpg')filename+='.bmp';
  if(!suffix())filename+='.png';
  return {filename,extension:suffix()};
}
const ascii=s=>new TextEncoder().encode(s);
export function encodeXpm(pixels,w,h,filename=''){
  const chars='.#abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',palette=new Map(),indices=[];
  for(let i=0;i<pixels.length;i+=4){const color=((pixels[i+3]<<24)|(pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2])>>>0;if(!palette.has(color))palette.set(color,palette.size);indices.push(palette.get(color));}
  let cpp=1;while(64**cpp<palette.size)cpp++;
  const key=n=>{const s=Array(cpp);for(let j=cpp-1;j>=2;j--){s[j]=chars[n%64];n=Math.trunc(n/64);}if(cpp>1){if(n===0)n=64*44+21;else if(n===64*44+21)n=0;s[1]=chars[n%64];n=Math.trunc(n/64);}s[0]=chars[n];return s.join('');};
  const name=filename.split(/[\\/]/).at(-1).match(/[a-zA-Z][a-zA-Z0-9_]*/)?.[0]||'dummy',lines=[`${w} ${h} ${palette.size} ${cpp}`];
  for(const [color,n]of [...palette].sort((a,b)=>a[0]-b[0]))lines.push(`${key(n)} c ${color>>>24?'#'+(color&0xffffff).toString(16).padStart(6,'0'):'None'}`);
  for(let y=0;y<h;y++)lines.push(indices.slice(y*w,(y+1)*w).map(key).join(''));
  return ascii(`/* XPM */\nstatic char *${name}[]={\n${lines.map(s=>JSON.stringify(s)).join(',\n')}};\n`);
}
function crc32(bytes){let crc=0xffffffff;for(const b of bytes){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^0xffffffff)>>>0;}
function pngChunk(type,data){const bytes=new Uint8Array(data.length+12),view=new DataView(bytes.buffer);view.setUint32(0,data.length);bytes.set(ascii(type),4);bytes.set(data,8);view.setUint32(bytes.length-4,crc32(bytes.subarray(4,bytes.length-4)));return bytes;}
function paeth(left,above,diagonal){
  const pl=Math.abs(above-diagonal),pa=Math.abs(left-diagonal),pd=Math.abs(left+above-2*diagonal);
  return pl<=pa&&pl<=pd?left:pa<=pd?above:diagonal;
}
function pngScanlines(pixels,w,h,channels){
  const stride=w*channels,scans=new Uint8Array((stride+1)*h),magnitude=value=>Math.min(value&255,256-(value&255));
  let prev=new Uint8Array(stride),row=new Uint8Array(stride);
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++)for(let k=0;k<channels;k++)row[x*channels+k]=pixels[(y*w+x)*4+k];
    const scores=[0,0,0,0,0];
    for(let x=0;x<stride;x++){
      const v=row[x],l=x>=channels?row[x-channels]:0,u=prev[x],d=x>=channels?prev[x-channels]:0;
      scores[0]+=magnitude(v);
      scores[1]+=magnitude(v-l);
      scores[2]+=magnitude(v-u);
      scores[3]+=magnitude(v-((l+u)>>1));
      scores[4]+=magnitude(v-paeth(l,u,d));
    }
    let type=0;
    for(let i=1;i<scores.length;i++)if(scores[i]<scores[type])type=i;
    const start=y*(stride+1);
    scans[start]=type;
    for(let x=0;x<stride;x++){
      const l=x>=channels?row[x-channels]:0,u=prev[x],d=x>=channels?prev[x-channels]:0;
      scans[start+1+x]=row[x]-(type===1?l:type===2?u:type===3?(l+u)>>1:type===4?paeth(l,u,d):0);
    }
    [prev,row]=[row,prev];
  }
  return scans;
}
function writePng(scans,w,h,depth,type,channels,physical,palette=null,opacity=null){
  const header=new Uint8Array(13),view=new DataView(header.buffer);view.setUint32(0,w);view.setUint32(4,h);header[8]=depth;header[9]=type;
  const resolution=new Uint8Array(9),rv=new DataView(resolution.buffer);
  rv.setUint32(0,physical?.[0]??3780);rv.setUint32(4,physical?.[1]??3780);resolution[8]=1;
  // libpng selects Z_FILTERED when adaptive scanline filters are enabled.
  const compressed=deflate(scans,{level:6,strategy:constants.Z_FILTERED});
  // The archived libpng shrinks the advertised zlib window in any small PNG,
  // including scene exports as well as textures serialized inside a project.
  const bits=Math.max(8,Math.min(15,Math.ceil(Math.log2(scans.length))));
  compressed[0]=((bits-8)<<4)|8;
  const flags=compressed[1]&0xe0;
  compressed[1]=flags+(31-((compressed[0]*256+flags)%31))%31;
  const chunks=[new Uint8Array([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('sBIT',new Uint8Array(channels).fill(8))];
  if(palette)chunks.push(pngChunk('PLTE',palette));
  if(opacity?.some(x=>x!==255))chunks.push(pngChunk('tRNS',opacity));
  chunks.push(pngChunk('pHYs',resolution));
  for(let p=0;p<compressed.length;p+=8192)chunks.push(pngChunk('IDAT',compressed.subarray(p,p+8192)));
  chunks.push(pngChunk('IEND',new Uint8Array()));const out=new Uint8Array(chunks.reduce((sum,c)=>sum+c.length,0));let pos=0;for(const c of chunks){out.set(c,pos);pos+=c.length;}return out;
}
export function encodePng(pixels,w,h,{physical=null}={}){
  const alpha=pixels.some((v,i)=>i%4===3&&v!==255),channels=alpha?4:3;
  return writePng(pngScanlines(pixels,w,h,channels),w,h,8,alpha?6:2,channels,physical);
}
export function encodeBitmapTexturePng({width,height,mask,physical,palette,opacity,padding}){
  const stride=1+Math.ceil(width/8),scan=new Uint8Array(stride*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(mask[y*width+x])scan[y*stride+1+(x>>3)]|=128>>(x&7);
  if(padding)for(let y=0;y<height;y++)scan[(y+1)*stride-1]|=padding[y];
  return writePng(scan,width,height,1,3,3,physical,palette,opacity);
}
export async function encodeImage(premult,w,h,format,filename){const pixels=displayPixels(premult);if(format==='bmp')return encodeBmp(pixels,w,h);if(format==='ppm')return encodePnm(pixels,w,h,format);if(format==='xbm')return encodeXbm(pixels,w,h,'');if(format==='xpm')return encodeXpm(pixels,w,h);if(format==='png')return encodePng(pixels,w,h);throw Error('Unsupported image format');}
