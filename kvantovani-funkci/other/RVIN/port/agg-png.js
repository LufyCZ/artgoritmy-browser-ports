import {deflate,constants} from './3rdparty/pako/deflate.mjs';

const signature = Uint8Array.of(137,80,78,71,13,10,26,10);
const sbit = Uint8Array.of(8,8,8,8);
const chunkSize = 8192; // The bundled libpng's IDAT buffer.
const crcTable = Uint32Array.from({length:256},(_,i) => {
  for (let bit=0;bit<8;bit++) i = (i>>>1)^((i&1)?0xedb88320:0);
  return i;
});
function chunk(type, data) {
  const b = new Uint8Array(data.length+12), view = new DataView(b.buffer);
  view.setUint32(0,data.length);
  for (let i=0;i<4;i++) b[i+4] = type.charCodeAt(i);
  b.set(data,8);
  let crc = 0xffffffff;
  for (let i=4;i<b.length-4;i++) crc = (crc>>>8)^crcTable[(crc^b[i])&255];
  view.setUint32(b.length-4,crc^0xffffffff);
  return b;
}

function paeth(a,b,c) {
  const target=a+b-c;
  const da=Math.abs(target-a), db=Math.abs(target-b), dc=Math.abs(target-c);
  return da<=db&&da<=dc ? a : db<=dc ? b : c;
}

export function filteredRows(data, width, height) {
  const stride=width*4, out=new Uint8Array((stride+1)*height);
  const rows=Array.from({length:5},()=>new Uint8Array(stride));
  for (let y=0;y<height;y++) {
    const row=y*stride, scores=[0,0,0,0,0];
    for (let x=0;x<stride;x++) {
      const current=data[row+x], left=x>=4?data[row+x-4]:0;
      const above=y?data[row+x-stride]:0, corner=y&&x>=4?data[row+x-stride-4]:0;
      rows[0][x]=current;
      rows[1][x]=current-left;
      rows[2][x]=current-above;
      rows[3][x]=current-((left+above)>>1);
      rows[4][x]=current-paeth(left,above,corner);
      for (let f=0;f<5;f++) {
        const d=rows[f][x];
        scores[f]+=d<128?d:256-d;
      }
    }
    let kind=0;
    for (let f=1;f<5;f++) if (scores[f]<scores[kind]) kind=f;
    const dest=y*(stride+1);
    out[dest]=kind;
    out.set(rows[kind],dest+1);
  }
  return out;
}

export function encodeAggPng(data,width,height,dpi=100) {
  const header = new Uint8Array(13), head = new DataView(header.buffer);
  head.setUint32(0,width);head.setUint32(4,height);
  header[8]=8;header[9]=6;
  const densityChunks=[];
  if(dpi!==null){
    const phys = new Uint8Array(9), density = new DataView(phys.buffer);
    density.setUint32(0,Math.floor(dpi/0.0254));
    density.setUint32(4,density.getUint32(0));phys[8]=1;
    densityChunks.push(chunk('pHYs',phys));
  }
  const raw=filteredRows(data,width,height);
  const compressed=deflate(raw,{level:6,memLevel:8,strategy:constants.Z_FILTERED});
  // Old libpng reduces advertised window size for a tiny input, without
  // changing the DEFLATE data. Its lower limit is a 256-byte window.
  let info=compressed[0]>>>4;
  while (info>0 && raw.length<=(1<<(info+7))) info--;
  if (info!==(compressed[0]>>>4)) {
    compressed[0]=(info<<4)|(compressed[0]&15);
    const top=compressed[1]&224;
    compressed[1]=top+(31-(((compressed[0]<<8)|top)%31))%31;
  }
  const parts=[signature,chunk('IHDR',header),chunk('sBIT',sbit),...densityChunks];
  for (let i=0;i<compressed.length;i+=chunkSize) parts.push(chunk('IDAT',compressed.subarray(i,i+chunkSize)));
  parts.push(chunk('IEND',new Uint8Array()));
  return new Blob(parts,{type:'image/png'});
}
