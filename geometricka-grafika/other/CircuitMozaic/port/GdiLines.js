import packed from './GdiLineData.js';

const compressed=Uint8Array.from(atob(packed),ch=>ch.charCodeAt(0));
const buffer=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const view=new DataView(buffer);
if(view.getUint32(0)!==0x434c4e32)throw Error('Invalid GDI line data');

const profiles=[];
let at=4;
for(let width=1;width<=300;width++){
  const mask=view.getUint8(at++);
  const directions=Array.from({length:4},(_,i)=>(mask>>>(2*i))&3);
  const unique=[];
  for(let i=0;i<=Math.max(...directions);i++){
    const offsets=new Int16Array(2*width);
    for(let side=0;side<2;side++){
      let offset=0;
      for(let y=0;y<width;y++){
        offset+=view.getInt8(at++);
        offsets[2*y+side]=offset;
      }
    }
    unique.push(offsets);
  }
  profiles[width]=directions.map(i=>unique[i]);
}
if(at!==buffer.byteLength)throw Error('Invalid GDI line data length');

export function nativeLine(width,horizontal,reversed){
  return profiles[width]?.[(horizontal?0:2)+Number(reversed)];
}
