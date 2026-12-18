import { allocatePixels } from './functions.js';
import { constants,deflate } from '../../../../_runtime/pako/deflate.mjs';
const signature=Uint8Array.of(137,80,78,71,13,10,26,10);
const invalid=()=>{throw new Error('Negative or zero image width.');};
const join=arrays=>{const out=new Uint8Array(arrays.reduce((n,a)=>n+a.length,0));let p=0;for(const a of arrays){out.set(a,p);p+=a.length;}return out;};
const paeth=(a,b,c)=>{const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);return x<=y&&x<=z?a:y<=z?b:c;};
function crc(a){let c=0xffffffff;for(const byte of a){c^=byte;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const out=new Uint8Array(data.length+12),d=new DataView(out.buffer);d.setUint32(0,data.length);out.set(new TextEncoder().encode(type),4);out.set(data,8);d.setUint32(out.length-4,crc(out.subarray(4,-4)));return out;}
async function inflate(a){return new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());}
export async function decodePNG(a){
 if(!signature.every((b,i)=>a[i]===b))invalid();
 const d=new DataView(a.buffer,a.byteOffset,a.byteLength),idat=[];
 let width,height,depth,type,interlace,palette,transparency,ended=false;
 for(let p=8;p<a.length;){
  if(p+12>a.length)invalid();const n=d.getUint32(p),end=p+n+12;if(end>a.length)invalid();
  const tag=String.fromCharCode(...a.subarray(p+4,p+8)),data=a.subarray(p+8,end-4);
  if(crc(a.subarray(p+4,end-4))!==d.getUint32(end-4))invalid();
  if(tag==='IHDR'){
   if(n!==13)invalid();const h=new DataView(data.buffer,data.byteOffset,data.length);
   width=h.getUint32(0);height=h.getUint32(4);depth=data[8];type=data[9];interlace=data[12];
   if(!width||!height||data[10]||data[11]||interlace>1)invalid();
  }else if(tag==='PLTE')palette=data;
  else if(tag==='tRNS')transparency=data;
  else if(tag==='IDAT')idat.push(data);
  else if(tag==='IEND'){ended=true;break;}
  else if(!(a[p+4]&32))invalid();
  p=end;
 }
 const channels={0:1,2:3,3:1,4:2,6:4}[type];
 if(!ended||!channels||!idat.length||![1,2,4,8,16].includes(depth)||(type===3&&depth===16)||(type!==0&&type!==3&&depth<8)||(type===3&&!palette))invalid();
 const data=allocatePixels(width*height),raw=await inflate(join(idat));
 const passes=interlace?[[0,0,8,8],[4,0,8,8],[0,4,4,8],[2,0,4,4],[0,2,2,4],[1,0,2,2],[0,1,1,2]]:[[0,0,1,1]];
 let p=0;
 for(const [sx,sy,dx,dy] of passes){
  const w=Math.max(0,Math.ceil((width-sx)/dx)),h=Math.max(0,Math.ceil((height-sy)/dy));if(!w||!h)continue;
  const stride=Math.ceil(w*channels*depth/8),bpp=Math.max(1,Math.ceil(channels*depth/8));let previous=new Uint8Array(stride);
  for(let y=0;y<h;y++){
   const filter=raw[p++];if(filter>4||p+stride>raw.length)invalid();const row=raw.slice(p,p+stride);p+=stride;
   for(let i=0;i<stride;i++){const left=i>=bpp?row[i-bpp]:0,up=previous[i],corner=i>=bpp?previous[i-bpp]:0;row[i]+=filter===1?left:filter===2?up:filter===3?(left+up)>>>1:filter===4?paeth(left,up,corner):0;}
   const sample=i=>depth===16?(row[i*2]<<8)|row[i*2+1]:depth===8?row[i]:(row[(i*depth)>>>3]>>>(8-depth-((i*depth)&7)))&((1<<depth)-1);
   const byte=v=>depth===16?v>>>8:depth===8?v:v*255/((1<<depth)-1);
   for(let x=0;x<w;x++){
    const k=x*channels,v=sample(k);let r,g,b,alpha=255;
    if(type===3){if(v*3+2>=palette.length)invalid();r=palette[v*3];g=palette[v*3+1];b=palette[v*3+2];alpha=transparency?.[v]??255;}
    else if(type===0||type===4){r=g=b=byte(v);if(type===4)alpha=byte(sample(k+1));else if(transparency&&v===((transparency[0]<<8)|transparency[1]))alpha=0;}
    else{const gv=sample(k+1),bv=sample(k+2);r=byte(v);g=byte(gv);b=byte(bv);if(type===6)alpha=byte(sample(k+3));else if(transparency&&[v,gv,bv].every((v,i)=>v===((transparency[i*2]<<8)|transparency[i*2+1])))alpha=0;}
    data[(sy+y*dy)*width+sx+x*dx]=(r|(g<<8)|(b<<16)|(alpha<<24))>>>0;
   }
   previous=row;
  }
 }
 return {width,height,data};
}
export async function encodePNG({width,height,data}){
 const header=new Uint8Array(13),d=new DataView(header.buffer);d.setUint32(0,width);d.setUint32(4,height);header[8]=8;header[9]=6;
 const stride=width*4,raw=new Uint8Array((stride+1)*height);let previous=new Uint8Array(stride);
 for(let y=0;y<height;y++){
  const row=new Uint8Array(stride);
  for(let x=0;x<width;x++){const c=data[y*width+x];for(let k=0;k<4;k++)row[x*4+k]=c>>>(k*8);}
  let best=Infinity,selected;
  // libpng's default selects the filter with the smallest sum of signed magnitudes.
  for(let filter=0;filter<5;filter++){
   const candidate=new Uint8Array(stride+1);candidate[0]=filter;let sum=0;
   for(let i=0;i<stride;i++){const left=i>=4?row[i-4]:0,up=previous[i],corner=i>=4?previous[i-4]:0;const v=(row[i]-(filter===1?left:filter===2?up:filter===3?(left+up)>>>1:filter===4?paeth(left,up,corner):0))&255;candidate[i+1]=v;sum+=v<128?v:256-v;}
   if(sum<best){best=sum;selected=candidate;}
  }
  raw.set(selected,y*(stride+1));previous=row;
 }
 // FOX's libpng uses the filtered zlib strategy and retains the 32 KiB header window.
 const compressed=deflate(raw,{level:6,strategy:constants.Z_FILTERED}),chunks=[signature,chunk('IHDR',header)];
 for(let p=0;p<compressed.length;p+=8192)chunks.push(chunk('IDAT',compressed.subarray(p,p+8192)));
 chunks.push(chunk('IEND',new Uint8Array()));return join(chunks);
}
